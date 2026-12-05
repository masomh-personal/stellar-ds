# `stellar-ds` Roadmap (`0.2.0+`)

Prioritized backlog of candidate data structures and graph algorithms for future releases. Every addition follows the core library contract (zero runtime dependencies, pure ESM subpath export, TypeScript 7 strict + `isolatedDeclarations`, full fail-fast semantics where applicable, deterministic differential tests, and per-subpath gzip size budgets).

## Tier 1: Everyday & Algorithmic Gaps

High-value structures that complement the `0.1.0` catalog without overlapping native `Array`, `Map`, or `Set`:

- [ ] **`BiMap<K, V>` (`stellar-ds/bi-map`)**: Bidirectional one-to-one map with O(1) forward (`get`) and reverse (`getKey`) lookups, enforcing unique keys and unique values on insert.
- [ ] **`MultiMap<K, V>` (`stellar-ds/multi-map`)**: One-to-many map associating each key with a collection of values, with automatic empty-bucket cleanup and flat entry iteration.
- [ ] **`IntervalTree<T>` (`stellar-ds/interval-tree`)**: Augmented Red-Black tree for O(log n + k) overlapping range and stabbing queries (scheduling, timeline collisions, genomic or time-window overlaps).
- [ ] **Additional Graph Algorithms (`stellar-ds/graph`)**: Tree-shakeable standalone exports for `aStar` (heuristic shortest path), `stronglyConnectedComponents` (iterative Tarjan/Kosaraju), and `minimumSpanningTree` (Kruskal composed over `DisjointSet`).

## Tier 2: Demand-Driven Candidates

Specialized structures to evaluate and build only when concrete user demand or recurring use cases appear:

- [ ] **`MinMaxHeap<T>` (`stellar-ds/min-max-heap`)**: Double-ended priority queue supporting O(1) `peekMin` / `peekMax` and O(log n) `popMin` / `popMax` in a single backing array.
- [ ] **`RadixTree<V>` (`stellar-ds/radix-tree`)**: Path-compressed trie (Patricia trie) reducing node allocations and pointer hops for long shared-prefix keys such as URLs and file paths.
- [ ] **`OrderStatisticTree<K, V>`**: Subtree-size-augmented Red-Black tree supporting O(log n) `select(rank)` and `rankOf(key)` queries.
- [ ] **`ConsistentHashRing<T>` (`stellar-ds/hash-ring`)**: Virtual-node consistent hashing ring built over `TreeMap` for distributed shard/cache routing.
- [ ] **`CountMinSketch` (`stellar-ds/count-min-sketch`)**: Sub-linear probabilistic frequency estimator for streaming heavy-hitter workloads.

## Explicit Non-Goals (YAGNI)

- **Drop-in wrappers for native `Array`, `Map`, or `Set`:** Native V8/JSC implementations are already optimal for standard dynamic arrays and hash tables.
- **Persistent / immutable data structures (HAMT, RRB-trees):** Different memory model and API ergonomics; better served by dedicated immutable libraries.
- **CommonJS (`require`) output or legacy ES5 targets:** `stellar-ds` remains pure ESM targeting modern Node.js LTS, Bun, Deno, and browsers.
- **Full graph visualization or layout frameworks:** Keep `stellar-ds/graph` small, composable, and focused on core traversal, ordering, and pathfinding algorithms.
