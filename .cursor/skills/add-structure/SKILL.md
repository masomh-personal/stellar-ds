---
name: add-structure
description: Checklist for adding a new data structure to stellar-ds (0.2.0+ roadmap such as LRUCache, Graph, TreeMap, TrieMap) while keeping exports, tests, smoke checks, size budgets, and docs in sync. Use when the user asks to add or scaffold a new data structure.
---

# Add a New Data Structure

Read `docs/spec.md` and `.cursor/rules/library-contract.mdc` before writing code.

## Checklist

1. **Spec first:** Add the public API signature, complexity guarantees, error messages, and iteration semantics to `docs/spec.md`.
2. **Implement (`src/<name>.ts`):**
    - ES6 `class` with `#private` fields and monomorphic initialization.
    - Required constructor dependencies + convenience static factories (`from`, etc.).
    - Shared surface: `size`, `isEmpty`, `clear(): this`, `[Symbol.iterator](): IterableIterator<T>`, `toArray(): T[]`.
    - Fail-fast `#version` concurrent-modification check.
    - Actionable `TypeError` / `RangeError` messages; `undefined` on empty reads.
    - Complete TSDoc (`@param`, `@returns`, `@throws`, Big-O complexity, `@example`) compatible with `isolatedDeclarations: true`.
3. **Wire exports:**
    - Re-export from `src/index.ts` (values and `type` exports with `.js` extensions).
    - Add `./<name>` subpath entry (`types` before `import`) to `package.json` `"exports"`.
4. **Tests (`test/<name>.test.ts`):**
    - Use global `describe`, `test`, `expect` (no `bun:test` import).
    - Organize into `Basics`, `Edge Cases` (empty reads, `undefined` element, invalid args, fail-fast iteration), and deterministic `Stress Tests`.
    - Follow the `expected` / `result` / `expect(result)` assertion hierarchy.
5. **Verification wiring:**
    - Add subpath assertions to `scripts/smoke-node.mjs`.
    - Add a gzipped byte budget entry to `scripts/check-size.mjs`.
6. **Docs & Changelog:**
    - Update `README.md`, `CHANGELOG.md`, and `docs-site/src/content/docs/guides/choosing-a-structure.md`.
7. **Run full checks:**
    - `env bun run format`
    - `env bun run check`
    - `npx --yes publint`
    - `env bun run --cwd docs-site build`
