import { assertIndex, assertNonNegativeInt } from "./internal/validation.js";

/**
 * Associative binary combine function for a {@link SegmentTree}.
 *
 * Must be pure and non-throwing. Both `combine(identity, x)` and
 * `combine(x, identity)` must equal `x` by value. Together these
 * form a monoid so the tree can merge arbitrary sub-ranges in any grouping
 * order: `combine(combine(a, b), c)` must equal `combine(a, combine(b, c))`.
 *
 * Common examples include addition (identity `0`), minimum (identity
 * `Infinity`), maximum (identity `-Infinity`), bitwise OR (identity `0`),
 * and custom summary objects.
 *
 * @typeParam T - Element and aggregate value type.
 *
 * @example
 * ```ts
 * import { SegmentTree } from "stellar-ds/segment-tree";
 * import type { SegmentCombine } from "stellar-ds/segment-tree";
 *
 * interface Stats {
 *     min: number;
 *     max: number;
 * }
 *
 * const mergeStats: SegmentCombine<Stats> = (a, b) => ({
 *     min: Math.min(a.min, b.min),
 *     max: Math.max(a.max, b.max),
 * });
 *
 * const identity: Stats = { min: Infinity, max: -Infinity };
 * const tree = new SegmentTree<Stats>(
 *     [
 *         { min: 12, max: 12 },
 *         { min: 45, max: 45 },
 *         { min: 19, max: 19 },
 *     ],
 *     mergeStats,
 *     identity
 * );
 * tree.query(0, 2); // { min: 12, max: 45 }
 * ```
 */
export type SegmentCombine<T> = (a: T, b: T) => T;

/**
 * Iterative bottom-up segment tree supporting O(log n) point updates and
 * O(log n) range aggregate queries assuming constant-cost `combine`.
 * Leaves, results and identity may share references. Treat them as immutable
 * and use `set` to replace values. Floating-point sums may depend on grouping.
 *
 * Ideal for range min/max/sum queries over financial ticks, telemetry
 * time-series rollups, and availability windows. Because its length is fixed
 * after construction, iteration reads live leaf values and does not throw on
 * point updates.
 *
 * @typeParam T - Element and aggregate value type.
 *
 * @example
 * ```ts
 * import { SegmentTree } from "stellar-ds/segment-tree";
 *
 * // Latency P99 window peak queries
 * const latencies = SegmentTree.max([12, 45, 19, 88, 31, 24]);
 * latencies.query(0, 2); // 45
 * latencies.query(2, 5); // 88
 * latencies.set(3, 20);
 * latencies.query(2, 5); // 31
 * ```
 */
export class SegmentTree<T> {
    readonly #tree: T[];
    readonly #size: number;
    readonly #combine: SegmentCombine<T>;
    readonly #identity: T;

    /**
     * Builds a `SegmentTree` from `values` with an associative `combine`
     * function and `identity` element (`combine(identity, x) === x`).
     *
     * Time complexity: O(n).
     *
     * @param values - Initial sequence of leaf values (at most `1073741824` elements).
     * @param combine - Associative binary operator combining two segments.
     * @param identity - Identity value returned for empty ranges.
     * @throws {TypeError} If `combine` is not a function.
     * @throws {RangeError} If `values` contains more than `1073741824` elements.
     */
    constructor(values: Iterable<T>, combine: SegmentCombine<T>, identity: T) {
        if (typeof combine !== "function") {
            throw new TypeError(
                `SegmentTree requires a combine function, received ${typeof combine}`
            );
        }
        const leaves = Array.from(values);
        const n = leaves.length;
        assertNonNegativeInt(n, "SegmentTree length");
        this.#size = n;
        this.#combine = combine;
        this.#identity = identity;
        this.#tree = new Array<T>(n * 2);

        if (n > 0) {
            // Fill unused slot 0 to keep V8 backing storage in packed elements mode.
            this.#tree[0] = identity;
        }
        for (let i = 0; i < n; i++) {
            this.#tree[n + i] = leaves[i] as T;
        }
        for (let i = n - 1; i > 0; i--) {
            this.#tree[i] = combine(
                this.#tree[i * 2] as T,
                this.#tree[i * 2 + 1] as T
            );
        }
    }

    /**
     * Creates a range-sum `SegmentTree<number>` with identity `0`.
     *
     * Time complexity: O(n).
     */
    static sum(values: Iterable<number>): SegmentTree<number> {
        return new SegmentTree<number>(values, (a, b) => a + b, 0);
    }

    /**
     * Creates a range-minimum `SegmentTree<number>` with identity `Infinity`.
     *
     * Uses `Math.min` for associative, commutative `NaN` propagation.
     *
     * Time complexity: O(n).
     */
    static min(values: Iterable<number>): SegmentTree<number> {
        return new SegmentTree<number>(
            values,
            Math.min,
            Number.POSITIVE_INFINITY
        );
    }

    /**
     * Creates a range-maximum `SegmentTree<number>` with identity `-Infinity`.
     *
     * Uses `Math.max` for associative, commutative `NaN` propagation.
     *
     * Time complexity: O(n).
     */
    static max(values: Iterable<number>): SegmentTree<number> {
        return new SegmentTree<number>(
            values,
            Math.max,
            Number.NEGATIVE_INFINITY
        );
    }

    /**
     * Number of leaf elements in the tree.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether the tree has zero leaves.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * Returns the leaf value at `index`, or `undefined` if out of bounds or non-integer.
     *
     * Time complexity: O(1).
     *
     * @param index - Zero-based leaf index.
     * @returns Leaf value, or `undefined` when out of bounds.
     */
    at(index: number): T | undefined {
        if (!Number.isInteger(index) || index < 0 || index >= this.#size) {
            return undefined;
        }
        return this.#tree[this.#size + index];
    }

    /**
     * Updates the leaf at `index` to `value` and recomputes ancestor segments.
     *
     * Time complexity: O(log n).
     *
     * @param index - Zero-based leaf index in `[0, size - 1]`.
     * @param value - New leaf value.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `index` is not a number.
     * @throws {RangeError} If `index` is out of bounds.
     */
    set(index: number, value: T): this {
        assertIndex(index, this.#size, "SegmentTree.set()");
        let pos = this.#size + index;
        this.#tree[pos] = value;
        for (pos = Math.floor(pos / 2); pos >= 1; pos = Math.floor(pos / 2)) {
            this.#tree[pos] = this.#combine(
                this.#tree[pos * 2] as T,
                this.#tree[pos * 2 + 1] as T
            );
        }
        return this;
    }

    /**
     * Evaluates `combine` across the inclusive range `[left, right]`.
     * Returns `identity` if `left > right`.
     *
     * Preserves left-to-right associativity so non-commutative monoids (such as
     * string concatenation or matrix multiplication) produce exact results.
     *
     * Time complexity: O(log n).
     *
     * @param left - Zero-based inclusive lower bound.
     * @param right - Zero-based inclusive upper bound.
     * @returns Combined aggregate across `[left, right]`.
     * @throws {TypeError} If `left` or `right` is not a number.
     * @throws {RangeError} If `left` or `right` is out of bounds.
     */
    query(left: number, right: number): T {
        assertIndex(left, this.#size, "SegmentTree.query()");
        assertIndex(right, this.#size, "SegmentTree.query()");
        if (left > right) {
            return this.#identity;
        }
        let l = left + this.#size;
        let r = right + this.#size + 1;
        let leftAcc = this.#identity;
        let rightAcc = this.#identity;

        while (l < r) {
            if ((l & 1) === 1) {
                leftAcc = this.#combine(leftAcc, this.#tree[l] as T);
                l++;
            }
            if ((r & 1) === 1) {
                r--;
                rightAcc = this.#combine(this.#tree[r] as T, rightAcc);
            }
            l = Math.floor(l / 2);
            r = Math.floor(r / 2);
        }

        return this.#combine(leftAcc, rightAcc);
    }

    /**
     * Resets all leaves and internal nodes to `identity` while keeping the
     * fixed `size` unchanged.
     *
     * Because `SegmentTree` is a fixed-length structure, `clear()` resets every
     * slot to `identity` rather than shrinking `size` to `0`.
     *
     * Time complexity: O(n).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0) {
            const n = this.#size;
            for (let i = 0; i < n; i++) {
                this.#tree[n + i] = this.#identity;
            }
            for (let i = n - 1; i > 0; i--) {
                this.#tree[i] = this.#combine(
                    this.#tree[i * 2] as T,
                    this.#tree[i * 2 + 1] as T
                );
            }
        }
        return this;
    }

    /**
     * Returns a shallow array copy of all leaf values.
     *
     * Time complexity: O(n).
     *
     * @returns Array of leaf values.
     */
    toArray(): T[] {
        const result = new Array<T>(this.#size);
        for (let i = 0; i < this.#size; i++) {
            result[i] = this.#tree[this.#size + i] as T;
        }
        return result;
    }

    /**
     * Iterates over all live leaf values from index `0` to `size - 1`.
     *
     * Time complexity: O(n).
     */
    *[Symbol.iterator](): IterableIterator<T> {
        for (let i = 0; i < this.#size; i++) {
            yield this.#tree[this.#size + i] as T;
        }
    }
}
