---
title: Structures Cookbook
description: Concise TL;DRs, when-to-use guidance, and real-world TypeScript examples for every structure in stellar-ds.
---

A practical quick-reference for every structure in `stellar-ds`: what it is, when to reach for it, and a real-world production pattern.

## Linear & Bounded Collections

### `Stack<T>`

Subpath: `stellar-ds/stack` · [API Reference](/api/classes/stack/)

**TL;DR:** Last-In, First-Out (LIFO) collection with an explicit, minimal surface over a native array.
**Use for:** Undo/redo history, parser call frames, iterative DFS, bracket/tag matching.

```ts
import { Stack } from "stellar-ds/stack";

const undoStack = new Stack<string>();
undoStack.push("insert 'hello'").push("bold selection");
const lastAction = undoStack.pop(); // "bold selection"
```

### `Queue<T>`

Subpath: `stellar-ds/queue` · [API Reference](/api/classes/queue/)

**TL;DR:** Strict First-In, First-Out (FIFO) queue composed over `Deque<T>` to avoid `Array.shift()`'s O(n) copy cost.
**Use for:** BFS traversal, background job buffers, rate-limited worker pipelines.

```ts
import { Queue } from "stellar-ds/queue";

const jobs = Queue.from(["send-email", "resize-avatar"]);
jobs.enqueue("sync-index");
const nextJob = jobs.dequeue(); // "send-email"
```

### `Deque<T>`

Subpath: `stellar-ds/deque` · [API Reference](/api/classes/deque/)

**TL;DR:** Double-ended queue backed by a power-of-2 circular ring buffer (`index & (capacity - 1)`) with O(1) push/pop at both ends and O(1) `at(index)`.
**Use for:** Monotonic sliding-window maximums, work-stealing queues, bidirectional buffers.

```ts
import { Deque } from "stellar-ds/deque";

const window = new Deque<number>();
window.pushBack(10).pushBack(20).pushFront(5);
window.at(-1); // 20
window.popFront(); // 5
```

### `RingBuffer<T>`

Subpath: `stellar-ds/ring-buffer` · [API Reference](/api/classes/ringbuffer/)

**TL;DR:** Fixed-capacity circular buffer that overwrites the oldest item when full with zero post-construction resizing.
**Use for:** Rolling telemetry/latency samples, last-N log tails, bounded audit trails.

```ts
import { RingBuffer } from "stellar-ds/ring-buffer";

// Keep the latest 3 latency samples in O(1) with zero GC churn
const recentLatencyMs = new RingBuffer<number>(3);
recentLatencyMs.push(14).push(19).push(11).push(22);
recentLatencyMs.toArray(); // [19, 11, 22]
```

### `DoublyLinkedList<T>`

Subpath: `stellar-ds/linked-list` · [API Reference](/api/classes/doublylinkedlist/)

**TL;DR:** Doubly linked list with owner-tracked `ListNode<T>` handles for O(1) middle insertion, removal, and reordering.
**Use for:** Custom caches (powers `LFUCache`), playlists, editor line buffers, LRU/MRU queues.

```ts
import { DoublyLinkedList } from "stellar-ds/linked-list";

const playlist = new DoublyLinkedList<string>();
const first = playlist.pushBack("Track 1");
const second = playlist.pushBack("Track 2");
playlist.moveToFront(second); // ["Track 2", "Track 1"]
playlist.remove(first); // "Track 1"
```

## Bounded Caches

### `LRUCache<K, V>`

Subpath: `stellar-ds/lru-cache` · [API Reference](/api/classes/lrucache/)

**TL;DR:** O(1) Least-Recently-Used cache backed by a single native `Map<K, V>` with zero extra node allocations.
**Use for:** API/DB response memoization, compiled template/regex caches, bounded in-memory caches.

```ts
import { LRUCache } from "stellar-ds/lru-cache";

const userCache = new LRUCache<string, { name: string }>(500);
userCache.set("u:1", { name: "Ada" }).set("u:2", { name: "Grace" });
userCache.get("u:1"); // Promotes "u:1" to most-recently-used
userCache.peek("u:2"); // Reads without changing recency
```

### `LFUCache<K, V>`

Subpath: `stellar-ds/lfu-cache` · [API Reference](/api/classes/lfucache/)

**TL;DR:** O(1) Least-Frequently-Used cache (with LRU tie-breaking) composed over `DoublyLinkedList` frequency buckets.
**Use for:** Hot-key caches and CDN/API tiers where one-off scan bursts should not evict frequently accessed items.

```ts
import { LFUCache } from "stellar-ds/lfu-cache";

const hotKeys = new LFUCache<string, string>(2);
hotKeys.set("config", "v1").set("temp", "x");
hotKeys.get("config"); // frequency("config") === 2
hotKeys.set("one-off", "y"); // Evicts "temp" (freq 1), keeps "config" (freq 2)
```

## Heaps & Priority Queues

### `BinaryHeap<T>`

Subpath: `stellar-ds/heap` · [API Reference](/api/classes/binaryheap/)

**TL;DR:** Min-heap or max-heap with O(n) Floyd bottom-up heapify, O(log n) `push`/`pop`/`replace`, and priority-ordered `drain()`.
**Use for:** Top-K selection, event/timer queues, K-way merge, priority scheduling.

```ts
import { BinaryHeap } from "stellar-ds/heap";

const topScores = BinaryHeap.max([42, 99, 17, 88]);
topScores.peek(); // 99
[...topScores.drain()]; // [99, 88, 42, 17]
```

### `IndexedBinaryHeap<K, V>`

Subpath: `stellar-ds/indexed-heap` · [API Reference](/api/classes/indexedbinaryheap/)

**TL;DR:** Binary heap paired with a `Map<K, number>` index for O(log n) in-place reprioritization (`set`) and arbitrary deletion (`delete`).
**Use for:** Dijkstra/A* shortest paths, job schedulers with dynamic priorities, cancellable timer wheels.

```ts
import { IndexedBinaryHeap } from "stellar-ds/indexed-heap";

const scheduler = IndexedBinaryHeap.min<string, number>();
scheduler.set("render", 10).set("fetch", 5).set("telemetry", 20);
scheduler.set("telemetry", 1); // Reprioritize in O(log n)
scheduler.pop(); // ["telemetry", 1]
```

## Trees, Tries & Graphs

### `TreeMap<K, V>` & `TreeSet<T>`

Subpaths: `stellar-ds/tree-map`, `stellar-ds/tree-set` · [TreeMap API](/api/classes/treemap/) · [TreeSet API](/api/classes/treeset/)

**TL;DR:** Self-balancing Red-Black tree giving O(log n) worst-case `get`/`set`/`delete`, `min`/`max`, `floor`/`ceil`, and O(log n + k) inclusive `range(low, high)`.
**Use for:** Time-series windows, order books, consistent hashing rings, sorted leaderboards, scheduled timestamps.

```ts
import { TreeMap } from "stellar-ds/tree-map";
import { TreeSet } from "stellar-ds/tree-set";

const ticks = TreeMap.from([
    [1000, 42.5],
    [2000, 43.1],
    [3000, 41.8],
]);
ticks.floor(2500); // [2000, 43.1]
[...ticks.range(1500, 3000)]; // [[2000, 43.1], [3000, 41.8]]

const deadlines = TreeSet.from([500, 1200, 3000]);
deadlines.ceil(1000); // 1200
```

### `TrieMap<V>`

Subpath: `stellar-ds/trie` · [API Reference](/api/classes/triemap/)

**TL;DR:** String prefix tree with O(m) lookup/insert/delete, automatic branch pruning, `prefixKeys`, and `longestPrefixOf`.
**Use for:** Autocomplete/typeahead, command palettes, HTTP/URL longest-prefix route matching.

```ts
import { TrieMap } from "stellar-ds/trie";

const routes = TrieMap.from([
    ["/", "home"],
    ["/api", "api-root"],
    ["/api/v1/users", "users-v1"],
]);
routes.longestPrefixOf("/api/v1/users/42"); // ["/api/v1/users", "users-v1"]
[...routes.prefixKeys("/api")]; // ["/api", "/api/v1/users"]
```

### `Graph<V, E>`

Subpath: `stellar-ds/graph` · [API Reference](/api/classes/graph/)

**TL;DR:** Directed or undirected weighted adjacency-map graph with standalone tree-shakeable `bfs`, `dfs`, `topologicalSort`, and `dijkstra`.
**Use for:** Build/package dependency DAGs, network latency routing, workflow engines, service meshes.

```ts
import { Graph, dijkstra, topologicalSort } from "stellar-ds/graph";

const build = Graph.directed<string>();
build.addEdge("parse", "typecheck").addEdge("typecheck", "bundle");
topologicalSort(build); // ["parse", "typecheck", "bundle"]

const net = Graph.directed<string, number>();
net.addEdge("edge", "us-east", 12).addEdge("us-east", "db", 8);
dijkstra(net, "edge").get("db")?.distance; // 20
```

## Sets, Connectivity & Range Queries

### `DisjointSet<T>`

Subpath: `stellar-ds/disjoint-set` · [API Reference](/api/classes/disjointset/)

**TL;DR:** Union-Find with iterative path compression and union by size for near-constant O(α(n)) `union`, `find`, `connected`, and `componentSize`.
**Use for:** Entity deduplication / record linkage, connected components, cycle detection, Kruskal's MST.

```ts
import { DisjointSet } from "stellar-ds/disjoint-set";

// Merge duplicate customer accounts discovered across data sources
const accounts = new DisjointSet<string>();
accounts.union("email:a@x.com", "phone:555-0100");
accounts.union("phone:555-0100", "crm:42");
accounts.connected("email:a@x.com", "crm:42"); // true
```

### `BitSet`

Subpath: `stellar-ds/bit-set` · [API Reference](/api/classes/bitset/)

**TL;DR:** Compact `Uint32Array`-backed integer set (~32x smaller than `boolean[]`/`Set<number>`) with word-level `union`, `intersection`, `difference`, and `symmetricDifference`.
**Use for:** Permission/feature bitmasks, inverted search indices, dense integer sets, backing `BloomFilter`.

```ts
import { BitSet } from "stellar-ds/bit-set";

const activeUsers = BitSet.from([1, 5, 42, 100]);
const betaUsers = BitSet.from([5, 42, 99]);
activeUsers.intersection(betaUsers).toArray(); // [5, 42]
```

### `BloomFilter`

Subpath: `stellar-ds/bloom-filter` · [API Reference](/api/classes/bloomfilter/)

**TL;DR:** Space-efficient probabilistic membership filter composed over `BitSet` with zero false negatives and tunable false-positive rate via `BloomFilter.optimal(n, fpr)`.
**Use for:** Cache-penetration guards before DB lookups, web crawler URL deduplication, blocklist pre-filtering.

```ts
import { BloomFilter } from "stellar-ds/bloom-filter";

const seenUrls = BloomFilter.optimal(100_000, 0.01);
seenUrls.add("https://example.com/docs");
seenUrls.has("https://example.com/docs"); // true (guaranteed)
seenUrls.has("https://example.com/new"); // false (~99% of unseen keys)
```

### `FenwickTree`

Subpath: `stellar-ds/fenwick-tree` · [API Reference](/api/classes/fenwicktree/)

**TL;DR:** Binary Indexed Tree backed by `Float64Array` for O(n) build and O(log n) point updates + prefix/range sums.
**Use for:** Live leaderboard ranks, real-time analytics rollups, cumulative order-book volume, weighted random sampling.

```ts
import { FenwickTree } from "stellar-ds/fenwick-tree";

const hourlyRequests = FenwickTree.from([120, 95, 210, 180, 150]);
hourlyRequests.add(2, 40); // +40 requests in hour 2
hourlyRequests.rangeSum(1, 3); // 525
```

### `SegmentTree<T>`

Subpath: `stellar-ds/segment-tree` · [API Reference](/api/classes/segmenttree/)

**TL;DR:** Iterative bottom-up segment tree supporting O(log n) point updates and O(log n) range queries over any associative monoid (`sum`, `min`, `max`, or custom structs).
**Use for:** Latency peak windows, financial OHLC/tick rollups, availability interval aggregates.

```ts
import { SegmentTree } from "stellar-ds/segment-tree";

const p99Ms = SegmentTree.max([12, 45, 19, 88, 31, 24]);
p99Ms.query(2, 5); // 88
p99Ms.set(3, 20);
p99Ms.query(2, 5); // 31
```
