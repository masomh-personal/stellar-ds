import {
    IntervalIndex,
    type IntervalOptions,
} from "./internal/interval-index.js";
import { checkedIterator } from "./internal/iteration.js";

export type { IntervalOptions };

/**
 * Intervals ordered by start then end in an AVL tree. Each subtree tracks its
 * maximum end so queries can skip non-overlapping branches.
 * O(n) storage, O(log n) traversal stack.
 *
 * Entries are keyed by their bounds: a second value at the same start and end
 * replaces the first. Use `IntervalMultiMap` to keep every value.
 *
 * Bounds are closed by default, so `9-10` and `10-11` overlap. Pass
 * `{ bounds: "[)" }` to exclude the end.
 * @example
 * ```ts
 * import { IntervalTree } from "stellar-ds/interval-tree";
 * const shifts = new IntervalTree<string>().set(9,12,"Ada");
 * [...shifts.atPoint(12)]; // [[9,12,"Ada"]]
 * ```
 */
export class IntervalTree<T> {
    readonly #index: IntervalIndex<T>;

    /**
     * Creates an empty tree.
     *
     * Time complexity: O(1).
     *
     * @param options - `bounds` of `"[]"` (default) or `"[)"`.
     * @throws {TypeError} If `options` or `bounds` has the wrong type.
     * @throws {RangeError} If `bounds` is not `"[]"` or `"[)"`.
     */
    constructor(options?: IntervalOptions) {
        this.#index = new IntervalIndex("IntervalTree", options);
    }

    /**
     * Creates a tree from `[start, end, value]` triples. The last value wins per interval.
     *
     * Time complexity: O(n log n).
     *
     * For `"[)"` bounds, construct the tree and call {@link IntervalTree.set}.
     *
     * @param entries - Triples of start, end and value.
     * @returns A new tree.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    static from<T>(
        entries: Iterable<readonly [number, number, T]>
    ): IntervalTree<T> {
        const tree = new IntervalTree<T>();
        for (const [start, end, value] of entries) {
            tree.set(start, end, value);
        }
        return tree;
    }

    /**
     * Number of intervals.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#index.size;
    }

    /**
     * Whether the tree has no intervals.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return !this.#index.size;
    }

    /**
     * Inserts an interval, or replaces the value already stored for exactly
     * these bounds.
     *
     * Time complexity: O(log n).
     *
     * @param start - Lower bound.
     * @param end - Upper bound, excluded in `"[)"` mode.
     * @param value - Interval payload.
     * @returns `this` for method chaining.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    set(start: number, end: number, value: T): this {
        this.#index.validate(start, end);
        this.#index.set(start, end, value);
        return this;
    }

    /**
     * Returns the value stored for exactly these bounds.
     *
     * Time complexity: O(log n).
     *
     * @param start - Lower bound.
     * @param end - Upper bound, excluded in `"[)"` mode.
     * @returns The payload, or `undefined` when absent.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    get(start: number, end: number): T | undefined {
        this.#index.validate(start, end);
        return this.#index.find(start, end)?.value;
    }

    /**
     * Removes the interval with exactly these bounds.
     *
     * Time complexity: O(log n).
     *
     * @param start - Lower bound.
     * @param end - Upper bound, excluded in `"[)"` mode.
     * @returns Whether an interval existed.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    delete(start: number, end: number): boolean {
        this.#index.validate(start, end);
        return this.#index.delete(start, end);
    }

    /**
     * Iterates over intervals that intersect the query range. With closed
     * bounds, touching endpoints count.
     *
     * Time complexity: O(min(n, (k + 1) log n)) for k matching intervals.
     *
     * @param start - Lower bound.
     * @param end - Upper bound, excluded in `"[)"` mode.
     * @returns A sorted iterator of matching triples.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     * @throws {Error} If the tree is structurally modified during iteration.
     */
    overlaps(
        start: number,
        end: number
    ): IterableIterator<[number, number, T]> {
        return this.#checked(this.#index.overlapping(start, end));
    }

    /**
     * Returns whether any interval intersects the query range, stopping at the
     * first match.
     *
     * Time complexity: O(log n).
     *
     * @param start - Lower bound.
     * @param end - Upper bound, excluded in `"[)"` mode.
     * @returns `true` if at least one interval overlaps.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     *
     * @example
     * ```ts
     * import { IntervalTree } from "stellar-ds/interval-tree";
     *
     * const room = new IntervalTree<string>({ bounds: "[)" }).set(9, 10, "Ada");
     * room.hasOverlap(10, 11); // false
     * room.hasOverlap(9.5, 11); // true
     * ```
     */
    hasOverlap(start: number, end: number): boolean {
        return this.#index.hasOverlap(start, end);
    }

    /**
     * Iterates over intervals that contain `point`.
     *
     * Time complexity: O(min(n, (k + 1) log n)) for k matching intervals.
     *
     * @param point - Position to check.
     * @returns A sorted iterator of matching triples.
     * @throws {TypeError} If `point` is not a number.
     * @throws {RangeError} If `point` is not finite.
     * @throws {Error} If the tree is structurally modified during iteration.
     */
    atPoint(point: number): IterableIterator<[number, number, T]> {
        // The label matches the message this method has always thrown.
        return this.#checked(
            this.#index.containing(point, "IntervalTree start")
        );
    }

    #checked(
        items: Iterable<[number, number, T]>
    ): IterableIterator<[number, number, T]> {
        return checkedIterator(
            "IntervalTree",
            () => this.#index.version,
            items
        );
    }

    /**
     * Removes all intervals.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        this.#index.clear();
        return this;
    }

    /**
     * Returns all intervals in sorted order.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh array of triples.
     */
    toArray(): [number, number, T][] {
        return Array.from(this);
    }

    /**
     * Iterates over all intervals in sorted order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the tree is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[number, number, T]> {
        return this.#checked(this.#index.all());
    }
}
