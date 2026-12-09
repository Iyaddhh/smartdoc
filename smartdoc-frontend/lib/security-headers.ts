/** Baseline CSP preserves static rendering and document previews. See spec/security.md. */
export function securityHeaders(development: boolean, https: boolean, api = false) {
  const directives = api ? ["frame-ancestors 'self'", "object-src 'none'", "base-uri 'self'"] : [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com", "img-src 'self' blob: data:",
    `connect-src 'self'${development ? " ws: wss:" : ""}`,
    "frame-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ];
  return [
    { key: "Content-Security-Policy", value: directives.join("; ") },
    { key: "X-Frame-Options", value: api ? "SAMEORIGIN" : "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ...(!development && https ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
  ];
}
