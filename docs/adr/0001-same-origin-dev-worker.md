# Finance DEV Worker and private Gateway candidate

Status: local candidate, not deployed. The Cloudflare Builds check identifies the Worker as `finance-harness-fe-dev`; its live configuration and public URL are not verified. This is DEV only.

The root `wrangler.toml` serves the `pnpm build:dev-acceptance` output and sends all requests through the Worker. API paths use the existing method and route allowlists, header filtering, body cap and timeout. The Worker forwards to `DEV_GATEWAY.fetch` only; there is no public-fetch fallback. The VPC Service ID placeholder must be replaced with the externally confirmed ID before any deployment.

`PUBLIC_ORIGIN` is the exact HTTPS workers.dev origin. API requests whose URL origin differs, or whose Origin header is present and differs, are rejected. The Worker uses the fixed logical URL `http://dev-gateway.internal:8080` only with the VPC Service binding. The registered VPC Service controls the actual host and port; its endpoint must reach the Gateway loopback HTTP listener on port 8080. Cloudflare encrypts Worker-to-Tunnel traffic, but the Tunnel-to-Gateway HTTP hop is plaintext. Verify this path, network isolation and binding in the actual account before deployment.

`workers_dev` is enabled and preview URLs disabled. Confirm the actual exact hostname and enforce rate limits for reference signup and login at the public workers.dev entry before sharing it. Signup exposes account existence through 409; decide and validate mitigation before public access. Rate limits, private Gateway reachability, trusted proxy hops, DNS and VPC Service configuration are not verified. The placeholder is intentionally not deployable.

Cloudflare references: [VPC Services](https://developers.cloudflare.com/workers-vpc/configuration/vpc-services/) and [Binding API](https://developers.cloudflare.com/workers-vpc/api/). Browser tests use a synthetic VPC binding; they do not establish real connectivity.
