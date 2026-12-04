import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  // The neural TTS phonemizer (emscripten) has a Node-only branch that requires these;
  // the browser bundle never runs it, so resolve them to an empty module.
  turbopack: {
    resolveAlias: {
      fs: { browser: "./src/lib/empty-module.ts" },
      path: { browser: "./src/lib/empty-module.ts" },
      crypto: { browser: "./src/lib/empty-module.ts" },
    },
  },
  webpack: (config, { isServer, webpack }) => {
    if (!isServer) {
      // pptxgenjs has a Node-only branch that imports "node:fs"/"node:https"; map them to the empty fallbacks.
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(/^node:(fs|https)$/, (resource: { request: string }) => {
          resource.request = resource.request.replace(/^node:/, "");
        }),
      );
      config.resolve.fallback = { ...config.resolve.fallback, fs: false, path: false, crypto: false, https: false };
    }
    return config;
  },
};

export default withSerwist(nextConfig);
