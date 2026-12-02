# ADR 0002: Edge rate limits for Finance reference signup and login

Status: accepted for the DEV same-origin Worker. Not yet verified in the deployed Cloudflare account.

## Context

ADR 0001 exposes the DEV frontend on a public workers.dev origin. Two of its routes are public
and credential-bearing: `POST /api/v1/auth/finance-reference/signup` and `.../login`. ADR 0001
requires an effective rate limit on both before the URL is shared. Signup also answers 409 for an
existing account, so unlimited signup lets a caller enumerate accounts.

## Decision

`worker/src/dev-edge.ts` counts each limited path at the edge, before any Gateway call, using
two Cloudflare Rate Limiting bindings declared in `wrangler.toml`:

| Path | Binding | Namespace ID | Limit |
| --- | --- | --- | --- |
| signup | `SIGNUP_RATE_LIMITER` | `2001` | 6 requests per 60 s |
| login | `LOGIN_RATE_LIMITER` | `2002` | 10 requests per 60 s |

- Client identity is `cf-connecting-ip`, the address Cloudflare verified. A client-sent
  `X-Forwarded-For` is never used.
- IPv4 is keyed by its dotted form. IPv4-mapped IPv6 is keyed as its IPv4 address. Other IPv6 is
  keyed by its /64 prefix, because one subscriber commonly controls a whole /64.
- The key is `<client identity>|<path>`. Each path also has its own binding, so signup and login
  budgets never share a counter.
- The count runs after the method check. A rejected method does not spend budget.
- Failure modes, all before the Gateway is called:
  - Missing binding for the path: JSON 500 `The DEV edge is not configured.`
  - Missing or unparseable `cf-connecting-ip`, or a limiter exception: JSON 503
    `The rate limiter is unavailable.`
  - Budget exceeded: JSON 429 `Too many requests.` with `Retry-After: 60`.
- Other Finance routes are not limited by this change.

## Consequences

- Limits are per Cloudflare edge client, not per account. Many users behind one NAT or one IPv6
  /64 share a budget. The 6 and 10 values are a starting point, not a measured threshold.
- Signup still returns 409 for an existing account. The limit slows enumeration but does not
  remove the signal. Removing the signal needs a Gateway contract change, which is out of scope.
- Rate limiting in Cloudflare is eventually consistent per location. A determined attacker
  spreading requests across many addresses is not stopped by this layer.
- Fail-closed means a binding misconfiguration makes sign-in unavailable on DEV rather than
  unlimited. Deploys must confirm the bindings exist in the account.

## Verification

- Unit tests in `worker/src/dev-edge.test.ts` cover per-path bindings, 429 with `Retry-After`,
  missing-binding 500, limiter-error 503, missing or invalid client address 503, the /64 and
  IPv4-mapped key rules, and a check that `wrangler.toml` declares 6/60 s and 10/60 s.
- Not verified: the namespace IDs `2001` and `2002` exist in the Cloudflare account, and the
  limits take effect on the deployed workers.dev origin. Confirm both before sharing the URL.
