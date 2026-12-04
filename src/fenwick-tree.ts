import { MAX_RING_BUFFER_CAPACITY } from "./internal/capacity.js";

function assertLength(length: number): void {
    if (
        typeof length !== "number" ||
        !Number.isInteger(length) ||
        length < 0 ||
        length > MAX_RING_BUFFER_CAPACITY
    ) {
        throw new RangeError(
            `FenwickTree length must be a non-negative integer <= ${MAX_RING_BUFFER_CAPACITY}, received ${String(length)}`
        );
    }
}

function assertIndex(index: number, size: number, method: string): void {
    if (
        typeof index !== "number" ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= size
    ) {
        throw new RangeError(
            `FenwickTree.${method}() index must be an integer in [0, ${size - 1}], received ${String(index)}`
        );
    }
}

/**
 * Fenwick tree (Binary Indexed Tree) supporting O(log n) point updates and
 * O(log n) prefix/range sum queries in O(n) space.
 *
 * Ideal for live leaderboards, real-time analytics rollups, order-book
 * cumulative volume, and weighted random sampling.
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
    #tree: Float64Array;
    #values: Float64Array;
    #version = 0;

    /**
     * Creates a zero-initialized `FenwickTree` of `length` elements.
     *
     * Time complexity: O(length).
     *
     * @param length - Fixed number of elements (non-negative integer `<= 1073741824`).
     * @throws {RangeError} If `length` is not a non-negative integer `<= 1073741824`.
     */
    constructor(length: number) {
        assertLength(length);
        this.#values = new Float64Array(length);
        this.#tree = new Float64Array(length + 1);
    }

    /**
     * Builds a `FenwickTree` from an iterable of numbers in O(n) time.
     *
     * Time complexity: O(n).
     *
     * @param values - Iterable of numeric values.
     * @returns A new `FenwickTree`.
     */
    static from(values: Iterable<number>): FenwickTree {
        const arr = Array.from(values);
        const ft = new FenwickTree(arr.length);
        const len = arr.length;
        for (let i = 0; i < len; i++) {
            const v = arr[i] as number;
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
     * @param delta - Numeric delta to add.
     * @returns `this` for method chaining.
     * @throws {RangeError} If `index` is out of bounds.
     */
    add(index: number, delta: number): this {
        assertIndex(index, this.#values.length, "add");
        this.#values[index] = (this.#values[index] as number) + delta;
        const len = this.#values.length;
        for (let i = index + 1; i <= len; i += i & -i) {
            this.#tree[i] = (this.#tree[i] as number) + delta;
        }
        this.#version++;
        return this;
    }

    /**
     * Replaces the element at `index` with `value`.
     *
     * Time complexity: O(log n).
     *
     * @param index - Zero-based index in `[0, size - 1]`.
     * @param value - New numeric value.
     * @returns `this` for method chaining.
     * @throws {RangeError} If `index` is out of bounds.
     */
    set(index: number, value: number): this {
        assertIndex(index, this.#values.length, "set");
        const delta = value - (this.#values[index] as number);
        return this.add(index, delta);
    }

    /**
     * Computes the inclusive prefix sum of elements in `[0, index]`.
     *
     * Time complexity: O(log n).
     *
     * @param index - Zero-based inclusive upper bound in `[0, size - 1]`.
     * @returns Sum of elements from `0` through `index`.
     * @throws {RangeError} If `index` is out of bounds.
     */
    prefixSum(index: number): number {
        assertIndex(index, this.#values.length, "prefixSum");
        let sum = 0;
        for (let i = index + 1; i > 0; i -= i & -i) {
            sum += this.#tree[i] as number;
        }
        return sum;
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
     * @throws {RangeError} If `left` or `right` is out of bounds.
     */
    rangeSum(left: number, right: number): number {
        assertIndex(left, this.#values.length, "rangeSum");
        assertIndex(right, this.#values.length, "rangeSum");
        if (left > right) {
            return 0;
        }
        return left === 0
            ? this.prefixSum(right)
            : this.prefixSum(right) - this.prefixSum(left - 1);
    }

    /**
     * Resets all elements to `0` while keeping the fixed `size`.
     *
     * Time complexity: O(n).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#values.length > 0) {
            this.#values.fill(0);
            this.#tree.fill(0);
            this.#version++;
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
     * Iterates over all element values from index `0` to `size - 1`.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the tree is modified during iteration.
     */
    *[Symbol.iterator](): IterableIterator<number> {
        const expectedVersion = this.#version;
        const len = this.#values.length;
        for (let i = 0; i < len; i++) {
            if (this.#version !== expectedVersion) {
                throw new Error("FenwickTree was modified during iteration");
            }
            yield this.#values[i] as number;
        }
    }
}
