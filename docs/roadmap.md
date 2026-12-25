# `stellar-ds` Roadmap (`2.0.0+`)

Prioritized backlog of candidate data structures and graph algorithms for future releases. Every addition follows the core library contract (zero runtime dependencies, pure ESM subpath export, TypeScript 7 strict + `isolatedDeclarations`, full fail-fast semantics where applicable, deterministic differential tests, and per-subpath gzip size budgets).

## Implemented in 2.2.0

- `ExpiringLRUCache`: expiry, weight limits, `onEvict`, `getOrInsertComputed` and `purgeExpired`.
- IntervalMultiMap, half-open bounds and `hasOverlap`.
- `findCycle`, `topologicalLayers` and `shortestPath`.
- `TreeMap` and `TreeSet` `lower`, `higher`, `popMin` and `popMax`.
- Competitor benchmarks in `benchmarks/compare`.

## Planned for 2.3.0

- `SpatialIndex` (dynamic R-tree), `RankedMap` (leaderboard ranks) and `TupleMap`. `RankedMap` is expected to cover the `OrderStatisticTree` candidate below.

## Implemented in 2.1.0

- PriorityQueue, TrieSet and SinglyLinkedList.
- `MultiSet.counts()` and `MultiSet.mostCommon(k)`.

## Implemented in 2.0.0

- BiMap, MultiMap, MultiSet and OrderedMultiMap.
- SortedArray, SkipList, RadixTree and CountMinSketch.
- IntervalTree with AVL balancing, subtree maximum ends and O(n) worst-case overlap searches.
- Connected components, strong components, cycle detection, A* and Kruskal minimum spanning trees.

## Demand-Driven Candidates

Specialized structures to evaluate and build only when concrete user demand or recurring use cases appear:

- [ ] **`MinMaxHeap<T>` (`stellar-ds/min-max-heap`)**: Double-ended priority queue supporting O(1) `peekMin` / `peekMax` and O(log n) `popMin` / `popMax` in a single backing array.
- [ ] **`OrderStatisticTree<K, V>`**: Subtree-size-augmented Red-Black tree supporting O(log n) `select(rank)` and `rankOf(key)` queries.
- [ ] **`ConsistentHashRing<T>` (`stellar-ds/hash-ring`)**: Virtual-node consistent hashing ring built over `TreeMap` for distributed shard/cache routing.

## Explicit Non-Goals (YAGNI)

- **Drop-in wrappers for native `Array`, `Map`, or `Set`:** Native V8/JSC implementations are already optimal for standard dynamic arrays and hash tables.
- **Persistent / immutable data structures (HAMT, RRB-trees):** Different memory model and API ergonomics; better served by dedicated immutable libraries.
- **CommonJS (`require`) output or legacy ES5 targets:** `stellar-ds` remains pure ESM targeting modern Node.js LTS, Bun, Deno, and browsers.
- **Full graph visualization or layout frameworks:** Keep `stellar-ds/graph` small, composable, and focused on core traversal, ordering, and pathfinding algorithms.
