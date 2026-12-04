---
title: Benchmarks
description: Reproducible benchmarks comparing Deque, Queue, DoublyLinkedList, Array.shift(), and #private fields on Node.js and Bun.
---

Benchmarks are committed in `benchmarks/` and run directly against the compiled pure-ESM `dist/` output on both Node.js (V8) and Bun (JavaScriptCore).

```bash
bun run build
bun run bench
node benchmarks/queue-vs-array.mjs
node benchmarks/private-fields.mjs
node benchmarks/structures.mjs
```

## FIFO Throughput (50,000 enqueue + 50,000 dequeue)

Measured locally (best of 5 runs):

| Implementation                   | Node.js v26.14.0 (V8)    | Bun v1.4.5 (JSC)         |
| -------------------------------- | ------------------------ | ------------------------ |
| `Deque` (power-of-2 ring buffer) | **0.46 ms** (218M ops/s) | **0.66 ms** (151M ops/s) |
| `Queue` (wraps `Deque`)          | **0.59 ms** (171M ops/s) | **0.48 ms** (207M ops/s) |
| `DoublyLinkedList`               | 0.83 ms (120M ops/s)     | 0.54 ms (185M ops/s)     |
| `Array.push` + `Array.shift`     | 54.33 ms (1.8M ops/s)    | 1.41 ms (71M ops/s)      |

On V8, `Deque` is **~118x faster** than `Array.shift()` because `Array.shift()` copies elements in O(n) while `Deque` advances a bitmasked head index in O(1) with contiguous memory locality.

## Data Structure Workloads vs. Naive Baselines

Measured locally via `benchmarks/structures.mjs` (best of 5 runs):

| Workload                                        | Implementation               | Node.js v26.14.0 (V8)      | Bun v1.4.5 (JSC)           |
| ----------------------------------------------- | ---------------------------- | -------------------------- | -------------------------- |
| Bounded window (100k pushes, cap 512)           | `RingBuffer`                 | **0.13 ms** (773.9M ops/s) | **0.23 ms** (436.5M ops/s) |
|                                                 | `Array.push` + `shift` cap   | 2.33 ms (42.9M ops/s)      | 3.14 ms (31.9M ops/s)      |
| Integer set ops (10k elems + union/intersect)   | `BitSet` (`Uint32Array`)     | **0.10 ms** (98.6M ops/s)  | **0.17 ms** (58.4M ops/s)  |
|                                                 | Native `Set<number>` loop    | 0.87 ms (11.5M ops/s)      | 0.41 ms (24.2M ops/s)      |
| Range sums (N=4,096; 20k updates + 20k queries) | `FenwickTree` (O(log n))     | **0.62 ms** (64.8M ops/s)  | **0.31 ms** (130.9M ops/s) |
|                                                 | `SegmentTree.sum` (O(log n)) | **1.10 ms** (36.4M ops/s)  | **1.53 ms** (26.2M ops/s)  |
|                                                 | Naive `Array` loop (O(n))    | 22.26 ms (1.8M ops/s)      | 19.55 ms (2.0M ops/s)      |
| Prefix search (5k routes, 5k prefix scans)      | `TrieMap.prefixKeys`         | **111.11 ms** (45k ops/s)  | **35.19 ms** (142k ops/s)  |
|                                                 | `Array.filter(startsWith)`   | 425.26 ms (11.8k ops/s)    | 121.45 ms (41.2k ops/s)    |
| Bounded O(1) caches (100k mixed set/get)        | `LRUCache`                   | 2.87 ms (34.8M ops/s)      | 1.25 ms (80.0M ops/s)      |
|                                                 | `LFUCache`                   | 3.39 ms (29.5M ops/s)      | 1.58 ms (63.3M ops/s)      |
| Sorted map (20k inserts + 20k `floor`)          | `TreeMap` (Red-Black)        | 2.05 ms (19.5M ops/s)      | 1.70 ms (23.5M ops/s)      |
| Indexed PQ (20k set + 20k update + 20k pop)     | `IndexedBinaryHeap`          | 10.58 ms (5.7M ops/s)      | 9.08 ms (6.6M ops/s)       |
| Connectivity (50k unions + 50k `connected`)     | `DisjointSet`                | 2.96 ms (33.8M ops/s)      | 2.26 ms (44.2M ops/s)      |
| Probabilistic filter (50k adds + 50k `has`)     | `BloomFilter`                | 9.33 ms (10.7M ops/s)      | 8.36 ms (12.0M ops/s)      |
| Graph algorithms (2,000 V, 6,000 E)             | `topologicalSort`            | 0.78 ms (2.6M ops/s)       | 0.45 ms (4.5M ops/s)       |
|                                                 | `dijkstra`                   | 0.63 ms (3.2M ops/s)       | 0.51 ms (3.9M ops/s)       |

## `#private` vs. Plain Fields (1,000,000 push+pop hot loop)

| Encapsulation               | Node.js v26.14.0 (V8) | Bun v1.4.5 (JSC) |
| --------------------------- | --------------------- | ---------------- |
| `#private` fields (ES2022)  | **1.57 ms**           | 1.28 ms          |
| Plain fields (TS `private`) | 2.40 ms               | **1.02 ms**      |

Both engines optimize ES2022 `#private` fields aggressively, giving `stellar-ds` true runtime encapsulation with zero meaningful overhead.
