# Changelog

All notable changes to `stellar-ds` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.4.0] - 2026-12-31

### Changed

- **`aStar` behavior change:** it no longer throws on an inconsistent heuristic. An admissible one (never above the real remaining cost) still gives a shortest path, and an overestimate can now return a longer path instead of throwing. An inconsistent heuristic can take exponential time and O(V^2) extra space in the worst case. O((V + E) log V) time and O(V) space apply to consistent ones.
- `aStar` checks the goal's estimate before searching, so an invalid one still throws when the goal is unreachable. It computes the others only when the search reaches their vertex, and validates only traversed weights. Invalid weights and other estimates that the search never reaches no longer throw. A heuristic that modifies the graph now throws.
- `LRUCache` stores entries in array slots instead of linked-list nodes. Its API and behavior are unchanged. Freed slots are reused and the arrays keep their length until `clear()`.

### Fixed

- `aStar` no longer rejects valid heuristics over fractional costs because of floating-point rounding.
- `Deque` and `Queue` never shrink below a capacity hint, and `clear()` reallocates at that capacity.
- `ExpiringLRUCache.clear()` releases slot storage even when the cache is already empty.

### Documentation

- Corrected Big O claims for interval overlap queries, `Deque` and `Queue` construction and `clear()`, `ExpiringLRUCache.evict`, and `clear()` on `Graph`, `DisjointSet` and `IndexedBinaryHeap`.
- Explained how to use iterator helpers with `Iterator.from()`.

### Maintenance

- Publication stops before npm if the release notes contain no change bullets.

## [2.3.0] - 2026-12-25

### Added

- `TupleMap` (`stellar-ds/tuple-map`), a map keyed by several values together, with `prefixEntries` to list keys by their leading parts.
- `RankedMap` (`stellar-ds/ranked-map`), a map ordered by value with `rankOf`, `at`, `slice` and `countBefore`, for leaderboards.
- `SpatialIndex` (`stellar-ds/spatial-index`), a dynamic R-tree with `search` and `hasOverlap`, where items are moved and removed without their old box.
- Comparisons for `SpatialIndex` against `rbush`, and for `RankedMap` and `TupleMap` against hand-written native code.

### Changed

- The root entry's bundle budget rose. Existing subpaths are unchanged.
- Comparisons were remeasured on Bun 1.5.0. Memory is now measured as what dropping a structure frees, because the old method gave negative readings on Bun 1.5.0.

## [2.2.1] - 2026-12-25

No code changes.

### Changed

- The README lists `popMin` and `popMax`, and the `TreeSet` example shows `lower`, `higher`, `popMin` and `popMax`.
- GitHub release notes now come from this changelog.

## [2.2.0] - 2026-12-25

### Added

- `ExpiringLRUCache` (`stellar-ds/expiring-lru-cache`): an LRU cache with `ttl`, an injectable `now` clock, `maxWeight` with `weigh`, and `onEvict` with the reason a value left. `set(key, value, { ttl })` overrides the lifetime of one entry. Expiry is lazy, with no timers. It also has `getOrInsertComputed()` and `purgeExpired()`. `LRUCache` is unchanged.
- `IntervalMultiMap` (`stellar-ds/interval-multi-map`), which keeps every value at the same bounds.
- `IntervalTree.hasOverlap()` and an opt-in half-open `"[)"` bounds mode. Closed bounds remain the default.
- `findCycle`, `topologicalLayers` and `shortestPath` in `stellar-ds/graph`.
- `lower`, `higher`, `popMin` and `popMax` on `TreeMap` and `TreeSet`.
- Competitor benchmarks in `benchmarks/compare`, with their own lockfile.

### Changed

- Iterating an `LRUCache` is about twice as fast.
- `BinaryHeap` and `IndexedBinaryHeap` sifting is faster, up to twice as fast to pop and push with number keys. A comparator that throws still leaves the remaining items in the heap.
- `IntervalTree` inserts on Bun are about 8% slower than 2.1.0.
- Size budgets rose for the `graph` and root entries.

## [2.1.0] - 2026-12-24

### Added

- `PriorityQueue` (`stellar-ds/priority-queue`), a priority queue that serves equal priorities first in, first out.
- `TrieSet` (`stellar-ds/trie-set`), a string set with prefix queries.
- `SinglyLinkedList` (`stellar-ds/singly-linked-list`).
- `MultiSet.counts()` and `MultiSet.mostCommon(k)`.
- `require()` works for every subpath on Node.js 22.12+.

### Changed

- Faster `toArray()` on `MultiSet`, `MultiMap`, `OrderedMultiMap` and `LRUCache`.
- Faster `Queue` iteration, `SegmentTree` updates and queries, both heaps, `SortedArray.from` and `LFUCache` reads of a lone hot key.
- Faster `bfs`, `topologicalSort`, `dijkstra` and `aStar`.
- `TrieMap` uses less memory for dense key sets.
- Rewrote the README around choosing and using a structure.
- Source files ship in the package, so source maps and "go to definition" resolve.

### Fixed

- `LFUCache`, `IndexedBinaryHeap`, `DisjointSet` and `BiMap` return `+0` for a `-0` key, like native `Map`.
- A `FenwickTree.add()` overflow error now names `add()` instead of `set()`.

## [2.0.2] - 2026-12-14

### Fixed

- `FenwickTree` checks compensated node totals before committing updates. Replacing a value with itself no longer risks overflow.
- Reading or updating the newest `LRUCache` entry and setting an identical `IndexedBinaryHeap` priority no longer invalidate iterators.
- Corrected benchmark, memory, complexity and runtime claims, graph example links and the documentation site's custom 404 page.

### Changed

- Added native collection recipes and reproducible Node and Bun comparisons for heaps, prefix matching, interval queries, caches and fixed windows.
- CI checks the packed README, license, runtime imports, declarations and examples with TypeScript 5.9 and 7.
- Updated Oxlint and isolated documentation dependencies, including Astro, Starlight and fonts. Runtime dependencies remain empty.

## [2.0.1] - 2026-12-13

### Added

- Added a reusable deterministic benchmark harness (`benchmarks/lib/`), a 30-trial rotated Queue crossover suite comparing `Queue` against `Array.shift()` and a slot-clearing `ArrayHeadPointer` baseline, and a separate explicit-GC memory retention profiler (`benchmarks/queue-memory.mjs`).
- Added private structural invariant verification (`scripts/check-invariants.mjs`) covering `TreeMap`, `IntervalTree`, `SkipList`, `RadixTree`, and `Deque`, plus `STELLAR_SEED` replay support and minimized regression fixtures (`test/regressions.test.ts`).
- Added a weekly pinned Node/Bun benchmark workflow (`.github/workflows/benchmarks.yml`) and post-release npm artifact verification (`--tarball` and `--published` consumer modes wired into `publish.yml`).

### Changed

- Synced all 25 iterable structures and secondary iterators into `test/contract.test.ts` and expanded `test/differential.test.ts` with reference models for `Queue`, `BinaryHeap`, `RingBuffer`, `SortedArray`, `SkipList`, `OrderedMultiMap`, and `RadixTree`.
- Updated the Benchmarks, Choosing a Structure, and Engineering & Testing docs guides with reproducible Queue crossover numbers, memory retention results, and the 9 `v2.0.0` structures in the Decision Guide.

## [2.0.0] - 2026-12-11

### Breaking changes

- Mixed primitive keys now sort by type (number, bigint, string). Supply a custom comparator for a different order.
- Numeric graph edges reject explicit `undefined` in TypeScript. Omit the weight to request the default of `1`.
- Fenwick trees reject nonfinite intermediate sums with `RangeError` rather than propagating overflow.

### Added

- Added BiMap, MultiMap, MultiSet, OrderedMultiMap, SortedArray, SkipList, IntervalTree, RadixTree and CountMinSketch with subpath exports and runnable examples.
- Added connected components, strong components, cycle detection, A* and Kruskal minimum spanning trees to `stellar-ds/graph`.
- Added standalone consumer type and snippet checks, internal link checks, bundled gzip budgets and Red-Black invariant checks. Corrected cache and range benchmark workloads.
- Added page-specific API descriptions, social previews, crawler guidance and automated checks for canonical URLs, metadata and sitemap coverage.

### Changed

- LRU eviction now uses a linked list and one node per entry. DFS keeps one iterator per active vertex.
- Bloom filters use coprime strides and a 32-bit minimum for automatic sizing. False positives can differ.

### Fixed

- Heap snapshots respect custom `undefined` priority. Fenwick nodes use compensated sums to reduce cancellation.
- Fixed accessible names for the wordmark and search shortcut, and removed the duplicate 404 route.
- Corrected deployment ordering, path reconstruction, API links and complexity guidance.

## [1.0.1] - 2026-12-09

### Changed

- Enabled and validated automated npm publishing via GitHub Actions OIDC Trusted Publishing with Sigstore SLSA provenance.

## [1.0.0] - 2026-12-09

### Added

- `stellar-ds/compare`: `Comparable`, `Comparator<T>`, `defaultCompare`, `reverseCompare`.
- `stellar-ds/stack`: `Stack<T>` LIFO collection with fail-fast iteration.
- `stellar-ds/deque`: `Deque<T>` power-of-2 circular ring buffer with O(1) amortized operations at both ends, `at()`, and hysteresis shrinking.
- `stellar-ds/queue`: `Queue<T>` FIFO facade composed over `Deque<T>`.
- `stellar-ds/linked-list`: `DoublyLinkedList<T>` with owner-tracked `ListNode<T>` handles for O(1) splice and move operations.
- `stellar-ds/heap`: `BinaryHeap<T>` with Floyd O(n) heapify, `min`/`max`/`from` factories, `replace`, `toSortedArray`, and `drain`.
- `stellar-ds/lru-cache`: `LRUCache<K, V>` single `Map`-backed O(1) least-recently-used cache with `peek`, `evict`, and fail-fast iteration.
- `stellar-ds/disjoint-set`: `DisjointSet<T>` (Union-Find) with iterative path compression, union by size, `componentCount`, `componentSize`, and `components`.
- `stellar-ds/ring-buffer`: `RingBuffer<T>` fixed-capacity circular buffer that overwrites the oldest element on overflow with zero post-construction resizing.
- `stellar-ds/bit-set`: `BitSet` backed by `Uint32Array` with O(1) bit queries, popcount-tracked `size`, and word-level set operations (`union`, `intersection`, `difference`, `symmetricDifference`, `equals`).
- `stellar-ds/trie`: `TrieMap<V>` prefix tree with O(m) lookup/update/delete, automatic branch pruning, `prefixKeys`/`prefixEntries`, and `longestPrefixOf`.
- `stellar-ds/indexed-heap`: `IndexedBinaryHeap<K, V>` indexed priority queue with O(log n) in-place reprioritization (`set`) and arbitrary deletion (`delete`).
- `stellar-ds/graph`: `Graph<V, E>` directed/undirected weighted graph plus standalone `bfs`, `dfs`, `topologicalSort`, and `dijkstra`.
- `stellar-ds/tree-map` & `stellar-ds/tree-set`: Red-Black self-balancing `TreeMap<K, V>` and composed `TreeSet<T>` with O(log n) `min`, `max`, `floor`, `ceil`, and O(log n + k) `range`.
- `stellar-ds/bloom-filter`: `BloomFilter` probabilistic membership filter composed over `BitSet` with `BloomFilter.optimal(expectedItems, falsePositiveRate)`.
- `stellar-ds/fenwick-tree`: `FenwickTree` (Binary Indexed Tree) with O(n) `from` construction and O(log n) `add`, `set`, `prefixSum`, and `rangeSum`.
- `stellar-ds/segment-tree`: `SegmentTree<T>` generic iterative monoid segment tree with `sum`, `min`, and `max` factories.
- `stellar-ds/lfu-cache`: `LFUCache<K, V>` O(1) least-frequently-used cache composed over `DoublyLinkedList` frequency buckets.
- Root barrel export (`stellar-ds`) with `"sideEffects": false` for tree-shaking.

### Changed

- Unified boundary validation in `src/internal/validation.ts` with a strict `TypeError` (wrong type) vs `RangeError` (invalid numeric value or state) split and clear empty-structure index errors.
- Extended `Comparable` to `number | string | bigint` and gave `defaultCompare` a total order on `NaN` (sorting `NaN` after all non-`NaN` numbers while preserving `-0 === +0`).
- Rewrote `LFUCache` to worst-case O(1) across `get`, `set`, `delete`, `evict`, and `clear` using a `DoublyLinkedList` of ascending frequency buckets.
- Refined fail-fast `#version` semantics to structural-only mutations (value replacements on `TreeMap`, `TrieMap`, `LFUCache`, `Graph` edges, `DisjointSet.union`, and fixed-length `FenwickTree`/`SegmentTree` updates no longer invalidate iterators).
- Tightened `Graph.addEdge()` and `dijkstra()` TypeScript signatures so weights and `getWeight` are required for non-numeric edge types; updated `GraphOptions` for `exactOptionalPropertyTypes` and marked `ListNode`'s constructor `private`.
- Removed `[Symbol.iterator]()` and `toArray()` from `BloomFilter` so internal bit indices are not exposed as elements, and standardized `drain()` return types to `IterableIterator`.
- Targeted Node 26 (Active LTS) via `.node-version`, set `engines.node` to `>=22`, added a Node 22/24/26 CI smoke-test matrix, and enabled `bunfig.toml` test coverage gates (`100%` functions, `98%` lines).

### Fixed

- Fixed `dijkstra()` to validate edge weights before skipping already-settled vertices so negative edges and cycles pointing at settled nodes throw `RangeError`.
- Fixed eager version-snapshot and post-yield fail-fast iteration across all iterable structures (catching pre-`.next()`, current-node deletion, `clear()`, and final-element mutations) plus eager argument validation in `TrieMap.prefixEntries()`/`prefixKeys()` and fail-fast checks in `bfs()`/`dfs()`.
- Fixed `FenwickTree.set()` floating-point precision drift on large-to-small overwrites and added finite-number validation in `add`, `set`, and `from`.
- Fixed `SegmentTree.min()`/`max()` to use `Math.min`/`Math.max` for consistent `NaN` propagation, packed index `0` in backing storage, and enforced `MAX_COLLECTION_CAPACITY`.
- Fixed `TreeMap.from()`/`TreeSet.from()` to reject `null` comparators with `TypeError`, hardened `nextPowerOfTwo()` against overflow, and fixed `BitSet` popcount with `Math.imul`.
