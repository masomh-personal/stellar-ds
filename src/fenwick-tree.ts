import {
    assertFiniteNumber,
    assertIndex,
    assertNonNegativeInt,
} from "./internal/validation.js";

/**
 * Fenwick tree (Binary Indexed Tree) supporting O(log n) point updates and
 * O(log n) prefix/range sum queries in O(n) space.
 *
 * Ideal for live leaderboards, real-time analytics rollups, order-book
 * cumulative volume, and weighted random sampling. Because its length is fixed
 * after construction, iteration reads live values and does not throw on point
 * updates.
 *
 * @example
 * ```ts
 * import { FenwickTree } from "stellar-ds/fenwick-tree";
 *
 * // Real-time hourly request counts with instant range totals
 * const requests = FenwickTree.from([120, 95, 210, 180, 150]);
 * requests.add(2, 40); // +40 requests in hour 2
 * requests.rangeSum(1, 3); // 95 + 250 + 180 = 525
 * ```
 */
export class FenwickTree {
    readonly #tree: Float64Array;
    readonly #values: Float64Array;

    /**
     * Creates a zero-initialized `FenwickTree` of `length` elements.
     *
     * Time complexity: O(length).
     *
     * @param length - Fixed number of elements (non-negative integer `<= 1073741824`).
     * @throws {TypeError} If `length` is not a number.
     * @throws {RangeError} If `length` is not a non-negative integer `<= 1073741824`.
     */
    constructor(length: number) {
        assertNonNegativeInt(length, "FenwickTree length");
        this.#values = new Float64Array(length);
        this.#tree = new Float64Array(length + 1);
    }

    /**
     * Builds a `FenwickTree` from an iterable of finite numbers in O(n) time.
     *
     * Time complexity: O(n).
     *
     * @param values - Iterable of finite numeric values.
     * @returns A new `FenwickTree`.
     * @throws {TypeError} If any element is not a number.
     * @throws {RangeError} If any element is `NaN` or `±Infinity`, or length exceeds `1073741824`.
     */
    static from(values: Iterable<number>): FenwickTree {
        const arr = Array.from(values);
        const ft = new FenwickTree(arr.length);
        const len = arr.length;
        for (let i = 0; i < len; i++) {
            const v = arr[i] as number;
            assertFiniteNumber(v, "FenwickTree.from() value");
            ft.#values[i] = v;
            const idx = i + 1;
            ft.#tree[idx] = (ft.#tree[idx] as number) + v;
            const parent = idx + (idx & -idx);
            if (parent <= len) {
                ft.#tree[parent] =
                    (ft.#tree[parent] as number) + (ft.#tree[idx] as number);
            }
        }
        return ft;
    }

    /**
     * Number of elements managed by the tree.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#values.length;
    }

    /**
     * Whether the tree has length `0`.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#values.length === 0;
    }

    /**
     * Returns the value at `index`, or `undefined` if out of bounds or non-integer.
     *
     * Time complexity: O(1).
     *
     * @param index - Zero-based index.
     * @returns Element value, or `undefined` when out of bounds.
     */
    at(index: number): number | undefined {
        if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= this.#values.length
        ) {
            return undefined;
        }
        return this.#values[index];
    }

    /**
     * Adds `delta` to the element at `index`.
     *
     * Time complexity: O(log n).
     *
     * @param index - Zero-based index in `[0, size - 1]`.
     * @param delta - Finite numeric delta to add.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `index` or `delta` is not a number.
     * @throws {RangeError} If `index` is out of bounds or `delta` is not finite.
     */
    add(index: number, delta: number): this {
        assertIndex(index, this.#values.length, "FenwickTree.add()");
        assertFiniteNumber(delta, "FenwickTree.add() delta");
        this.#values[index] = (this.#values[index] as number) + delta;
        this.#propagate(index, delta);
        return this;
    }

    /**
     * Replaces the element at `index` with `value`.
     *
     * Stores `value` directly in the backing values array to avoid
     * `old + (value - old)` floating-point rounding drift.
     *
     * Time complexity: O(log n).
     *
     * @param index - Zero-based index in `[0, size - 1]`.
     * @param value - New finite numeric value.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `index` or `value` is not a number.
     * @throws {RangeError} If `index` is out of bounds or `value` is not finite.
     */
    set(index: number, value: number): this {
        assertIndex(index, this.#values.length, "FenwickTree.set()");
        assertFiniteNumber(value, "FenwickTree.set() value");
        const delta = value - (this.#values[index] as number);
        this.#values[index] = value;
        this.#propagate(index, delta);
        return this;
    }

    /**
     * Computes the inclusive prefix sum of elements in `[0, index]`.
     *
     * Time complexity: O(log n).
     *
     * @param index - Zero-based inclusive upper bound in `[0, size - 1]`.
     * @returns Sum of elements from `0` through `index`.
     * @throws {TypeError} If `index` is not a number.
     * @throws {RangeError} If `index` is out of bounds.
     */
    prefixSum(index: number): number {
        assertIndex(index, this.#values.length, "FenwickTree.prefixSum()");
        return this.#prefixSum(index);
    }

    /**
     * Computes the inclusive range sum of elements in `[left, right]`.
     * Returns `0` if `left > right`.
     *
     * Time complexity: O(log n).
     *
     * @param left - Zero-based inclusive lower bound.
     * @param right - Zero-based inclusive upper bound.
     * @returns Sum of elements in `[left, right]`.
     * @throws {TypeError} If `left` or `right` is not a number.
     * @throws {RangeError} If `left` or `right` is out of bounds.
     */
    rangeSum(left: number, right: number): number {
        assertIndex(left, this.#values.length, "FenwickTree.rangeSum()");
        assertIndex(right, this.#values.length, "FenwickTree.rangeSum()");
        if (left > right) {
            return 0;
        }
        return left === 0
            ? this.#prefixSum(right)
            : this.#prefixSum(right) - this.#prefixSum(left - 1);
    }

    /**
     * Resets all elements to `0` while keeping the fixed `size` unchanged.
     *
     * Because `FenwickTree` is a fixed-length structure, `clear()` zeroes every
     * slot rather than shrinking `size` to `0`.
     *
     * Time complexity: O(n).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#values.length > 0) {
            this.#values.fill(0);
            this.#tree.fill(0);
        }
        return this;
    }

    /**
     * Returns a shallow array copy of all element values.
     *
     * Time complexity: O(n).
     *
     * @returns Array of element values.
     */
    toArray(): number[] {
        return Array.from(this.#values);
    }

    /**
     * Iterates over all live element values from index `0` to `size - 1`.
     *
     * Time complexity: O(n).
     */
    *[Symbol.iterator](): IterableIterator<number> {
        const len = this.#values.length;
        for (let i = 0; i < len; i++) {
            yield this.#values[i] as number;
        }
    }

    #propagate(index: number, delta: number): void {
        const len = this.#values.length;
        for (let i = index + 1; i <= len; i += i & -i) {
            this.#tree[i] = (this.#tree[i] as number) + delta;
        }
    }

    #prefixSum(index: number): number {
        let sum = 0;
        for (let i = index + 1; i > 0; i -= i & -i) {
            sum += this.#tree[i] as number;
        }
        return sum;
    }
}
