import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The end-to-end tests build into their own folder so they never clobber a normal build.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
};

export default nextConfig;
