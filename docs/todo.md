# Todo

Lightweight solo-dev task tracker for `stellar-ds`.

## Priorities

- `P0` — Blocker / urgent
- `P1` — High (current milestone / next up)
- `P2` — Medium (soon, not blocking)
- `P3` — Low / backlog

## Active

- [ ] [P2] Rerun the comparison benchmarks, since the published `LRUCache` time and memory figures describe 2.3.0 (added 2026-12-31)
- [ ] [P2] Give every structure's docs page "Use It When" and "Skip It When" guidance with real examples, as TupleMap, RankedMap and SpatialIndex have (added 2026-12-25)
- [ ] [P2] Decide A* precision policy for near-tied fractional paths. With `s = 3 * 2 ** -55`, costs `[1, s, s]` and estimates `[0, 2*s, s, 0]` can lose to a direct edge costing `1 + Number.EPSILON` (added 2026-12-14)

## Waiting / Blocked

- [ ] [P2] Recheck docs-only advisories when SVGO and css-select support css-what 8.1+ and TypeDoc supports minimatch 11.0.8+ (added 2026-12-14)

## Completed

<!-- Move finished items here with `(done YYYY-MM-DD)`. Prune items older than 30 days. -->

- [x] [P1] Prepare `stellar-ds@2.4.0`: `aStar` fix, slot-based `LRUCache`, `Deque` capacity hints and complexity corrections (done 2026-12-31)
- [x] [P1] Fix `aStar` rejecting valid heuristics, move `LRUCache` to array slots, keep `Deque` capacity hints and correct Big O claims (done 2026-12-31)
- [x] [P2] Reject empty and link-only GitHub release notes before npm publication (done 2026-12-25)
- [x] [P1] Prepare `stellar-ds@2.3.0`: TupleMap, RankedMap, SpatialIndex and Bun 1.5.0 everywhere (done 2026-12-25)
- [x] [P3] Pin CI, publishing and benchmarks to the Bun version in `package.json` (done 2026-12-25)
- [x] [P1] Prepare `stellar-ds@2.1.0`: audit fixes, hot path speedups, style cleanup, PriorityQueue, TrieSet, SinglyLinkedList and MultiSet ranking methods (done 2026-12-24)
- [x] [P2] Increase npm propagation wait window in `verify-published` to 6 minutes with `--prefer-online` (done 2026-12-14)
- [x] [P3] Upgrade GitHub Actions (`checkout`, `setup-node`, `upload-artifact`) to Node 24-native `v7` releases (done 2026-12-14)
- [x] [P1] Release `stellar-ds@2.0.2` and verify npm latest, README, integrity, provenance, consumer installation, workflows and production docs (done 2026-12-14)
- [x] [P1] Reject overflowing compensated Fenwick updates atomically and preserve identical replacements (done 2026-12-14)
- [x] [P2] Preserve iterators on LRU and indexed heap no-ops (done 2026-12-14)
- [x] [P2] Build and document Node and Bun crossover benchmarks for both heaps, TrieMap, RadixTree, IntervalTree, LRUCache, LFUCache and RingBuffer (done 2026-12-14)
- [x] [P2] Add cookbook decisions and examples comparing native arrays, maps and sets with library structures (done 2026-12-14)
- [x] [P1] Sync v2.0.0 structures into DecisionList in `choosing-a-structure.mdx` (done 2026-12-13)
- [x] [P1] Publish `stellar-ds@1.0.0` to npmjs.org and configure GitHub Actions Trusted Publishing (`masomh-personal/stellar-ds`, `publish.yml`) (done 2026-12-09)
