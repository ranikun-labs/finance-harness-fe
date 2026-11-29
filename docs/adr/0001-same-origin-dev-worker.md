# Finance DEV Worker and private Gateway candidate

Status: local candidate, not deployed. The Cloudflare Builds check identifies the Worker as `finance-harness-fe-dev`; its live configuration and public URL are not verified. This is DEV only.

The root `wrangler.toml` serves the `pnpm build:dev-acceptance` output and sends all requests through the Worker. API paths use the existing method and route allowlists, header filtering, body cap and timeout. The Worker forwards to `DEV_GATEWAY.fetch` only; there is no public-fetch fallback. Cloudflare Builds supplies `DEV_GATEWAY_SERVICE_ID` as a protected variable. The deploy wrapper validates it and writes an ignored, root-adjacent temporary Wrangler config, then removes that file. The tracked placeholder remains unchanged.

`PUBLIC_ORIGIN` is the exact HTTPS workers.dev origin. API requests whose URL origin differs, or whose Origin header is present and differs, are rejected. The Worker uses the fixed logical URL `http://dev-gateway.internal:8080` only with the VPC Service binding. The registered VPC Service controls the actual host and port; its endpoint must reach the Gateway loopback HTTP listener on port 8080. Cloudflare encrypts Worker-to-Tunnel traffic, but the Tunnel-to-Gateway HTTP hop is plaintext. Verify this path, network isolation and binding in the actual account before deployment.

`workers_dev` is enabled and preview URLs disabled. Confirm the actual exact hostname and enforce rate limits for reference signup and login at the public workers.dev entry before sharing it. Signup exposes account existence through 409; decide and validate mitigation before public access. Rate limits, private Gateway reachability, trusted proxy hops, DNS and VPC Service configuration are not verified. The placeholder is intentionally not deployable.

Cloudflare references: [VPC Services](https://developers.cloudflare.com/workers-vpc/configuration/vpc-services/) and [Binding API](https://developers.cloudflare.com/workers-vpc/api/). Browser tests use a synthetic VPC binding; they do not establish real connectivity.

## Cloudflare Builds inputs

- Worker: `finance-harness-fe-dev`; exact browser origin: `https://finance-harness-fe-dev.ranikunlabs.workers.dev`. Configure `PUBLIC_ORIGIN` to that exact origin.
- Build command: `pnpm build:dev-acceptance`. Deploy command: `node scripts/deploy-dev-worker.mjs`. The latter requires `DEV_GATEWAY_SERVICE_ID` as a protected Builds variable and `npx` access to pinned `wrangler@4.169.0` (Node 22.12.0 or newer; this repository requires Node 22.22.0 or newer and below 23). No secret or ID belongs in repository configuration.
- Deploy runs only when Cloudflare Workers Builds supplies `WORKERS_CI=1` and `WORKERS_CI_BRANCH=dev`; other branches fail closed. The generated config is mode 0600, ignored by Git, and deleted after success, failure, or handled termination. On POSIX the wrapper forwards interruption to the Wrangler process group; Windows forwards it to the direct child only. Forced process termination can leave a file; remove `.wrangler.dev.generated-*.toml` before reusing a runner. The wrapper redacts the ID case-insensitively from captured Wrangler output and removes its private Wrangler debug log directory; cleanup failures cause a failed run.
- Local generation-only validation: `DEV_GATEWAY_SERVICE_ID=<synthetic-uuid> node scripts/deploy-dev-worker.mjs --check`. It does not contact Cloudflare.
- Confirm the VPC Service points to Gateway `127.0.0.1:8080` through its approved Tunnel, set and verify PUBLIC_ORIGIN, disable preview URLs, and establish an effective rate limit on the workers.dev signup and login paths before sharing the URL. Actual Builds settings, binding, and rate limiting remain unverified.
