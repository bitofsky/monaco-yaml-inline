import { describe, expect, it } from "vitest";
import { registerMonacoYaml } from "../src/index";

const createDisposable = () => ({ dispose: () => {} });

const createFakeLanguageService = () => ({
  configure: () => {},
  registerCustomSchemaProvider: () => {},
  doComplete: async () => ({ isIncomplete: false, items: [] }),
  doValidation: async () => [],
  doHover: async () => null,
  findDocumentSymbols: () => [],
  findDocumentSymbols2: () => [],
  findLinks: async () => [],
  resetSchema: () => true,
  doFormat: async () => [],
  doDefinition: () => [],
  doDocumentOnTypeFormatting: () => [],
  addSchema: () => {},
  deleteSchema: () => {},
  modifySchemaContent: () => {},
  deleteSchemaContent: () => {},
  deleteSchemasWhole: () => {},
  getFoldingRanges: () => [],
  getSelectionRanges: () => [],
  getCodeAction: () => [],
  getCodeLens: () => [],
  resolveCodeLens: (param: unknown) => param
});

const createFakeMonaco = () => {
  const languages: { id: string }[] = [];
  return {
    Uri: {
      parse: (value: string) => ({ toString: () => value }),
      joinPath: (base: { toString: () => string }, ...paths: string[]) => ({
        toString: () => [base.toString(), ...paths].join("/")
      })
    },
    languages: {
      getLanguages: () => languages,
      register: (language: { id: string }) => {
        languages.push(language);
      },
      setLanguageConfiguration: () => {},
      registerCompletionItemProvider: () => createDisposable(),
      registerHoverProvider: () => createDisposable(),
      registerDefinitionProvider: () => createDisposable(),
      registerDocumentSymbolProvider: () => createDisposable(),
      registerLinkProvider: () => createDisposable(),
      registerDocumentFormattingEditProvider: () => createDisposable(),
      registerOnTypeFormattingEditProvider: () => createDisposable(),
      registerCodeActionProvider: () => createDisposable(),
      registerFoldingRangeProvider: () => createDisposable(),
      registerSelectionRangeProvider: () => createDisposable()
    },
    editor: {
      getModels: () => [],
      onDidCreateModel: () => createDisposable(),
      onWillDisposeModel: () => createDisposable(),
      onDidChangeModelLanguage: () => createDisposable(),
      setModelMarkers: () => {}
    }
  };
};

describe("registerMonacoYaml", () => {
  it("returns a handle with dispose and update", async () => {
    const monaco = createFakeMonaco();
    const handle = registerMonacoYaml(monaco);
    expect(typeof handle.dispose).toBe("function");
    expect(typeof handle.update).toBe("function");
    await expect(handle.update({ validate: false })).resolves.toBeUndefined();
  });

  it("is idempotent per monaco instance", async () => {
    const monaco = createFakeMonaco();
    const first = registerMonacoYaml(monaco);
    const second = registerMonacoYaml(monaco);
    await expect(first.update({ hover: false })).resolves.toBeUndefined();
    await expect(second.update({ hover: true })).resolves.toBeUndefined();
  });

  it("dispose is safe to call multiple times", () => {
    const monaco = createFakeMonaco();
    const handle = registerMonacoYaml(monaco);
    expect(() => handle.dispose()).not.toThrow();
    expect(() => handle.dispose()).not.toThrow();
  });
});
