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
    /** Creates an empty sequence in O(1).
     * @param compare - Pure ordering function.
     * @throws {TypeError} For a non-function comparator.
     */
    constructor(compare: Comparator<T>) {
        assertComparator(compare, "SortedArray");
        this.#compare = compare;
    }
    /** Stable bulk sort in O(n log n) comparisons with O(n) temporary storage.
     * @param items - Initial values.
     * @param compare - Pure ordering function.
     * @returns A new sorted sequence.
     * @throws {TypeError} For a non-function comparator.
     */
    static from<T>(items: Iterable<T>, compare: Comparator<T>): SortedArray<T> {
        const result = new SortedArray(compare);
        // Wrap values so native sort also compares undefined.
        result.#items = Array.from(items, (value) => ({ value }))
            .sort((a, b) => compare(a.value, b.value))
            .map((entry) => entry.value);
        return result;
    }
    /** Element count in O(1). */
    get size(): number {
        return this.#items.length;
    }
    /** Whether empty, in O(1). */
    get isEmpty(): boolean {
        return this.size === 0;
    }
    /** Reads a position in O(1).
     * @param index - Integer offset, negative from the end.
     * @returns The item or undefined for an invalid position.
     */
    at(index: number): T | undefined {
        return Number.isInteger(index) ? this.#items.at(index) : undefined;
    }
    /** Finds the first position not less than the value in O(log n).
     * @param value - Search target.
     * @returns An index in [0,size].
     */
    lowerBound(value: T): number {
        return this.#bound(value, false);
    }
    /** Finds the first position greater than the value in O(log n).
     * @param value - Search target.
     * @returns An index in [0,size].
     */
    upperBound(value: T): number {
        return this.#bound(value, true);
    }
    #bound(value: T, upper: boolean): number {
        let low = 0,
            high = this.size;
        while (low < high) {
            const mid = Math.floor((low + high) / 2);
            const cmp = this.#compare(this.#items[mid] as T, value);
            if (cmp < 0 || (upper && cmp === 0)) low = mid + 1;
            else high = mid;
        }
        return low;
    }
    /** Checks membership in O(log n).
     * @param value - Search target.
     * @returns Whether an equivalent item exists.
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
    /** Inserts after equivalent items in O(n).
     * @param value - Item to insert.
     * @returns This sequence.
     */
    add(value: T): this {
        this.#items.splice(this.upperBound(value), 0, value);
        this.#version++;
        return this;
    }
    /** Deletes the first equivalent item in O(n).
     * @param value - Search target.
     * @returns Whether an item was removed.
     */
    delete(value: T): boolean {
        const index = this.#find(value);
        if (index === -1) return false;
        this.#items.splice(index, 1);
        this.#version++;
        return true;
    }
    /** Enumerates an inclusive range in O(log n + k).
     * @param low - Lower bound.
     * @param high - Upper bound.
     * @returns Matching items, empty if reversed.
     * @throws {Error} On structural changes.
     */
    range(low: T, high: T): IterableIterator<T> {
        return checkedIterator(
            "SortedArray",
            () => this.#version,
            this.#slice(this.lowerBound(low), this.upperBound(high))
        );
    }
    *#slice(first: number, end: number): IterableIterator<T> {
        for (let i = first; i < end; i++) yield this.#items[i] as T;
    }
    /** Releases the backing array in O(1).
     * @returns This sequence.
     */
    clear(): this {
        if (this.size) {
            this.#items = [];
            this.#version++;
        }
        return this;
    }
    /** Copies all items in O(n).
     * @returns A new sorted array.
     */
    toArray(): T[] {
        return this.#items.slice();
    }
    /** Visits all items in O(n).
     * @returns A sorted iterator.
     * @throws {Error} On structural changes.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return checkedIterator("SortedArray", () => this.#version, this.#items);
    }
}
