import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The browser tests run their own dev server beside the normal one, so they need their own build folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async redirects() {
    // Hiring moved under /hiring: keep bookmarks and old links working.
    return ["candidates", "roles", "jobs", "templates"].flatMap((section) => [
      { source: `/${section}`, destination: `/hiring/${section}`, permanent: false },
      { source: `/${section}/:path*`, destination: `/hiring/${section}/:path*`, permanent: false },
    ]);
  },
  async headers() {
    return [
      {
        // The service worker must never be served from a cache, or updates would not reach users.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
      {
        // The candidate form: the link is the credential, so keep it out of referrers, caches and search engines (the proxy sets the same for /s and /join).
        source: "/s/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      {
        // The employee setup link: same reasoning.
        source: "/join/:path*",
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
