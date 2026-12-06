# JM FOB production integration

Recovered CP08 source ZIP SHA-256:
`ae58e83634a6d8fa3c7dd335f47b7b705b9ff4b9b3f3d9b451e9986fd31b35b0`.
The four files at branch commit `b579f7a70170daecb4bf256e6b814894388ecf02`
matched the ZIP's integration directory byte for byte. The unchanged CP08
assertions and fixtures are under `tests/fob/archive/cp08`. Run all inherited
and production tests with `bash tests/fob/check.sh` on Node 24.

## Production bindings

The production origin is the existing `https://jmisjustme-estate.pages.dev`
Pages project. Use the existing sovereign deployment workflow and keep the
Owner Vault's binding and secret independently managed.

| Name | Value or type |
| --- | --- |
| `JM_FOB_ENABLED` | Absent or `false` by default. `true` opens the FOB routes. |
| `JM_FOB_ORIGIN` | Exact production HTTPS origin, with no trailing slash. |
| `JM_FOB_OWNER_KEY` | Independent 32-byte random secret encoded as lowercase hexadecimal. |
| `JM_FOB_SIGNING_KEY` | Different independent 32-byte random secret encoded as lowercase hexadecimal. |
| `JM_FOB_RECORDS` | Proposed `jm-fob-credentials` private Standard R2 bucket. |
| `JM_FOB_RELEASES` | Proposed `jm-fob-products` private Standard R2 bucket. |
| `JM_FOB_QUOTA` | `FobQuota` Durable Object on the private `jm-fob-quota` Worker. |
| `JM_FOB_ADMIN_MAX_BYTES` | Optional decimal integer from 16384 to 262144. Default 65536. |

Confirm the two bucket identities are distinct from each other and the Owner
Vault. Keep public development URLs and custom domains off on both buckets.
Keep the quota Worker off public routes. The quota Worker uses the Wrangler
configuration in `lib/fob/quota`. Set `JM_FOB_WINDOW_START` and
`JM_FOB_WINDOW_END` using exact UTC timestamps for each approved period, up
to 31 days. An ended or missing window stops FOB R2 traffic. The same ledger
must be retained across releases. Rotating the FOB signing secret invalidates
all outstanding signed credentials. The older CP08 token format was local-only
and does not authenticate to production.

## Usage bounds

The quota reserves the worst-case operations for each accepted request before
any R2 call. The configured window permits at most 64 issues, 128 revocations
and 2,000 delivery requests. The corresponding burst caps are 4, 16 and 16
requests per minute. The R2 maximum from FOB requests per window is 192 Class A
writes and 10,048 Class B reads. Failed requests after reservation consume that
reservation. Revocation has its own capacity. Delivered objects must be at most
16 MiB. The edge exposes no upload route. A credential's signed claims are
checked before quota or R2 access, and revocation is checked again before
streaming the product. A response already streaming can complete.

These FOB limits govern only requests made through the application. R2 billing
uses the account-wide allowance. Storage and requests from other resources,
direct bucket access, and the provider's metering rules sit outside the FOB
ledger. Keep the production flag disabled until the no-spend constraint can be
enforced across the relevant billable services. For live proof, seed one
synthetic object at `release:demo/download` and keep private creations out of
both proof buckets.
