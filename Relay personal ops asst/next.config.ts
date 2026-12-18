import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets `NEXT_DIST_DIR=.next-build next build` run alongside a dev server.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // Native and Node-only packages must not be bundled by webpack.
  serverExternalPackages: ["better-sqlite3", "@anthropic-ai/claude-agent-sdk", "@modelcontextprotocol/sdk"],
};

export default nextConfig;
