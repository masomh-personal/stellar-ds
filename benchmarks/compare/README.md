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
- Memory is what dropping the structures frees, measured after one warm-up cycle. Measuring growth came out negative on Bun 1.5.0.
- Exact structures must match a reference result before timing. `quick-lru` is approximate, so every hit is checked for the right value instead.
- Libraries that cannot express a case are left out of it: `mnemonist` has no lifetimes, `tiny-lru` and `mnemonist LRUCache` turn keys into strings, so neither runs with object keys.
- `ttl` cases use a lifetime long enough that nothing expires. They measure the cost of checking.
- `rbush` keeps your objects and finds one by its current box, so a move removes it, edits it and inserts it again. `SpatialIndex` takes ids and copies boxes. Memory counts one record per item for both.
- `RankedMap` and `TupleMap` have no comparable package here. They are measured against the native code you would otherwise write: a sorted array with a score map, joined string keys and nested `Map`s.
- `lru-cache` caches the clock with a timer by default. `lru-cache (exact clock)` turns that off.
