import { defineConfig } from "vite";
import dts from "vite-plugin-dts";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const pkg = JSON.parse(
  readFileSync(resolve(__dirname, "package.json"), "utf-8")
) as {
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};
const externalDeps = [...Object.keys(pkg.peerDependencies ?? {})];

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^vscode-json-languageservice\/lib\/umd/,
        replacement: resolve(
          __dirname,
          "node_modules/vscode-json-languageservice/lib/esm"
        )
      },
      { find: /^path$/, replacement: "path-browserify" },
      { find: /^url$/, replacement: "url" }
    ]
  },
  build: {
    lib: {
      entry: "src/index.ts",
      formats: ["es"],
      fileName: () => "index.js"
    },
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    commonjsOptions: {
      transformMixedEsModules: true,
      ignoreDynamicRequires: false,
      dynamicRequireTargets: [
        resolve(__dirname, "node_modules/ajv/dist/refs/*.json"),
        resolve(__dirname, "node_modules/ajv/dist/refs/json-schema-2019-09/*.json"),
        resolve(__dirname, "node_modules/ajv/dist/refs/json-schema-2020-12/*.json")
      ]
    },
    rollupOptions: {
      external: externalDeps
    }
  },
  plugins: [
    dts({
      entryRoot: "src",
      outDir: "dist"
    })
  ]
});
