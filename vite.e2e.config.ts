import { defineConfig } from "vite";
import { resolve } from "node:path";
import { cdnImportmap } from "./vite-plugin-cdn-importmap";

export default defineConfig({
  root: resolve(__dirname, "e2e"),
  resolve: {
    alias: [
      {
        find: /^vscode-json-languageservice\/lib\/umd/,
        replacement: resolve(
          __dirname,
          "node_modules/vscode-json-languageservice/lib/esm"
        )
      },
      { find: "path", replacement: "path-browserify" },
      { find: "url", replacement: "url" }
    ]
  },
  plugins: [
    cdnImportmap({
      packages: [
        "monaco-editor@0.52.0",
        "monaco-editor@0.52.0/",
      ]
    })
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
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
      input: {
        app: resolve(__dirname, "e2e", "monaco-app.html"),
        index: resolve(__dirname, "e2e", "index.html")
      }
    }
  },
  server: {
    sourcemapIgnoreList: () => true
  },
  optimizeDeps: {
    esbuildOptions: {
      sourcemap: false
    }
  }
});
