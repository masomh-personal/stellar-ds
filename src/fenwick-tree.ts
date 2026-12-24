import {
    assertFiniteNumber,
    assertIndex,
    assertNonNegativeInt,
} from "./internal/validation.js";

// Neumaier's correction retains low bits lost when magnitudes differ.
function residual(a: number, b: number, sum: number): number {
    return Math.abs(a) >= Math.abs(b) ? a - sum + b : b - sum + a;
}

/**
 * Fenwick tree (Binary Indexed Tree) supporting O(log n) point updates and
 * O(log n) prefix/range sum queries in O(n) space. Compensated nodes reduce
 * cancellation but results are still floating point. Use safe integers,
 * including intermediate sums, when exact totals matter.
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
    readonly #correction: Float64Array;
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
        this.#correction = new Float64Array(length + 1);
    }

    /**
     * Builds a `FenwickTree` from an iterable of finite numbers in O(n) time.
     *
     * Time complexity: O(n).
     *
     * @param values - Iterable of finite numeric values.
     * @returns A new `FenwickTree`.
     * @throws {TypeError} If any element is not a number.
     * @throws {RangeError} If an element or node sum is nonfinite, or length exceeds `1073741824`.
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
            // Parent nodes may still receive cancelling terms before completion.
            assertFiniteNumber(ft.#accumulate(idx, v), "FenwickTree node sum");
            const parent = idx + (idx & -idx);
            if (parent <= len) {
                ft.#accumulate(parent, ft.#tree[idx] as number);
                ft.#accumulate(parent, ft.#correction[idx] as number);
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
     * @throws {RangeError} For invalid indices, nonfinite deltas or overflow.
     */
    add(index: number, delta: number): this {
        assertIndex(index, this.#values.length, "FenwickTree.add()");
        assertFiniteNumber(delta, "FenwickTree.add() delta");
        const next = (this.#values[index] as number) + delta;
        assertFiniteNumber(next, "FenwickTree.add() value");
        return this.set(index, next);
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
     * @throws {RangeError} For invalid indices, nonfinite values or node overflow.
     */
    set(index: number, value: number): this {
        assertIndex(index, this.#values.length, "FenwickTree.set()");
        assertFiniteNumber(value, "FenwickTree.set() value");
        const old = this.#values[index] as number;
        if (Object.is(old, value)) {
            return this;
        }
        // Preflight the same compensated arithmetic before committing any node.
        for (let i = index + 1; i <= this.size; i += i & -i) {
            assertFiniteNumber(
                this.#accumulate(i, value, old, false),
                "FenwickTree node sum"
            );
        }
        for (let i = index + 1; i <= this.size; i += i & -i) {
            this.#accumulate(i, value, old);
        }
        this.#values[index] = value;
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
     * @throws {RangeError} For out-of-bounds indices or query overflow.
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
     * @throws {RangeError} For out-of-bounds indices or query overflow.
     */
    rangeSum(left: number, right: number): number {
        assertIndex(left, this.#values.length, "FenwickTree.rangeSum()");
        assertIndex(right, this.#values.length, "FenwickTree.rangeSum()");
        if (left > right) {
            return 0;
        }
        return this.#prefixSum(right, left);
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
            this.#correction.fill(0);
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

    #accumulate(i: number, value: number, old = 0, commit = true): number {
        const current = this.#tree[i] as number;
        const base = current - old;
        const sum = base + value;
        const correction =
            (this.#correction[i] as number) +
            residual(current, -old, base) +
            residual(base, value, sum);
        if (commit) {
            this.#correction[i] = correction;
            this.#tree[i] = sum;
        }
        return sum + correction;
    }

    #prefixSum(index: number, left = 0): number {
        let sum = 0;
        let correction = 0;
        // Cancel shared prefix nodes before combining either side.
        let r = index + 1,
            l = left;
        while (r !== l) {
            const i = Math.max(r, l);
            const sign = r > l ? 1 : -1;
            const term = sign * (this.#tree[i] as number);
            const next = sum + term;
            assertFiniteNumber(next, "FenwickTree query sum");
            correction +=
                sign * (this.#correction[i] as number) +
                residual(sum, term, next);
            sum = next;
            if (r > l) {
                r -= r & -r;
            } else {
                l -= l & -l;
            }
        }
        const total = sum + correction;
        assertFiniteNumber(total, "FenwickTree query sum");
        return total;
    }
}
