import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(root, "dist");
const alias = [
  { find: "@token-counter/core/format", replacement: path.resolve(root, "../packages/core/src/format.ts") },
  { find: "@token-counter/core/quota", replacement: path.resolve(root, "../packages/core/src/quota.ts") },
  { find: "@token-counter/core/money", replacement: path.resolve(root, "../packages/core/src/money.ts") },
  { find: "@token-counter/core/pricing", replacement: path.resolve(root, "../packages/core/src/pricing.ts") },
  { find: "@token-counter/core/ai", replacement: path.resolve(root, "../packages/core/src/ai.ts") },
  { find: "@token-counter/core/usage", replacement: path.resolve(root, "../packages/core/src/usage.ts") },
  { find: "@token-counter/core/context", replacement: path.resolve(root, "../packages/core/src/context.ts") },
  { find: "@token-counter/core/rating", replacement: path.resolve(root, "../packages/core/src/rating.ts") },
  { find: "@token-counter/core", replacement: path.resolve(root, "../packages/core/src/index.ts") },
];

await build({
  configFile: false,
  root,
  resolve: { alias },
  publicDir: false,
  build: {
    emptyOutDir: true,
    outDir,
    rollupOptions: {
      input: path.join(root, "src/content/content.ts"),
      output: {
        format: "iife",
        name: "TokenCounterContent",
        entryFileNames: "content.js",
        inlineDynamicImports: true,
        extend: true,
      },
    },
  },
});

await build({
  configFile: false,
  root,
  resolve: { alias },
  publicDir: false,
  build: {
    emptyOutDir: false,
    outDir,
    rollupOptions: {
      input: path.join(root, "src/background.ts"),
      output: {
        format: "es",
        entryFileNames: "background.js",
        inlineDynamicImports: true,
      },
    },
  },
});

await build({
  configFile: false,
  root,
  resolve: { alias },
  publicDir: false,
  build: {
    emptyOutDir: false,
    outDir,
    rollupOptions: {
      input: path.join(root, "src/sync.ts"),
      output: {
        format: "iife",
        name: "TokenCounterSync",
        entryFileNames: "sync.js",
        inlineDynamicImports: true,
        extend: true,
      },
    },
  },
});

await build({
  configFile: false,
  root,
  base: "./",
  publicDir: path.join(root, "public"),
  resolve: { alias },
  build: {
    emptyOutDir: false,
    outDir,
    rollupOptions: {
      input: path.join(root, "popup.html"),
    },
  },
});

await build({
  configFile: false,
  root,
  resolve: { alias },
  publicDir: false,
  build: {
    emptyOutDir: false,
    outDir,
    rollupOptions: {
      input: path.join(root, "src/selection-overlay.ts"),
      output: {
        format: "iife",
        name: "TokenCounterSelectionOverlay",
        entryFileNames: "selection-overlay.js",
        inlineDynamicImports: true,
        extend: true,
      },
    },
  },
});

await build({
  configFile: false,
  root,
  resolve: { alias },
  publicDir: false,
  build: {
    emptyOutDir: false,
    outDir,
    rollupOptions: {
      input: path.join(root, "src/floating/floating.ts"),
      output: {
        format: "iife",
        name: "TokenCounterFloating",
        entryFileNames: "floating.js",
        inlineDynamicImports: true,
        extend: true,
      },
    },
  },
});

console.log("extension built");
