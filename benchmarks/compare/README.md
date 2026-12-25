# Competitor benchmarks

An isolated package with exact versions and its own lockfile. Nothing here is a dependency of `stellar-ds` or part of the published tarball.

```bash
# From the repository root
bun install && bun run build

cd benchmarks/compare
bun install --frozen-lockfile
node run.mjs      # writes results/node.json
bun run.mjs       # writes results/bun.json
bun bundle.mjs    # writes results/bundle.json
node report.mjs   # writes the docs page from those files and notes.md
```

A full run takes a while. `node run.mjs --quick --only lru,heap` is enough to check a change.

## Fairness rules

- Each process loads one library and runs one case. Order rotates between rounds.
- Exact structures must match a reference result before timing. `quick-lru` is approximate, so every hit is checked for the right value instead.
- Libraries that cannot express a case are left out of it: `mnemonist` has no lifetimes, `tiny-lru` and `mnemonist LRUCache` turn keys into strings, so neither runs with object keys.
- `ttl` cases use a lifetime long enough that nothing expires. They measure the cost of checking.
- `lru-cache` caches the clock with a timer by default. `lru-cache (exact clock)` turns that off.

The checked-in results were measured on the 2.2.0 source before it was committed, so their `commit` field names the 2.1.0 base.
