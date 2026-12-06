CP05 Pages integration staging only. Copy lib/fob and functions/api/fob into the existing repository root; ensure deployment stages both directories. Bind two distinct private R2 buckets JM_FOB_RECORDS and JM_FOB_RELEASES, distinct from owner vault, and reuse existing encrypted JM_OWNER_VAULT_KEY. Never expose release buckets publicly. Exclude /api/fob/ from service worker caching. No real product uploaded. Verify deployment routing, bucket identities, owner authentication, expiry and revocation before customer access. No payment integration. Existing source untouched.

CP06: bounded streaming request parsing, malformed JSON rejected. Separate physical R2 buckets still require account-side verification.

CP07: JM_FOB_ADMIN_MAX_BYTES defaults to 65536; allowed configuration 16384–262144 bytes. Invalid configuration fails closed. Applies to administrative JSON only.

CP08: staged fob-owner interface; no browser or live owner verification. Serve only on trusted HTTPS origin, exclude from service worker caching, review CSP before deployment.
