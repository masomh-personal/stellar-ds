# `stellar-ds` Technical Specification (`0.1.0`)

## 1. Overview & Positioning

`stellar-ds` is a zero-dependency, pure-ESM, TypeScript-native data structures library targeting Node.js LTS, Bun, Deno, and modern browsers.

- **Package:** `stellar-ds`
- **Initial release:** `0.1.0` (`1.0.0` only once the API settles through real-world use)
- **Runtime dependencies:** `0` (`"dependencies": {}`)
- **Module format:** Pure ESM (`"type": "module"`, `"sideEffects": false`) with one subpath export per data structure plus a root barrel
- **Documentation site:** `https://stellar-ds.hamadeh.dev` (isolated Astro Starlight + `starlight-typedoc` site in `docs-site/`, sourced from TSDoc in `src/*.ts`)

### Audience & Purpose

Built for TypeScript developers who want small, strongly typed, tree-shakeable data structures missing from the JavaScript standard library, unified under one consistent, idiomatic API. Every implementation is written to a production-quality bar while remaining readable enough to serve as a reference implementation.

### Ecosystem Comparison

`stellar-ds` is intentionally focused. Prefer established alternatives when their tradeoffs fit your workload better:

- **`mnemonist`:** Broad catalog of specialized structures (Bloom filters, BK-trees, fixed-capacity typed-array queues) optimized for maximum raw throughput across JS/CJS/ESM. Prefer `mnemonist` if you need specialized structures not in `stellar-ds` or require CommonJS.
- **`heap-js`:** Mature standalone heap package with custom comparator and extra heap utilities. Prefer `heap-js` if you only want a battle-tested standalone heap with CJS support.
- **`lru-cache`:** Production-hardened LRU cache with TTL, size-based eviction, stale-while-revalidate, and fetch deduplication. Prefer `lru-cache` for HTTP/application caching in production.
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
- Convenience defaults live on static factories: `BinaryHeap.min()`, `BinaryHeap.max()`, and `X.from(iterable, ...)`.
- `defaultCompare` uses relational `<` / `>` comparisons (`(a, b) => (a < b ? -1 : a > b ? 1 : 0)`) for `number | string` — never `a - b` (which fails on strings and overflows or produces `NaN` on `Infinity - Infinity`).

### 2.3 Shared Surface

Every collection implements:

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

### 2.4 Error Policy

Every thrown error must be actionable and follow a consistent **context + expected + received** format so callers immediately see what went wrong and how to fix it:

- **Invalid argument types (`TypeError`):**
    - `reverseCompare`: `reverseCompare() requires a comparator function, received <type>`
    - `BinaryHeap` constructor: `BinaryHeap requires a comparator function, received <type>`
    - `DoublyLinkedList` node methods: `DoublyLinkedList.<method>() expects a ListNode instance, received <type>`
- **Invalid argument values or state (`RangeError`):**
    - `Deque` / `Queue` capacity: `<ClassName> initialCapacity must be a non-negative integer <= 1073741824, received <value>`
    - Detached `ListNode`: `DoublyLinkedList.<method>() received a detached ListNode that is no longer in any list`
    - Foreign `ListNode`: `DoublyLinkedList.<method>() received a ListNode belonging to a different DoublyLinkedList`
- **Empty reads / out-of-bounds lookups:** Return `undefined` — never throw (`pop`, `peek`, `popFront`, `popBack`, `peekFront`, `peekBack`, `dequeue`, `at`).
- **`undefined` as a stored element:** All structures support `T` including `undefined` cleanly by tracking length/occupancy explicitly rather than testing `value !== undefined`.

### 2.5 Mutation-During-Iteration Semantics (Fail-Fast)

Every structure tracks an internal monotonic `#version` integer that increments on every structural mutation (`push`, `pop`, `pushFront`, `pushBack`, `popFront`, `popBack`, `enqueue`, `dequeue`, `insertBefore`, `insertAfter`, `remove`, `moveToFront`, `moveToBack`, `replace`, and `clear` when `size > 0`).

- `[Symbol.iterator]()` snapshots `const expectedVersion = this.#version` when the iterator is created and checks `this.#version !== expectedVersion` before yielding each element.
- If the structure is mutated while an iterator is active, the next iteration step throws `Error("<ClassName> was modified during iteration")`.
- `BinaryHeap.prototype.drain()` is explicitly a consuming generator that pops the root on each step. Mutating the heap externally while `drain()` is in progress is unsupported and also checked via `#version` (each internal pop updates the expected version; any external mutation triggers `Error("BinaryHeap was modified during drain()")`).

---

## 3. Public API Signatures (`0.1.0`)

### 3.1 `stellar-ds/compare`

```ts
export type Comparable = number | string;

export type Comparator<T> = (a: T, b: T) => number;

export function defaultCompare<T extends Comparable>(a: T, b: T): number;

export function reverseCompare<T>(compare: Comparator<T>): Comparator<T>;
```

- `defaultCompare(a, b)` returns `-1` if `a < b`, `1` if `a > b`, and `0` otherwise.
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
    - Shrinks capacity by half when `size <= capacity / 4` and `capacity > 16` (hysteresis prevents resize thrashing at power-of-2 boundaries).
    - Cleared/popped slots are set to `undefined` so unreachable object references can be garbage-collected immediately.
- **`at(index)`:** Supports non-negative indices (`0` = front) and negative indices (`-1` = back), matching `Array.prototype.at()`. Returns `undefined` if out of bounds or non-integer.
- **Iteration & `toArray()`:** Front-to-back order.
- **Complexity:** `pushFront`, `pushBack`, `popFront`, `popBack` O(1) amortized; `peekFront`, `peekBack`, `at`, `size`, `isEmpty` O(1); `clear` O(n) (or O(1) reallocating empty buffer); `toArray`, `[Symbol.iterator]` O(n).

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
- **Complexity:** `enqueue`, `dequeue` O(1) amortized; `peek`, `size`, `isEmpty` O(1); `toArray`, `[Symbol.iterator]` O(n).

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
    drain(): Generator<T, void, undefined>;
    [Symbol.iterator](): IterableIterator<T>;
}
```

- **Comparator Contract:**
    - `compare(a, b) < 0` means `a` has higher priority (closer to root) than `b`.
    - Constructor throws `TypeError` if `typeof compare !== "function"`.
    - `BinaryHeap.min()` defaults to `defaultCompare` (supports `number` or `string`).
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

Least-Recently-Used (LRU) cache backed by a single native `Map<K, V>`.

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
- **Complexity:** `get`, `peek`, `has`, `set`, `delete`, `evict`, `clear`, `size`, `capacity`, `isEmpty`, `isFull` O(1); `toArray`, iterators O(n).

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
- **Complexity:** `add`, `has`, `size`, `isEmpty`, `componentCount`, `clear` O(1); `find`, `union`, `connected`, `componentSize` O(α(n)) amortized; `components` O(n α(n)); `toArray`, `[Symbol.iterator]` O(n).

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
- **Complexity:** `has`, `unset`, `size`, `isEmpty`, `bitLength` O(1); `set`, `toggle` O(1) amortized; set ops and `clear` O(W) where W is word count; `toArray`, `[Symbol.iterator]` O(W + k).

---

### 3.11 `stellar-ds/trie`

Prefix tree (`TrieMap<V>`) mapping string keys to arbitrary values with automatic branch pruning.

- **Key operations:** `set`, `get`, `has`, `delete`, `hasPrefix`, `prefixEntries`, `prefixKeys`, `longestPrefixOf`, `keys`, `values`, `entries`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** O(m) where `m` is key/prefix length; prefix scans O(m + k).

---

### 3.12 `stellar-ds/indexed-heap`

Indexed binary heap (`IndexedBinaryHeap<K, V>`) combining a binary heap with a key→index map for O(log n) in-place reprioritization and deletion.

- **Key operations:** `min`, `max`, `from`, `set` (insert or update priority), `delete`, `pop`, `peek`, `has`, `get`, `toSortedArray`, `drain`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** `set`, `delete`, `pop` O(log n); `peek`, `has`, `get` O(1); build O(n).

---

### 3.13 `stellar-ds/graph`

Directed or undirected weighted adjacency-map graph (`Graph<V, E>`) with standalone tree-shakeable algorithms: `bfs`, `dfs`, `topologicalSort` (Kahn's algorithm), and `dijkstra` (backed by `IndexedBinaryHeap`).

- **Key operations:** `Graph.directed()`, `Graph.undirected()`, `addVertex`, `removeVertex`, `addEdge`, `removeEdge`, `getEdge`, `neighbors`, `vertices`, `edges`, `inDegree`, `outDegree`.
- **Complexity:** `bfs`, `dfs`, `topologicalSort` O(V + E); `dijkstra` O((V + E) log V).

---

### 3.14 `stellar-ds/tree-map` & `stellar-ds/tree-set`

Sorted map (`TreeMap<K, V>`) backed by a Red-Black self-balancing BST, and sorted set (`TreeSet<T>`) composed over `TreeMap<T, undefined>`.

- **Key operations:** `from`, `get`, `set`/`add`, `has`, `delete`, `min`, `max`, `floor`, `ceil`, `range(low, high)`, `keys`, `values`, `entries`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** O(log n) worst-case point/bound operations; O(log n + k) `range`; O(n) sorted iteration.

---

### 3.15 `stellar-ds/bloom-filter`

Probabilistic membership filter (`BloomFilter`) composed over `BitSet` using Kirsch-Mitzenmacher double hashing (`fnv1a32` + `murmix32`).

- **Key operations:** `BloomFilter.optimal(expectedItems, falsePositiveRate?)`, `add`, `has`, `estimatedFalsePositiveRate`, `setBitCount`, `clear`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** `add`, `has` O(k + len) where `k` is `hashCount`; zero false negatives.

---

### 3.16 `stellar-ds/fenwick-tree`

Binary Indexed Tree (`FenwickTree`) backed by `Float64Array` for O(log n) point updates and prefix/range sums.

- **Key operations:** `FenwickTree.from(values)` (O(n) build), `at`, `add`, `set`, `prefixSum`, `rangeSum`, `clear`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** `add`, `set`, `prefixSum`, `rangeSum` O(log n); `at` O(1); `from` O(n).

---

### 3.17 `stellar-ds/segment-tree`

Iterative bottom-up segment tree (`SegmentTree<T>`) supporting any associative monoid `(combine, identity)`.

- **Key operations:** `SegmentTree.sum`, `SegmentTree.min`, `SegmentTree.max`, `at`, `set`, `query(left, right)`, `clear`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** `set`, `query` O(log n); build O(n); preserves left-to-right associativity for non-commutative monoids.

---

### 3.18 `stellar-ds/lfu-cache`

O(1) Least-Frequently-Used cache (`LFUCache<K, V>`) composed over `DoublyLinkedList` frequency buckets + `Map`.

- **Key operations:** `from`, `get`, `peek`, `has`, `frequency`, `set`, `delete`, `evict`, `clear`, `keys`, `values`, `entries`, `toArray`, `[Symbol.iterator]`.
- **Complexity:** `get`, `set`, `peek`, `has`, `frequency`, `delete`, `evict`, `clear` O(1).

---

### 3.19 `stellar-ds` (Root Barrel)

Re-exports all public classes, functions, and types from every subpath (`./compare`, `./stack`, `./deque`, `./queue`, `./linked-list`, `./heap`, `./lru-cache`, `./disjoint-set`, `./ring-buffer`, `./bit-set`, `./trie`, `./indexed-heap`, `./graph`, `./tree-map`, `./tree-set`, `./bloom-filter`, `./fenwick-tree`, `./segment-tree`, and `./lfu-cache`). Because `"sideEffects": false` is set, bundlers tree-shake unused exports when importing from the root, while subpath imports guarantee minimal load even without a bundler.

---

## 4. Packaging, Tooling & Verification

- **Package exports:** `.`, `./compare`, `./stack`, `./deque`, `./queue`, `./linked-list`, `./heap` — each exposing `"types"` before `"import"` pointing to `dist/*.d.ts` and `dist/*.js`.
- **Published files:** `"files": ["dist", "README.md", "LICENSE"]`.
- **Dev tooling (`devDependencies` only):** `typescript`, `oxlint`, `oxfmt`, `@types/bun`.
- **Tests:** `bun:test` (`describe` + `test()`, never `it()`), organized into `Basics`, `Edge Cases`, and `Stress Tests` (deterministic LCG inputs).
- **CI gates:** Oxlint, Oxfmt `--check`, `tsc` typecheck (`isolatedDeclarations` + `verbatimModuleSyntax`) & build, `bun test`, zero-dep Node LTS smoke test (`scripts/smoke-node.mjs` via `node:assert/strict`), `bunx publint`, and per-subpath bundle-size budget check (`scripts/check-size.mjs`).
- **Benchmarks:** Committed in `benchmarks/` (`Deque` vs `Queue` vs `DoublyLinkedList` vs `Array.shift()`, and `#private` vs TS `private`), runnable on both Bun and Node.
- **Docs site (`docs-site/`):** Isolated Astro Starlight + `starlight-typedoc` project with its own `package.json`, deployed to Vercel at `stellar-ds.hamadeh.dev`.
- **Publishing:** GitHub Actions OIDC trusted publishing with `--provenance` on version tags (repo flips from private to public right before `0.1.0` publish).

---

## 5. Roadmap (`0.2.0+`)

Potential future additions (each scoped when needed):

- `IntervalTree` (overlapping time/range interval queries)
- `BiMap<K, V>` & `MultiMap<K, V>` (bidirectional and 1-to-many map utilities)
- Additional graph algorithms (`aStar`, `stronglyConnectedComponents`, `minimumSpanningTree`)
