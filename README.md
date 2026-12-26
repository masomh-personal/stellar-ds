<p align="center">
  <a href="https://stellar-ds.hamadeh.dev">
    <img src="https://stellar-ds.hamadeh.dev/favicon.svg" alt="stellar-ds logo" width="64" height="64" />
  </a>
</p>

<h1 align="center">stellar-ds</h1>

<p align="center">
  <strong>The data structures JavaScript doesn't ship, in one typed package with no runtime dependencies.</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/stellar-ds"><img src="https://img.shields.io/npm/v/stellar-ds?color=8ecae6&label=npm" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/stellar-ds?activeTab=dependencies"><img src="https://img.shields.io/badge/dependencies-0-95d5b2" alt="zero dependencies" /></a>
  <a href="https://stellar-ds.hamadeh.dev/guides/design-contract/"><img src="https://img.shields.io/badge/TypeScript-types%20included-c4b5fd" alt="TypeScript types included" /></a>
  <a href="https://github.com/masomh-personal/stellar-ds/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-94a3b8" alt="License: MIT" /></a>
  <a href="https://stellar-ds.hamadeh.dev"><img src="https://img.shields.io/badge/docs-stellar--ds.hamadeh.dev-8ecae6" alt="Docs" /></a>
</p>

Queues, heaps, caches, sorted maps, interval, spatial and prefix indexes, graphs and more: 35 structures that work the same way, instead of a different package and API for each.

- **One dependency to audit.** No runtime dependencies, so nothing else enters your lockfile.
- **Small imports.** Minified and gzipped, `BinaryHeap`, `Queue` and `Deque` are each under 1 KB, and `TreeMap` is about 1.5 KB.
- **A fast sorted map.** `TreeMap` built and deleted faster than [sorted-btree](https://www.npmjs.com/package/sorted-btree) in every [measured case](https://stellar-ds.hamadeh.dev/guides/comparisons/).
- **Predictable behavior.** Actionable errors, `undefined` on empty reads and iterators that fail fast.

```bash
npm install stellar-ds
# or: bun add stellar-ds, pnpm add stellar-ds
```

## Common problems

| You searched for                  | Use                                              | What you get                                     |
| --------------------------------- | ------------------------------------------------ | ------------------------------------------------ |
| Cache with expiry                 | `ExpiringLRUCache` with `ttl`                    | Lazy expiry, weight limits and one evict hook    |
| Find overlapping bookings         | `IntervalMultiMap` or `IntervalTree`             | Closed or half-open bounds, O(log n) clash check |
| Build order and dependency cycles | `topologicalLayers` and `findCycle`              | Parallel batches, or the loop that blocks them   |
| Shortest path with the route      | `shortestPath`                                   | Distance and path, stops at the goal             |
| Next or previous key              | `higher` and `lower` on `TreeMap` and `TreeSet`  | O(log n) strict neighbors                        |
| Leaderboard rank and top players  | `RankedMap`                                      | O(log n) rank and position as scores change      |
| What is inside this area          | `SpatialIndex`                                   | R-tree search while items move                   |
| Map keyed by two or more values   | `TupleMap`                                       | No joined strings, lists keys by leading parts   |
| Take the smallest or largest key  | `popMin` and `popMax` on `TreeMap` and `TreeSet` | O(log n) remove and return                       |

```ts
import { ExpiringLRUCache } from "stellar-ds/expiring-lru-cache";
import { IntervalMultiMap } from "stellar-ds/interval-multi-map";

const sessions = new ExpiringLRUCache<string, string>(1000, { ttl: 30_000 });
sessions.set("s1", "Ada");

const room = new IntervalMultiMap<string>({ bounds: "[)" }).add(9, 10, "Ada");
console.log(room.hasOverlap(10, 11)); // false: back-to-back is fine
```

## Example

A job scheduler that runs the most urgent job first and caches recent results:

```ts
import { LRUCache } from "stellar-ds/lru-cache";
import { PriorityQueue } from "stellar-ds/priority-queue";

const jobs = new PriorityQueue<{ name: string; rank: number }>(
    (a, b) => a.rank - b.rank
);
jobs.enqueue({ name: "email", rank: 2 });
jobs.enqueue({ name: "billing", rank: 1 });
jobs.enqueue({ name: "report", rank: 2 });

console.log(jobs.dequeue()?.name); // billing
console.log(jobs.dequeue()?.name); // email (same rank as report, added first)

const results = new LRUCache<string, number>(2);
results.set("a", 1).set("b", 2);
results.get("a"); // "a" is now the most recently used
results.set("c", 3); // evicts "b"
console.log([...results.keys()]); // [ 'a', 'c' ]
```

## Why not native collections or your own code?

Keep `Array`, `Map` and `Set` for simple lookups and short lists. Reach for `stellar-ds` when the native version means extra work:

| You need                             | With native collections        | With `stellar-ds`                  |
| ------------------------------------ | ------------------------------ | ---------------------------------- |
| The most urgent item                 | Sort again after inserting     | `BinaryHeap` inserts in O(log n)   |
| The nearest key at or below a value  | Scan every key                 | `TreeMap.floor` in O(log n)        |
| A size-limited cache or one with TTL | Track recency and timers       | `LRUCache` or `ExpiringLRUCache`   |
| Every key with a given prefix        | Scan every key                 | `TrieMap.prefixKeys`               |
| A shortest path                      | Write the graph and the search | `Graph` with `dijkstra` or `aStar` |

Writing your own is reasonable for one small case. The library already handles the parts that are easy to get wrong:

- **Tested against simple models.** Seeded randomized tests compare structures with plain reference implementations. CI requires 100% function coverage and 98% line coverage.
- **Predictable errors.** Invalid arguments throw `TypeError` or `RangeError` with the received value. Reading from an empty collection returns `undefined`.
- **Safe iteration.** Changing a collection while iterating it throws instead of skipping items. Fixed-length trees read live values.
- **Small imports.** Each structure has its own subpath, and the package is marked side-effect free.
- **Readable source.** The TypeScript source ships in the package, so "go to definition" opens it.

Measured speed and memory comparisons, including cases where native code wins, are in the [benchmarks](https://stellar-ds.hamadeh.dev/guides/benchmarks/). See also [when to switch from native collections](https://stellar-ds.hamadeh.dev/guides/structures-cookbook/#when-to-switch-from-native-collections).

### When to pick something else

The [comparison page](https://stellar-ds.hamadeh.dev/guides/comparisons/) publishes every measured case, wins and losses. Another package fits better here:

| If you need                                          | Consider                                                   |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| Cache lifetimes on a hot path, or background refresh | [lru-cache](https://www.npmjs.com/package/lru-cache)       |
| A large spatial index loaded once, rarely changed    | [rbush](https://www.npmjs.com/package/rbush)               |
| Mostly range scans over a sorted map                 | [sorted-btree](https://www.npmjs.com/package/sorted-btree) |
| Structures not listed here, or CommonJS builds       | [mnemonist](https://www.npmjs.com/package/mnemonist)       |
| Graph analytics, layouts or serialization            | [graphology](https://www.npmjs.com/package/graphology)     |

## Find a structure

Import from a subpath, or import any of the 35 structures from `stellar-ds`. There are 36 subpaths including `stellar-ds/compare`, which provides `defaultCompare` and `reverseCompare`. For help choosing, see [Choosing a structure](https://stellar-ds.hamadeh.dev/guides/choosing-a-structure/).

### Queues, stacks and lists

| Structure                                                                        | Import                          | Use it for                              | Key costs                                                  |
| -------------------------------------------------------------------------------- | ------------------------------- | --------------------------------------- | ---------------------------------------------------------- |
| [Stack](https://stellar-ds.hamadeh.dev/api/classes/stack/)                       | `stellar-ds/stack`              | Last in, first out                      | O(1) amortized `push`, O(1) `pop`                          |
| [Queue](https://stellar-ds.hamadeh.dev/api/classes/queue/)                       | `stellar-ds/queue`              | First in, first out                     | O(1) amortized `enqueue` and `dequeue`                     |
| [Deque](https://stellar-ds.hamadeh.dev/api/classes/deque/)                       | `stellar-ds/deque`              | Adding and removing at both ends        | O(1) amortized push and pop, O(1) `at`                     |
| [RingBuffer](https://stellar-ds.hamadeh.dev/api/classes/ringbuffer/)             | `stellar-ds/ring-buffer`        | The latest N items                      | O(1) `push`, overwrites the oldest                         |
| [DoublyLinkedList](https://stellar-ds.hamadeh.dev/api/classes/doublylinkedlist/) | `stellar-ds/linked-list`        | Moving or removing items by node handle | O(1) insert, remove and move                               |
| [SinglyLinkedList](https://stellar-ds.hamadeh.dev/api/classes/singlylinkedlist/) | `stellar-ds/singly-linked-list` | One-way list                            | O(1) at both ends except removing the back, O(n) `reverse` |

### Priority queues

| Structure                                                                          | Import                      | Use it for                                   | Key costs                             |
| ---------------------------------------------------------------------------------- | --------------------------- | -------------------------------------------- | ------------------------------------- |
| [BinaryHeap](https://stellar-ds.hamadeh.dev/api/classes/binaryheap/)               | `stellar-ds/heap`           | Always taking the smallest or largest item   | O(log n) `push` and `pop`, O(n) build |
| [PriorityQueue](https://stellar-ds.hamadeh.dev/api/classes/priorityqueue/)         | `stellar-ds/priority-queue` | Priorities where ties leave in arrival order | O(log n) `enqueue` and `dequeue`      |
| [IndexedBinaryHeap](https://stellar-ds.hamadeh.dev/api/classes/indexedbinaryheap/) | `stellar-ds/indexed-heap`   | Changing or cancelling a queued priority     | O(log n) `set` and `delete`           |

### Caches

| Structure                                                                        | Import                          | Use it for                               | Key costs                     |
| -------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------- | ----------------------------- |
| [LRUCache](https://stellar-ds.hamadeh.dev/api/classes/lrucache/)                 | `stellar-ds/lru-cache`          | Evicting the least recently used entry   | Expected O(1) `get` and `set` |
| [ExpiringLRUCache](https://stellar-ds.hamadeh.dev/api/classes/expiringlrucache/) | `stellar-ds/expiring-lru-cache` | LRU with expiry and weight limits        | Expected O(1) `get` and `set` |
| [LFUCache](https://stellar-ds.hamadeh.dev/api/classes/lfucache/)                 | `stellar-ds/lfu-cache`          | Evicting the least frequently used entry | Expected O(1) `get` and `set` |

### Sorted data, ranks and areas

| Structure                                                                        | Import                          | Use it for                             | Key costs                                         |
| -------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------- | ------------------------------------------------- |
| [TreeMap](https://stellar-ds.hamadeh.dev/api/classes/treemap/)                   | `stellar-ds/tree-map`           | Nearest key and range queries          | O(log n) `floor` and `ceil`, O(log n + k) `range` |
| [TreeSet](https://stellar-ds.hamadeh.dev/api/classes/treeset/)                   | `stellar-ds/tree-set`           | Sorted unique values                   | O(log n) `add` and `delete`, O(log n + k) `range` |
| [SortedArray](https://stellar-ds.hamadeh.dev/api/classes/sortedarray/)           | `stellar-ds/sorted-array`       | Read-heavy sorted data with duplicates | O(log n) search, O(n) insert, O(1) `at`           |
| [SkipList](https://stellar-ds.hamadeh.dev/api/classes/skiplist/)                 | `stellar-ds/skip-list`          | Sorted unique values with range scans  | Expected O(log n) updates                         |
| [IntervalTree](https://stellar-ds.hamadeh.dev/api/classes/intervaltree/)         | `stellar-ds/interval-tree`      | Which time windows overlap this one    | O(log n) updates and `hasOverlap`                 |
| [IntervalMultiMap](https://stellar-ds.hamadeh.dev/api/classes/intervalmultimap/) | `stellar-ds/interval-multi-map` | Bookings that can share a time slot    | O(log n) `add` and `hasOverlap`                   |
| [RankedMap](https://stellar-ds.hamadeh.dev/api/classes/rankedmap/)               | `stellar-ds/ranked-map`         | Leaderboard ranks and top entries      | O(log n) `set`, `rankOf` and `at`                 |
| [SpatialIndex](https://stellar-ds.hamadeh.dev/api/classes/spatialindex/)         | `stellar-ds/spatial-index`      | Items inside an area, on a map         | Typically O(log n + k) `search`                   |

### Prefix search

| Structure                                                          | Import                  | Use it for                                   | Key costs                  |
| ------------------------------------------------------------------ | ----------------------- | -------------------------------------------- | -------------------------- |
| [TrieMap](https://stellar-ds.hamadeh.dev/api/classes/triemap/)     | `stellar-ds/trie`       | String keys with values, looked up by prefix | O(m) for a key of length m |
| [TrieSet](https://stellar-ds.hamadeh.dev/api/classes/trieset/)     | `stellar-ds/trie-set`   | Strings without values                       | O(m) `add` and `has`       |
| [RadixTree](https://stellar-ds.hamadeh.dev/api/classes/radixtree/) | `stellar-ds/radix-tree` | Prefix index with fewer nodes than a trie    | O(m) lookup                |

### Indexes and counting

| Structure                                                                      | Import                         | Use it for                                 | Key costs                       |
| ------------------------------------------------------------------------------ | ------------------------------ | ------------------------------------------ | ------------------------------- |
| [BiMap](https://stellar-ds.hamadeh.dev/api/classes/bimap/)                     | `stellar-ds/bi-map`            | Looking up in both directions              | Expected O(1)                   |
| [MultiMap](https://stellar-ds.hamadeh.dev/api/classes/multimap/)               | `stellar-ds/multi-map`         | Several distinct values per key            | Expected O(1) `add`             |
| [OrderedMultiMap](https://stellar-ds.hamadeh.dev/api/classes/orderedmultimap/) | `stellar-ds/ordered-multi-map` | Several values per sorted key              | O(log d) for d distinct keys    |
| [MultiSet](https://stellar-ds.hamadeh.dev/api/classes/multiset/)               | `stellar-ds/multi-set`         | Counting items and ranking the most common | Expected O(1) `add` and `count` |
| [TupleMap](https://stellar-ds.hamadeh.dev/api/classes/tuplemap/)               | `stellar-ds/tuple-map`         | Keys made of several values                | Expected O(m) for m key parts   |

### Sets, connectivity and range sums

| Structure                                                                    | Import                        | Use it for                                             | Key costs                             |
| ---------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------ | ------------------------------------- |
| [DisjointSet](https://stellar-ds.hamadeh.dev/api/classes/disjointset/)       | `stellar-ds/disjoint-set`     | Which items are connected                              | O(α(n)) amortized `union` and `find`  |
| [BitSet](https://stellar-ds.hamadeh.dev/api/classes/bitset/)                 | `stellar-ds/bit-set`          | Dense sets of small integers                           | O(1) `has`, word-level set operations |
| [BloomFilter](https://stellar-ds.hamadeh.dev/api/classes/bloomfilter/)       | `stellar-ds/bloom-filter`     | Ruling out keys never added, with some false positives | O(key length + k) for k probes        |
| [CountMinSketch](https://stellar-ds.hamadeh.dev/api/classes/countminsketch/) | `stellar-ds/count-min-sketch` | Approximate counts in fixed memory                     | May overcount, never undercounts      |
| [FenwickTree](https://stellar-ds.hamadeh.dev/api/classes/fenwicktree/)       | `stellar-ds/fenwick-tree`     | Running sums that change                               | O(log n) `add` and `rangeSum`         |
| [SegmentTree](https://stellar-ds.hamadeh.dev/api/classes/segmenttree/)       | `stellar-ds/segment-tree`     | Range minimum, maximum or custom combine               | O(log n) `set` and `query`            |

### Graphs

| Structure                                                  | Import             | Use it for                            | Key costs                                 |
| ---------------------------------------------------------- | ------------------ | ------------------------------------- | ----------------------------------------- |
| [Graph](https://stellar-ds.hamadeh.dev/api/classes/graph/) | `stellar-ds/graph` | Dependencies, routes and connectivity | BFS, DFS and topological sort in O(V + E) |

The graph subpath also exports `bfs`, `dfs`, `topologicalSort`, `topologicalLayers`, `findCycle`, `shortestPath`, `dijkstra`, `aStar`, `minimumSpanningTree`, `hasCycle`, `connectedComponents` and `stronglyConnectedComponents`.

Costs count comparisons and combines as one operation. Native map and set costs are expected. `BloomFilter` and `CountMinSketch` cannot list their inputs. Other collections share `size`, `isEmpty`, `clear()`, `toArray()` and iteration.

## Runtime & TypeScript Support

The package ships ES2022 modules only. CI runs Node.js smoke tests on 22, 24 and 26, and the unit suite on Bun. On Node.js 22.12 and later, `require()` can load them too, but there is still no CommonJS build.

For modern browsers, resolve package imports with a bundler or import map. Use an npm-aware bundler for Workers or an `npm:` specifier in Deno. For server rendering, create mutable collections per request unless you intend to share state.

### TypeScript

Types are included. Use `"moduleResolution": "NodeNext"` or `"Bundler"` to resolve package exports. CI checks consumer declarations and snippets with TypeScript 5.9 and 7.

## Documentation

- [Guides and examples](https://stellar-ds.hamadeh.dev): getting started, choosing a structure, design contract and cookbook recipes.
- [API reference](https://stellar-ds.hamadeh.dev/api/readme/): every class and function with costs and examples.
- [Benchmarks](https://stellar-ds.hamadeh.dev/guides/benchmarks/): reproducible Node.js and Bun measurements against simple baselines.
- [Library comparisons](https://stellar-ds.hamadeh.dev/guides/comparisons/): time, memory and bundle size against popular packages.
- [Specification](https://github.com/masomh-personal/stellar-ds/blob/main/docs/spec.md): behavior, errors and structural rules.
- [Changelog](https://github.com/masomh-personal/stellar-ds/blob/main/CHANGELOG.md): reviewed notes for each [GitHub release](https://github.com/masomh-personal/stellar-ds/releases).

## License

[MIT](https://github.com/masomh-personal/stellar-ds/blob/main/LICENSE)
