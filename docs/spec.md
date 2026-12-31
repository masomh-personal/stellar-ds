# `stellar-ds` Technical Specification (working tree)

## 1. Overview & Positioning

`stellar-ds` is a zero-dependency, pure-ESM, TypeScript-native data structures library targeting Node.js LTS, Bun, Deno, and modern browsers.

- **Package:** `stellar-ds`
- **Initial release:** `1.0.0`
- **Runtime dependencies:** `0` (`"dependencies": {}`)
- **Node.js support:** `"engines": { "node": ">=22" }` (CI tests Node 22, 24, and 26; tooling targets Node 26 Active LTS via `.node-version`)
- **Module format:** Pure ESM (`"type": "module"`, `"sideEffects": false`) with one subpath export per data structure plus a root barrel
- **Documentation site:** `https://stellar-ds.hamadeh.dev` (isolated Astro Starlight + `starlight-typedoc` site in `docs-site/`, sourced from TSDoc in `src/*.ts`)

### Audience & Purpose

Built for TypeScript developers who want small, strongly typed, tree-shakeable data structures missing from the JavaScript standard library, unified under one consistent, idiomatic API. Every implementation is written to a production-quality bar while remaining readable enough to serve as a reference implementation.

### Ecosystem Comparison

`stellar-ds` is intentionally focused. Prefer established alternatives when their tradeoffs fit your workload better:

- **`mnemonist`:** Broad catalog of specialized structures (Bloom filters, BK-trees, fixed-capacity typed-array queues) optimized for maximum raw throughput across JS/CJS/ESM. Prefer `mnemonist` if you need specialized structures not in `stellar-ds` or require CommonJS.
- **`heap-js`:** Mature standalone heap package with custom comparator and extra heap utilities. Prefer `heap-js` if you only want a battle-tested standalone heap with CJS support.
- **`lru-cache`:** Production-hardened LRU cache. `ExpiringLRUCache` covers lifetimes, weight limits and eviction callbacks, but `lru-cache` adds stale-while-revalidate, abortable fetch deduplication, stale reads, timer-based purging, a cached clock that makes reads with a lifetime cheaper, and CommonJS. Prefer it when you need those. Measured differences are in `benchmarks/compare`.
- **`graphology`:** Full graph ecosystem with layouts, metrics, serialization, and algorithms. Prefer `graphology` for graph analytics or visualization.

### Non-Goals

- Immutable / persistent data structures
- A full graph algorithms or analytics framework
- Drop-in replacements for native `Array`, `Map`, or `Set`
- CommonJS (`require`) output or legacy ES5 downleveling

---

## 2. Library Contract

Every structure in `stellar-ds` adheres to the following contract:

### 2.1 Architecture & Encapsulation

- Implemented as ES6 `class` declarations for shared prototype methods and monomorphic hidden classes.
- No inheritance hierarchies between structures (prefer composition, e.g., `Queue<T>` wraps `Deque<T>`).
- Internal state uses native `#private` fields (verified against TypeScript `private` via committed hot-loop benchmarks in `benchmarks/`).
- Strictly compatible with TypeScript 7 `strict`, `isolatedDeclarations`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, and `exactOptionalPropertyTypes`.

### 2.2 Construction & Static Factories

- Constructors require their essential dependencies explicitly (for example, `new BinaryHeap(compare)` always requires a `Comparator<T>`). No constructor-overload tricks to make comparators optional.
- Convenience defaults live on static factories: `BinaryHeap.min()`, `BinaryHeap.max()`, `IndexedBinaryHeap.min()`, `IndexedBinaryHeap.max()`, and `X.from(iterable, ...)`.
- `defaultCompare` orders numbers before bigints before strings. Within each type it uses relational `<` / `>` comparisons for `number | string | bigint`, never `a - b` (which fails on strings and overflows or produces `NaN` on `Infinity - Infinity`). On the fallback branch it establishes a total order on `NaN` (`NaN` equals `NaN` and sorts after every non-`NaN` number, including `Infinity`; `-0` and `+0` compare equal).
- Comparators must be pure and non-throwing. If a custom comparator throws mid-mutation, the structure is left in an unspecified state (matching Java `PriorityQueue` and `TreeMap`). `RankedMap` is stricter: see §3.27.

### 2.3 Shared Surface

Every iterable collection implements:

```ts
readonly size: number;
readonly isEmpty: boolean;
clear(): this;
[Symbol.iterator](): IterableIterator<T>;
toArray(): T[];
```

- Mutators that do not return a removed element or node handle return `this` to allow chaining (`push`, `enqueue`, `pushFront`, `pushBack`, `clear`, `moveToFront`, `moveToBack`).
- `DoublyLinkedList` insertion methods (`pushFront`, `pushBack`, `insertBefore`, `insertAfter`) return the newly created `ListNode<T>` handle so callers can perform O(1) subsequent operations.
- `toArray()` always returns a fresh shallow array copy in the same order as `[Symbol.iterator]()`. Mutating the returned array never mutates the collection.
- **Fixed-length structures (`FenwickTree`, `SegmentTree`):** `clear(): this` resets every slot to `0` or `identity` while keeping the fixed `size` unchanged. Iterators read live slots.
- **Non-iterable probabilistic structures (`BloomFilter`, `CountMinSketch`):** Both expose `size`, `isEmpty`, and `clear(): this` but intentionally omit `[Symbol.iterator]()` and `toArray()`.

### 2.4 Error Policy

Every thrown error must be actionable and follow a consistent **context + expected + received** format so callers immediately see what went wrong and how to fix it:

- **Invalid argument types (`TypeError`):**
    - Non-number passed to any numeric capacity, length, bit count, hash count, finite value, or index parameter.
    - Non-function comparator (`reverseCompare`, `BinaryHeap`, `IndexedBinaryHeap`, `TreeMap`, `TreeSet`, `PriorityQueue`, `RankedMap`, `SegmentTree` combine, `dijkstra` `getWeight`).
    - Non-string passed to `TrieMap`, `TrieSet` or `BloomFilter` methods.
    - Non-array `TupleMap` key or prefix, non-object `SpatialIndex` box, or a non-number `RankedMap` comparator result.
    - Non-`ListNode` passed to `DoublyLinkedList` node methods, direct runtime `ListNode` construction, non-`BitSet` passed to `BitSet` set operations, non-`Graph` passed to graph algorithms, or invalid `GraphOptions`.
- **Invalid argument values or state (`RangeError`):**
    - Out-of-range, negative, non-integer, or non-finite numeric arguments (`capacity`, `initialCapacity`, `initialBits`, `length`, `bitCount`, `hashCount`, `expectedItems`, `falsePositiveRate`, `FenwickTree` deltas/values, `dijkstra` edge weights, out-of-bounds indices including empty-structure messages).
    - Detached or foreign `ListNode` handles in `DoublyLinkedList`, and undirected graphs passed to `topologicalSort`.
    - Empty `TupleMap` keys, reversed or nonfinite `SpatialIndex` bounds, and a `NaN` `RankedMap` comparator result.
- **Empty reads:** Single-item reads such as `pop`, `peek`, `dequeue` and `at` return `undefined` when absent. `MultiMap.get` and `OrderedMultiMap.get` return fresh empty arrays for missing keys. Index validation above applies to checked operations, not `at` or `BitSet.has`.
- **`undefined` as a stored element:** All structures support `T` including `undefined` cleanly by tracking length/occupancy explicitly rather than testing `value !== undefined`.

### 2.5 Mutation-During-Iteration Semantics (Fail-Fast)

Every structurally mutable structure tracks an internal monotonic `#version` integer using Java `modCount` semantics: `#version` increments only when a mutation can change _which_ elements an iterator yields or _their order_ (insert, remove, clear, and explicit reorders such as `LRUCache.get`/`set`, `IndexedBinaryHeap.set`, and `DoublyLinkedList.moveToFront`/`moveToBack`).

- Reading or replacing the most recently used LRU entry and setting an identical indexed heap priority (`Object.is`) preserve active iterators. A changed priority may affect drain order and invalidates iterators.
- Pure value replacements for an existing key or slot do **not** increment `#version` and are safe during iteration: `TreeMap.set` (existing key), `TupleMap.set` (existing key), `RankedMap.set` (equal value), `SpatialIndex.set` (moving an item), `TrieMap.set` (existing key), `Graph.addEdge` (existing edge weight overwrite), `LFUCache.get` and `LFUCache.set` (existing key, since iteration follows insertion order), and `DisjointSet.union` on already-present elements.
- Fixed-length structures (`FenwickTree`, `SegmentTree`) have no structural mutations and do not track `#version`; their iterators read live slot values like `Array`.
- Every public iterator method (`[Symbol.iterator]`, `entries`, `keys`, `values`, `range`, `drain`, `prefixEntries`, `prefixKeys`, `vertices`, `edges`, `neighbors`) eagerly validates arguments and snapshots `const expectedVersion = this.#version` on invocation, before `.next()` is called.
- Each generator verifies `this.#version === expectedVersion` before entering its loop and immediately after every `yield` (before advancing pointers/indices or exiting), throwing `Error("<ClassName> was modified during iteration")` on pre-`.next()`, mid-iteration, current-node deletion, `clear()`, or final-element mutations. Mutating and immediately breaking out of a `for..of` loop does not throw.
- `BinaryHeap.prototype.drain()` and `IndexedBinaryHeap.prototype.drain()` return `IterableIterator<...>` and check `#version` eagerly and after each `yield`, throwing `Error("<ClassName> was modified during drain()")` on external mutations.
- Standalone graph traversals `bfs(graph, start)` and `dfs(graph, start)` snapshot the graph's version on invocation and throw `Error("Graph was modified during traversal")` if the graph is structurally mutated before or during traversal.

---

## 3. Public API Signatures

`LRUCache`, `ExpiringLRUCache`, `LFUCache`, `IndexedBinaryHeap`, `DisjointSet`, `TupleMap`, `RankedMap`, `SpatialIndex` and `BiMap` (keys and values) store `-0` as `+0`, like native `Map`. When `FenwickTree.add()` overflows, the `RangeError` names `FenwickTree.add() value`.

### Catalog extensions

All iterable extensions have the shared surface in §2.3 and fail fast on membership or order changes. `from(items)` consumes iteration order. Native map and set costs are expected, growth is amortized, and ordering and combining costs count calls to user functions. See the selection guide for retained and temporary storage.

| Export                 | Construction and operations                                                                                                                                                    | Order, cost and errors                                                                                                                                                                                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BiMap<K,V>`           | `new BiMap()`, `from(entries)`, `set(k,v)`, `get(k)`, `getKey(v)`, `has(k)`, `hasValue(v)`, `delete(k)`, `deleteValue(v)`                                                      | Insertion order pairs, expected O(1). Reject a different owner of the same value with `RangeError` before changing either index.                                                                                                                                                                |
| `MultiMap<K,V>`        | `new MultiMap()`, `from(entries)`, `add(k,v)`, `get(k)`, `has(k,v)`, `delete(k,v)`, `deleteKey(k)`, `keyCount`                                                                 | Distinct pairs grouped in key then value insertion order. Expected O(1) except copying a bucket of b values costs O(b).                                                                                                                                                                         |
| `OrderedMultiMap<K,V>` | `new OrderedMultiMap(compare)`, `from(entries,compare)`, same operations as MultiMap plus inclusive `range(low,high)`                                                          | Comparator key order, insertion order within keys. O(log d) for d distinct keys plus output.                                                                                                                                                                                                    |
| `MultiSet<T>`          | `new MultiSet()`, `from(items)`, `add(x)`, `count(x)`, `has(x)`, `delete(x)`, `deleteAll(x)`, `distinctSize`, `counts()`, `mostCommon(k)`                                      | Repeats occurrences grouped by first insertion. Expected O(1) operations. `counts()` yields distinct values with counts in first-insertion order and fails fast. `mostCommon(k)` returns the highest counts first, ties in first-insertion order, in O(d log d); `k` is a non-negative integer. |
| `SortedArray<T>`       | `new SortedArray(compare)`, `from(items,compare)`, `add(x)`, `delete(x)`, `has(x)`, `at(i)`, `lowerBound(x)`, `upperBound(x)`, `range(low,high)`                               | Stable sorted duplicates. O(log n) bounds, O(n) updates, O(1) indexed reads, O(log n + k) inclusive range.                                                                                                                                                                                      |
| `SkipList<T>`          | `new SkipList(compare, random?)`, `from(items,compare)`, `add(x)`, `has(x)`, `delete(x)`, `range(low,high)`                                                                    | Unique sorted items. Expected O(log n) search/update plus output, O(n) worst case.                                                                                                                                                                                                              |
| `IntervalTree<T>`      | `new IntervalTree(options?)`, `from(entries)`, `set(start,end,value)`, `get(start,end)`, `delete(start,end)`, `overlaps(start,end)`, `hasOverlap(start,end)`, `atPoint(point)` | Finite intervals keyed by endpoint pair, sorted by start then end. A second value at the same bounds replaces the first. Augmented AVL, O(log n) updates and `hasOverlap`, O(min(n, (k + 1) log n)) overlap traversal for k matches. See §3.23.                                                 |
| `RadixTree<V>`         | `new RadixTree()`, `from(entries)`, `set(key,value)`, `get(key)`, `has(key)`, `delete(key)`, `prefixEntries(prefix)`, `longestPrefixOf(text)`                                  | Compressed UTF-16 paths, depth-first child insertion order. O(m) character comparisons for lookup plus subtree traversal for enumeration.                                                                                                                                                       |
| `CountMinSketch`       | `new CountMinSketch(width,depth)`, `add(key)`, `estimate(key)`, `width`, `depth`                                                                                               | Non-iterable like BloomFilter. Counts string events, estimates can overcount. O(depth × (1 + key length)) time, O(width × depth) storage. Positive integer dimensions, depth <= 64 and product <= 2^30, invalid values throw `RangeError`.                                                      |

Wrong string, numeric or comparator types throw `TypeError`. Deletions return a boolean except `deleteAll`, which returns the removed count. Multi-map reads return detached arrays. Counts and sizes include duplicates when supported.

`connectedComponents(graph)` requires an undirected graph; `stronglyConnectedComponents(graph)` requires a directed graph. Both return `V[][]`. `hasCycle(graph)` supports both orientations. Except for amortized O(V + E α(V)) undirected cycle detection, these take O(V + E) time and at most O(V + E) space. Invalid instances throw `TypeError`, incompatible orientations throw `RangeError`.

### 3.1 `stellar-ds/compare`

```ts
export type Comparable = number | string | bigint;

export type Comparator<T> = (a: T, b: T) => number;

export function defaultCompare<T extends Comparable>(a: T, b: T): number;

export function reverseCompare<T>(compare: Comparator<T>): Comparator<T>;
```

- Within one type `defaultCompare(a, b)` returns `-1` if `a < b`, `1` if `a > b`, otherwise `0` (with `NaN` equal to `NaN` and greater than every non-`NaN` number; `-0` and `+0` compare equal).
- `reverseCompare(compare)` throws `TypeError` if `typeof compare !== "function"`; returns `(a, b) => compare(b, a)`.

---

### 3.2 `stellar-ds/stack`

LIFO facade backed by a native JavaScript array.

```ts
export class Stack<T> {
    constructor(initialItems?: Iterable<T>);

    static from<T>(items: Iterable<T>): Stack<T>;

    get size(): number;
    get isEmpty(): boolean;

    push(value: T): this;
    pop(): T | undefined;
    peek(): T | undefined;
    clear(): this;

    toArray(): T[];
    [Symbol.iterator](): IterableIterator<T>;
}
```

- **Order:** `new Stack([1, 2, 3])` pushes `1`, then `2`, then `3`, so `3` is on top (`peek() === 3`).
- **Iteration & `toArray()`:** Yields elements in LIFO order (top-to-bottom: `3, 2, 1`).
- **Complexity:** `push` O(1) amortized; `pop`, `peek`, `size`, `isEmpty`, `clear` O(1); `toArray`, `[Symbol.iterator]` O(n).

---

### 3.3 `stellar-ds/deque`

Double-ended queue backed by a power-of-2 circular ring buffer using bitmask indexing (`index & (capacity - 1)`).

```ts
export class Deque<T> {
    constructor(initialCapacity?: number);

    static from<T>(items: Iterable<T>): Deque<T>;

    get size(): number;
    get isEmpty(): boolean;

    pushFront(value: T): this;
    pushBack(value: T): this;
    popFront(): T | undefined;
    popBack(): T | undefined;
    peekFront(): T | undefined;
    peekBack(): T | undefined;
    at(index: number): T | undefined;
    clear(): this;

    toArray(): T[];
    [Symbol.iterator](): IterableIterator<T>;
}
```

- **Capacity & Growth:**
    - Minimum capacity is `16` (always a power of 2).
    - If `initialCapacity` is provided, it must be a finite non-negative integer `<= 2^30` (`1_073_741_824`); otherwise throws `RangeError`. Non-zero values are rounded up to the next power of 2 (at least `16`).
    - Doubles capacity when full.
    - Shrinks capacity by half when `size <= capacity / 4` and capacity is above the initial capacity (16 without a hint). Hysteresis prevents resize thrashing at power-of-2 boundaries.
    - `clear()` reallocates at the initial capacity.
    - Cleared/popped slots are set to `undefined` so unreachable object references can be garbage-collected immediately.
- **`at(index)`:** Supports non-negative indices (`0` = front) and negative indices (`-1` = back), matching `Array.prototype.at()`. Returns `undefined` if out of bounds or non-integer.
- **Iteration & `toArray()`:** Front-to-back order.
- **Complexity:** `pushFront`, `pushBack`, `popFront`, `popBack` O(1) amortized; `peekFront`, `peekBack`, `at`, `size`, `isEmpty` O(1); `constructor` and `clear` O(1) without a capacity, O(initial capacity) with one; `toArray`, `[Symbol.iterator]` O(n).

---

### 3.4 `stellar-ds/queue`

FIFO queue wrapping `Deque<T>` to expose a minimal, intention-revealing queue surface.

```ts
export class Queue<T> {
    constructor(initialCapacity?: number);

    static from<T>(items: Iterable<T>): Queue<T>;

    get size(): number;
    get isEmpty(): boolean;

    enqueue(value: T): this;
    dequeue(): T | undefined;
    peek(): T | undefined;
    clear(): this;

    toArray(): T[];
    [Symbol.iterator](): IterableIterator<T>;
}
```

- Delegates storage and capacity validation to an internal `Deque<T>` (same `RangeError` rules for `initialCapacity`).
- **Iteration & `toArray()`:** Front-to-back (FIFO dequeue order).
- **Complexity:** `enqueue`, `dequeue` O(1) amortized; `peek`, `size`, `isEmpty` O(1); `constructor` and `clear` O(1) without a capacity, O(initial capacity) with one; `toArray`, `[Symbol.iterator]` O(n).

---

### 3.5 `stellar-ds/linked-list`

Doubly linked list with typed `ListNode<T>` handles enabling O(1) splice and reorder operations.

```ts
export class ListNode<T> {
    value: T;

    get prev(): ListNode<T> | undefined;
    get next(): ListNode<T> | undefined;
}

export class DoublyLinkedList<T> {
    constructor(initialItems?: Iterable<T>);

    static from<T>(items: Iterable<T>): DoublyLinkedList<T>;

    get size(): number;
    get isEmpty(): boolean;
    get head(): ListNode<T> | undefined;
    get tail(): ListNode<T> | undefined;

    pushFront(value: T): ListNode<T>;
    pushBack(value: T): ListNode<T>;
    popFront(): T | undefined;
    popBack(): T | undefined;
    peekFront(): T | undefined;
    peekBack(): T | undefined;

    insertBefore(node: ListNode<T>, value: T): ListNode<T>;
    insertAfter(node: ListNode<T>, value: T): ListNode<T>;
    remove(node: ListNode<T>): T;
    moveToFront(node: ListNode<T>): this;
    moveToBack(node: ListNode<T>): this;
    clear(): this;

    toArray(): T[];
    [Symbol.iterator](): IterableIterator<T>;
}
```

- **Node Ownership & Safety:**
    - `ListNode<T>` tracks its owning `DoublyLinkedList<T>` internally.
    - Passing a non-`ListNode` value to `insertBefore`, `insertAfter`, `remove`, `moveToFront`, or `moveToBack` throws `TypeError`.
    - Passing a detached node (already removed or cleared) or a node owned by a different list throws `RangeError`.
    - Removing a node or calling `clear()` detaches all affected nodes (`prev`, `next`, and owner cleared to `undefined`) so stale handles cannot corrupt the list or retain references.
    - `moveToFront(head)` and `moveToBack(tail)` are valid O(1) no-ops (still validate ownership; do not increment `#version` if position did not change).
- **Iteration & `toArray()`:** Head-to-tail order, yielding `node.value`.
- **Complexity:** All insertion, removal, peek, and move operations are O(1); `clear`, `toArray`, `[Symbol.iterator]` are O(n).

---

### 3.6 `stellar-ds/heap`

Binary heap (min-heap or max-heap) with Floyd O(n) bottom-up heapify, atomic `replace`, and priority-ordered `drain`.

```ts
export class BinaryHeap<T> {
    constructor(compare: Comparator<T>, initialItems?: Iterable<T>);

    static min(initialItems?: Iterable<number>): BinaryHeap<number>;
    static min<T extends Comparable>(initialItems?: Iterable<T>): BinaryHeap<T>;
    static min<T>(
        compare: Comparator<T>,
        initialItems?: Iterable<T>
    ): BinaryHeap<T>;

    static max(initialItems?: Iterable<number>): BinaryHeap<number>;
    static max<T extends Comparable>(initialItems?: Iterable<T>): BinaryHeap<T>;
    static max<T>(
        compare: Comparator<T>,
        initialItems?: Iterable<T>
    ): BinaryHeap<T>;

    static from<T>(items: Iterable<T>, compare: Comparator<T>): BinaryHeap<T>;

    get size(): number;
    get isEmpty(): boolean;

    peek(): T | undefined;
    push(value: T): this;
    pop(): T | undefined;
    replace(value: T): T | undefined;
    clear(): this;

    toArray(): T[];
    toSortedArray(): T[];
    drain(): IterableIterator<T>;
    [Symbol.iterator](): IterableIterator<T>;
}
```

- **Comparator Contract:**
    - `compare(a, b) < 0` means `a` has higher priority (closer to root) than `b`.
    - Constructor throws `TypeError` if `typeof compare !== "function"`.
    - `BinaryHeap.min()` defaults to `defaultCompare` (supports `number`, `string`, and `bigint`).
    - `BinaryHeap.max()` defaults to `reverseCompare(defaultCompare)`; when given a custom `compare`, wraps it with `reverseCompare(compare)`.
- **Iteration:**
    - `[Symbol.iterator]()` yields elements in internal heap-array order in O(n) with zero allocation (matching `toArray()`). Fail-fast if mutated during iteration.
    - `drain()` yields elements in priority order in O(n log n), consuming the heap as it goes.
    - `toSortedArray()` returns all elements in priority order in O(n log n) without mutating the heap.
- **Hardening over initial port:**
    - Uses `defaultCompare` / `reverseCompare` instead of `a - b` / `b - a`.
    - Validates comparator is a function (`TypeError`).
    - Handles `T | undefined` safely without `!== undefined` sentinels.
    - Uses overflow-safe parent/child index arithmetic (`Math.floor((index - 1) / 2)` / `index * 2 + 1`).
- **Complexity:** `constructor` with `n` items O(n) (Floyd heapify); `peek`, `size`, `isEmpty`, `clear` O(1); `push`, `pop`, `replace` O(log n); `toArray`, `[Symbol.iterator]` O(n); `toSortedArray`, `drain` O(n log n).

---

### 3.7 `stellar-ds/lru-cache`

Least-Recently-Used (LRU) cache backed by a map from keys to array slots, linked from oldest to newest.

```ts
export class LRUCache<K, V> {
    constructor(capacity: number);

    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        capacity: number
    ): LRUCache<K, V>;

    get size(): number;
    get capacity(): number;
    get isEmpty(): boolean;
    get isFull(): boolean;

    has(key: K): boolean;
    peek(key: K): V | undefined;
    get(key: K): V | undefined;
    set(key: K, value: V): this;
    delete(key: K): boolean;
    evict(): [K, V] | undefined;
    clear(): this;

    keys(): IterableIterator<K>;
    values(): IterableIterator<V>;
    entries(): IterableIterator<[K, V]>;
    toArray(): [K, V][];
    [Symbol.iterator](): IterableIterator<[K, V]>;
}
```

- **Capacity:** Must be a finite positive integer `<= 1073741824`; otherwise throws `RangeError`.
- **Order:** Entries are ordered from least-recently-used to most-recently-used (`keys()`, `values()`, `entries()`, `[Symbol.iterator]()`, `toArray()`).
- **Recency:** `get(key)` and `set(key, value)` promote `key` to most-recently-used; `peek(key)` and `has(key)` do not mutate recency.
- **Storage:** slots freed by `delete` or `evict` are reused, and the backing arrays keep their length until `clear()`, which releases them even when the cache is already empty.
- **Complexity:** `get`, `peek`, `has`, `set`, `delete`, `evict`, `size`, `capacity`, `isEmpty`, `isFull` expected O(1); `clear` O(n) or better; `toArray`, iterators O(n).

---

### 3.8 `stellar-ds/disjoint-set`

Disjoint-set (Union-Find) with iterative path compression and union by size.

```ts
export class DisjointSet<T> {
    constructor(initialItems?: Iterable<T>);

    static from<T>(items: Iterable<T>): DisjointSet<T>;

    get size(): number;
    get isEmpty(): boolean;
    get componentCount(): number;

    add(value: T): this;
    has(value: T): boolean;
    find(value: T): T | undefined;
    union(a: T, b: T): boolean;
    connected(a: T, b: T): boolean;
    componentSize(value: T): number;
    components(): T[][];
    clear(): this;

    toArray(): T[];
    [Symbol.iterator](): IterableIterator<T>;
}
```

- **Auto-add on `union`:** `union(a, b)` automatically adds missing elements before merging and returns `true` only if two distinct components were merged.
- **Read safety:** `find(x)` returns `undefined`, `connected(a, b)` returns `false`, and `componentSize(x)` returns `0` for absent elements.
- **Complexity:** `add`, `has`, `size`, `isEmpty`, `componentCount` O(1); `clear` O(n) or better; `find`, `union`, `connected`, `componentSize` O(α(n)) amortized; `components` O(n α(n)); `toArray`, `[Symbol.iterator]` O(n).

---

### 3.9 `stellar-ds/ring-buffer`

Fixed-capacity circular ring buffer that overwrites the oldest element when full.

```ts
export class RingBuffer<T> {
    constructor(capacity: number);

    static from<T>(items: Iterable<T>, capacity: number): RingBuffer<T>;

    get size(): number;
    get capacity(): number;
    get isEmpty(): boolean;
    get isFull(): boolean;

    push(value: T): this;
    popFront(): T | undefined;
    popBack(): T | undefined;
    peekFront(): T | undefined;
    peekBack(): T | undefined;
    at(index: number): T | undefined;
    clear(): this;

    toArray(): T[];
    [Symbol.iterator](): IterableIterator<T>;
}
```

- **Capacity:** Exact positive integer `<= 1073741824` (throws `RangeError` otherwise); never resizes after construction.
- **Overflow:** `push(value)` overwrites the oldest element when `isFull` is `true`.
- **Complexity:** `push`, `popFront`, `popBack`, `peekFront`, `peekBack`, `at`, `size`, `capacity`, `isEmpty`, `isFull` O(1); `clear`, `toArray`, `[Symbol.iterator]` O(n).

---

### 3.10 `stellar-ds/bit-set`

Compact bit set backed by a dynamically growing `Uint32Array`.

```ts
export class BitSet {
    constructor(initialBits?: number);

    static from(indices: Iterable<number>): BitSet;

    get size(): number;
    get isEmpty(): boolean;
    get bitLength(): number;

    has(index: number): boolean;
    set(index: number): this;
    unset(index: number): this;
    toggle(index: number): this;

    union(other: BitSet): BitSet;
    intersection(other: BitSet): BitSet;
    difference(other: BitSet): BitSet;
    symmetricDifference(other: BitSet): BitSet;
    equals(other: BitSet): boolean;
    clear(): this;

    toArray(): number[];
    [Symbol.iterator](): IterableIterator<number>;
}
```

- **Bounds & Errors:** `set`, `unset`, and `toggle` require a non-negative integer `< 1073741824` (`RangeError` otherwise). `has` returns `false` for out-of-bounds or non-integer indices. Set operations (`union`, `intersection`, `difference`, `symmetricDifference`, `equals`) throw `TypeError` if `other` is not a `BitSet`.
- **Complexity:** `has`, `unset`, `size`, `isEmpty`, `bitLength` O(1); `set`, `toggle` O(1) in capacity or O(W) on growth, construction O(n + W); set ops and `clear` O(W) where W is word count; `toArray`, `[Symbol.iterator]` O(W + k).

---

### 3.11 `stellar-ds/trie`

Prefix tree (`TrieMap<V>`) mapping string keys to arbitrary values with automatic branch pruning.

- **Key operations:** `set`, `get`, `has`, `delete`, `hasPrefix`, `prefixEntries`, `prefixKeys`, `longestPrefixOf`, `keys`, `values`, `entries`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** O(m) where `m` is key/prefix length; prefix scans O(m + k) for k matching characters.

---

### 3.12 `stellar-ds/indexed-heap`

Indexed binary heap (`IndexedBinaryHeap<K, V>`) combining a binary heap with a key→index map for O(log n) in-place reprioritization and deletion.

- **Key operations:** `min`, `max`, `from`, `set` (insert or update priority), `delete`, `pop`, `peek`, `has`, `get`, `toSortedArray`, `drain`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** `set`, `delete`, `pop` O(log n); `peek`, `has`, `get` O(1); `clear` O(n) or better; build O(n).

---

### 3.13 `stellar-ds/graph`

Storage is O(V + E). Traversal frames use O(V) auxiliary space. `clear()` is O(n) or better. Stop Dijkstra path reconstruction at the source, since `undefined` can be a vertex. Overflow yields an infinite distance, whereas unreachable vertices have no entry.

- `aStar(graph, start, goal, heuristic)` returns `{ distance, path }` or `undefined` for missing or unreachable endpoints. Requires finite nonnegative numeric costs and finite nonnegative estimates, zero at the goal.
    - **Admissibility:** an estimate must never exceed the real remaining cost. If it does, `aStar` can return a longer path instead of throwing.
    - **Lazy checks:** each estimate is computed once. The goal's is checked before the search, so an invalid one throws even if the goal is unreachable. The others are computed when their vertex is first reached. Negative or invalid weights and other estimates that the search never reaches do not throw.
    - **Mutation:** a heuristic that structurally modifies the graph makes `aStar` throw `Error("Graph was modified during iteration")`.
    - **Complexity:** O((V + E) log V) time and O(V) extra space for consistent heuristics (h(u) never exceeds weight + h(v)). An inconsistent one can take exponential time in the worst case, and extra space can reach O(V^2) because each arrival keeps its path records.
    - Rounding can change the ordering of close priorities. Use safe integer weights, estimates and sums for exact comparisons.
- `minimumSpanningTree(graph)` returns Kruskal edges or `undefined` if disconnected. Undirected finite numeric weights, including negative values. O(V + E log(E + 1)) time and O(V + E) extra space. Both algorithms throw `TypeError` for wrong types and `RangeError` for invalid values, orientation or A* overflow.

Directed or undirected weighted adjacency-map graph (`Graph<V, E>`) with standalone tree-shakeable algorithms: `bfs`, `dfs`, `topologicalSort` (Kahn's algorithm), and `dijkstra` (backed by `IndexedBinaryHeap`).

- **Key operations:** `Graph.directed()`, `Graph.undirected()`, `addVertex`, `removeVertex`, `addEdge(from, to, ...args)` (weight optional only when `number` is assignable to `E`), `removeEdge`, `getEdge`, `neighbors`, `vertices`, `edges`, `inDegree`, `outDegree`.
- **Algorithm contracts:** All algorithms validate `graph instanceof Graph` (`TypeError`); `dijkstra` requires `getWeight` at compile time for non-numeric `E` and validates every traversed edge weight before skipping settled vertices (`TypeError` for non-number, `RangeError` for negative or non-finite); `bfs` and `dfs` fail fast if the graph is structurally mutated during traversal.
- **Complexity:** `bfs`, `dfs`, `topologicalSort` O(V + E); `dijkstra` O((V + E) log V).

---

### 3.14 `stellar-ds/tree-map` & `stellar-ds/tree-set`

Sorted map (`TreeMap<K, V>`) backed by a Red-Black self-balancing BST, and sorted set (`TreeSet<T>`) composed over `TreeMap<T, undefined>`.

- **Key operations:** `from`, `get`, `set`/`add`, `has`, `delete`, `min`, `max`, `floor`, `ceil`, `range(low, high)`, `keys`, `values`, `entries`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** O(log n) worst-case point/bound operations; O(log n + k) `range`; O(n) sorted iteration.

---

### 3.15 `stellar-ds/bloom-filter`

Probabilistic membership filter (`BloomFilter`) composed over `BitSet` using Kirsch-Mitzenmacher double hashing (`fnv1a32` + `murmix32`). Intentionally non-iterable (does not expose `[Symbol.iterator]` or `toArray`).

- **Key operations:** `BloomFilter.optimal(expectedItems, falsePositiveRate?)`, `add`, `has`, `estimatedFalsePositiveRate`, `setBitCount`, `clear`.
- **Complexity:** `add`, `has` O(k + len) where `k` is `hashCount`; zero false negatives. Automatic sizing reserves at least 32 bits. Coprime probe steps prevent early repetition but do not guarantee a false-positive rate.

---

### 3.16 `stellar-ds/fenwick-tree`

Compensated sums reduce cancellation. Nonfinite node or query totals throw `RangeError`. Updates validate all affected compensated totals before changing any slot. Exact integer results require safe integer intermediates.

Binary Indexed Tree (`FenwickTree`) backed by `Float64Array` for O(log n) point updates and prefix/range sums. Validates finite numeric inputs (`TypeError`/`RangeError`) and assigns values directly in `set()` to avoid float drift.

- **Key operations:** `FenwickTree.from(values)` (O(n) build), `at`, `add`, `set`, `prefixSum`, `rangeSum`, `clear` (zeroes values, preserves fixed `size`), `toArray`, `[Symbol.iterator]` (live reads).
- **Complexity:** `add`, `set`, `prefixSum`, `rangeSum` O(log n); `at` O(1); `from` O(n).

---

### 3.17 `stellar-ds/segment-tree`

Use immutable values, a pure non-throwing associative combine and a two-sided identity. Costs count combine calls.

Iterative bottom-up segment tree (`SegmentTree<T>`) supporting any associative monoid `(combine, identity)`.

- **Key operations:** `SegmentTree.sum`, `SegmentTree.min` (`Math.min`), `SegmentTree.max` (`Math.max`), `at`, `set`, `query(left, right)`, `clear` (resets slots to `identity`, preserves fixed `size`), `toArray`, `[Symbol.iterator]` (live reads).
- **Complexity:** `set`, `query` O(log n); build O(n); preserves left-to-right associativity for non-commutative monoids.

---

### 3.18 `stellar-ds/lfu-cache`

Expected O(1) Least-Frequently-Used cache (`LFUCache<K, V>`) composed over a `DoublyLinkedList` of ascending frequency buckets + `Map`.

- **Key operations:** `from`, `get`, `peek`, `has`, `frequency`, `set`, `delete`, `evict`, `clear`, `keys`, `values`, `entries`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** `get`, `set`, `peek`, `has`, `frequency`, `delete`, `evict` expected O(1).

---

### 3.19 `stellar-ds` (Root Barrel)

Re-exports all public classes, functions and types from the package subpaths. Because `"sideEffects": false` is set, bundlers tree-shake unused exports when importing from the root, while subpath imports guarantee minimal load even without a bundler.

---

### 3.20 `stellar-ds/priority-queue`

```ts
export class PriorityQueue<T> {
    constructor(compare: Comparator<T>, initialItems?: Iterable<T>);
    static min<T>(
        compare: Comparator<T>,
        initialItems?: Iterable<T>
    ): PriorityQueue<T>;
    static max<T>(
        compare: Comparator<T>,
        initialItems?: Iterable<T>
    ): PriorityQueue<T>;
    static from<T>(
        items: Iterable<T>,
        compare: Comparator<T>
    ): PriorityQueue<T>;
    get size(): number;
    get isEmpty(): boolean;
    enqueue(value: T): this;
    dequeue(): T | undefined;
    peek(): T | undefined;
    clear(): this;
    toArray(): T[];
    [Symbol.iterator](): IterableIterator<T>;
}
```

- `min` and `max` also accept an optional iterable without a comparator, like `BinaryHeap`.
- Equal priorities leave first in, first out, in `max` queues too.
- Iteration and `toArray()` use dequeue order, do not consume the queue and cost O(n log n).
- A non-function comparator throws `TypeError` naming `PriorityQueue`.

### 3.21 `stellar-ds/trie-set`

```ts
export class TrieSet {
    constructor(initialItems?: Iterable<string>);
    static from(items: Iterable<string>): TrieSet;
    get size(): number;
    get isEmpty(): boolean;
    add(value: string): this;
    has(value: string): boolean;
    delete(value: string): boolean;
    hasPrefix(prefix: string): boolean;
    prefixValues(prefix: string): IterableIterator<string>;
    longestPrefixOf(text: string): string | undefined;
    clear(): this;
    toArray(): string[];
    [Symbol.iterator](): IterableIterator<string>;
}
```

- Composed over `TrieMap<undefined>`. The empty string is a valid member.
- Non-strings throw `TypeError` naming the `TrieSet` method.

### 3.22 `stellar-ds/singly-linked-list`

```ts
export class SinglyLinkedList<T> {
    constructor(initialItems?: Iterable<T>);
    static from<T>(items: Iterable<T>): SinglyLinkedList<T>;
    get size(): number;
    get isEmpty(): boolean;
    pushFront(value: T): this;
    pushBack(value: T): this;
    popFront(): T | undefined;
    peekFront(): T | undefined;
    peekBack(): T | undefined;
    reverse(): this;
    clear(): this;
    toArray(): T[];
    [Symbol.iterator](): IterableIterator<T>;
}
```

- All operations except `reverse`, `toArray` and iteration are O(1).
- `reverse` works in place in O(n) and invalidates iterators only when `size > 1`.
- There are no node handles and no `popBack`. Use `DoublyLinkedList` or `Deque`.

---

### 3.23 `stellar-ds/interval-tree` options & `stellar-ds/interval-multi-map`

```ts
export interface IntervalOptions {
    bounds?: "[]" | "[)"; // default "[]"
}

export class IntervalMultiMap<T> {
    constructor(options?: IntervalOptions);
    static from<T>(
        entries: Iterable<readonly [number, number, T]>,
        options?: IntervalOptions
    ): IntervalMultiMap<T>;
    get size(): number; // values
    get intervalCount(): number; // distinct intervals
    get isEmpty(): boolean;
    add(start: number, end: number, value: T): this;
    get(start: number, end: number): T[];
    has(start: number, end: number, value: T): boolean;
    delete(start: number, end: number, value: T): boolean;
    deleteInterval(start: number, end: number): boolean;
    overlaps(start: number, end: number): IterableIterator<[number, number, T]>;
    atPoint(point: number): IterableIterator<[number, number, T]>;
    hasOverlap(start: number, end: number): boolean;
    clear(): this;
    toArray(): [number, number, T][];
    [Symbol.iterator](): IterableIterator<[number, number, T]>;
}
```

- **Bounds:** `"[]"` includes both ends, so `[9, 10]` and `[10, 11]` overlap. `"[)"` excludes the end, so they do not, and `atPoint(p)` means `start <= p < end`. In `"[)"` mode, `start === end` throws `RangeError` for stored intervals and range queries.
- **Errors:** non-object options or non-string `bounds`, including `null`, throw `TypeError`, other `bounds` values throw `RangeError`.
- **`IntervalTree.from`:** takes entries only, as in 2.1.0, so it keeps working as an array callback. For `"[)"` bounds, construct the tree and call `set`.
- **Values:** `IntervalMultiMap` keeps every value, including identical ones (unlike `MultiMap`, which stores distinct pairs). `get` returns a fresh array. `has` and `delete` use `SameValueZero`, and `delete` removes the earliest match.
- **Order:** start, then end, then insertion.
- **Complexity:** `add` and `deleteInterval` O(log n) for n distinct intervals, `has` and `delete` O(log n + b) for b values at those bounds, `get` O(log n + b), `hasOverlap` O(log n), `overlaps` and `atPoint` O(min(n, (k + 1) log n)) for k matching intervals plus the matching values yielded.

### 3.24 Graph helpers and ordered neighbors

```ts
findCycle<V, E>(graph: Graph<V, E>): V[] | undefined;
topologicalLayers<V, E>(graph: Graph<V, E>): V[][] | undefined;
shortestPath<V, E>(
    graph: Graph<V, E>,
    start: V,
    goal: V,
    getWeight?: (edgeWeight: E) => number // required unless E is number
): { distance: number; path: V[] } | undefined;
```

- **`findCycle`:** both orientations. Returns each vertex of the first cycle found once, in edge order (a self-loop is `[v]`), or `undefined`. It is not necessarily the shortest cycle. O(V + E).
- **`topologicalLayers`:** directed graphs only (`RangeError` otherwise). Each layer depends only on earlier layers. Flattened, it equals `topologicalSort`. `undefined` for a cycle. O(V + E).
- **`shortestPath`:** Dijkstra that stops at the goal, with the same weight rules as `dijkstra`. Only traversed edges are validated. `undefined` for missing or unreachable endpoints. O((V + E) log V).
- **`TreeMap` / `TreeSet`:** `lower(key)` and `higher(key)` are the strict forms of `floor` and `ceil`. `popMin()` and `popMax()` remove and return the smallest or largest entry, or `undefined` when empty. All O(log n). `TreeMap` returns `[K, V]`, `TreeSet` returns `T`.

---

### 3.25 `stellar-ds/expiring-lru-cache`

An LRU cache with expiry, a weight limit and an eviction hook. It is a separate class. Use `LRUCache` when none of these options are needed. Order and recency match `LRUCache`, and so does complexity except where noted below.

```ts
export class ExpiringLRUCache<K, V> {
    constructor(capacity: number, options?: ExpiringLRUCacheOptions<K, V>);

    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        capacity: number,
        options?: ExpiringLRUCacheOptions<K, V>
    ): ExpiringLRUCache<K, V>;

    get size(): number;
    get capacity(): number;
    get isEmpty(): boolean;
    get isFull(): boolean;

    has(key: K): boolean;
    peek(key: K): V | undefined;
    get(key: K): V | undefined;
    set(key: K, value: V, options?: { ttl?: number }): this;
    getOrInsertComputed(key: K, callback: (key: K) => V): V;
    purgeExpired(): number;
    delete(key: K): boolean;
    evict(): [K, V] | undefined;
    clear(): this;

    keys(): IterableIterator<K>;
    values(): IterableIterator<V>;
    entries(): IterableIterator<[K, V]>;
    toArray(): [K, V][];
    [Symbol.iterator](): IterableIterator<[K, V]>;
}
```

- **Capacity:** Must be a finite positive integer `<= 1073741824`; otherwise throws `RangeError`.
- **Order:** Entries are ordered from least-recently-used to most-recently-used (`keys()`, `values()`, `entries()`, `[Symbol.iterator]()`, `toArray()`).
- **Recency:** `get(key)` and `set(key, value)` promote `key` to most-recently-used; `peek(key)` and `has(key)` do not mutate recency.
- **Complexity:** `get`, `peek`, `has`, `set`, `delete`, `size`, `capacity`, `isEmpty`, `isFull` expected O(1), and `evict` amortized expected O(1), worst case O(n), since it also removes expired entries; `clear` O(n) or better; `toArray`, iterators O(n). Weight eviction is O(1) per evicted entry, so one `set` can cost O(n).

#### Options

```ts
export type LRUEvictionReason =
    | "capacity"
    | "weight"
    | "expiry"
    | "replace"
    | "delete";

export interface ExpiringLRUCacheOptions<K, V> {
    ttl?: number; // ms, > 0, Infinity = never
    now?: () => number; // default Date.now
    maxWeight?: number; // positive safe integer, requires weigh
    weigh?: (value: V, key: K) => number; // non-negative safe integer
    onEvict?: (key: K, value: V, reason: LRUEvictionReason) => void;
}
```

- **Errors:** non-object options, non-function `now`, `weigh`, `onEvict` or callback, non-number `ttl`, and `maxWeight` without `weigh` (or the reverse) throw `TypeError`. A `ttl` that is not greater than `0`, a `maxWeight` that is not a positive safe integer and a `weigh` result that is not a non-negative safe integer throw `RangeError`.
- **Expiry:** an entry expires once `now() >= stored time + ttl`. There are no timers. `get`, `peek` and `has` treat expired entries as missing. `get`, `delete` and `evict` remove the expired entries they meet. `peek` and `has` leave them in place. `purgeExpired()` removes all of them in O(n) and returns the count.
- **Size:** `size`, `isEmpty` and `isFull` count expired entries until they are removed.
- **Iteration:** iterators and `toArray()` skip expired entries. Time passing does not make an iterator throw, but removing an expired entry does invalidate iterators.
- **Per-entry lifetime:** `set(key, value, { ttl })` overrides the default for that entry, and works on a cache built without options. Every `set` restarts the lifetime.
- **Weight:** the total weight of stored entries never exceeds `maxWeight`. Least recently used entries leave first. An item heavier than `maxWeight` is not stored, any entry for its key is removed, and other entries stay.
- **`getOrInsertComputed`:** follows `Map.prototype.getOrInsertComputed`. A non-function callback throws even on a hit, a stored `undefined` counts as present, the callback receives the key with `-0` stored as `+0`, and its result wins if it changed the cache. A hit marks the entry most recently used.
- **`onEvict`:** fires once whenever a value leaves the cache. `"capacity"` and `"weight"` are limit evictions, `"replace"` is an overwrite with a different value (`Object.is`), and `"delete"` covers `delete`, `evict` and `clear`. An entry that had expired always reports `"expiry"`. An item too heavy to store reports `"weight"`.
- **Clock:** `now()` must return a finite number, otherwise `TypeError` or `RangeError`, and must not modify the cache, otherwise `Error`. Each `set`, `delete`, `evict`, `clear` and `purgeExpired` reads it before changing anything, so a throwing clock leaves the cache unchanged.
- **Callback safety:** if `now`, `weigh` or the compute callback throws, the new value is not stored. `onEvict` runs after the cache is consistent, so it may use the cache. If it throws, the remaining calls still run and the first error is rethrown.

---

### 3.26 `stellar-ds/tuple-map`

A map keyed by several values together, stored as nested `Map`s, one tree per key length.

```ts
export type TuplePrefix<K extends readonly unknown[]>; // any leading part of K

export class TupleMap<K extends readonly [unknown, ...unknown[]], V> {
    constructor(initialEntries?: Iterable<readonly [K, V]>);
    static from<K, V>(entries: Iterable<readonly [K, V]>): TupleMap<K, V>;

    get size(): number;
    get isEmpty(): boolean;

    has(key: K): boolean;
    get(key: K): V | undefined;
    set(key: K, value: V): this;
    delete(key: K): boolean;
    clear(): this;

    prefixEntries(prefix: Readonly<TuplePrefix<K>>): IterableIterator<[K, V]>;
    keys(): IterableIterator<K>;
    values(): IterableIterator<V>;
    entries(): IterableIterator<[K, V]>;
    toArray(): [K, V][];
    [Symbol.iterator](): IterableIterator<[K, V]>;
}
```

- **Keys:** parts compare like native `Map` keys (`1` and `"1"` differ, objects match by reference, `NaN` equals `NaN`, `-0` reads back as `+0`). Keys of different lengths are different keys. The key array is read, not kept: every operation reads each part once, by index, before touching the map. Iteration returns fresh arrays.
- **Errors:** a key that is not an array throws `TypeError`, an empty key throws `RangeError`, and a non-array prefix throws `TypeError`.
- **Order:** one key length at a time, in the order each length was added, then grouped by leading parts in the order each part was added. Not overall insertion order.
- **Prefix:** `prefixEntries` includes a key equal to the prefix. An empty prefix yields everything.
- **Iteration:** adding or removing a key invalidates iterators. Replacing a value does not.
- **Complexity:** `has`, `get`, `set` and `delete` expected O(m) for m key parts. Iteration O(n * m). `prefixEntries` expected O(d * (p + 1) + k * m) for a prefix of p parts, k matches and d distinct key lengths. `clear` O(n) or better.

---

### 3.27 `stellar-ds/ranked-map`

A map ordered by value, backed by a weight-balanced tree and a key index.

```ts
export class RankedMap<K, V> {
    constructor(
        compare: Comparator<V>,
        initialEntries?: Iterable<readonly [K, V]>
    );
    static from(entries, compare?): RankedMap<K, V>; // compare defaults to defaultCompare

    get size(): number;
    get isEmpty(): boolean;

    has(key: K): boolean;
    get(key: K): V | undefined;
    set(key: K, value: V): this;
    delete(key: K): boolean;
    clear(): this;

    rankOf(key: K): number | undefined;
    at(rank: number): [K, V] | undefined;
    slice(start?: number, end?: number): [K, V][];
    countBefore(value: V): number;

    keys(): IterableIterator<K>;
    values(): IterableIterator<V>;
    entries(): IterableIterator<[K, V]>;
    toArray(): [K, V][];
    [Symbol.iterator](): IterableIterator<[K, V]>;
}
```

- **Order:** rank `0` sorts first under `compare`. Among equal values, the entry that reached the value first ranks higher. Keys compare like `Map` keys.
- **Updates:** `set` with a value that compares equal keeps the rank, stores the new value and does not invalidate iterators. Any other value ranks the entry behind those already holding it.
- **Reads:** `at` counts negative ranks from the end, and returns `undefined` out of range or for a non-integer. `slice` follows `Array.prototype.slice`. `countBefore` counts entries strictly ahead of a value, so `countBefore(score) + 1` is the shared competition rank.
- **Comparator safety:** every comparison finishes before the map changes. A comparator that throws leaves the map unchanged. A non-number result throws `TypeError` and `NaN` throws `RangeError`. While a comparator runs, `set`, `delete` and `clear` throw `Error`, and reads are allowed. The first insert compares the value with itself. `delete`, `rankOf`, `at` and `slice` never call it.
- **Stored objects:** ranks update only through `set`. Editing a stored object's score in place leaves it at its old rank.
- **Complexity:** `has`, `get` expected O(1); `set`, `delete`, `rankOf`, `at`, `countBefore` O(log n); `slice` O(log n + k); iteration O(n).

---

### 3.28 `stellar-ds/spatial-index`

A dynamic R-tree (nine children at most, four at least, R*-style splits) plus an item index.

```ts
export interface BoundingBox {
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
}

export class SpatialIndex<T> {
    constructor(initialEntries?: Iterable<readonly [T, BoundingBox]>);
    static from<T>(
        entries: Iterable<readonly [T, BoundingBox]>
    ): SpatialIndex<T>;

    get size(): number;
    get isEmpty(): boolean;

    has(item: T): boolean;
    get(item: T): BoundingBox | undefined;
    set(item: T, box: BoundingBox): this; // add or move
    delete(item: T): boolean;
    clear(): this;

    search(box: BoundingBox): T[];
    hasOverlap(box: BoundingBox): boolean;

    toArray(): [T, BoundingBox][];
    [Symbol.iterator](): IterableIterator<[T, BoundingBox]>;
}
```

- **Items:** compared like `Map` keys, so moving or removing needs only the item.
- **Boxes:** copied in and out. Edges that touch count as overlapping, and a point has equal minimum and maximum. Each coordinate is read once.
- **Errors:** a non-object box or non-number coordinate throws `TypeError`. Nonfinite or reversed bounds throw `RangeError`. A rejected call changes nothing.
- **Order:** `search` returns a fresh array in no particular order. Iteration and `toArray` follow the order items were first added.
- **Iteration:** adding or removing an item invalidates iterators. Moving one does not.
- **Bulk load:** initial entries are packed in one pass, and the last box of a repeated item wins.
- **Overflow:** very large coordinates can overflow area calculations, which weakens grouping but never changes results.
- **Complexity:** `has`, `get` expected O(1); `set`, `delete` typically O(log n); `search` typically O(log n + k), up to O(n); bulk load expected O(n log n); `clear` O(n) or better.

---

## 4. Packaging, Tooling & Verification

- **Package exports:** `.` plus all 36 structure/utility subpaths, each exposing `"types"` before `"default"` pointing to `dist/*.d.ts` and `dist/*.js`.
- **Published files:** `"files": ["dist", "src", "README.md", "LICENSE"]`. Source maps resolve to the shipped `src/` files. Node.js 22.12+ can also `require()` every subpath; there is no CommonJS build.
- **Node.js LTS policy:** `"engines": { "node": ">=22" }`; `.node-version` pins `26` (Active LTS) for CI/publish tooling, with a Node 22/24/26 smoke-test matrix in CI.
- **Dev tooling (`devDependencies` only):** `typescript`, `oxlint`, `oxfmt`, `@types/bun`.
- **Tests & Coverage:** `bun:test` (`describe` + `test()`, never `it()`), organized into `Basics`, `Edge Cases`, and `Stress Tests` (deterministic seeded LCG inputs), with an enforced `bunfig.toml` coverage gate (`100%` functions, `98%` lines).
- **CI gates:** Oxlint, Oxfmt `--check`, `tsc` typecheck (`isolatedDeclarations` + `verbatimModuleSyntax`) & build, `bun test` (with coverage thresholds), zero-dep Node LTS smoke test (`scripts/smoke-node.mjs` across Node 22, 24, and 26), `npx --yes publint`, and separate entry and bundled gzip budgets. CI checks consumer types and snippets, tree invariants, example output, generated links and anchors.
- **Competitor benchmarks:** `benchmarks/compare` is an isolated package with its own lockfile and exact versions. It never reaches the root `package.json` or the published tarball.
- **Benchmarks:** Run `bun run bench` after building. `benchmarks/queue-vs-array.mjs` compares FIFO workloads. `benchmarks/crossovers.mjs --full` measures heaps, prefix matching, interval queries, cache hits and fixed windows on Node or Bun.
- **Docs site (`docs-site/`):** Isolated Astro Starlight + `starlight-typedoc` project with its own `package.json`, deployed to Vercel at `stellar-ds.hamadeh.dev`.
- **Publishing:** a push to `main` with a new version publishes to npm through GitHub Actions OIDC trusted publishing with `--provenance`, after CI passes, and then creates the GitHub release with that version's reviewed `CHANGELOG.md` section, including its comparison link. Publication stops if the section is missing or contains no bullets.

---

## 5. Roadmap (`2.0.0+`)

See [`docs/roadmap.md`](./roadmap.md) for the implementation status and remaining candidates along with explicit non-goals.
