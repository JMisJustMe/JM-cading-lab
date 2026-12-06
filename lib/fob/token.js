import {admit} from './fob.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const hex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const decode = value => Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), ch => ch.charCodeAt(0));
export const isSecret = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const signingKey = secret => crypto.subtle.importKey('raw',
  Uint8Array.from(secret.match(/../g), byte => parseInt(byte, 16)),
  {name: 'HMAC', hash: 'SHA-256'}, false, ['sign', 'verify']);
const authMessage = encoder.encode('JM FOB owner authentication v1');

export async function ownerAuthenticated(candidate, secret) {
  if (!isSecret(candidate)) return false;
  const signature = await crypto.subtle.sign('HMAC', await signingKey(candidate), authMessage);
  return crypto.subtle.verify('HMAC', await signingKey(secret), signature, authMessage);
}

export function tokenId(token) {
  return crypto.subtle.digest('SHA-256', encoder.encode(token)).then(hex);
}

export async function issueToken(record, secret) {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)));
  const claims = {...record, nonce, grants: record.grants.map(({resource, action}) => [resource, action])};
  const payload = base64url(encoder.encode(JSON.stringify(claims)));
  const message = 'jm_fob_v1.' + payload;
  const signature = await crypto.subtle.sign('HMAC', await signingKey(secret), encoder.encode(message));
  return message + '.' + base64url(signature);
}

export async function authorizedToken(header, secret, resource, action, now) {
  if (!header || header.length > 6000) return null;
  const match = /^Bearer (jm_fob_v1\.([A-Za-z0-9_-]{1,5900}))\.([A-Za-z0-9_-]{43})$/.exec(header);
  if (!match) return null;
  const [, message, payload, encodedSignature] = match;
  const signature = decode(encodedSignature);
  if (base64url(signature) !== encodedSignature) return null;
  if (!await crypto.subtle.verify('HMAC', await signingKey(secret), signature, encoder.encode(message))) return null;
  const record = JSON.parse(decoder.decode(decode(payload)));
  record.grants = record.grants.map(([resource, action]) => ({resource, action}));
  if (!admit(record, resource, action, now)) return null;
  return {id: await tokenId(header.slice(7)), expiresAt: record.expiresAt};
}
