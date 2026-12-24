import type { Comparator } from "./compare.js";
import { assertComparator } from "./internal/validation.js";
import { checkedIterator } from "./internal/iteration.js";

/**
 * Sorted sequence with stable duplicates and O(n) storage. Prefer this over
 * a balanced tree for read-heavy workloads that need positional access.
 * @example
 * ```ts
 * import { SortedArray } from "stellar-ds/sorted-array";
 * const times = SortedArray.from([20,10,10],(a,b)=>a-b);
 * times.upperBound(10); // 2
 * ```
 */
export class SortedArray<T> {
    readonly #compare: Comparator<T>;
    #items: T[] = [];
    #version = 0;

    /**
     * Creates an empty sequence ordered by `compare`.
     *
     * Time complexity: O(1).
     *
     * @param compare - Pure ordering function.
     * @throws {TypeError} If `compare` is not a function.
     */
    constructor(compare: Comparator<T>) {
        assertComparator(compare, "SortedArray");
        this.#compare = compare;
    }

    /**
     * Creates a sequence with a stable bulk sort of `items`.
     *
     * Time complexity: O(n log n) with O(n) temporary storage.
     *
     * @param items - Initial values.
     * @param compare - Pure ordering function.
     * @returns A new sorted sequence.
     * @throws {TypeError} If `compare` is not a function.
     */
    static from<T>(items: Iterable<T>, compare: Comparator<T>): SortedArray<T> {
        const result = new SortedArray(compare);
        const values = Array.from(items);
        // Native sort skips the comparator for undefined, so wrap only then.
        result.#items = values.includes(undefined as T)
            ? values
                  .map((value) => ({ value }))
                  .sort((a, b) => compare(a.value, b.value))
                  .map((entry) => entry.value)
            : values.sort((a, b) => compare(a, b));
        return result;
    }

    /**
     * Number of elements.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#items.length;
    }

    /**
     * Whether the sequence is empty.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.size === 0;
    }

    /**
     * Returns the element at `index`.
     *
     * Time complexity: O(1).
     *
     * @param index - Integer offset, negative from the end.
     * @returns The element, or `undefined` for an invalid position.
     */
    at(index: number): T | undefined {
        return Number.isInteger(index) ? this.#items.at(index) : undefined;
    }

    /**
     * Returns the first position whose element is not less than `value`.
     *
     * Time complexity: O(log n).
     *
     * @param value - Search target.
     * @returns An index in `[0, size]`.
     */
    lowerBound(value: T): number {
        return this.#bound(value, false);
    }

    /**
     * Returns the first position whose element is greater than `value`.
     *
     * Time complexity: O(log n).
     *
     * @param value - Search target.
     * @returns An index in `[0, size]`.
     */
    upperBound(value: T): number {
        return this.#bound(value, true);
    }

    #bound(value: T, upper: boolean): number {
        let low = 0;
        let high = this.size;
        while (low < high) {
            const mid = Math.floor((low + high) / 2);
            const order = this.#compare(this.#items[mid] as T, value);
            if (order < 0 || (upper && order === 0)) {
                low = mid + 1;
            } else {
                high = mid;
            }
        }
        return low;
    }

    /**
     * Returns whether an equivalent element exists.
     *
     * Time complexity: O(log n).
     *
     * @param value - Search target.
     * @returns `true` if present, `false` otherwise.
     */
    has(value: T): boolean {
        return this.#find(value) !== -1;
    }

    #find(value: T): number {
        const index = this.lowerBound(value);
        return index < this.size &&
            this.#compare(this.#items[index] as T, value) === 0
            ? index
            : -1;
    }

    /**
     * Inserts `value` after any equivalent elements.
     *
     * Time complexity: O(n).
     *
     * @param value - Element to insert.
     * @returns `this` for method chaining.
     */
    add(value: T): this {
        this.#items.splice(this.upperBound(value), 0, value);
        this.#version++;
        return this;
    }

    /**
     * Removes the first element equivalent to `value`.
     *
     * Time complexity: O(n).
     *
     * @param value - Search target.
     * @returns Whether an element was removed.
     */
    delete(value: T): boolean {
        const index = this.#find(value);
        if (index === -1) {
            return false;
        }
        this.#items.splice(index, 1);
        this.#version++;
        return true;
    }

    /**
     * Iterates over the inclusive range `[low, high]`.
     *
     * Time complexity: O(log n + k).
     *
     * @param low - Lower bound.
     * @param high - Upper bound.
     * @returns Matching elements, none if the bounds are reversed.
     * @throws {Error} If the sequence is structurally modified during iteration.
     */
    range(low: T, high: T): IterableIterator<T> {
        return checkedIterator(
            "SortedArray",
            () => this.#version,
            this.#slice(this.lowerBound(low), this.upperBound(high))
        );
    }

    *#slice(first: number, end: number): IterableIterator<T> {
        for (let index = first; index < end; index++) {
            yield this.#items[index] as T;
        }
    }

    /**
     * Removes all elements.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.size) {
            this.#items = [];
            this.#version++;
        }
        return this;
    }

    /**
     * Returns all elements in sorted order.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh sorted array.
     */
    toArray(): T[] {
        return this.#items.slice();
    }

    /**
     * Iterates over all elements in sorted order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the sequence is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return checkedIterator("SortedArray", () => this.#version, this.#items);
    }
}
