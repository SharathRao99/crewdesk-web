import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The browser tests run their own dev server beside the normal one, so they need their own build folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async headers() {
    return [
      {
        // The candidate form: the link is the credential, so keep it out of referrers, caches and search engines.
        source: "/s/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
