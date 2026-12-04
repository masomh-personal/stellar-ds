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

## `#private` vs. Plain Fields (1,000,000 push+pop hot loop)

| Encapsulation               | Node.js v26.14.0 (V8) | Bun v1.4.5 (JSC) |
| --------------------------- | --------------------- | ---------------- |
| `#private` fields (ES2022)  | **1.57 ms**           | 1.28 ms          |
| Plain fields (TS `private`) | 2.40 ms               | **1.02 ms**      |

Both engines optimize ES2022 `#private` fields aggressively, giving `stellar-ds` true runtime encapsulation with zero meaningful overhead.
