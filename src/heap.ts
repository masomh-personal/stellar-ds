import {
    defaultCompare,
    reverseCompare,
    type Comparable,
    type Comparator,
} from "./compare.js";
import { assertComparator } from "./internal/validation.js";

/**
 * Binary heap (priority queue) supporting arbitrary ordering via a {@link Comparator}.
 *
 * Uses Floyd's O(n) bottom-up heapify when constructed from an iterable,
 * provides O(log n) `push`, `pop`, and atomic `replace`, and exposes both
 * non-destructive O(n) heap-order iteration (`[Symbol.iterator]`) and
 * consuming O(n log n) priority-order traversal (`drain`).
 *
 * @typeParam T - Type of elements stored in the heap.
 *
 * @example
 * ```ts
 * import { BinaryHeap } from "stellar-ds/heap";
 *
 * const heap = BinaryHeap.min([5, 1, 4, 2, 3]);
 * heap.peek(); // 1
 * [...heap.drain()]; // [1, 2, 3, 4, 5]
 * ```
 */
export class BinaryHeap<T> {
    readonly #items: T[] = [];
    readonly #compare: Comparator<T>;
    #version = 0;

    /**
     * Creates a new `BinaryHeap` ordered by `compare`.
     *
     * Elements for which `compare(a, b) < 0` have higher priority (sit closer to
     * the root). When `initialItems` is provided, the heap is constructed in O(n)
     * time via Floyd's bottom-up heapify.
     *
     * @param compare - Comparator defining heap priority order.
     * @param initialItems - Optional iterable of initial elements.
     * @throws {TypeError} If `compare` is not a function.
     */
    constructor(compare: Comparator<T>, initialItems?: Iterable<T>) {
        assertComparator(compare, "BinaryHeap");
        this.#compare = compare;

        if (initialItems !== undefined) {
            for (const item of initialItems) {
                this.#items.push(item);
            }
            this.#heapify();
        }
    }

    /**
     * Creates a min-heap where the smallest element sits at the root.
     *
     * Defaults to {@link defaultCompare} (supports `number`, `string`, and
     * `bigint`) when no custom comparator is provided.
     *
     * Time complexity: O(n) when initialized from an iterable, O(1) otherwise.
     */
    static min(initialItems?: Iterable<number>): BinaryHeap<number>;
    static min(initialItems: Iterable<string>): BinaryHeap<string>;
    static min(initialItems: Iterable<bigint>): BinaryHeap<bigint>;
    static min<T extends Comparable = number>(
        initialItems?: Iterable<T>
    ): BinaryHeap<T>;
    static min<T>(
        compare: Comparator<T>,
        initialItems?: Iterable<T>
    ): BinaryHeap<T>;
    static min<T>(
        compareOrItems?: Comparator<T> | Iterable<T>,
        initialItems?: Iterable<T>
    ): BinaryHeap<T> {
        if (typeof compareOrItems === "function") {
            return new BinaryHeap<T>(compareOrItems, initialItems);
        }
        return new BinaryHeap<T>(
            defaultCompare as unknown as Comparator<T>,
            compareOrItems
        );
    }

    /**
     * Creates a max-heap where the largest element sits at the root.
     *
     * Defaults to `reverseCompare(defaultCompare)` (supports `number`, `string`,
     * and `bigint`) when no custom comparator is provided. When a custom
     * comparator is provided, its order is inverted via {@link reverseCompare}.
     *
     * Time complexity: O(n) when initialized from an iterable, O(1) otherwise.
     */
    static max(initialItems?: Iterable<number>): BinaryHeap<number>;
    static max(initialItems: Iterable<string>): BinaryHeap<string>;
    static max(initialItems: Iterable<bigint>): BinaryHeap<bigint>;
    static max<T extends Comparable = number>(
        initialItems?: Iterable<T>
    ): BinaryHeap<T>;
    static max<T>(
        compare: Comparator<T>,
        initialItems?: Iterable<T>
    ): BinaryHeap<T>;
    static max<T>(
        compareOrItems?: Comparator<T> | Iterable<T>,
        initialItems?: Iterable<T>
    ): BinaryHeap<T> {
        if (typeof compareOrItems === "function") {
            return new BinaryHeap<T>(
                reverseCompare(compareOrItems),
                initialItems
            );
        }
        return new BinaryHeap<T>(
            reverseCompare(defaultCompare) as unknown as Comparator<T>,
            compareOrItems
        );
    }

    /**
     * Builds a heap from an iterable in O(n) time using Floyd's bottom-up heapify.
     *
     * @typeParam T - Element type.
     * @param items - Initial elements.
     * @param compare - Comparator defining heap priority order.
     * @returns A new `BinaryHeap<T>`.
     * @throws {TypeError} If `compare` is not a function.
     */
    static from<T>(items: Iterable<T>, compare: Comparator<T>): BinaryHeap<T> {
        return new BinaryHeap<T>(compare, items);
    }

    /**
     * Number of elements currently in the heap.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#items.length;
    }

    /**
     * Whether the heap contains no elements.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#items.length === 0;
    }

    /**
     * Returns the root (highest-priority) element without removing it, or
     * `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The root element, or `undefined` when empty.
     */
    peek(): T | undefined {
        if (this.#items.length === 0) {
            return undefined;
        }
        return this.#items[0];
    }

    /**
     * Inserts a value and restores the heap invariant.
     *
     * Time complexity: O(log n).
     *
     * @param value - Value to insert.
     * @returns `this` for method chaining.
     */
    push(value: T): this {
        this.#items.push(value);
        this.#siftUp(this.#items.length - 1);
        this.#version++;
        return this;
    }

    /**
     * Removes and returns the root element, or `undefined` if the heap is empty.
     *
     * Time complexity: O(log n).
     *
     * @returns The removed root element, or `undefined` when empty.
     */
    pop(): T | undefined {
        const count = this.#items.length;
        if (count === 0) {
            return undefined;
        }

        const top = this.#items[0] as T;
        const last = this.#items.pop() as T;

        if (count > 1) {
            this.#items[0] = last;
            this.#siftDown(0);
        }

        this.#version++;
        return top;
    }

    /**
     * Atomically removes the root and inserts `value` in a single sift-down.
     *
     * If the heap is empty, `value` is inserted and `undefined` is returned.
     *
     * Time complexity: O(log n).
     *
     * @param value - Replacement value to insert.
     * @returns The previous root element, or `undefined` if the heap was empty.
     */
    replace(value: T): T | undefined {
        if (this.#items.length === 0) {
            this.#items.push(value);
            this.#version++;
            return undefined;
        }

        const top = this.#items[0] as T;
        this.#items[0] = value;
        this.#siftDown(0);
        this.#version++;
        return top;
    }

    /**
     * Removes all elements from the heap.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#items.length > 0) {
            this.#items.length = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns a shallow copy of the backing array in internal heap order.
     *
     * Time complexity: O(n).
     *
     * @returns Shallow copy of elements in internal heap order.
     */
    toArray(): T[] {
        return this.#items.slice();
    }

    /**
     * Returns all elements sorted in priority order without mutating the heap.
     *
     * Time complexity: O(n log n).
     *
     * @returns New array of elements sorted by heap priority.
     */
    toSortedArray(): T[] {
        // Native sort bypasses the comparator for undefined elements.
        return Array.from(new BinaryHeap(this.#compare, this.#items).drain());
    }

    /**
     * Yields elements in priority order, consuming the heap as it goes.
     *
     * Time complexity: O(n log n).
     *
     * @throws {Error} If the heap is modified externally while draining.
     */
    drain(): IterableIterator<T> {
        return this.#drain(this.#version);
    }

    /**
     * Iterates over elements in internal heap-array order in O(n) time without
     * mutating the heap or allocating a clone.
     *
     * For priority-ordered traversal, use {@link drain} (consuming) or
     * {@link toSortedArray} (non-destructive).
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the heap is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return this.#iterate(this.#version);
    }

    *#drain(expectedVersion: number): IterableIterator<T> {
        let version = expectedVersion;
        if (this.#version !== version) {
            throw new Error("BinaryHeap was modified during drain()");
        }
        while (this.#items.length > 0) {
            const next = this.pop() as T;
            version = this.#version;
            yield next;
            if (this.#version !== version) {
                throw new Error("BinaryHeap was modified during drain()");
            }
        }
    }

    *#iterate(expectedVersion: number): IterableIterator<T> {
        if (this.#version !== expectedVersion) {
            throw new Error("BinaryHeap was modified during iteration");
        }
        const len = this.#items.length;
        for (let i = 0; i < len; i++) {
            yield this.#items[i] as T;
            if (this.#version !== expectedVersion) {
                throw new Error("BinaryHeap was modified during iteration");
            }
        }
    }

    #heapify(): void {
        // Leaves (indices >= floor(n / 2)) are already valid 1-node heaps.
        const lastParent = Math.floor(this.#items.length / 2) - 1;
        for (let i = lastParent; i >= 0; i--) {
            this.#siftDown(i);
        }
    }

    // Sifting moves a hole instead of swapping. The hole is refilled even if
    // the comparator throws. `try`/`catch` rather than `finally`, which made
    // sifts about twice as slow.
    #siftUp(startIndex: number): void {
        const items = this.#items;
        const compare = this.#compare;
        const moving = items[startIndex] as T;
        let index = startIndex;
        try {
            while (index > 0) {
                const parentIndex = (index - 1) >>> 1;
                const parent = items[parentIndex] as T;
                if (compare(moving, parent) >= 0) {
                    break;
                }
                items[index] = parent;
                index = parentIndex;
            }
        } catch (error) {
            items[index] = moving;
            throw error;
        }
        items[index] = moving;
    }

    #siftDown(startIndex: number): void {
        const items = this.#items;
        const compare = this.#compare;
        const length = items.length;
        const moving = items[startIndex] as T;
        let index = startIndex;
        try {
            let child = index * 2 + 1;
            while (child < length) {
                let item = items[child] as T;
                const right = child + 1;
                if (right < length) {
                    const other = items[right] as T;
                    if (compare(other, item) < 0) {
                        child = right;
                        item = other;
                    }
                }
                if (!(compare(item, moving) < 0)) {
                    break;
                }
                items[index] = item;
                index = child;
                child = index * 2 + 1;
            }
        } catch (error) {
            items[index] = moving;
            throw error;
        }
        items[index] = moving;
    }
}
