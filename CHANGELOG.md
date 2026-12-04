# Changelog

All notable changes to `stellar-ds` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - Unreleased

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
