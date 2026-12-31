import {
    IntervalIndex,
    type IntervalOptions,
} from "./internal/interval-index.js";
import { checkedIterator } from "./internal/iteration.js";

export type { IntervalOptions };

/**
 * Intervals that keep every value, including several at the same start and end,
 * for example bookings that share a time slot. Unlike `MultiMap`, identical
 * values are kept too.
 *
 * Ordered by start, then end, then insertion. Uses O(n + m) space for m values
 * across n distinct intervals. Bounds are closed by default. Pass
 * `{ bounds: "[)" }` to exclude the end.
 *
 * @typeParam T - Value type.
 *
 * @example
 * ```ts
 * import { IntervalMultiMap } from "stellar-ds/interval-multi-map";
 *
 * const room = new IntervalMultiMap<string>({ bounds: "[)" });
 * room.add(9, 10, "Ada").add(9, 10, "Grace");
 * room.get(9, 10); // ["Ada", "Grace"]
 * room.hasOverlap(10, 11); // false
 * ```
 */
export class IntervalMultiMap<T> {
    readonly #index: IntervalIndex<T[]>;
    #size = 0;
    // Changes within one bucket. The index counts interval changes.
    #version = 0;

    /**
     * Creates an empty map.
     *
     * Time complexity: O(1).
     *
     * @param options - `bounds` of `"[]"` (default) or `"[)"`.
     * @throws {TypeError} If `options` or `bounds` has the wrong type.
     * @throws {RangeError} If `bounds` is not `"[]"` or `"[)"`.
     */
    constructor(options?: IntervalOptions) {
        this.#index = new IntervalIndex("IntervalMultiMap", options);
    }

    /**
     * Creates a map from `[start, end, value]` triples.
     *
     * Time complexity: O(m log n).
     *
     * @param entries - Triples of start, end and value.
     * @param options - Bound handling, see the constructor.
     * @returns A new map.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    static from<T>(
        entries: Iterable<readonly [number, number, T]>,
        options?: IntervalOptions
    ): IntervalMultiMap<T> {
        const result = new IntervalMultiMap<T>(options);
        for (const [start, end, value] of entries) {
            result.add(start, end, value);
        }
        return result;
    }

    /**
     * Number of values.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Number of distinct intervals.
     *
     * Time complexity: O(1).
     */
    get intervalCount(): number {
        return this.#index.size;
    }

    /**
     * Whether the map has no values.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * Adds a value to the interval, after any values already there.
     *
     * Time complexity: O(log n).
     *
     * @param start - Lower bound.
     * @param end - Upper bound, excluded in `"[)"` mode.
     * @param value - Value to keep.
     * @returns `this` for method chaining.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    add(start: number, end: number, value: T): this {
        this.#index.validate(start, end);
        const node = this.#index.find(start, end);
        if (node) {
            node.value.push(value);
        } else {
            this.#index.set(start, end, [value]);
        }
        this.#size++;
        this.#version++;
        return this;
    }

    /**
     * Returns the values stored for exactly these bounds.
     *
     * Time complexity: O(log n + b) for b values.
     *
     * @param start - Lower bound.
     * @param end - Upper bound.
     * @returns A fresh array in insertion order, empty when absent.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    get(start: number, end: number): T[] {
        this.#index.validate(start, end);
        return this.#index.find(start, end)?.value.slice() ?? [];
    }

    /**
     * Returns whether these bounds hold `value`.
     *
     * Time complexity: O(log n + b) for b values.
     *
     * @param start - Lower bound.
     * @param end - Upper bound.
     * @param value - Value to find, compared like `Set` members.
     * @returns `true` if present.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    has(start: number, end: number, value: T): boolean {
        this.#index.validate(start, end);
        return this.#index.find(start, end)?.value.includes(value) ?? false;
    }

    /**
     * Removes the earliest matching value at these bounds.
     *
     * Time complexity: O(log n + b) for b values.
     *
     * @param start - Lower bound.
     * @param end - Upper bound.
     * @param value - Value to remove, compared like `Set` members.
     * @returns Whether a value was removed.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    delete(start: number, end: number, value: T): boolean {
        this.#index.validate(start, end);
        const bucket = this.#index.find(start, end)?.value;
        // indexOf cannot find NaN, which `Set` treats as equal to itself.
        const at = bucket?.findIndex(
            (item) =>
                item === value || (Number.isNaN(item) && Number.isNaN(value))
        );
        if (bucket === undefined || at === undefined || at < 0) {
            return false;
        }
        bucket.splice(at, 1);
        if (bucket.length === 0) {
            this.#index.delete(start, end);
        }
        this.#size--;
        this.#version++;
        return true;
    }

    /**
     * Removes an interval and all of its values.
     *
     * Time complexity: O(log n).
     *
     * @param start - Lower bound.
     * @param end - Upper bound.
     * @returns Whether the interval existed.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    deleteInterval(start: number, end: number): boolean {
        this.#index.validate(start, end);
        const removed = this.#index.find(start, end)?.value.length;
        if (removed === undefined) {
            return false;
        }
        this.#index.delete(start, end);
        this.#size -= removed;
        this.#version++;
        return true;
    }

    /**
     * Iterates over every value whose interval intersects the query range.
     *
     * Time complexity: O(min(n, (k + 1) log n)) for k matching intervals, plus
     * the matching values yielded.
     *
     * @param start - Lower bound.
     * @param end - Upper bound, excluded in `"[)"` mode.
     * @returns A sorted iterator of triples.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     * @throws {Error} If the map is modified during iteration.
     */
    overlaps(
        start: number,
        end: number
    ): IterableIterator<[number, number, T]> {
        return this.#checked(this.#index.overlapping(start, end));
    }

    /**
     * Iterates over every value whose interval contains `point`.
     *
     * Time complexity: O(min(n, (k + 1) log n)) for k matching intervals, plus
     * the matching values yielded.
     *
     * @param point - Position to check.
     * @returns A sorted iterator of triples.
     * @throws {TypeError} If `point` is not a number.
     * @throws {RangeError} If `point` is not finite.
     * @throws {Error} If the map is modified during iteration.
     */
    atPoint(point: number): IterableIterator<[number, number, T]> {
        return this.#checked(this.#index.containing(point));
    }

    /**
     * Returns whether any interval intersects the query range.
     *
     * Time complexity: O(log n).
     *
     * @param start - Lower bound.
     * @param end - Upper bound, excluded in `"[)"` mode.
     * @returns `true` if at least one interval overlaps.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    hasOverlap(start: number, end: number): boolean {
        return this.#index.hasOverlap(start, end);
    }

    /**
     * Removes all values.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0) {
            this.#index.clear();
            this.#size = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns all triples in sorted order.
     *
     * Time complexity: O(n + m).
     *
     * @returns A fresh array of triples.
     */
    toArray(): [number, number, T][] {
        return Array.from(this);
    }

    /**
     * Iterates over all triples in sorted order.
     *
     * Time complexity: O(n + m).
     *
     * @throws {Error} If the map is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[number, number, T]> {
        return this.#checked(this.#index.all());
    }

    #checked(
        buckets: Iterable<[number, number, T[]]>
    ): IterableIterator<[number, number, T]> {
        return checkedIterator(
            "IntervalMultiMap",
            () => this.#version,
            expand(buckets)
        );
    }
}

function* expand<T>(
    buckets: Iterable<[number, number, T[]]>
): IterableIterator<[number, number, T]> {
    for (const [start, end, values] of buckets) {
        for (const value of values) {
            yield [start, end, value];
        }
    }
}
