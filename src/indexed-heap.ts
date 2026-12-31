import {
    defaultCompare,
    reverseCompare,
    type Comparable,
    type Comparator,
} from "./compare.js";
import { normalizeKey } from "./internal/keys.js";
import { assertComparator } from "./internal/validation.js";

/**
 * Indexed binary heap (indexed priority queue) mapping unique keys to
 * priority values with O(log n) priority updates and O(log n) arbitrary deletion.
 *
 * Ideal for Dijkstra's shortest path, A* search, timer wheels, and job
 * schedulers where queued items need their priority updated or cancelled
 * in-flight without scanning the heap.
 *
 * @typeParam K - Type of unique entry keys.
 * @typeParam V - Type of priority values ordered by `compare`.
 *
 * @example
 * ```ts
 * import { IndexedBinaryHeap } from "stellar-ds/indexed-heap";
 *
 * // Task scheduler with dynamic priority updates
 * const pq = IndexedBinaryHeap.min<string, number>();
 * pq.set("render", 10).set("network", 5).set("analytics", 20);
 * pq.set("analytics", 1); // Reprioritize in O(log n)
 * pq.pop(); // ["analytics", 1]
 * ```
 */
export class IndexedBinaryHeap<K, V> {
    readonly #heap: [K, V][] = [];
    readonly #indexByKey: Map<K, number> = new Map<K, number>();
    readonly #compare: Comparator<V>;
    #version = 0;

    /**
     * Creates an `IndexedBinaryHeap` ordered by `compare`.
     *
     * `compare(a, b) < 0` means `a` has higher priority (closer to root) than `b`.
     *
     * Time complexity: O(n) when `initialEntries` is provided (Floyd heapify), O(1) otherwise.
     *
     * @param compare - Comparator ordering priority values.
     * @param initialEntries - Optional iterable of `[key, value]` entries.
     * @throws {TypeError} If `compare` is not a function.
     */
    constructor(
        compare: Comparator<V>,
        initialEntries?: Iterable<readonly [K, V]>
    ) {
        assertComparator(compare, "IndexedBinaryHeap");
        this.#compare = compare;
        if (initialEntries !== undefined) {
            for (const [key, value] of initialEntries) {
                const existing = this.#indexByKey.get(key);
                if (existing !== undefined) {
                    (this.#heap[existing] as [K, V])[1] = value;
                } else {
                    this.#indexByKey.set(key, this.#heap.length);
                    this.#heap.push([normalizeKey(key), value]);
                }
            }
            for (let i = Math.floor(this.#heap.length / 2) - 1; i >= 0; i--) {
                this.#siftDown(i);
            }
        }
    }

    /**
     * Creates a min-heap ordered by `defaultCompare` (or a custom comparator).
     *
     * Time complexity: O(n) when `initialEntries` is provided, O(1) otherwise.
     */
    static min<K>(
        initialEntries?: Iterable<readonly [K, number]>
    ): IndexedBinaryHeap<K, number>;
    static min<K>(
        initialEntries: Iterable<readonly [K, string]>
    ): IndexedBinaryHeap<K, string>;
    static min<K>(
        initialEntries: Iterable<readonly [K, bigint]>
    ): IndexedBinaryHeap<K, bigint>;
    static min<K, V extends Comparable = number>(
        initialEntries?: Iterable<readonly [K, V]>
    ): IndexedBinaryHeap<K, V>;
    static min<K, V>(
        compare: Comparator<V>,
        initialEntries?: Iterable<readonly [K, V]>
    ): IndexedBinaryHeap<K, V>;
    static min<K, V>(
        compareOrEntries?: Comparator<V> | Iterable<readonly [K, V]>,
        initialEntries?: Iterable<readonly [K, V]>
    ): IndexedBinaryHeap<K, V> {
        if (typeof compareOrEntries === "function") {
            return new IndexedBinaryHeap<K, V>(
                compareOrEntries,
                initialEntries
            );
        }
        return new IndexedBinaryHeap<K, V>(
            defaultCompare as unknown as Comparator<V>,
            compareOrEntries
        );
    }

    /**
     * Creates a max-heap ordered by `reverseCompare(defaultCompare)` (or a reversed custom comparator).
     *
     * Time complexity: O(n) when `initialEntries` is provided, O(1) otherwise.
     */
    static max<K>(
        initialEntries?: Iterable<readonly [K, number]>
    ): IndexedBinaryHeap<K, number>;
    static max<K>(
        initialEntries: Iterable<readonly [K, string]>
    ): IndexedBinaryHeap<K, string>;
    static max<K>(
        initialEntries: Iterable<readonly [K, bigint]>
    ): IndexedBinaryHeap<K, bigint>;
    static max<K, V extends Comparable = number>(
        initialEntries?: Iterable<readonly [K, V]>
    ): IndexedBinaryHeap<K, V>;
    static max<K, V>(
        compare: Comparator<V>,
        initialEntries?: Iterable<readonly [K, V]>
    ): IndexedBinaryHeap<K, V>;
    static max<K, V>(
        compareOrEntries?: Comparator<V> | Iterable<readonly [K, V]>,
        initialEntries?: Iterable<readonly [K, V]>
    ): IndexedBinaryHeap<K, V> {
        if (typeof compareOrEntries === "function") {
            return new IndexedBinaryHeap<K, V>(
                reverseCompare(compareOrEntries),
                initialEntries
            );
        }
        return new IndexedBinaryHeap<K, V>(
            reverseCompare(defaultCompare) as unknown as Comparator<V>,
            compareOrEntries
        );
    }

    /**
     * Creates an `IndexedBinaryHeap` from an iterable of `[key, value]` entries.
     *
     * Time complexity: O(n).
     *
     * @typeParam K - Key type.
     * @typeParam V - Priority value type.
     * @param entries - Iterable of `[key, value]` pairs.
     * @param compare - Comparator ordering priority values.
     * @returns A new `IndexedBinaryHeap`.
     * @throws {TypeError} If `compare` is not a function.
     */
    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        compare: Comparator<V>
    ): IndexedBinaryHeap<K, V> {
        return new IndexedBinaryHeap<K, V>(compare, entries);
    }

    /**
     * Number of entries currently in the heap.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#heap.length;
    }

    /**
     * Whether the heap contains no entries.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#heap.length === 0;
    }

    /**
     * Returns whether `key` is currently present in the heap.
     *
     * Time complexity: O(1).
     *
     * @param key - Key to check.
     * @returns `true` if `key` is present, `false` otherwise.
     */
    has(key: K): boolean {
        return this.#indexByKey.has(key);
    }

    /**
     * Returns the current priority value associated with `key`, or `undefined`
     * if `key` is not in the heap.
     *
     * Time complexity: O(1).
     *
     * @param key - Key to look up.
     * @returns Associated priority value, or `undefined` when absent.
     */
    get(key: K): V | undefined {
        const index = this.#indexByKey.get(key);
        if (index === undefined) {
            return undefined;
        }
        return (this.#heap[index] as [K, V])[1];
    }

    /**
     * Returns the highest-priority `[key, value]` entry without removing it,
     * or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns Copy of the root `[key, value]` tuple, or `undefined` when empty.
     */
    peek(): [K, V] | undefined {
        const root = this.#heap[0];
        return root === undefined ? undefined : [root[0], root[1]];
    }

    /**
     * Inserts `key` with priority `value`, or updates `key`'s priority if
     * already present, restoring heap order in O(log n).
     *
     * Time complexity: O(log n).
     *
     * @param key - Entry key.
     * @param value - Priority value.
     * @returns `this` for method chaining.
     */
    set(key: K, value: V): this {
        const existingIndex = this.#indexByKey.get(key);
        if (existingIndex === undefined) {
            const index = this.#heap.length;
            this.#heap.push([normalizeKey(key), value]);
            this.#indexByKey.set(key, index);
            this.#siftUp(index);
        } else {
            const entry = this.#heap[existingIndex] as [K, V];
            const prevValue = entry[1];
            if (Object.is(prevValue, value)) {
                return this;
            }
            entry[1] = value;
            if (this.#compare(value, prevValue) < 0) {
                this.#siftUp(existingIndex);
            } else {
                this.#siftDown(existingIndex);
            }
        }
        this.#version++;
        return this;
    }

    /**
     * Removes and returns the highest-priority `[key, value]` entry,
     * or `undefined` if empty.
     *
     * Time complexity: O(log n).
     *
     * @returns The removed `[key, value]` tuple, or `undefined` when empty.
     */
    pop(): [K, V] | undefined {
        if (this.#heap.length === 0) {
            return undefined;
        }
        const root = this.#heap[0] as [K, V];
        this.#indexByKey.delete(root[0]);
        const last = this.#heap.pop() as [K, V];
        if (this.#heap.length > 0) {
            this.#heap[0] = last;
            this.#indexByKey.set(last[0], 0);
            this.#siftDown(0);
        }
        this.#version++;
        return [root[0], root[1]];
    }

    /**
     * Removes the entry for `key` from the heap in O(log n).
     *
     * Time complexity: O(log n).
     *
     * @param key - Key to remove.
     * @returns `true` if `key` existed and was removed, `false` otherwise.
     */
    delete(key: K): boolean {
        const index = this.#indexByKey.get(key);
        if (index === undefined) {
            return false;
        }
        this.#indexByKey.delete(key);
        const last = this.#heap.pop() as [K, V];
        if (index < this.#heap.length) {
            const prev = this.#heap[index] as [K, V];
            this.#heap[index] = last;
            this.#indexByKey.set(last[0], index);
            if (this.#compare(last[1], prev[1]) < 0) {
                this.#siftUp(index);
            } else {
                this.#siftDown(index);
            }
        }
        this.#version++;
        return true;
    }

    /**
     * Removes all entries from the heap.
     *
     * Time complexity: O(n) or better, depending on Map.clear().
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#heap.length > 0) {
            this.#heap.length = 0;
            this.#indexByKey.clear();
            this.#version++;
        }
        return this;
    }

    /**
     * Returns a shallow copy of all `[key, value]` entries in internal heap order.
     *
     * Time complexity: O(n).
     *
     * @returns Array of `[key, value]` tuples.
     */
    toArray(): [K, V][] {
        return this.#heap.map(([key, value]) => [key, value]);
    }

    /**
     * Returns all `[key, value]` entries in priority order without mutating the heap.
     *
     * Time complexity: O(n log n).
     *
     * @returns Sorted array of `[key, value]` tuples.
     */
    toSortedArray(): [K, V][] {
        return this.toArray().sort((a, b) => this.#compare(a[1], b[1]));
    }

    /**
     * Consumes the heap, yielding `[key, value]` entries in priority order.
     *
     * Time complexity: O(n log n).
     *
     * @throws {Error} If the heap is modified externally during `drain()`.
     */
    drain(): IterableIterator<[K, V]> {
        return this.#drain(this.#version);
    }

    /**
     * Iterates over `[key, value]` entries in internal heap order without mutating.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the heap is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return this.#iterate(this.#version);
    }

    *#drain(expectedVersion: number): IterableIterator<[K, V]> {
        let version = expectedVersion;
        if (this.#version !== version) {
            throw new Error("IndexedBinaryHeap was modified during drain()");
        }
        while (this.#heap.length > 0) {
            const entry = this.pop() as [K, V];
            version = this.#version;
            yield entry;
            if (this.#version !== version) {
                throw new Error(
                    "IndexedBinaryHeap was modified during drain()"
                );
            }
        }
    }

    *#iterate(expectedVersion: number): IterableIterator<[K, V]> {
        if (this.#version !== expectedVersion) {
            throw new Error("IndexedBinaryHeap was modified during iteration");
        }
        const len = this.#heap.length;
        for (let i = 0; i < len; i++) {
            const entry = this.#heap[i] as [K, V];
            yield [entry[0], entry[1]];
            if (this.#version !== expectedVersion) {
                throw new Error(
                    "IndexedBinaryHeap was modified during iteration"
                );
            }
        }
    }

    // Sifting moves a hole instead of swapping. The hole is refilled even if
    // the comparator throws. `try`/`catch` rather than `finally`, which made
    // sifts about twice as slow.
    #siftUp(index: number): void {
        const moving = this.#heap[index] as [K, V];
        let current = index;
        try {
            while (current > 0) {
                const parent = (current - 1) >>> 1;
                const parentEntry = this.#heap[parent] as [K, V];
                if (this.#compare(moving[1], parentEntry[1]) >= 0) {
                    break;
                }
                this.#place(current, parentEntry);
                current = parent;
            }
        } catch (error) {
            this.#refill(index, current, moving);
            throw error;
        }
        this.#refill(index, current, moving);
    }

    #siftDown(index: number): void {
        const len = this.#heap.length;
        const moving = this.#heap[index] as [K, V];
        let current = index;
        try {
            while (true) {
                const left = current * 2 + 1;
                const right = left + 1;
                let best = current;
                let bestEntry = moving;

                if (left < len) {
                    const entry = this.#heap[left] as [K, V];
                    if (this.#compare(entry[1], bestEntry[1]) < 0) {
                        best = left;
                        bestEntry = entry;
                    }
                }
                if (right < len) {
                    const entry = this.#heap[right] as [K, V];
                    if (this.#compare(entry[1], bestEntry[1]) < 0) {
                        best = right;
                        bestEntry = entry;
                    }
                }
                if (best === current) {
                    break;
                }
                this.#place(current, bestEntry);
                current = best;
            }
        } catch (error) {
            this.#refill(index, current, moving);
            throw error;
        }
        this.#refill(index, current, moving);
    }

    #refill(from: number, hole: number, moving: [K, V]): void {
        if (hole !== from) {
            this.#place(hole, moving);
        }
    }

    #place(index: number, entry: [K, V]): void {
        this.#heap[index] = entry;
        this.#indexByKey.set(entry[0], index);
    }
}
