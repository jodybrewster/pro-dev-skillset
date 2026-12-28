# ESM, CommonJS and packaging

Behaviour as documented on 2026-12-28; the rules for `require()` of ES modules changed across Node versions, so check the documentation for the version in `engines`.

## How Node decides the format

- `.mjs` is ESM and `.cjs` is CommonJS, always.
- `.js` follows the closest `package.json` `type` field: `"module"` means ESM, `"commonjs"` or absent means CommonJS.
- Set `type` explicitly in every package so tools and humans agree.
- ESM requires file extensions on relative imports and has no `__dirname`; use `import.meta.dirname` and `import.meta.filename` on versions that provide them, or `fileURLToPath(import.meta.url)`.
- Top-level `await` exists only in ESM.
- `require()` of an ES module works only when the module is fully synchronous (no top-level await) and Node's loader permits it for the version in use; otherwise code uses dynamic `import()`, which returns a promise.

## Choosing for a new package

- An application or a service: ESM, `"type": "module"`, unless a key dependency still breaks.
- A library with consumers you control: ESM only is simplest.
- A library with unknown consumers: ESM first and dual publish only when a consumer demands CommonJS and `require()` of ESM is not available to them.
- A CLI: ESM with a `bin` entry and a shebang in the file.

## package.json exports

`exports` replaces `main` and defines the public entry points; anything not listed cannot be imported from outside.

```json
{
  "name": "@larkspur/pricing",
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "default": "./dist/index.js"
    },
    "./package.json": "./package.json"
  },
  "files": ["dist"],
  "engines": { "node": ">=20" }
}
```

- Put `types` first in each condition block; conditions match in order.
- List every subpath consumers use; deep imports into `dist` break when `exports` is added, so announce that as a breaking change.
- Keep `main` and `types` only as fallbacks for old tooling if consumers need them.
- A `files` list or `.npmignore` keeps source, tests and secrets out of the published tarball; check with `npm pack --dry-run`.

## Dual packages

Publishing both formats risks the dual package hazard: an application loads the ESM and CommonJS builds of the same package and gets two copies with separate state, so `instanceof` and singletons break.
Mitigations: keep state out of the package, or make the CommonJS file a thin wrapper that loads the single ESM implementation, or ship one format.
Test a dual package by installing the packed tarball into an ESM project and a CommonJS project and calling the same function from both.

## moduleResolution

- `nodenext` models Node: honours `exports`, `type` and extension rules.
  Use it for anything Node runs without a bundler.
  TypeScript then needs `.js` extensions in relative imports even in `.ts` source, because it resolves the emitted name.
- `bundler` models a bundler: extensionless relative imports allowed.
  Use it only when a bundler produces the final artifact.
  A library compiled with `bundler` resolution may emit imports Node rejects.
- `node16` is the older name for the Node 16 era rules; prefer `nodenext`.
- Run the compiled output with plain `node` in CI at least once; the type check alone does not prove it loads.

## Common errors

| Error | Usual cause |
| --- | --- |
| `ERR_REQUIRE_ESM` | CommonJS code requiring a package that is ESM only on a Node version that cannot load it. |
| `ERR_MODULE_NOT_FOUND` on a relative import | Missing `.js` extension under ESM. |
| `ERR_PACKAGE_PATH_NOT_EXPORTED` | Importing a subpath not listed in `exports`. |
| `exports is not defined in ES module scope` | CommonJS output in a package with `"type": "module"`. |
| `default is not a function` | Interop between `export default` and `module.exports`; check what the other side exports. |
| Types resolve but the runtime fails | `types` condition present with no matching runtime file. |

## Build tools

- `tsc` alone is enough for a Node service with `nodenext`.
- A bundler suits browser output, a single-file deploy or a serverless target; set the platform and mark native modules external.
- Type-stripping runtimes run `.ts` directly with limits on syntax such as enums and namespaces; check the runtime's documentation and use `verbatimModuleSyntax`.
