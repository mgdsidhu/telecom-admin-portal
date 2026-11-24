import type { NextConfig } from "next"

const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8080"

const nextConfig: NextConfig = {
  // Next.js blocks dev-server assets for hosts other than localhost, which leaves
  // client pages stuck on their loading state when opened via 127.0.0.1.
  allowedDevOrigins: ["127.0.0.1"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ]
  },
}

export default nextConfig
