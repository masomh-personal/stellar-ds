---
title: Structures Cookbook
description: Short summaries, when-to-use guidance, and runnable TypeScript examples for every structure in stellar-ds.
---

A practical quick-reference for every structure in `stellar-ds`. Each entry gives a plain-English summary, common production use cases, and a runnable TypeScript snippet.

## Linear & Bounded Collections

### `Stack<T>`

Subpath: `stellar-ds/stack` · [API Reference](/api/classes/stack/)

**Summary:** Last-In, First-Out (LIFO) collection with a minimal, explicit surface over a native array.
**Use for:** Undo/redo history, parser call frames, iterative DFS, and bracket or tag matching.

```ts title="undo-stack.ts"
import { Stack } from "stellar-ds/stack";

const undoStack = new Stack<string>();
undoStack.push("insert 'hello'").push("bold selection");
const lastAction = undoStack.pop(); // "bold selection"
```

### `Queue<T>`

Subpath: `stellar-ds/queue` · [API Reference](/api/classes/queue/)

**Summary:** Strict First-In, First-Out (FIFO) queue built over `Deque<T>` to avoid the O(n) copy cost of `Array.shift()`.
**Use for:** BFS traversal, background job buffers, and rate-limited worker pipelines.

```ts title="job-queue.ts"
import { Queue } from "stellar-ds/queue";

const jobs = Queue.from(["send-email", "resize-avatar"]);
jobs.enqueue("sync-index");
const nextJob = jobs.dequeue(); // "send-email"
```

### `Deque<T>`

Subpath: `stellar-ds/deque` · [API Reference](/api/classes/deque/)

**Summary:** Double-ended queue backed by a power-of-2 circular ring buffer with O(1) push/pop at both ends and O(1) indexed reads via `at(index)`.
**Use for:** Monotonic sliding-window maximums, work-stealing queues, and bidirectional buffers.

```ts title="sliding-window.ts"
import { Deque } from "stellar-ds/deque";

const window = new Deque<number>();
window.pushBack(10).pushBack(20).pushFront(5);
window.at(-1); // 20
window.popFront(); // 5
```

### `RingBuffer<T>`

Subpath: `stellar-ds/ring-buffer` · [API Reference](/api/classes/ringbuffer/)

**Summary:** Fixed-capacity circular buffer that overwrites the oldest item when full with zero resizing after construction.
**Use for:** Rolling latency samples, last-N log tails, and bounded audit trails.

```ts title="latency-buffer.ts"
import { RingBuffer } from "stellar-ds/ring-buffer";

// Keep the latest 3 latency samples in O(1) with zero GC churn
const recentLatencyMs = new RingBuffer<number>(3);
recentLatencyMs.push(14).push(19).push(11).push(22);
recentLatencyMs.toArray(); // [19, 11, 22]
```

### `DoublyLinkedList<T>`

Subpath: `stellar-ds/linked-list` · [API Reference](/api/classes/doublylinkedlist/)

**Summary:** Doubly linked list with owner-tracked `ListNode<T>` handles for O(1) middle insertion, removal, and reordering.
**Use for:** Custom caches (powers `LFUCache`), playlists, editor line buffers, and LRU/MRU queues.

```ts title="playlist.ts"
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

**Summary:** O(1) Least-Recently-Used cache backed by a single native `Map<K, V>` with zero extra node allocations.
**Use for:** API and database response memoization, compiled regex or template caches, and bounded in-memory caches.

```ts title="user-cache.ts"
import { LRUCache } from "stellar-ds/lru-cache";

const userCache = new LRUCache<string, { name: string }>(500);
userCache.set("u:1", { name: "Ada" }).set("u:2", { name: "Grace" });
userCache.get("u:1"); // Promotes "u:1" to most-recently-used
userCache.peek("u:2"); // Reads without changing recency
```

### `LFUCache<K, V>`

Subpath: `stellar-ds/lfu-cache` · [API Reference](/api/classes/lfucache/)

**Summary:** O(1) Least-Frequently-Used cache (with LRU tie-breaking) built over `DoublyLinkedList` frequency buckets.
**Use for:** Hot-key caches and CDN or API tiers where one-off scan bursts should not evict frequently accessed items.

```ts title="hot-keys.ts"
import { LFUCache } from "stellar-ds/lfu-cache";

const hotKeys = new LFUCache<string, string>(2);
hotKeys.set("config", "v1").set("temp", "x");
hotKeys.get("config"); // frequency("config") === 2
hotKeys.set("one-off", "y"); // Evicts "temp" (freq 1), keeps "config" (freq 2)
```

## Heaps & Priority Queues

### `BinaryHeap<T>`

Subpath: `stellar-ds/heap` · [API Reference](/api/classes/binaryheap/)

**Summary:** Min-heap or max-heap with O(n) Floyd bottom-up heapify, O(log n) push, pop, and atomic root replacement, plus priority-ordered `drain()`.
**Use for:** Top-K selection, event and timer queues, K-way merge, and priority scheduling.

```ts title="top-scores.ts"
import { BinaryHeap } from "stellar-ds/heap";

const topScores = BinaryHeap.max([42, 99, 17, 88]);
topScores.peek(); // 99
[...topScores.drain()]; // [99, 88, 42, 17]
```

### `IndexedBinaryHeap<K, V>`

Subpath: `stellar-ds/indexed-heap` · [API Reference](/api/classes/indexedbinaryheap/)

**Summary:** Binary heap paired with a `Map<K, number>` index for O(log n) in-place reprioritization and arbitrary key deletion.
**Use for:** Dijkstra and A* shortest paths, job schedulers with dynamic priorities, and cancellable timer wheels.

```ts title="scheduler.ts"
import { IndexedBinaryHeap } from "stellar-ds/indexed-heap";

const scheduler = IndexedBinaryHeap.min<string, number>();
scheduler.set("render", 10).set("fetch", 5).set("telemetry", 20);
scheduler.set("telemetry", 1); // Reprioritize in O(log n)
scheduler.pop(); // ["telemetry", 1]
```

## Trees, Tries & Graphs

### `TreeMap<K, V>` & `TreeSet<T>`

Subpaths: `stellar-ds/tree-map`, `stellar-ds/tree-set` · [TreeMap API](/api/classes/treemap/) · [TreeSet API](/api/classes/treeset/)

**Summary:** Self-balancing Red-Black tree giving O(log n) worst-case lookup, insert, delete, `floor`/`ceil` bounds, and O(log n + k) inclusive range queries.
**Use for:** Time-series windows, order books, consistent hashing rings, sorted leaderboards, and scheduled timestamps.

```ts title="time-series.ts"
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

**Summary:** String prefix tree with O(m) lookup, insert, and delete (where `m` is key length), automatic branch pruning, prefix iteration, and longest-prefix matching.
**Use for:** Autocomplete and typeahead, command palettes, and HTTP route matching.

```ts title="route-matcher.ts"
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

**Summary:** Directed or undirected weighted adjacency-map graph with standalone, tree-shakeable `bfs`, `dfs`, `topologicalSort`, and `dijkstra`.
**Use for:** Build and package dependency DAGs, network latency routing, workflow engines, and service meshes.

```ts title="dependency-graph.ts"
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

**Summary:** Union-Find with iterative path compression and union by size for near-constant O(α(n)) unions, lookups, connectivity checks, and component sizes.
**Use for:** Entity deduplication and record linkage, connected components, cycle detection, and Kruskal's MST.

```ts title="account-merge.ts"
import { DisjointSet } from "stellar-ds/disjoint-set";

// Merge duplicate customer accounts discovered across data sources
const accounts = new DisjointSet<string>();
accounts.union("email:a@x.com", "phone:555-0100");
accounts.union("phone:555-0100", "crm:42");
accounts.connected("email:a@x.com", "crm:42"); // true
```

### `BitSet`

Subpath: `stellar-ds/bit-set` · [API Reference](/api/classes/bitset/)

**Summary:** Compact `Uint32Array`-backed integer set (~32x smaller than `Set<number>`) with word-level union, intersection, difference, and symmetric difference.
**Use for:** Permission and feature bitmasks, inverted search indices, dense integer sets, and backing `BloomFilter`.

```ts title="feature-flags.ts"
import { BitSet } from "stellar-ds/bit-set";

const activeUsers = BitSet.from([1, 5, 42, 100]);
const betaUsers = BitSet.from([5, 42, 99]);
activeUsers.intersection(betaUsers).toArray(); // [5, 42]
```

### `BloomFilter`

Subpath: `stellar-ds/bloom-filter` · [API Reference](/api/classes/bloomfilter/)

**Summary:** Space-efficient probabilistic membership filter built over `BitSet` with zero false negatives and automatic sizing via `BloomFilter.optimal(n, fpr)`.
**Use for:** Cache-penetration guards before database lookups, web crawler URL deduplication, and blocklist pre-filtering.

```ts title="url-filter.ts"
import { BloomFilter } from "stellar-ds/bloom-filter";

const seenUrls = BloomFilter.optimal(100_000, 0.01);
seenUrls.add("https://example.com/docs");
seenUrls.has("https://example.com/docs"); // true (guaranteed)
seenUrls.has("https://example.com/new"); // false (~99% of unseen keys)
```

### `FenwickTree`

Subpath: `stellar-ds/fenwick-tree` · [API Reference](/api/classes/fenwicktree/)

**Summary:** Binary Indexed Tree backed by `Float64Array` for O(n) build and O(log n) point updates, prefix sums, and range sums.
**Use for:** Live leaderboard ranks, real-time analytics rollups, cumulative order-book volume, and weighted random sampling.

```ts title="hourly-totals.ts"
import { FenwickTree } from "stellar-ds/fenwick-tree";

const hourlyRequests = FenwickTree.from([120, 95, 210, 180, 150]);
hourlyRequests.add(2, 40); // +40 requests in hour 2
hourlyRequests.rangeSum(1, 3); // 525
```

### `SegmentTree<T>`

Subpath: `stellar-ds/segment-tree` · [API Reference](/api/classes/segmenttree/)

**Summary:** Iterative bottom-up segment tree supporting O(log n) point updates and O(log n) range queries over any associative operation (sum, min, max, or custom structs).
**Use for:** Latency peak windows, financial OHLC rollups, and availability interval aggregates.

```ts title="latency-peaks.ts"
import { SegmentTree } from "stellar-ds/segment-tree";

const p99Ms = SegmentTree.max([12, 45, 19, 88, 31, 24]);
p99Ms.query(2, 5); // 88
p99Ms.set(3, 20);
p99Ms.query(2, 5); // 31
```
