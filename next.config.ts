import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    // Pin the project root to this folder. Without it, Next.js sees the
    // package.json in the home folder and treats the whole home directory
    // as the project, which can make it miss file changes.
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
