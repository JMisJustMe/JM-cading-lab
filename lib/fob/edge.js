import {admit} from './fob.js';
import {authorizedToken, isSecret, issueToken, ownerAuthenticated, tokenId} from './token.js';

const maxTTL = 30 * 86400000;
const maxReleaseBytes = 16 * 1024 * 1024;
const headers = {
  'cache-control': 'private, no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};
const reply = (error, status) => Response.json({error}, {status, headers});
const deny = () => reply('DENIED', 403);
const resourcePattern = /^release:[a-z0-9-]{1,96}$/;
const credentialId = /^[a-f0-9]{64}$/;

export function enabledFor(request, env) {
  const origin = new URL(request.url).origin;
  return origin.startsWith('https://') && origin === env.JM_FOB_ORIGIN &&
    env.JM_FOB_ENABLED === 'true';
}

async function readAdminBody(request, limit) {
  const declared = request.headers.get('content-length');
  if (declared !== null && Number(declared) > limit) return {response: reply('TOO_LARGE', 413)};
  const reader = request.body?.getReader();
  if (!reader) return {response: reply('INVALID', 400)};
  const chunks = [];
  let size = 0;
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return {response: reply('TOO_LARGE', 413)};
    }
    chunks.push(value);
  }
  try {
    const body = JSON.parse(await new Blob(chunks).text());
    if (body && typeof body === 'object' && !Array.isArray(body)) return {body};
  } catch {
    // Malformed JSON takes the same response as other invalid bodies.
  }
  return {response: reply('INVALID', 400)};
}

async function reserve(namespace, kind, operations) {
  const quota = namespace.get(namespace.idFromName('jm-fob-r2-usage'));
  const result = await quota.fetch('https://quota.internal/reserve', {
    method: 'POST',
    body: JSON.stringify({kind, operations}),
  });
  if (result.status === 204) return null;
  return result.status === 429 ? reply('USAGE_LIMIT', 429) : reply('STORAGE_DISABLED', 503);
}

async function administer(request, env, kind, limit, clock) {
  if (request.method !== 'POST') return reply('METHOD', 405);
  const origin = request.headers.get('origin');
  if (origin !== null && origin !== env.JM_FOB_ORIGIN) return deny();
  if (!await ownerAuthenticated(request.headers.get('x-jm-owner-key'), env.JM_FOB_OWNER_KEY)) {
    return reply('DENIED', 401);
  }
  const {body, response} = await readAdminBody(request, limit);
  if (response) return response;
  const records = env.JM_FOB_RECORDS;
  if (kind === 'revoke') {
    if (typeof body.id !== 'string' || !credentialId.test(body.id)) return reply('INVALID', 400);
    const exceeded = await reserve(env.JM_FOB_QUOTA, 'revoke', 1);
    if (exceeded) return exceeded;
    await records.put('revoked/' + body.id, '1');
    return Response.json({revoked: true}, {headers});
  }

  const {grants, ttl} = body;
  if (!Number.isSafeInteger(ttl) || ttl <= 0 || ttl > maxTTL ||
      !Array.isArray(grants) || grants.length < 1 || grants.length > 32) return reply('INVALID', 400);
  const now = clock();
  const record = {issuedAt: now, expiresAt: now + ttl, revoked: false, grants};
  if (!grants.every(grant => grant && typeof grant.resource === 'string' &&
      resourcePattern.test(grant.resource) && admit(record, grant.resource, grant.action, now))) {
    return reply('INVALID', 400);
  }

  record.grants = grants.map(({resource, action}) => ({resource, action}));
  const exceeded = await reserve(env.JM_FOB_QUOTA, 'issue', record.grants.length);
  if (exceeded) return exceeded;
  for (const {resource, action} of record.grants) {
    const object = await env.JM_FOB_RELEASES.head(resource + '/' + action);
    if (!object || object.size > maxReleaseBytes) return reply('UNAPPROVED_RELEASE', 400);
  }
  const token = await issueToken(record, env.JM_FOB_SIGNING_KEY);
  const id = await tokenId(token);
  const stored = await records.put('keys/' + id, JSON.stringify(record), {onlyIf: {etagDoesNotMatch: '*'}});
  if (stored === null) return reply('COLLISION', 503);
  return Response.json({id, token, expiresAt: record.expiresAt}, {status: 201, headers});
}

async function deliver(request, env, resource, action, clock) {
  const validated = await authorizedToken(request.headers.get('authorization'),
    env.JM_FOB_SIGNING_KEY, resource, action, clock());
  if (!validated) return deny();

  const exceeded = await reserve(env.JM_FOB_QUOTA, 'deliver', 4);
  if (exceeded) return exceeded;
  const {id, expiresAt} = validated;
  const records = env.JM_FOB_RECORDS;
  if (await records.head('revoked/' + id)) return deny();
  const object = await records.get('keys/' + id);
  if (!object || !admit(await object.json(), resource, action, clock())) return deny();

  const content = await env.JM_FOB_RELEASES.get(resource + '/' + action);
  if (!content) return reply('NOT_FOUND', 404);
  let served = false;
  try {
    if (content.size > maxReleaseBytes) return reply('UNAPPROVED_RELEASE', 404);
    if (await records.head('revoked/' + id) || clock() >= expiresAt) return deny();
    const response = new Response(content.body, {headers: {
      ...headers,
      'content-type': 'application/octet-stream',
      'content-disposition': 'attachment',
    }});
    served = true;
    return response;
  } finally {
    if (!served) await content.body?.cancel?.();
  }
}

export async function handle(request, env, clock = Date.now) {
  try {
    const {JM_FOB_RECORDS: records, JM_FOB_RELEASES: releases, JM_FOB_OWNER_KEY: owner,
      JM_FOB_SIGNING_KEY: signing} = env;
    if (!enabledFor(request, env) || !records || !releases || !env.JM_FOB_QUOTA ||
        records === releases || records === env.JM_OWNER_VAULT || releases === env.JM_OWNER_VAULT ||
        !isSecret(owner) || !isSecret(signing) || owner === signing ||
        owner === env.JM_OWNER_VAULT_KEY || signing === env.JM_OWNER_VAULT_KEY) {
      return reply('UNCONFIGURED', 503);
    }

    const path = new URL(request.url).pathname;
    const admin = /^\/api\/fob\/(issue|revoke)$/.exec(path);
    if (admin) {
      const configured = env.JM_FOB_ADMIN_MAX_BYTES ?? '65536';
      const limit = Number(configured);
      if (!/^\d+$/.test(String(configured)) || !Number.isSafeInteger(limit) || limit < 16384 || limit > 262144) {
        return reply('UNCONFIGURED', 503);
      }
      return await administer(request, env, admin[1], limit, clock);
    }
    const delivery = /^\/api\/fob\/release\/([a-z0-9-]{1,96})\/(preview|download|play)$/.exec(path);
    if (!delivery || request.method !== 'GET') return reply('NOT_FOUND', 404);
    return await deliver(request, env, 'release:' + delivery[1], delivery[2], clock);
  } catch {
    return reply('REQUEST_FAILED', 503);
  }
}

export const onRequest = ({request, env}) => handle(request, env);
