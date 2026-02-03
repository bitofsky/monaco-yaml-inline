import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const rootDir = normalize(join(fileURLToPath(import.meta.url), "..", ".."));
const distDir = join(rootDir, "e2e", "dist");

const contentTypes: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".map": "application/json",
  ".json": "application/json",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

function serveStatic(pathname: string): { body: Buffer; type: string } {
  const normalized = pathname === "/" ? "/monaco-app.html" : pathname;
  const safePath = normalize(normalized)
    .replace(/^\.+/, "")
    .replace(/^[/\\]+/, "");
  const filePath = normalized.startsWith("/node_modules/")
    ? join(rootDir, safePath)
    : join(distDir, safePath);
  const stats = statSync(filePath);
  if (!stats.isFile()) {
    throw new Error("Not a file");
  }
  const body = readFileSync(filePath);
  const type = contentTypes[extname(filePath)] ?? "application/octet-stream";
  return { body, type };
}

test.describe("yaml e2e", () => {
  test.beforeAll(() => {
    execSync("npm run build", { stdio: "inherit" });
    execSync("npm run build:e2e", { stdio: "inherit" });
  });

  test("yaml validation produces markers", async ({ page }) => {
    page.on("pageerror", (err) => {
      console.error("pageerror", err);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        console.error("console", msg.text());
      }
    });
    const server = createServer((req, res) => {
      try {
        const { body, type } = serveStatic(req.url || "/");
        res.writeHead(200, { "Content-Type": type });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end("Not found");
      }
    });

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    if (address == null || typeof address === "string") {
      throw new Error("Failed to acquire server port");
    }

    const baseUrl = `http://127.0.0.1:${address.port}`;
    await page.goto(`${baseUrl}/monaco-app.html`);

    await page.waitForFunction(() => {
      const api = (window as any).__yamlTest;
      const error = (window as any).__yamlInitError;
      return Boolean(error || api);
    });
    const initError = await page.evaluate(() => (window as any).__yamlInitError);
    if (initError) {
      throw new Error(initError);
    }
    await page.waitForFunction(() => {
      const api = (window as any).__yamlTest;
      return api && api.getMarkers().length > 0;
    });

    const markers = await page.evaluate(() => {
      const api = (window as any).__yamlTest;
      return api.getMarkers();
    });

    expect(markers.length).toBeGreaterThan(0);

    server.close();
  });

  test("yaml completion works", async ({ page }) => {
    const server = createServer((req, res) => {
      try {
        const { body, type } = serveStatic(req.url || "/");
        res.writeHead(200, { "Content-Type": type });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end("Not found");
      }
    });

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    if (address == null || typeof address === "string") {
      throw new Error("Failed to acquire server port");
    }

    const baseUrl = `http://127.0.0.1:${address.port}`;
    await page.goto(`${baseUrl}/monaco-app.html`);

    await page.waitForFunction(() => {
      const api = (window as any).__yamlTest;
      const error = (window as any).__yamlInitError;
      return Boolean(error || (api && api.editor && api.monaco));
    });
    const initError = await page.evaluate(() => (window as any).__yamlInitError);
    if (initError) {
      throw new Error(initError);
    }

    await page.evaluate(() => {
      const api = (window as any).__yamlTest;
      const editor = api.editor as any;
      const monaco = api.monaco as any;
      editor.focus();
      editor.setPosition({ lineNumber: 4, column: 3 });
      editor.trigger("test", "editor.action.triggerSuggest", {});
      monaco.editor.setTheme("vs");
    });

    await page.waitForSelector(".suggest-widget.visible", { timeout: 5000 });

    server.close();
  });

  test("yaml language services cover supported features", async ({ page }) => {
    const server = createServer((req, res) => {
      try {
        const { body, type } = serveStatic(req.url || "/");
        res.writeHead(200, { "Content-Type": type });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end("Not found");
      }
    });

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    if (address == null || typeof address === "string") {
      throw new Error("Failed to acquire server port");
    }

    const baseUrl = `http://127.0.0.1:${address.port}`;
    await page.goto(`${baseUrl}/monaco-app.html`);

    await page.waitForFunction(() => {
      const api = (window as any).__yamlTest;
      const error = (window as any).__yamlInitError;
      return Boolean(error || (api && api.getTestApi && api.getTestApi()));
    });
    const initError = await page.evaluate(() => (window as any).__yamlInitError);
    if (initError) {
      throw new Error(initError);
    }

    const results = await page.evaluate(async () => {
      const api = (window as any).__yamlTest;
      const editor = api.editor as any;
      const testApi = api.getTestApi();
      const model = editor.getModel();
      const insertPos = model.getPositionAt(model.getValue().indexOf("app:") + "app:".length);
      model.applyEdits([
        {
          range: {
            startLineNumber: insertPos.lineNumber,
            startColumn: insertPos.column,
            endLineNumber: insertPos.lineNumber,
            endColumn: insertPos.column
          },
          text: "\n  "
        }
      ]);
      const position = { lineNumber: insertPos.lineNumber + 1, column: 3 };
      const envLine =
        model
          .getValue()
          .split("\n")
          .findIndex((line: string) => line.includes("environment:")) + 1;
      const hoverPosition = { lineNumber: envLine, column: 5 };
      model.setValue(`${model.getValue()}\ncache:\n  `);
      const valueLineCount = model.getLineCount();
      const defaultPosition = { lineNumber: valueLineCount, column: 3 };
      const range = {
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: 10
      };

      const validation = await testApi.doValidation(model);
      const completion = await testApi.doComplete(model, position);
      const hover = await testApi.doHover(model, hoverPosition);
      const definition = await testApi.doDefinition(model, hoverPosition);
      const format = await testApi.doFormat(model);
      const onType = await testApi.doOnTypeFormat(model, position, "\n", {
        tabSize: 2,
        insertSpaces: true
      });
      const symbols = await testApi.findDocumentSymbols(model);
      const links = await testApi.findDocumentLinks(model);
      const codeActions = await testApi.doCodeActions(model, range, {
        markers: [],
        trigger: 1
      });
      const folding = await testApi.getFoldingRanges(model, { lineFoldingOnly: true });
      const selections = await testApi.getSelectionRanges(model, [position]);

      return {
        validationCount: validation?.length ?? 0,
        completionItems: completion?.items?.length ?? 0,
        hover,
        definition,
        formatCount: format?.length ?? 0,
        onTypeCount: onType?.length ?? 0,
        symbolsCount: symbols?.length ?? 0,
        linksCount: links?.length ?? 0,
        linksIsArray: Array.isArray(links),
        codeActionsCount: codeActions?.length ?? 0,
        foldingCount: folding?.length ?? 0,
        selectionCount: selections?.length ?? 0,
        schemaDefault:
          api.schema?.properties?.cache?.properties?.strategy?.default ?? null,
        missingDescriptions: (() => {
          const missing: string[] = [];
          const walk = (node: any, path: string) => {
            if (!node || typeof node !== "object") return;
            if (node.properties && typeof node.properties === "object") {
              for (const [key, value] of Object.entries(node.properties)) {
                if (!value || typeof value !== "object" || !("description" in value)) {
                  missing.push(path ? `${path}.${key}` : key);
                }
                walk(value, path ? `${path}.${key}` : key);
              }
            }
            if (node.items) {
              walk(node.items, `${path}[]`);
            }
          };
          walk(api.schema, "");
          return missing;
        })(),
        hoverText: (() => {
          const contents = hover?.contents;
          const list = Array.isArray(contents) ? contents : contents ? [contents] : [];
          return (
            list
              .map((content: any) =>
                typeof content === "string"
                  ? content
                  : typeof content?.value === "string"
                    ? content.value
                    : ""
              )
              .join("\n") ?? ""
          );
        })()
      };
    });

    expect(results.validationCount).toBeGreaterThan(0);
    expect(results.completionItems).toBeGreaterThan(0);
    expect(results.hover).not.toBeNull();
    expect(results.formatCount).toBeGreaterThan(0);
    expect(results.symbolsCount).toBeGreaterThan(0);
    expect(results.linksIsArray).toBe(true);
    expect(results.foldingCount).toBeGreaterThan(0);
    expect(results.selectionCount).toBeGreaterThan(0);
    expect(results.schemaDefault).toBe("memory");
    expect(results.hoverText).toContain("Deployment environment");
    expect(results.missingDescriptions).toEqual([]);
    expect(results.onTypeCount).toBeGreaterThanOrEqual(0);
    expect(results.codeActionsCount).toBeGreaterThanOrEqual(0);

    server.close();
  });
});
