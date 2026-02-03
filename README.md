# monaco-yaml-inline

[![npm version](https://img.shields.io/npm/v/monaco-yaml-inline?logo=npm&color=cb0000)](https://www.npmjs.com/package/monaco-yaml-inline)
[![npm downloads](https://img.shields.io/npm/dm/monaco-yaml-inline?logo=npm&color=cb0000)](https://www.npmjs.com/package/monaco-yaml-inline)
[![license](https://img.shields.io/npm/l/monaco-yaml-inline)](LICENSE)
[![typescript](https://img.shields.io/badge/typescript-5.9.3-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![release](https://img.shields.io/github/actions/workflow/status/bitofsky/monaco-yaml-inline/release.yml?label=release)](https://github.com/bitofsky/monaco-yaml-inline/actions/workflows/release.yml)

`monaco-yaml-inline` is a **non‑worker** alternative to [monaco-yaml](https://github.com/remcohaszing/monaco-yaml).
It respects and follows the monaco-yaml API surface and behavior, but runs the YAML language
service **inline on the main thread** instead of using a Web Worker.

<img src="docs/sample.png" width="600"/>

This project is intentionally aligned with monaco-yaml’s design and API.
If you can use Web Workers, monaco-yaml is still the recommended and more performant choice.

## Why this exists

Some environments can’t (or don’t want to) use Web Workers:
- embedded editors (inside native apps or constrained iframes)
- custom bundlers without worker support
- SSR + hydration setups where worker URLs are hard to manage

This project provides the same YAML features while keeping integration **simple and universal**.

## Trade‑offs

**Pros**
- Works in any Monaco Editor environment without worker setup
- Easy to integrate with custom bundlers or CDN usage

**Cons**
- No Web Worker → YAML analysis runs on the main thread
- Large YAML files can cause noticeable UI slowdowns

## Features

- YAML validation (schema-based)
- Completion
- Hover
- Definitions
- Document formatting
- On-type formatting
- Code actions
- Document symbols, links, folding, selection ranges

## Install

```bash
npm install monaco-yaml-inline
```

`monaco-editor` is a peer dependency. `yaml-language-server` is bundled internally.

## Usage (CDN)

```ts
import { init } from "https://esm.sh/modern-monaco";
const { configureMonacoYaml } = await import(
  "https://esm.sh/monaco-yaml-inline?bundle&target=es2020"
);

const monaco = await init();

configureMonacoYaml(monaco, {
  schemas: [
    {
      uri: "inmemory://schema.yaml",
      fileMatch: ["**/*.yaml", "**/*.yml"],
      schema: {
        type: "object",
        properties: {
          name: { type: "string" }
        }
      }
    }
  ]
});
```

## API

### `configureMonacoYaml(monaco, options)`

Registers YAML language features on a Monaco instance. Returns a handle:

- `dispose()` – removes providers and markers
- `update(options)` – updates settings and revalidates

### Options

- `completion`, `hover`, `validate`, `format`
- `customTags`, `schemas`, `enableSchemaRequest`
- `yamlVersion`, `isKubernetes`
- `schemaRequestService`

## License

MIT
