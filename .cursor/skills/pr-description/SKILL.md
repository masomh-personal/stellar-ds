---
name: pr-description
description: Generates a copy-paste PR title and description for the current branch against origin/main in conventional-commit style. Use when the user asks for a PR title, PR description, PR body, or to open a pull request.
---

# PR Title and Description

## Steps

1. Run `git fetch origin main`.
2. Compare the current branch with `main`:
    - `git log origin/main..HEAD --oneline`
    - `git diff origin/main...HEAD --stat`
3. If the PR targets a release to `main`, confirm `package.json` and `CHANGELOG.md` are aligned.

## Output format

Produce exactly this, nothing before or after:

````markdown
## PR Title

```
<type: short imperative summary>
```

## PR Description

```markdown
## Summary

<2-4 sentences of prose: the problem, what changed at a high level, and why.>

## Changes

### <Features | Bug Fixes | Refactoring | Documentation | Chores>

- <scope>: <what changed and why, self-contained in one line>

## Notes

<Optional caveats, follow-up work, or tradeoffs. Omit the section if empty.>
```
````

## Rules

- Conventional-commit title (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- Summary is prose, not bullets.
- Never include AI/Cursor attribution trailers or references.
- Only run `gh pr create` after explicit approval.
