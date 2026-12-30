import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";

const isDocker = process.env.DOCKER_BUILD === "true";
const backendUrl = (process.env.API_INTERNAL_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  agentRules: false,
  devIndicators: false,
  logging: { incomingRequests: { ignore: [/\/api\/auth\/google\/callback/] } },
  // Guest tools return the processed file directly; allow the backend's 300s job window.
  experimental: { agentUpgrade: false, proxyTimeout: 330_000, proxyClientMaxBodySize: "102mb" },
  ...(isDocker ? { output: "standalone" } : {}),
  async headers() {
    const dev = process.env.NODE_ENV === "development";
    const https = process.env.SECURITY_HEADERS_HTTPS === "true";
    return [
      { source: "/:path*", headers: securityHeaders(dev, https) },
      { source: "/api/:path*", headers: securityHeaders(dev, https, true) },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
