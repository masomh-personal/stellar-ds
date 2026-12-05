# `stellar-ds`

A zero-dependency, pure-ESM, TypeScript-native data structures library.

- **Zero runtime dependencies** (`"dependencies": {}`)
- **Pure ESM & tree-shakeable** (`"sideEffects": false` + one subpath export per structure)
- **Node.js LTS & modern runtimes** (Node `>=22`, tested on Node 22, 24, and 26, plus Bun, Deno, and browsers)
- **Consistent API contract** across every structure (`size`, `isEmpty`, `clear()`, `[Symbol.iterator]()`, `toArray()`, fail-fast structural iteration, actionable `TypeError`/`RangeError` boundaries)
- **Full API reference & guides:** [stellar-ds.hamadeh.dev](https://stellar-ds.hamadeh.dev)

## Install

```bash
bun add stellar-ds
# or
npm install stellar-ds
```

## Structures (`0.1.0`)

| Structure                 | Subpath                   | Backing                     | Key Operations                                                                  |
| ------------------------- | ------------------------- | --------------------------- | ------------------------------------------------------------------------------- |
| `Stack<T>`                | `stellar-ds/stack`        | Native array                | O(1) amortized `push`, O(1) `pop` / `peek`                                      |
| `Deque<T>`                | `stellar-ds/deque`        | Power-of-2 ring buffer      | O(1) amortized `pushFront` / `pushBack` / `popFront` / `popBack`, O(1) `at`     |
| `Queue<T>`                | `stellar-ds/queue`        | Wraps `Deque<T>`            | O(1) amortized `enqueue` / `dequeue`, O(1) `peek`                               |
| `DoublyLinkedList<T>`     | `stellar-ds/linked-list`  | Owner-tracked `ListNode<T>` | O(1) `insertBefore` / `insertAfter` / `remove` / `moveToFront` / `moveToBack`   |
| `BinaryHeap<T>`           | `stellar-ds/heap`         | Binary heap array           | O(n) Floyd heapify, O(log n) `push` / `pop` / `replace`, O(n log n) `drain`     |
| `LRUCache<K, V>`          | `stellar-ds/lru-cache`    | Native `Map<K, V>`          | O(1) `get` / `set` / `peek` / `delete` / `evict` with bounded capacity          |
| `DisjointSet<T>`          | `stellar-ds/disjoint-set` | Union-Find arrays + `Map`   | O(α(n)) `union` / `find` / `connected` / `componentSize`, O(1) `componentCount` |
| `RingBuffer<T>`           | `stellar-ds/ring-buffer`  | Fixed circular array        | O(1) overwriting `push`, `popFront` / `popBack` / `at` with zero resizing       |
| `BitSet`                  | `stellar-ds/bit-set`      | `Uint32Array` words         | O(1) `has` / `set` / `unset` / `toggle`, word-level `union` / `intersection`    |
| `TrieMap<V>`              | `stellar-ds/trie`         | Prefix tree + branch prune  | O(m) `get` / `set` / `delete`, `prefixKeys` / `longestPrefixOf`                 |
| `IndexedBinaryHeap<K, V>` | `stellar-ds/indexed-heap` | Heap array + `Map` index    | O(log n) `set` (reprioritize) / `delete` / `pop`, O(n log n) `drain`            |
| `Graph<V, E>`             | `stellar-ds/graph`        | Adjacency maps              | Directed/undirected + `bfs`, `dfs`, `topologicalSort`, `dijkstra`               |
| `TreeMap<K, V>`           | `stellar-ds/tree-map`     | Red-Black tree              | O(log n) `get` / `set` / `delete` / `floor` / `ceil`, O(log n + k) `range`      |
| `TreeSet<T>`              | `stellar-ds/tree-set`     | Wraps `TreeMap<T, void>`    | O(log n) sorted set with `min` / `max` / `floor` / `ceil` / `range`             |
| `BloomFilter`             | `stellar-ds/bloom-filter` | Composes `BitSet`           | O(k) probabilistic `add` / `has` with `BloomFilter.optimal(n, fpr)`             |
| `FenwickTree`             | `stellar-ds/fenwick-tree` | `Float64Array` BIT          | O(n) `from`, O(log n) `add` / `set` / `prefixSum` / `rangeSum`                  |
| `SegmentTree<T>`          | `stellar-ds/segment-tree` | Iterative bottom-up tree    | O(log n) `set` / `query` over any monoid + `sum` / `min` / `max` factories      |
| `LFUCache<K, V>`          | `stellar-ds/lfu-cache`    | `DoublyLinkedList` buckets  | O(1) `get` / `set` / `delete` / `evict` with LFU + LRU tie-breaking             |

## Real-World Examples

```ts
import { Graph, topologicalSort, dijkstra } from "stellar-ds/graph";
import { LRUCache } from "stellar-ds/lru-cache";
import { TrieMap } from "stellar-ds/trie";
import { TreeMap } from "stellar-ds/tree-map";
import { BloomFilter } from "stellar-ds/bloom-filter";

// 1. Build-step dependency DAG (topological sort)
const pipeline = Graph.directed<string>();
pipeline.addEdge("parse", "typecheck").addEdge("parse", "lint");
pipeline.addEdge("typecheck", "bundle").addEdge("lint", "bundle");
console.log(topologicalSort(pipeline)); // ["parse", "typecheck", "lint", "bundle"]

// 2. Shortest network latency path (Dijkstra)
const net = Graph.directed<string, number>();
net.addEdge("edge", "us-east", 12)
    .addEdge("us-east", "db", 8)
    .addEdge("edge", "db", 35);
console.log(dijkstra(net, "edge").get("db")?.distance); // 20

// 3. Longest-prefix HTTP route matching (TrieMap)
const routes = TrieMap.from([
    ["/", "home"],
    ["/api/v1/users", "users-v1"],
]);
console.log(routes.longestPrefixOf("/api/v1/users/42")); // ["/api/v1/users", "users-v1"]

// 4. Bounded in-memory API cache (LRUCache)
const cache = new LRUCache<string, string>(500);
cache.set("user:42", '{"name":"Ada"}');

// 5. Time-series range query (TreeMap)
const prices = TreeMap.from([
    [1000, 42.5],
    [2000, 43.1],
    [3000, 41.8],
]);
console.log(prices.floor(2500)); // [2000, 43.1]

// 6. Cache-penetration guard (BloomFilter)
const seen = BloomFilter.optimal(100_000, 0.01);
seen.add("order:98765");
console.log(seen.has("order:98765")); // true
```

## When to Use Something Else

`stellar-ds` focuses on clean, strongly typed, tree-shakeable core structures in pure ESM. Consider established alternatives when they fit your workload better:

- [`mnemonist`](https://github.com/Yomguithinderella/mnemonist): broader catalog of specialized structures and CommonJS support.
- [`heap-js`](https://github.com/ignlg/heap-js): standalone heap package with CommonJS support.
- [`lru-cache`](https://github.com/isaacs/node-lru-cache): production HTTP/application caching with TTL and stale-while-revalidate.
- [`graphology`](https://graphology.github.io/): full graph analytics and visualization ecosystem.

## Development

```bash
bun install
bun run check
bun run bench
```

## License

[MIT](./LICENSE)
