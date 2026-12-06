import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import {onRequest as route} from '../../functions/api/fob/[[path]].js';
import {onRequest as ownerPage} from '../../functions/fob-owner/_middleware.js';
import {handle} from '../../lib/fob/edge.js';
import quotaWorker, {FobQuota} from '../../lib/fob/quota/worker.js';

const origin = 'https://example.test';
const owner = 'ab'.repeat(32);
const signing = 'cd'.repeat(32);
const grant = {resource: 'release:demo', action: 'download'};
const path = 'release/demo/download';

class Bucket {
  calls = [];
  objects = new Map();

  async head(key) {
    this.calls.push(['head', key]);
    const value = this.objects.get(key);
    return value ? {size: value.length} : null;
  }

  async get(key) {
    this.calls.push(['get', key]);
    const value = this.objects.get(key);
    return value ? {json: async () => JSON.parse(value), body: value, size: value.length} : null;
  }

  async put(key, value, options) {
    this.calls.push(['put', key]);
    if (options?.onlyIf?.etagDoesNotMatch === '*' && this.objects.has(key)) return null;
    this.objects.set(key, value);
    return {};
  }
}

function quotaFixture(start = Date.now() - 1000, end = start + 86400000) {
  const env = {
    JM_FOB_WINDOW_START: new Date(start).toISOString(),
    JM_FOB_WINDOW_END: new Date(end).toISOString(),
  };
  const database = new DatabaseSync(':memory:');
  const storage = {
    sql: {exec(query, ...args) { return database.prepare(query).all(...args); }},
    transactionSync(callback) {
      database.exec('BEGIN');
      try {
        const result = callback();
        database.exec('COMMIT');
        return result;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const object = new FobQuota({storage}, env);
  const fetch = (url, options) => object.fetch(new Request(url, options));
  const reserve = (kind, operations) => fetch('https://quota.internal/reserve', {
    method: 'POST',
    body: JSON.stringify({kind, operations}),
  });
  return {reserve, env, database, namespace: {idFromName: name => name, get: () => ({fetch})}};
}

function fixture() {
  const records = new Bucket();
  const releases = new Bucket();
  releases.objects.set('release:demo/download', 'synthetic product');
  const quota = quotaFixture();
  const env = {
    JM_FOB_ENABLED: 'true', JM_FOB_ORIGIN: origin, JM_FOB_OWNER_KEY: owner,
    JM_FOB_SIGNING_KEY: signing, JM_FOB_QUOTA: quota.namespace,
    JM_FOB_RECORDS: records, JM_FOB_RELEASES: releases, JM_OWNER_VAULT: new Bucket(),
    JM_OWNER_VAULT_KEY: 'ee'.repeat(32),
  };
  const request = (endpoint, {body, headers, host = origin} = {}) => new Request(host + '/api/fob/' + endpoint, {
    method: body === undefined ? 'GET' : 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
    headers,
  });
  const call = (endpoint, options, now = 100) => handle(request(endpoint, options), env, () => now);
  const issue = (grants = [grant], ttl = 1000) => call('issue', {
    body: {grants, ttl},
    headers: {'x-jm-owner-key': owner},
  });
  return {call, request, issue, env, records, releases};
}

const bearer = token => ({headers: {authorization: 'Bearer ' + token}});

test('Pages adapter fails closed without the production origin and quota', async () => {
  const {env, request, records, releases} = fixture();
  const real = request(path);
  for (const candidate of [{}, {...env, JM_FOB_ENABLED: 'false'}, {...env, JM_FOB_QUOTA: null},
    {...env, JM_FOB_RECORDS: env.JM_OWNER_VAULT}, {...env, JM_FOB_OWNER_KEY: env.JM_OWNER_VAULT_KEY},
    {...env, JM_FOB_SIGNING_KEY: owner}]) {
    assert.equal((await route({request: real, env: candidate})).status, 503);
  }
  assert.equal((await route({request: request(path, {host: 'https://preview.example.test'}), env})).status, 503);
  assert.deepEqual([...records.calls, ...releases.calls], []);
});

test('only the FOB owner can issue and revoke, and cross-origin admin is denied before R2', async () => {
  const {call, env, records, releases} = fixture();
  const body = {grants: [grant], ttl: 1000};
  for (const key of [undefined, env.JM_OWNER_VAULT_KEY, signing]) {
    const headers = key ? {'x-jm-owner-key': key} : {};
    assert.equal((await call('issue', {body, headers})).status, 401);
    assert.equal((await call('revoke', {body: {id: '1'.repeat(64)}, headers})).status, 401);
  }
  assert.equal((await call('issue', {body, headers: {'x-jm-owner-key': owner, origin: 'https://elsewhere.test'}})).status, 403);
  assert.deepEqual([...records.calls, ...releases.calls, ...env.JM_OWNER_VAULT.calls], []);
});

test('signed credentials authorize only their grant and reject expiry before quota or R2', async () => {
  const {call, issue, env, records, releases} = fixture();
  const issued = await issue();
  assert.equal(issued.status, 201);
  assert.match(issued.headers.get('cache-control'), /no-store/);
  const {id, token, expiresAt} = await issued.json();
  assert.match(id, /^[a-f0-9]{64}$/);
  assert.equal(expiresAt, 1100);
  assert.equal(JSON.stringify([...records.objects]).includes(token), false);
  const served = await call(path, bearer(token));
  assert.equal(served.status, 200);
  assert.equal(await served.text(), 'synthetic product');
  assert.equal(served.headers.get('content-disposition'), 'attachment');
  assert.equal(served.headers.get('x-content-type-options'), 'nosniff');

  const io = records.calls.length + releases.calls.length;
  env.JM_FOB_QUOTA = {idFromName() { assert.fail('invalid credentials must never reserve quota'); }};
  assert.equal((await call(path)).status, 403);
  assert.equal((await call(path, bearer('jm_fob_' + '1'.repeat(64)))).status, 403);
  assert.equal((await call('release/demo/play', bearer(token))).status, 403);
  assert.equal((await call(path, bearer(token), expiresAt)).status, 403);
  assert.equal((await call(path, bearer(token), 99)).status, 403);
  const [prefix, claims, signature] = token.split('.');
  assert.equal((await call(path, bearer([prefix, claims, 'A'.repeat(signature.length)].join('.')))).status, 403);
  assert.equal(records.calls.length + releases.calls.length, io);
});

test('maximum valid grant set produces a usable token', async () => {
  const {call, issue, releases} = fixture();
  const grants = Array.from({length: 32}, (_, index) => ({
    resource: 'release:' + String(index).padStart(96, 'a'), action: 'download',
  }));
  for (const {resource} of grants) releases.objects.set(resource + '/download', 'synthetic product');
  const result = await issue(grants);
  assert.equal(result.status, 201);
  const {token} = await result.json();
  assert.equal((await call(grants[31].resource.replace(':', '/') + '/download', bearer(token))).status, 200);
});

test('revocation stops new releases and is checked again before delivery', async () => {
  const {call, issue, records, releases} = fixture();
  const {token, id} = await (await issue()).json();
  const fetchProduct = releases.get.bind(releases);
  releases.get = async key => {
    const object = await fetchProduct(key);
    const revoked = await call('revoke', {headers: {'x-jm-owner-key': owner}, body: {id}});
    assert.equal(revoked.status, 200);
    return object;
  };
  assert.equal((await call(path, bearer(token))).status, 403);
  assert.equal((await call(path, bearer(token))).status, 403);
  assert.equal(releases.calls.filter(([operation]) => operation === 'get').length, 1);
  assert.equal(records.objects.get('revoked/' + id), '1');
});

test('quota is persisted and serializes simultaneous requests, including independent revocation capacity', async () => {
  const {reserve, database, env} = quotaFixture();
  const statuses = await Promise.all(Array.from({length: 24}, () => reserve('deliver', 4)));
  assert.equal(statuses.filter(result => result.status === 204).length, 16);
  assert.equal(statuses.filter(result => result.status === 429).length, 8);
  assert.equal((await reserve('deliver', 3)).status, 400);
  assert.equal((await reserve('revoke', 1)).status, 204);

  const {value} = database.prepare('SELECT value FROM ledger WHERE id = 1').get();
  const ledger = JSON.parse(value);
  ledger.counts.deliver = {total: 2000, minute: 0, burst: 0};
  database.prepare('UPDATE ledger SET value = ? WHERE id = 1').run(JSON.stringify(ledger));
  assert.equal((await reserve('deliver', 4)).status, 429);
  env.JM_FOB_WINDOW_START = new Date(ledger.from - 1).toISOString();
  assert.equal((await reserve('revoke', 1)).status, 503);
  env.JM_FOB_WINDOW_END = new Date(ledger.from - 1).toISOString();
  assert.equal((await reserve('revoke', 1)).status, 503);
  assert.equal(quotaWorker.fetch().status, 404);
});

test('a refused or unavailable quota blocks R2 for issuance, delivery and revocation', async () => {
  const {call, env, issue, records, releases} = fixture();
  const {token, id} = await (await issue()).json();
  const calls = records.calls.length + releases.calls.length;
  for (const status of [429, 503]) {
    env.JM_FOB_QUOTA = {idFromName: name => name, get: () => ({fetch: async () => new Response(null, {status})})};
    assert.equal((await call(path, bearer(token))).status, status);
    assert.equal((await issue()).status, status);
    assert.equal((await call('revoke', {body: {id}, headers: {'x-jm-owner-key': owner}})).status, status);
  }
  assert.equal(records.calls.length + releases.calls.length, calls);
});

test('owner interface headers bind the recovered page to its production origin without caching', async () => {
  const {env} = fixture();
  const page = await readFile(new URL('../../fob-owner/index.html', import.meta.url), 'utf8');
  const cssHash = createHash('sha256').update(/<style>(.*?)<\/style>/.exec(page)[1]).digest('base64');
  const next = async () => new Response(page);
  const result = await ownerPage({request: new Request(origin + '/fob-owner/'), env, next});
  assert.equal(result.status, 200);
  assert.match(result.headers.get('cache-control'), /no-store/);
  assert.ok(result.headers.get('content-security-policy').includes("'sha256-" + cssHash + "'"));
  const disabled = await ownerPage({request: new Request(origin + '/fob-owner/'), env: {}, next});
  assert.equal(disabled.status, 503);
});
