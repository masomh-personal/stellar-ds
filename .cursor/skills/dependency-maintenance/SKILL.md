---
name: dependency-maintenance
description: Runs routine dependency maintenance for stellar-ds (root devDependencies and isolated docs-site/) with Bun, covering outdated packages, security advisories, and lockfiles. Use when the user asks to update, refresh, or audit dependencies.
---

# Dependency Maintenance

Root `package.json` has **zero runtime dependencies** (`"dependencies": {}`) and minimal `devDependencies` (`typescript`, `oxlint`, `oxfmt`, `@types/bun`). All documentation tooling lives separately in `docs-site/package.json`.

## Workflow

1. **Survey both packages:**
    - Root: `env bun outdated` and `env bun audit`
    - Docs site: `env bun outdated --cwd docs-site` and `env bun audit --cwd docs-site`
2. **Minor and patch updates:** update with `env bun update` (root) and `env bun update --cwd docs-site` (docs).
3. **Major updates:** handle one package at a time:
    - Keep root on TypeScript 7 (`strict`, `isolatedDeclarations`, `erasableSyntaxOnly`).
    - Keep `docs-site/` on the `typescript` range supported by `typedoc` (`npm view typedoc peerDependencies`) so TypeDoc continues generating API docs cleanly.
4. **Verify:**
    - `env bun install --frozen-lockfile`
    - `env bun run check`
    - `npx --yes publint`
    - `env bun run --cwd docs-site build`
5. **Record** notable updates in `CHANGELOG.md` and stop for explicit approval before committing or pushing.
