import type { NextConfig } from "next";

const apiUrl = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL;

if (!apiUrl) {
  throw new Error("API_INTERNAL_URL or NEXT_PUBLIC_API_URL must be configured.");
}

const nextConfig: NextConfig = {
  output: "standalone",

  cacheComponents: true,
  partialPrefetching: true,

  // Compile the shared workspace package with Next.js.
  transpilePackages: ["@task-manager/shared"],

  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
