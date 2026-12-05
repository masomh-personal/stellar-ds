---
title: Choosing a Structure
description: Pick the right data structure for your workload and compare time complexities.
---

JavaScript's built-in `Array`, `Map`, and `Set` already cover most everyday tasks. Reach for `stellar-ds` when native primitives hit O(n) bottlenecks, need bounded memory, or lack explicit operations like range queries and priority updates.

## Decision Guide

Use the categories below to match your workload to the right structure. Each link opens its full API reference.

<h3
    id="linear-and-bounded-collections"
    class="stellar-catalog-heading stellar-accent--sky"
>
    Linear &amp; Bounded Collections
</h3>

- **LIFO stack semantics:** Use [`Stack<T>`](/api/classes/stack/) for a minimal, explicit LIFO facade over a native array.
- **O(1) pushes and pops at both ends, or sliding windows:** Use [`Deque<T>`](/api/classes/deque/), backed by a power-of-2 ring buffer with O(1) indexed reads.
- **Strict FIFO queue (BFS, job buffers):** Use [`Queue<T>`](/api/classes/queue/), built on `Deque` to avoid the O(n) copy cost of `Array.shift()`.
- **Fixed-size rolling buffer that overwrites oldest items:** Use [`RingBuffer<T>`](/api/classes/ringbuffer/) for telemetry, metrics windows, or last-N logs with zero resizing.
- **O(1) middle removal or reordering via handles:** Use [`DoublyLinkedList<T>`](/api/classes/doublylinkedlist/) with owner-tracked `ListNode<T>` handles (playlists, editor lines, custom caches).

<h3 id="bounded-caches" class="stellar-catalog-heading stellar-accent--emerald">
    Bounded Caches
</h3>

- **Bounded O(1) in-memory cache with LRU eviction:** Use [`LRUCache<K, V>`](/api/classes/lrucache/), backed by a single native `Map` with zero extra node allocations.
- **O(1) hot-key cache resistant to one-off scan bursts:** Use [`LFUCache<K, V>`](/api/classes/lfucache/), which evicts the least frequently used entry and breaks ties by recency.

<h3
    id="heaps-trees-tries-and-graphs"
    class="stellar-catalog-heading stellar-accent--violet"
>
    Heaps, Trees, Tries &amp; Graphs
</h3>

- **Repeated min or max extraction (top-K, timers):** Use [`BinaryHeap<T>`](/api/classes/binaryheap/) for O(n) build and O(log n) push, pop, and root replacement.
- **Priority queue with O(log n) priority updates or cancellation:** Use [`IndexedBinaryHeap<K, V>`](/api/classes/indexedbinaryheap/) for Dijkstra, dynamic schedulers, and cancellable timers.
- **Sorted keys or values with floor, ceil, and range queries:** Use [`TreeMap<K, V>`](/api/classes/treemap/) or [`TreeSet<T>`](/api/classes/treeset/), backed by a self-balancing Red-Black tree (time-series, order books, consistent hashing).
- **Autocomplete, prefix search, or longest-prefix route matching:** Use [`TrieMap<V>`](/api/classes/triemap/) for O(m) lookup by key length `m`.
- **Dependency DAGs, shortest paths, or graph traversal:** Use [`Graph<V, E>`](/api/classes/graph/) together with standalone `bfs`, `dfs`, `topologicalSort`, and `dijkstra`.

<h3
    id="sets-connectivity-and-range-queries"
    class="stellar-catalog-heading stellar-accent--amber"
>
    Sets, Connectivity &amp; Range Queries
</h3>

- **Fast connectivity, deduplication, or equivalence grouping:** Use [`DisjointSet<T>`](/api/classes/disjointset/) (Union-Find with iterative path compression and union by size).
- **Compact sets of non-negative integers or bitwise set math:** Use [`BitSet`](/api/classes/bitset/), backed by `Uint32Array`.
- **Tiny-memory probabilistic membership guard before DB or cache reads:** Use [`BloomFilter`](/api/classes/bloomfilter/) with zero false negatives and tunable false-positive sizing.
- **Fast O(log n) prefix and range sums with frequent numeric updates:** Use [`FenwickTree`](/api/classes/fenwicktree/) (Binary Indexed Tree) for leaderboards and rolling totals.
- **O(log n) range min, max, sum, or custom associative aggregates:** Use [`SegmentTree<T>`](/api/classes/segmenttree/).

## Time Complexity Summary

Once you narrow down a few candidates above, compare their worst-case and amortized operation costs below.

| Structure                                                    | Insert                      | Remove                   | Query / Peek                               | Build          |
| ------------------------------------------------------------ | --------------------------- | ------------------------ | ------------------------------------------ | -------------- |
| [`Stack<T>`](/api/classes/stack/)                            | `push` O(1)\*               | `pop` O(1)               | `peek` O(1)                                | O(n)           |
| [`Deque<T>`](/api/classes/deque/)                            | `pushFront`/`Back` O(1)\*   | `popFront`/`Back` O(1)\* | `peek*` / `at` O(1)                        | O(n)           |
| [`Queue<T>`](/api/classes/queue/)                            | `enqueue` O(1)\*            | `dequeue` O(1)\*         | `peek` O(1)                                | O(n)           |
| [`DoublyLinkedList<T>`](/api/classes/doublylinkedlist/)      | `push*`/`insert*` O(1)      | `pop*`/`remove` O(1)     | `peek*` O(1)                               | O(n)           |
| [`BinaryHeap<T>`](/api/classes/binaryheap/)                  | `push` O(log n)             | `pop`/`replace` O(log n) | `peek` O(1)                                | O(n) (Floyd)   |
| [`LRUCache<K, V>`](/api/classes/lrucache/)                   | `set` O(1)                  | `delete`/`evict` O(1)    | `get`/`peek` O(1)                          | O(n)           |
| [`DisjointSet<T>`](/api/classes/disjointset/)                | `add` O(1)\* / `union` α(n) | N/A                      | `find`/`connected` O(α(n))                 | O(n)           |
| [`RingBuffer<T>`](/api/classes/ringbuffer/)                  | `push` O(1)                 | `popFront`/`Back` O(1)   | `peek*` / `at` O(1)                        | O(n)           |
| [`BitSet`](/api/classes/bitset/)                             | `set`/`toggle` O(1)\*       | `unset` O(1)             | `has` O(1)                                 | O(n)           |
| [`TrieMap<V>`](/api/classes/triemap/)                        | `set` O(m)                  | `delete` O(m)            | `get`/`longestPrefixOf` O(m)               | O(total chars) |
| [`IndexedBinaryHeap<K, V>`](/api/classes/indexedbinaryheap/) | `set` O(log n)              | `pop`/`delete` O(log n)  | `peek`/`get` O(1)                          | O(n) (Floyd)   |
| [`Graph<V, E>`](/api/classes/graph/)                         | `addVertex`/`Edge` O(1)\*   | `removeEdge` O(1)        | `getEdge`/`hasEdge` O(1)                   | O(V + E)       |
| [`TreeMap<K, V>`](/api/classes/treemap/)                     | `set` O(log n)              | `delete` O(log n)        | `get`/`floor`/`ceil` O(log n)              | O(n log n)     |
| [`TreeSet<T>`](/api/classes/treeset/)                        | `add` O(log n)              | `delete` O(log n)        | `has`/`floor`/`ceil` O(log n)              | O(n log n)     |
| [`BloomFilter`](/api/classes/bloomfilter/)                   | `add` O(k)                  | N/A                      | `has` O(k)                                 | O(m / 32)      |
| [`FenwickTree`](/api/classes/fenwicktree/)                   | `add`/`set` O(log n)        | N/A                      | `prefixSum`/`rangeSum` O(log n), `at` O(1) | O(n)           |
| [`SegmentTree<T>`](/api/classes/segmenttree/)                | `set` O(log n)              | N/A                      | `query` O(log n), `at` O(1)                | O(n)           |
| [`LFUCache<K, V>`](/api/classes/lfucache/)                   | `set` O(1)                  | `delete`/`evict` O(1)    | `get`/`peek`/`frequency` O(1)              | O(n)           |

_\*Amortized due to power-of-2 buffer resizing._
