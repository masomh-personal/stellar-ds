---
name: release
description: Prepares a stellar-ds release by choosing the SemVer bump, updating package.json and CHANGELOG.md, running audit, check, publint, and docs-site build, and preparing the release branch and PR. Use when the user asks to cut, prepare, or ship a release, bump the version, or publish to npm.
---

# Release Workflow

## Workflow

1. **Scope the release.**
    - `git fetch origin main`, then `git log origin/main..HEAD --oneline` and `git status`.
    - Read the current version with `git show origin/main:package.json`.
2. **Choose the SemVer bump:**
    - Pre-1.0 (`0.x.y`): patch for fixes/docs/tooling, minor for new structures or breaking API changes, `1.0.0` only once the API has settled through real-world use.
3. **Update files.**
    - Set `version` in `package.json`.
    - Update `CHANGELOG.md` with `## [x.y.z] - YYYY-MM-DD` and grouped `### Added`, `### Changed`, `### Fixed`, `### Security` sections.
4. **Verify.** Run all checks and stop on any failure:
    - `env bun audit`
    - `env bun run check`
    - `npx --yes publint`
    - `env bun run --cwd docs-site build`
5. **Branch & PR.** Use the `pr-description` skill for the PR title and body.
6. **Stop for explicit approval** before `git commit`, `git push`, `gh pr create`, tagging, or npm publishing. Never include attribution trailers.

## Publishing to npm (only when explicitly requested)

- Confirm the GitHub repo is **public** (required for npm OIDC trusted publishing with `--provenance`).
- Pushing tag `vX.Y.Z` triggers `.github/workflows/publish.yml` to run `npm publish --provenance --access public`.
- Create the matching GitHub Release with notes drawn from `CHANGELOG.md`.
