import {enabledFor} from '../../lib/fob/edge.js';

export async function onRequest({request, env, next}) {
  const headers = {
    'cache-control': 'private, no-store',
    'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'sha256-jgRWJf+9E894q5nGEjl3avCFdwAn7F2GHIpKktgMl6Y='; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
    'x-robots-tag': 'noindex, nofollow',
  };
  if (!enabledFor(request, env)) return new Response('FOB is disabled', {status: 503, headers});

  const response = new Response(await next());
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}
