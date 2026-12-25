## What the results say

Lifetime (`ttl`) cases use `ExpiringLRUCache`; other cache cases use `LRUCache`. "Slower" and "faster" compare median time per operation. Ranges span the sizes and key types of each case.

### Where `stellar-ds` does well

- **One small, dependency-free package:** most single imports here are smaller than the alternative. The bundle size tables show the exceptions.
- **Heaps:** `BinaryHeap` replaces the top, a pop then a push, as fast as or faster than `heap-js` and `tinyqueue` in every case. It also builds as fast as or faster than `heap-js`.
- **Caches with a lifetime, same clock:** with the cached clock of `lru-cache` turned off, `ExpiringLRUCache` is within about 10% of it on Node and slightly faster on Bun. It retains about the same memory, and its cached reads beat `quick-lru`.
- **Sorted map reads and writes:** `TreeMap` builds and deletes faster than `sorted-btree` in every case, and is usually faster at `get` and `floor`.
- **Deque on Node:** within 5% of `denque`, with about the same memory.
- **Plain caches against `quick-lru`:** cached reads are usually faster. `quick-lru` is often faster on mixed traffic.

### Where others are ahead

- **Caches with a lifetime, default settings:** `lru-cache` caches the clock, which makes its cached reads 1.7x to 3.2x faster and mixed traffic about 1.2x to 1.4x faster.
- **Plain caches:** `mnemonist` and `tiny-lru` are usually faster, often by a wide margin. `lru-cache` is faster in most cases, by up to 1.5x.
- **Cache memory:** `LRUCache` retains more than every other plain cache here, from about 1.3x to over 6x at medium and large sizes.
- **Range scans and iteration:** `sorted-btree` scans ranges about 2x to 4x faster than `TreeMap`, and usually iterates faster. `TreeMap` also retains about twice the memory.
- **Building a heap:** `tinyqueue` and `mnemonist` are often quicker, up to about 2.4x. `mnemonist` is also up to about 20% faster at replacing the top with some keys, and `BinaryHeap` retains up to about 30% more memory than some of them.
- **Queues and deques:** `denque` is faster than `Queue` in most cases, about 2x for a steady queue on Bun. On Bun it is also 1.2x to 1.3x faster than `Deque`. `mnemonist` `FixedDeque` beats `Deque` on both runtimes and retains less memory, but cannot grow. `mnemonist` `Queue` also retains less memory than `Queue`.

### Which to use

Use [lru-cache](https://www.npmjs.com/package/lru-cache) when reads with a lifetime are on a hot path or you need background refresh, and [sorted-btree](https://www.npmjs.com/package/sorted-btree) when you mostly scan ranges. Choose `stellar-ds` when you want several structures with one typed API and no dependencies. For most applications these differences are small beside I/O and business logic.
