---
title: Choosing a Structure
description: Pick the right data structure for your workload and compare time complexities.
---

JavaScript's built-in `Array`, `Map`, and `Set` already cover most everyday needs. Reach for `stellar-ds` when native primitives hit O(n) bottlenecks or lack clear semantics.

## Decision Guide

- **Need LIFO stack semantics?** Use `Stack<T>` (`stellar-ds/stack`) for an explicit, minimal LIFO facade over a native array.
- **Need O(1) pushes/pops at both ends or sliding windows?** Use `Deque<T>` (`stellar-ds/deque`), backed by a power-of-2 ring buffer (`index & (capacity - 1)`).
- **Need a strict FIFO queue (BFS, task buffers)?** Use `Queue<T>` (`stellar-ds/queue`), composed over `Deque<T>` to avoid `Array.shift()`'s O(n) cost.
- **Need O(1) middle removal or reordering via handles (LRU caches, playlists, editor lines)?** Use `DoublyLinkedList<T>` (`stellar-ds/linked-list`) with owner-tracked `ListNode<T>` handles.
- **Need repeated min/max extraction or priority scheduling (Dijkstra, top-k, timers)?** Use `BinaryHeap<T>` (`stellar-ds/heap`).
- **Need a bounded O(1) in-memory cache with LRU eviction?** Use `LRUCache<K, V>` (`stellar-ds/lru-cache`), backed by a single native `Map`.
- **Need fast connectivity, deduplication, or equivalence grouping?** Use `DisjointSet<T>` (`stellar-ds/disjoint-set`) with path compression and union by size.
- **Need a fixed-size sliding window or telemetry buffer that overwrites oldest items?** Use `RingBuffer<T>` (`stellar-ds/ring-buffer`).
- **Need compact sets of non-negative integers or fast bitwise set operations?** Use `BitSet` (`stellar-ds/bit-set`), backed by `Uint32Array`.

## Time Complexity Summary

| Structure             | Insert                        | Remove                     | Peek                        | Random Access | Build from `n` items |
| --------------------- | ----------------------------- | -------------------------- | --------------------------- | ------------- | -------------------- |
| `Stack<T>`            | `push` O(1)*                  | `pop` O(1)                 | `peek` O(1)                 | —             | O(n)                 |
| `Deque<T>`            | `pushFront`/`pushBack` O(1)*  | `popFront`/`popBack` O(1)* | `peekFront`/`peekBack` O(1) | `at` O(1)     | O(n)                 |
| `Queue<T>`            | `enqueue` O(1)*               | `dequeue` O(1)*            | `peek` O(1)                 | —             | O(n)                 |
| `DoublyLinkedList<T>` | `push*`/`insert*` O(1)        | `pop*`/`remove` O(1)       | `peek*` O(1)                | —             | O(n)                 |
| `BinaryHeap<T>`       | `push` O(log n)               | `pop`/`replace` O(log n)   | `peek` O(1)                 | —             | O(n) (Floyd)         |
| `LRUCache<K, V>`      | `set` O(1)                    | `delete`/`evict` O(1)      | `get`/`peek` O(1)           | —             | O(n)                 |
| `DisjointSet<T>`      | `add` O(1)* / `union` O(α(n)) | —                          | `find`/`connected` O(α(n))  | —             | O(n)                 |
| `RingBuffer<T>`       | `push` O(1)                   | `popFront`/`popBack` O(1)  | `peekFront`/`peekBack` O(1) | `at` O(1)     | O(n)                 |
| `BitSet`              | `set`/`toggle` O(1)*          | `unset` O(1)               | `has` O(1)                  | —             | O(n)                 |

_\*Amortized due to power-of-2 buffer resizing._
