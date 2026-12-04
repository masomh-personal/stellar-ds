---
name: performance
description: Measures and improves stellar-ds runtime throughput, memory/GC behavior, and subpath bundle size starting from a baseline. Use when the user mentions performance, benchmarks, hot loops, memory leaks, or subpath size budgets.
---

# Performance

## Workflow

1. **Baseline first.** Measure before changing anything:
    - Build first: `env bun run build`.
    - Run benchmarks on both Bun (JSC) and Node.js (V8):
        - `env bun run bench`
        - `node benchmarks/queue-vs-array.mjs && node benchmarks/private-fields.mjs`
    - Check per-subpath gzipped budgets: `env bun run check:size`.
2. **Identify the bottleneck.** Common hotspots in data structures:
    - Polymorphic hidden classes caused by `delete` or inconsistent field initialization order.
    - Retained object references in popped ring-buffer slots or detached `ListNode` pointers.
    - Unnecessary allocations in hot loops or resize thrashing without hysteresis.
    - Modulo `%` instead of power-of-2 bitmasking (`index & (capacity - 1)`).
3. **Propose** the change with expected impact and readability/memory tradeoffs. Avoid speculative micro-optimizations.
4. **Verify** with the exact same benchmarks and size check, reporting before and after numbers.
