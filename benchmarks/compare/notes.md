## What the results say

Lifetime (`ttl`) cases use `ExpiringLRUCache`; other cache cases use `LRUCache`. "Slower" and "faster" compare median time per operation. Ranges span the sizes and key types of each case.

### Where `stellar-ds` does well

- **One small, dependency-free package:** most single imports here are smaller than the alternative. The bundle size tables show the exceptions.
- **Heaps:** `BinaryHeap` builds as fast as or faster than `heap-js` in every case. Replacing the top, a pop then a push, is also as fast or faster than `heap-js` and `tinyqueue` in every case on Node, and in most on Bun.
- **Caches with a lifetime, same clock:** with the cached clock of `lru-cache` turned off, `ExpiringLRUCache` is within about 20% of it on Node and slightly faster on Bun. It retains up to about 20% more memory, and its cached reads beat `quick-lru`.
- **Sorted map reads and writes:** `TreeMap` builds and deletes faster than `sorted-btree` in every case, and is usually faster at `get` and `floor`.
- **Deque on Node:** within 5% of `denque`, with about the same memory.
- **Plain caches against `quick-lru`:** cached reads are usually faster. `quick-lru` is often faster on mixed traffic.
- **Moving items on a map:** `SpatialIndex` moves an item a short way 1.6x to 2.7x faster than `rbush`, which has to remove it and insert it again. It also searches up to 1.6x faster on Bun, and ties on Node.
- **Large leaderboards that change often:** `RankedMap` updates a score faster than a hand-written sorted array, about 1.4x to 2.2x at 10,000 entries and 8x to 13x at 100,000.
- **Compound keys:** `TupleMap` looks keys up 1.5x to 5x faster than joined string keys.

### Where others are ahead

- **Caches with a lifetime, default settings:** `lru-cache` caches the clock, which makes its cached reads 1.8x to 3x faster and mixed traffic about 1.1x to 1.5x faster.
- **Plain caches:** `mnemonist` and `tiny-lru` are usually faster, often by a wide margin. `lru-cache` is faster in most cases, by up to 1.6x, though `LRUCache` often has the faster cached reads on Bun.
- **Cache memory:** at medium and large sizes, `LRUCache` retains more than every other plain cache here, from about 1.2x to over 6x.
- **Range scans and iteration:** `sorted-btree` scans ranges about 2x to 4x faster than `TreeMap`, and usually iterates faster. `TreeMap` also retains about twice the memory.
- **Building a heap:** `tinyqueue` and `mnemonist` are often quicker, up to about 2.4x. On Bun, replacing the top with object items can be up to 1.5x faster elsewhere. `mnemonist` is also faster at it with some keys, and `BinaryHeap` retains up to about 40% more memory than some of them.
- **Queues and deques:** `denque` is faster than `Queue` in most cases, about 2x for a steady queue on Bun. On Bun it is also 1.3x to 1.4x faster than `Deque`. `mnemonist` `FixedDeque` beats `Deque` on both runtimes and retains less memory, but cannot grow. `mnemonist` `Queue` also retains less memory than `Queue`.
- **Loading a spatial index:** `rbush` bulk-loads 1.1x to 3.1x faster, is a slightly smaller import, and `SpatialIndex` retains 1.3x to 2.2x the memory. On Node, `rbush` also adds items one at a time and deletes them up to 1.3x faster. Collision checks and long moves go either way.
- **Reading a leaderboard:** the sorted array reads ten entries from any rank 1.1x to 4.2x faster, and `RankedMap` retains up to about 16% more memory. With 100 entries it also updates 1.7x to 2x faster, and with 10,000 or more it builds 1.4x to 1.9x faster.
- **Nested `Map`s:** writing them yourself is usually faster than `TupleMap`, by up to 1.5x for lookups, 1.8x for builds and 2x for deletes, with about the same memory.
- **Compound key memory:** when every first part is different, `TupleMap` retains about 2.3x to 6x as much as joined string keys. When 50 keys share each first part, it usually retains less.

### Which to use

Use [lru-cache](https://www.npmjs.com/package/lru-cache) when reads with a lifetime are on a hot path or you need background refresh, [sorted-btree](https://www.npmjs.com/package/sorted-btree) when you mostly scan ranges, and [rbush](https://www.npmjs.com/package/rbush) when you load a large spatial index once and rarely move items. Choose `stellar-ds` when you want several structures with one typed API and no dependencies. For most applications these differences are small beside I/O and business logic.
