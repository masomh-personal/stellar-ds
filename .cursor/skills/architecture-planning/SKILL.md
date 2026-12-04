---
name: architecture-planning
description: Plans new data structures, API changes, and refactors for stellar-ds by weighing goals, complexity, and tradeoffs before coding. Use when the user asks to design a new structure (e.g., LRUCache, Graph, TreeMap, TrieMap) or change the library contract.
---

# Architecture Planning

Read `docs/spec.md` and `.cursor/rules/library-contract.mdc` before proposing any API or architectural change.

## Workflow

1. **Frame it.** State goals, time/space complexity targets, constraints, and non-goals:
    - Zero runtime dependencies (`"dependencies": {}`).
    - Pure ESM with `"sideEffects": false` and dedicated subpath export.
    - TypeScript 7 `strict`, `isolatedDeclarations`, `erasableSyntaxOnly`, `verbatimModuleSyntax`.
    - Shared surface (`size`, `isEmpty`, `clear()`, `[Symbol.iterator]()`, `toArray()`), actionable errors, fail-fast iteration.
2. **Options.** Present 2–3 viable designs (backing data structure, handle/API shape, memory vs. speed tradeoffs).
3. **Recommend one** simplest correct design, citing exact file paths (`src/`, `src/internal/`, `test/`, `benchmarks/`).
4. **Update spec & docs.** Call out changes needed in `docs/spec.md`, `package.json` `exports`, `scripts/smoke-node.mjs`, `scripts/check-size.mjs`, and `docs-site/`.
