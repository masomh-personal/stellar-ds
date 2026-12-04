import { defaultCompare, type Comparable, type Comparator } from "./compare.js";
import { TreeMap } from "./tree-map.js";

/**
 * Sorted unique-value set composed over {@link TreeMap}.
 *
 * Guarantees O(log n) worst-case `add`, `has`, `delete`, `min`, `max`,
 * `floor`, and `ceil`, plus O(log n + k) inclusive `range(low, high)` queries
 * and O(n) sorted iteration.
 *
 * @typeParam T - Type of elements ordered by `compare`.
 *
 * @example
 * ```ts
 * import { TreeSet } from "stellar-ds/tree-set";
 *
 * // Scheduled timestamp index
 * const timestamps = TreeSet.from([1000, 2500, 4000, 7500]);
 * timestamps.ceil(2000); // 2500
 * [...timestamps.range(1500, 5000)]; // [2500, 4000]
 * ```
 */
export class TreeSet<T> {
    #map: TreeMap<T, undefined>;
    #version = 0;

    /**
     * Creates a new `TreeSet` ordered by `compare`.
     *
     * Time complexity: O(n log n) when `initialItems` is provided, O(1) otherwise.
     *
     * @param compare - Comparator ordering elements (`compare(a, b) < 0` means `a < b`).
     * @param initialItems - Optional iterable of initial elements.
     * @throws {TypeError} If `compare` is not a function.
     */
    constructor(compare: Comparator<T>, initialItems?: Iterable<T>) {
        if (typeof compare !== "function") {
            throw new TypeError(
                `TreeSet requires a comparator function, received ${typeof compare}`
            );
        }
        this.#map = new TreeMap<T, undefined>(compare);
        if (initialItems !== undefined) {
            for (const item of initialItems) {
                this.add(item);
            }
        }
    }

    /**
     * Creates a `TreeSet` populated from `items`.
     * Defaults to {@link defaultCompare} when elements are `number | string`.
     *
     * Time complexity: O(n log n).
     */
    static from(items: Iterable<number>): TreeSet<number>;
    static from(items: Iterable<string>): TreeSet<string>;
    static from<T extends Comparable>(items: Iterable<T>): TreeSet<T>;
    static from<T>(items: Iterable<T>, compare: Comparator<T>): TreeSet<T>;
    static from<T>(items: Iterable<T>, compare?: Comparator<T>): TreeSet<T> {
        const cmp = compare ?? (defaultCompare as unknown as Comparator<T>);
        return new TreeSet<T>(cmp, items);
    }

    /**
     * Number of unique elements in the set.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#map.size;
    }

    /**
     * Whether the set contains no elements.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#map.isEmpty;
    }

    /**
     * Returns whether `value` is present in the set.
     *
     * Time complexity: O(log n).
     *
     * @param value - Value to check.
     * @returns `true` if present, `false` otherwise.
     */
    has(value: T): boolean {
        return this.#map.has(value);
    }

    /**
     * Adds `value` to the set if not already present.
     *
     * Time complexity: O(log n).
     *
     * @param value - Value to insert.
     * @returns `this` for method chaining.
     */
    add(value: T): this {
        if (!this.#map.has(value)) {
            this.#map.set(value, undefined);
            this.#version++;
        }
        return this;
    }

    /**
     * Removes `value` from the set if present.
     *
     * Time complexity: O(log n).
     *
     * @param value - Value to remove.
     * @returns `true` if `value` existed and was removed, `false` otherwise.
     */
    delete(value: T): boolean {
        const deleted = this.#map.delete(value);
        if (deleted) {
            this.#version++;
        }
        return deleted;
    }

    /**
     * Returns the smallest element in the set, or `undefined` if empty.
     *
     * Time complexity: O(log n).
     */
    min(): T | undefined {
        const entry = this.#map.min();
        return entry === undefined ? undefined : entry[0];
    }

    /**
     * Returns the largest element in the set, or `undefined` if empty.
     *
     * Time complexity: O(log n).
     */
    max(): T | undefined {
        const entry = this.#map.max();
        return entry === undefined ? undefined : entry[0];
    }

    /**
     * Returns the greatest element `<= value`, or `undefined` if none exists.
     *
     * Time complexity: O(log n).
     *
     * @param value - Upper bound value.
     */
    floor(value: T): T | undefined {
        const entry = this.#map.floor(value);
        return entry === undefined ? undefined : entry[0];
    }

    /**
     * Returns the smallest element `>= value`, or `undefined` if none exists.
     *
     * Time complexity: O(log n).
     *
     * @param value - Lower bound value.
     */
    ceil(value: T): T | undefined {
        const entry = this.#map.ceil(value);
        return entry === undefined ? undefined : entry[0];
    }

    /**
     * Iterates over all elements with `low <= value <= high` in ascending order.
     *
     * Time complexity: O(log n + k).
     *
     * @param low - Inclusive lower bound.
     * @param high - Inclusive upper bound.
     * @throws {Error} If the set is modified during iteration.
     */
    *range(low: T, high: T): IterableIterator<T> {
        const expectedVersion = this.#version;
        const iter = this.#map.range(low, high);
        while (true) {
            if (this.#version !== expectedVersion) {
                throw new Error("TreeSet was modified during iteration");
            }
            const step = iter.next();
            if (step.done) {
                return;
            }
            yield step.value[0];
        }
    }

    /**
     * Removes all elements from the set.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (!this.#map.isEmpty) {
            this.#map.clear();
            this.#version++;
        }
        return this;
    }

    /**
     * Returns a shallow array copy of all elements in ascending order.
     *
     * Time complexity: O(n).
     *
     * @returns Sorted array of elements.
     */
    toArray(): T[] {
        return Array.from(this.#map.keys());
    }

    /**
     * Iterates over all elements in ascending order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the set is modified during iteration.
     */
    *[Symbol.iterator](): IterableIterator<T> {
        const expectedVersion = this.#version;
        const iter = this.#map.keys();
        while (true) {
            if (this.#version !== expectedVersion) {
                throw new Error("TreeSet was modified during iteration");
            }
            const step = iter.next();
            if (step.done) {
                return;
            }
            yield step.value;
        }
    }
}
