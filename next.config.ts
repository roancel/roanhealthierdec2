import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["figma-squircle"],
  devIndicators: false,
  async redirects() {
    return [{ source: "/d1", destination: "/landing", permanent: true }];
  },
  async rewrites() {
    return [{ source: "/landing", destination: "/index.html" }];
  },
};

export default nextConfig;
