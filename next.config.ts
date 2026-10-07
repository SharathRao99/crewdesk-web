import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The browser tests run their own dev server beside the normal one, so they need their own build folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
