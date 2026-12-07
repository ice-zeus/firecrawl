// PULSE-MOD-BEGIN PULSE-020 2026-12-07 — Pulse: absolute links keep the path prefix the Pulse edge mounts Firecrawl under.
// The Pulse edge serves this API under a path prefix (`/firecrawl`), removes
// it before forwarding and names it in `X-Forwarded-Prefix`. Only one plain
// lower-case segment is accepted, so a forged or malformed value can never
// inject a host, a query, a second path segment or a traversal into a link.
// The character set is the edge's own for `firecrawl_prefix` (apps/proxy routes.go, validPrefix).
// Unlike X-Forwarded-Proto/-Host, the header is read without `trust proxy`: a client that reaches Firecrawl
// directly can only change the path of the links in its own response, never their host.
const FORWARDED_PREFIX = /^\/[a-z0-9_-]+$/;

// Structural, so an Express request (whose `get` is overloaded) and a plain test object both fit. A request
// object without `get` (upstream's controller tests build such mocks) has no prefix, exactly as upstream.
type HeaderReader = { get?(name: string): string | string[] | undefined };
type OriginRequest = HeaderReader & { protocol: string; host: string };

/** The forwarded path prefix, or "" when the header is absent or invalid. */
export function pulseForwardedPrefix(req: HeaderReader): string {
  const value =
    typeof req.get === "function" ? req.get("x-forwarded-prefix") : undefined;
  return typeof value === "string" && FORWARDED_PREFIX.test(value)
    ? value
    : "";
}

/**
 * The public base of this API as the client addressed it: protocol, host and
 * the forwarded prefix. Without the header it is `${protocol}://${host}`,
 * exactly as before.
 */
export function pulsePublicOrigin(req: OriginRequest): string {
  return `${req.protocol}://${req.host}${pulseForwardedPrefix(req)}`;
}
// PULSE-MOD-END PULSE-020
