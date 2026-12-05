---
title: Benchmarks
description: Reproducible benchmarks comparing stellar-ds structures against naive baselines on Node.js (V8) and Bun (JavaScriptCore).
---

Benchmarks are committed in `benchmarks/` and run directly against the compiled pure-ESM `dist/` output on both **Node.js v26.14.0 (V8)** and **Bun v1.4.5 (JSC)** (best of 5 local runs).

```bash title="Terminal"
bun run build
bun run bench
node benchmarks/queue-vs-array.mjs
node benchmarks/private-fields.mjs
node benchmarks/structures.mjs
```

## FIFO Throughput

50,000 enqueues followed by 50,000 dequeues (`benchmarks/queue-vs-array.mjs`):

| Implementation                   |            Node (V8) |            Bun (JSC) | V8 Speedup |
| -------------------------------- | -------------------: | -------------------: | ---------: |
| `Deque` (power-of-2 ring buffer) | **0.46 ms** · 218M/s | **0.66 ms** · 151M/s |   **118x** |
| `Queue` (wraps `Deque`)          | **0.59 ms** · 171M/s | **0.48 ms** · 207M/s |    **92x** |
| `DoublyLinkedList`               |     0.83 ms · 120M/s |     0.54 ms · 185M/s |        65x |
| `Array.push` + `Array.shift`     |    54.33 ms · 1.8M/s |      1.41 ms · 71M/s |   baseline |

On V8, `Deque` is **~118x faster** than `Array.shift()` because `Array.shift()` copies elements in O(n) while `Deque` advances a bitmasked head index in O(1) with contiguous memory locality.

## Head-to-Head vs. Naive Baselines

Measured via `benchmarks/structures.mjs` comparing `stellar-ds` structures directly against common naive JavaScript implementations.

### Bounded Window (100k pushes, capacity 512)

| Implementation             |            Node (V8) |            Bun (JSC) | V8 Speedup |
| -------------------------- | -------------------: | -------------------: | ---------: |
| `RingBuffer`               | **0.13 ms** · 774M/s | **0.23 ms** · 437M/s |  **17.9x** |
| `Array.push` + `shift` cap |    2.33 ms · 42.9M/s |    3.14 ms · 31.9M/s |   baseline |

### Integer Set Operations (10k elements + union/intersect)

| Implementation           |             Node (V8) |             Bun (JSC) | V8 Speedup |
| ------------------------ | --------------------: | --------------------: | ---------: |
| `BitSet` (`Uint32Array`) | **0.10 ms** · 98.6M/s | **0.17 ms** · 58.4M/s |   **8.7x** |
| Native `Set<number>`     |     0.87 ms · 11.5M/s |     0.41 ms · 24.2M/s |   baseline |

### Range Sums (N = 4,096; 20k updates + 20k queries)

| Implementation               |             Node (V8) |              Bun (JSC) | V8 Speedup |
| ---------------------------- | --------------------: | ---------------------: | ---------: |
| `FenwickTree` (O(log n))     | **0.62 ms** · 64.8M/s | **0.31 ms** · 130.9M/s |  **35.9x** |
| `SegmentTree.sum` (O(log n)) | **1.10 ms** · 36.4M/s |      1.53 ms · 26.2M/s |  **20.2x** |
| Naive `Array` loop (O(n))    |     22.26 ms · 1.8M/s |      19.55 ms · 2.0M/s |   baseline |

### Prefix Search (5k routes, 5k prefix scans)

| Implementation             |             Node (V8) |             Bun (JSC) | V8 Speedup |
| -------------------------- | --------------------: | --------------------: | ---------: |
| `TrieMap.prefixKeys`       | **111.11 ms** · 45k/s | **35.19 ms** · 142k/s |   **3.8x** |
| `Array.filter(startsWith)` |   425.26 ms · 11.8k/s |   121.45 ms · 41.2k/s |   baseline |

## Standalone Structure Workloads

Throughput across the remaining `stellar-ds` structures in `benchmarks/structures.mjs`:

| Structure           | Workload                           |         Node (V8) |         Bun (JSC) |
| ------------------- | ---------------------------------- | ----------------: | ----------------: |
| `LRUCache`          | 100k mixed `set` / `get`           | 2.87 ms · 34.8M/s | 1.25 ms · 80.0M/s |
| `LFUCache`          | 100k mixed `set` / `get`           | 3.39 ms · 29.5M/s | 1.58 ms · 63.3M/s |
| `TreeMap`           | 20k inserts + 20k `floor`          | 2.05 ms · 19.5M/s | 1.70 ms · 23.5M/s |
| `IndexedBinaryHeap` | 20k `set` + 20k update + 20k `pop` | 10.58 ms · 5.7M/s |  9.08 ms · 6.6M/s |
| `DisjointSet`       | 50k `union` + 50k `connected`      | 2.96 ms · 33.8M/s | 2.26 ms · 44.2M/s |
| `BloomFilter`       | 50k `add` + 50k `has`              | 9.33 ms · 10.7M/s | 8.36 ms · 12.0M/s |
| `topologicalSort`   | Graph (2,000 V, 6,000 E)           |  0.78 ms · 2.6M/s |  0.45 ms · 4.5M/s |
| `dijkstra`          | Graph (2,000 V, 6,000 E)           |  0.63 ms · 3.2M/s |  0.51 ms · 3.9M/s |

## `#private` vs. Plain Fields

1,000,000 push + pop hot loop (`benchmarks/private-fields.mjs`):

| Encapsulation               |   Node (V8) |   Bun (JSC) |
| --------------------------- | ----------: | ----------: |
| `#private` fields (ES2022)  | **1.57 ms** |     1.28 ms |
| Plain fields (TS `private`) |     2.40 ms | **1.02 ms** |

Both engines optimize ES2022 `#private` fields aggressively, giving `stellar-ds` true runtime encapsulation with zero meaningful overhead.
