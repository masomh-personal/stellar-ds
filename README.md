<p align="center">
  <a href="https://stellar-ds.hamadeh.dev">
    <img src="https://stellar-ds.hamadeh.dev/favicon.svg" alt="stellar-ds logo" width="64" height="64" />
  </a>
</p>

<h1 align="center">stellar-ds</h1>

<p align="center">
  <strong>Zero-dependency, pure-ESM, TypeScript-native data structures &amp; algorithms with documented time and space costs.</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/stellar-ds"><img src="https://img.shields.io/npm/v/stellar-ds?color=8ecae6&label=npm" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/stellar-ds?activeTab=dependencies"><img src="https://img.shields.io/badge/dependencies-0-95d5b2" alt="zero dependencies" /></a>
  <a href="https://stellar-ds.hamadeh.dev/guides/design-contract/"><img src="https://img.shields.io/badge/TypeScript-5%2B%20%2F%207-c4b5fd" alt="TypeScript" /></a>
  <a href="https://github.com/masomh-personal/stellar-ds/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-94a3b8" alt="License: MIT" /></a>
  <a href="https://stellar-ds.hamadeh.dev"><img src="https://img.shields.io/badge/docs-stellar--ds.hamadeh.dev-8ecae6" alt="Docs" /></a>
</p>

---

## Why `stellar-ds`?

- **Zero runtime dependencies** — `"dependencies": {}`, pure ESM (`"type": "module"`), and zero runtime polyfills or native addons.
- **28 tree-shakeable subpath exports** — `"sideEffects": false` with separate gzip budgets for entry files and minified browser bundles including imports. Import only what you use (`stellar-ds/heap`, `stellar-ds/graph`, etc.) or from the root barrel.
- **Consistent API contract** — Iterable collections share `size`, `isEmpty`, `clear()`, `[Symbol.iterator]()`, `toArray()`, fail-fast structural iteration, and actionable `TypeError` / `RangeError` boundary validation across every structure.
- **Predictable algorithmic complexity** — Power-of-2 ring buffers, Red-Black trees, Floyd O(n) heapify, expected O(1) LRU/LFU caches, word-level `Uint32Array` bitsets, and indexed heaps — up to 118x faster than naive `Array.shift()` baselines on V8.
- **Strict TypeScript-native ergonomics** — Full generic inference, strict `isolatedDeclarations` + `exactOptionalPropertyTypes` + `noUncheckedIndexedAccess` declarations, and runtime-enforced ES2022 `#private` encapsulation.

---

## Install

```bash
bun add stellar-ds
# or
npm install stellar-ds
# or
pnpm add stellar-ds
```

---

## Quick Start

### Priority Queues, Graphs & Prefix Routing

```ts
import { BinaryHeap } from "stellar-ds/heap";
import { Graph, dijkstra, topologicalSort } from "stellar-ds/graph";
import { TrieMap } from "stellar-ds/trie";

// 1. Min-heap priority queue with O(n) Floyd heapify
const jobs = BinaryHeap.min<{ id: string; priority: number }>(
    (a, b) => a.priority - b.priority,
    [
        { id: "email", priority: 3 },
        { id: "billing", priority: 1 },
        { id: "analytics", priority: 2 },
    ]
);
[...jobs.drain()].map((job) => job.id); // ["billing", "analytics", "email"]

// 2. Build-step dependency DAG (topological sort)
const pipeline = Graph.directed<string>();
pipeline.addEdge("parse", "typecheck").addEdge("parse", "lint");
pipeline.addEdge("typecheck", "bundle").addEdge("lint", "bundle");
topologicalSort(pipeline); // ["parse", "typecheck", "lint", "bundle"]

// 3. Shortest network latency path (Dijkstra)
const net = Graph.directed<string, number>();
net.addEdge("edge", "us-east", 12)
    .addEdge("us-east", "db", 8)
    .addEdge("edge", "db", 35);
dijkstra(net, "edge").get("db")?.distance; // 20

// 4. Longest-prefix HTTP route matching (TrieMap)
const routes = TrieMap.from([
    ["/", "home"],
    ["/api/v1/users", "users-v1"],
]);
routes.longestPrefixOf("/api/v1/users/42"); // ["/api/v1/users", "users-v1"]
```

### Bounded Caches, Ordered Maps & Range Queries

```ts
import { LRUCache } from "stellar-ds/lru-cache";
import { TreeMap } from "stellar-ds/tree-map";
import { FenwickTree } from "stellar-ds/fenwick-tree";
import { BloomFilter } from "stellar-ds/bloom-filter";

// 1. O(1) bounded in-memory cache
const cache = new LRUCache<string, string>(500);
cache.set("user:42", '{"name":"Ada"}');
cache.get("user:42"); // '{"name":"Ada"}'

// 2. Red-Black TreeMap for ordered time-series lookups
const prices = TreeMap.from([
    [1000, 42.5],
    [2000, 43.1],
    [3000, 41.8],
]);
prices.floor(2500); // [2000, 43.1]

// 3. O(log n) point updates & range sums
const counts = FenwickTree.from([10, 20, 30, 40]);
counts.add(2, 5);
counts.rangeSum(1, 3); // 95

// 4. Probabilistic cache-penetration guard
const seen = BloomFilter.optimal(100_000, 0.01);
seen.add("order:98765");
seen.has("order:98765"); // true
```

---

## Subpath Modules

Every module is available as a dedicated tree-shakeable subpath and re-exported from the root entry `stellar-ds`.

| Subpath                        | Exports                                                                                                                                                                                                  | Highlights                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `stellar-ds/compare`           | `defaultCompare`, `reverseCompare`, `Comparable`, `Comparator`                                                                                                                                           | Total-order comparators (`number \| string \| bigint`) with `NaN`-safe ordering            |
| `stellar-ds/stack`             | `Stack`                                                                                                                                                                                                  | O(1) amortized `push`, O(1) `pop` / `peek`                                                 |
| `stellar-ds/deque`             | `Deque`                                                                                                                                                                                                  | Power-of-2 ring buffer; O(1) amortized `push*` / `pop*`, O(1) `at`                         |
| `stellar-ds/queue`             | `Queue`                                                                                                                                                                                                  | FIFO facade over `Deque`; O(1) amortized `enqueue` / `dequeue`, O(1) `peek`                |
| `stellar-ds/linked-list`       | `DoublyLinkedList`, `ListNode`                                                                                                                                                                           | Owner-tracked nodes; O(1) `insertBefore` / `insertAfter` / `remove` / `move*`              |
| `stellar-ds/heap`              | `BinaryHeap`                                                                                                                                                                                             | O(n) Floyd heapify, O(log n) `push` / `pop` / `replace`, O(n log n) `drain`                |
| `stellar-ds/indexed-heap`      | `IndexedBinaryHeap`                                                                                                                                                                                      | O(log n) in-place reprioritization (`set`), `delete`, and `pop`                            |
| `stellar-ds/lru-cache`         | `LRUCache`                                                                                                                                                                                               | Expected O(1) `get` / `set` / `peek` / `delete` / `evict`                                  |
| `stellar-ds/lfu-cache`         | `LFUCache`                                                                                                                                                                                               | Expected O(1) `get` / `set` / `delete` / `evict` with LRU tie-breaking                     |
| `stellar-ds/ring-buffer`       | `RingBuffer`                                                                                                                                                                                             | Fixed-capacity circular buffer; O(1) overwriting `push` with zero resizing                 |
| `stellar-ds/disjoint-set`      | `DisjointSet`                                                                                                                                                                                            | Union-Find with path compression; O(α(n)) `union` / `find` / `connected`                   |
| `stellar-ds/bit-set`           | `BitSet`                                                                                                                                                                                                 | `Uint32Array`-backed O(1) in-capacity bit ops + word-level `union` / `intersection`        |
| `stellar-ds/bloom-filter`      | `BloomFilter`                                                                                                                                                                                            | O(key length + k) probabilistic `add` / `has` with `BloomFilter.optimal(n, fpr)`           |
| `stellar-ds/trie`              | `TrieMap`                                                                                                                                                                                                | O(m) `get` / `set` / `delete` + `prefixKeys` / `longestPrefixOf`                           |
| `stellar-ds/graph`             | `Graph`, `bfs`, `dfs`, `topologicalSort`, `dijkstra`, `aStar`, `minimumSpanningTree`, `hasCycle`, `connectedComponents`, `stronglyConnectedComponents`, `GraphOptions`, `GraphEdge`, `ShortestPathEntry` | Directed/undirected weighted graphs + traversal & shortest-path algorithms                 |
| `stellar-ds/tree-map`          | `TreeMap`                                                                                                                                                                                                | Red-Black tree; O(log n) `get` / `set` / `delete` / `floor` / `ceil`, O(log n + k) `range` |
| `stellar-ds/tree-set`          | `TreeSet`                                                                                                                                                                                                | Sorted set over `TreeMap`; O(log n) `min` / `max` / `floor` / `ceil`, O(log n + k) `range` |
| `stellar-ds/fenwick-tree`      | `FenwickTree`                                                                                                                                                                                            | `Float64Array` BIT; O(n) `from`, O(log n) `add` / `set` / `prefixSum` / `rangeSum`         |
| `stellar-ds/segment-tree`      | `SegmentTree`, `SegmentCombine`                                                                                                                                                                          | Iterative bottom-up monoid tree; O(log n) `set` / `query` + `sum`/`min`/`max`              |
| `stellar-ds/bi-map`            | `BiMap`                                                                                                                                                                                                  | Look up a status by name or recover its name from a code.                                  |
| `stellar-ds/multi-map`         | `MultiMap`                                                                                                                                                                                               | Group distinct members under each team.                                                    |
| `stellar-ds/multi-set`         | `MultiSet`                                                                                                                                                                                               | Count repeated items without allocating a separate entry for each copy.                    |
| `stellar-ds/ordered-multi-map` | `OrderedMultiMap`                                                                                                                                                                                        | Group jobs under sorted deadlines.                                                         |
| `stellar-ds/interval-tree`     | `IntervalTree`                                                                                                                                                                                           | Find all shifts covering a given time.                                                     |
| `stellar-ds/sorted-array`      | `SortedArray`                                                                                                                                                                                            | Keep duplicate scores and find how many fall below a threshold.                            |
| `stellar-ds/skip-list`         | `SkipList`                                                                                                                                                                                               | Keep unique sequence numbers in order.                                                     |
| `stellar-ds/radix-tree`        | `RadixTree`                                                                                                                                                                                              | Match a request against the longest registered text prefix.                                |
| `stellar-ds/count-min-sketch`  | `CountMinSketch`                                                                                                                                                                                         | Estimate request counts using a fixed grid of counters.                                    |

Native map and set costs are expected. Comparisons and combines count as one operation. `BloomFilter` and `CountMinSketch` cannot enumerate inputs. Fixed-length trees iterate live values. See [time and space costs](https://stellar-ds.hamadeh.dev/guides/choosing-a-structure/).

---

## Runtime & TypeScript Support

| Environment                                             | Module Format | Setup                |
| ------------------------------------------------------- | ------------- | -------------------- |
| **Node.js >= 22** (tested on 22, 24, 26 LTS)            | Pure ESM      | Works out of the box |
| **Bun**, **Deno**, **Cloudflare Workers**, **Browsers** | Pure ESM      | Works out of the box |

### TypeScript

`stellar-ds` ships strict ES2022 `.d.ts` declarations authored with TypeScript 7 (`strict`, `isolatedDeclarations`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`). Works with **TypeScript 5+** and **TypeScript 7** using `"moduleResolution": "NodeNext"` or `"Bundler"`.

---

## Documentation

- **[Full Documentation & Guides](https://stellar-ds.hamadeh.dev)** — Getting started, choosing a structure, design contract, and cookbook recipes for all 27 structures.
- **[API Reference](https://stellar-ds.hamadeh.dev/api/readme/)** — Complete TypeDoc reference with complexity guarantees and examples.
- **[Benchmarks](https://stellar-ds.hamadeh.dev/guides/benchmarks/)** — Reproducible Node.js (V8) and Bun (JSC) benchmarks vs. naive baselines.
- **[Specification](https://github.com/masomh-personal/stellar-ds/blob/main/docs/spec.md)** — Formal design contract, error semantics, and structural invariants.
- **[Changelog](https://github.com/masomh-personal/stellar-ds/blob/main/CHANGELOG.md)** — Release history.

---

## License

[MIT](https://github.com/masomh-personal/stellar-ds/blob/main/LICENSE)
