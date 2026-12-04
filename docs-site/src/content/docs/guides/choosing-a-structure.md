---
title: Choosing a Structure
description: Pick the right data structure for your workload and compare time complexities.
---

JavaScript's built-in `Array`, `Map`, and `Set` already cover most everyday needs. Reach for `stellar-ds` when native primitives hit O(n) bottlenecks or lack clear semantics.

## Decision Guide

### Linear & Bounded Collections

- **Need LIFO stack semantics?** Use [`Stack<T>`](/api/classes/stack/) (`stellar-ds/stack`) for an explicit, minimal LIFO facade over a native array.
- **Need O(1) pushes/pops at both ends or sliding windows?** Use [`Deque<T>`](/api/classes/deque/) (`stellar-ds/deque`), backed by a power-of-2 ring buffer (`index & (capacity - 1)`).
- **Need a strict FIFO queue (BFS, task buffers)?** Use [`Queue<T>`](/api/classes/queue/) (`stellar-ds/queue`), composed over `Deque<T>` to avoid `Array.shift()`'s O(n) cost.
- **Need a fixed-size sliding window or telemetry buffer that overwrites oldest items?** Use [`RingBuffer<T>`](/api/classes/ringbuffer/) (`stellar-ds/ring-buffer`).
- **Need O(1) middle removal or reordering via handles (playlists, editor lines, custom caches)?** Use [`DoublyLinkedList<T>`](/api/classes/doublylinkedlist/) (`stellar-ds/linked-list`) with owner-tracked `ListNode<T>` handles.

### Bounded Caches

- **Need a bounded O(1) in-memory cache with LRU eviction?** Use [`LRUCache<K, V>`](/api/classes/lrucache/) (`stellar-ds/lru-cache`), backed by a single native `Map`.
- **Need an O(1) hot-key cache resistant to one-off scan pollution?** Use [`LFUCache<K, V>`](/api/classes/lfucache/) (`stellar-ds/lfu-cache`).

### Heaps, Trees, Tries & Graphs

- **Need repeated min/max extraction or priority scheduling (top-k, timers)?** Use [`BinaryHeap<T>`](/api/classes/binaryheap/) (`stellar-ds/heap`).
- **Need a priority queue with O(log n) priority updates or cancellation (Dijkstra, timers, job schedulers)?** Use [`IndexedBinaryHeap<K, V>`](/api/classes/indexedbinaryheap/) (`stellar-ds/indexed-heap`).
- **Need sorted keys/values with `floor`, `ceil`, or `range(low, high)` queries (time-series, order books, consistent hashing)?** Use [`TreeMap<K, V>`](/api/classes/treemap/) (`stellar-ds/tree-map`) or [`TreeSet<T>`](/api/classes/treeset/) (`stellar-ds/tree-set`).
- **Need autocomplete, prefix search, or longest-prefix route matching?** Use [`TrieMap<V>`](/api/classes/triemap/) (`stellar-ds/trie`).
- **Need dependency DAGs, shortest paths, or graph traversal?** Use [`Graph<V, E>`](/api/classes/graph/) (`stellar-ds/graph`) with `bfs`, `dfs`, `topologicalSort`, and `dijkstra`.

### Sets, Connectivity & Range Queries

- **Need fast connectivity, deduplication, or equivalence grouping?** Use [`DisjointSet<T>`](/api/classes/disjointset/) (`stellar-ds/disjoint-set`) with path compression and union by size.
- **Need compact sets of non-negative integers or fast bitwise set operations?** Use [`BitSet`](/api/classes/bitset/) (`stellar-ds/bit-set`), backed by `Uint32Array`.
- **Need a tiny-memory probabilistic membership guard before DB/cache reads?** Use [`BloomFilter`](/api/classes/bloomfilter/) (`stellar-ds/bloom-filter`).
- **Need fast O(log n) prefix/range sums with frequent numeric updates (leaderboards, rolling totals)?** Use [`FenwickTree`](/api/classes/fenwicktree/) (`stellar-ds/fenwick-tree`).
- **Need O(log n) range min/max/sum or custom associative aggregates?** Use [`SegmentTree<T>`](/api/classes/segmenttree/) (`stellar-ds/segment-tree`).

## Time Complexity Summary

| Structure                                                    | Insert                      | Remove                   | Query / Peek                               | Build          |
| ------------------------------------------------------------ | --------------------------- | ------------------------ | ------------------------------------------ | -------------- |
| [`Stack<T>`](/api/classes/stack/)                            | `push` O(1)\*               | `pop` O(1)               | `peek` O(1)                                | O(n)           |
| [`Deque<T>`](/api/classes/deque/)                            | `pushFront`/`Back` O(1)\*   | `popFront`/`Back` O(1)\* | `peek*` / `at` O(1)                        | O(n)           |
| [`Queue<T>`](/api/classes/queue/)                            | `enqueue` O(1)\*            | `dequeue` O(1)\*         | `peek` O(1)                                | O(n)           |
| [`DoublyLinkedList<T>`](/api/classes/doublylinkedlist/)      | `push*`/`insert*` O(1)      | `pop*`/`remove` O(1)     | `peek*` O(1)                               | O(n)           |
| [`BinaryHeap<T>`](/api/classes/binaryheap/)                  | `push` O(log n)             | `pop`/`replace` O(log n) | `peek` O(1)                                | O(n) (Floyd)   |
| [`LRUCache<K, V>`](/api/classes/lrucache/)                   | `set` O(1)                  | `delete`/`evict` O(1)    | `get`/`peek` O(1)                          | O(n)           |
| [`DisjointSet<T>`](/api/classes/disjointset/)                | `add` O(1)\* / `union` α(n) | —                        | `find`/`connected` O(α(n))                 | O(n)           |
| [`RingBuffer<T>`](/api/classes/ringbuffer/)                  | `push` O(1)                 | `popFront`/`Back` O(1)   | `peek*` / `at` O(1)                        | O(n)           |
| [`BitSet`](/api/classes/bitset/)                             | `set`/`toggle` O(1)\*       | `unset` O(1)             | `has` O(1)                                 | O(n)           |
| [`TrieMap<V>`](/api/classes/triemap/)                        | `set` O(m)                  | `delete` O(m)            | `get`/`longestPrefixOf` O(m)               | O(total chars) |
| [`IndexedBinaryHeap<K, V>`](/api/classes/indexedbinaryheap/) | `set` O(log n)              | `pop`/`delete` O(log n)  | `peek`/`get` O(1)                          | O(n) (Floyd)   |
| [`Graph<V, E>`](/api/classes/graph/)                         | `addVertex`/`Edge` O(1)\*   | `removeEdge` O(1)        | `getEdge`/`hasEdge` O(1)                   | O(V + E)       |
| [`TreeMap<K, V>`](/api/classes/treemap/)                     | `set` O(log n)              | `delete` O(log n)        | `get`/`floor`/`ceil` O(log n)              | O(n log n)     |
| [`TreeSet<T>`](/api/classes/treeset/)                        | `add` O(log n)              | `delete` O(log n)        | `has`/`floor`/`ceil` O(log n)              | O(n log n)     |
| [`BloomFilter`](/api/classes/bloomfilter/)                   | `add` O(k)                  | —                        | `has` O(k)                                 | O(m / 32)      |
| [`FenwickTree`](/api/classes/fenwicktree/)                   | `add`/`set` O(log n)        | —                        | `prefixSum`/`rangeSum` O(log n), `at` O(1) | O(n)           |
| [`SegmentTree<T>`](/api/classes/segmenttree/)                | `set` O(log n)              | —                        | `query` O(log n), `at` O(1)                | O(n)           |
| [`LFUCache<K, V>`](/api/classes/lfucache/)                   | `set` O(1)                  | `delete`/`evict` O(1)    | `get`/`peek`/`frequency` O(1)              | O(n)           |

_\*Amortized due to power-of-2 buffer resizing._
