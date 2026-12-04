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

## Time Complexity Summary

| Structure             | Insert                       | Remove                     | Peek                        | Random Access | Build from `n` items |
| --------------------- | ---------------------------- | -------------------------- | --------------------------- | ------------- | -------------------- |
| `Stack<T>`            | `push` O(1)*                 | `pop` O(1)                 | `peek` O(1)                 | —             | O(n)                 |
| `Deque<T>`            | `pushFront`/`pushBack` O(1)* | `popFront`/`popBack` O(1)* | `peekFront`/`peekBack` O(1) | `at` O(1)     | O(n)                 |
| `Queue<T>`            | `enqueue` O(1)*              | `dequeue` O(1)*            | `peek` O(1)                 | —             | O(n)                 |
| `DoublyLinkedList<T>` | `push*`/`insert*` O(1)       | `pop*`/`remove` O(1)       | `peek*` O(1)                | —             | O(n)                 |
| `BinaryHeap<T>`       | `push` O(log n)              | `pop`/`replace` O(log n)   | `peek` O(1)                 | —             | O(n) (Floyd)         |

_\*Amortized due to power-of-2 buffer resizing._
