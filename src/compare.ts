import { assertComparator } from "./internal/validation.js";

/**
 * Primitive types supported natively by {@link defaultCompare}.
 *
 * `number`, `string`, and `bigint` values have well-defined relational
 * ordering via `<` and `>` in JavaScript. For objects, dates, or compound
 * keys, pass a custom {@link Comparator} instead.
 *
 * @example
 * ```ts
 * import { BinaryHeap } from "stellar-ds/heap";
 * import { defaultCompare } from "stellar-ds/compare";
 * import type { Comparable } from "stellar-ds/compare";
 *
 * function createSortedHeap<T extends Comparable>(items: T[]): BinaryHeap<T> {
 *     return new BinaryHeap<T>(defaultCompare, items);
 * }
 * ```
 */
export type Comparable = number | string | bigint;

/**
 * Pure, non-throwing ordering function following the `Array.prototype.sort`
 * convention.
 *
 * - Return a negative number if `a` should come before `b`.
 * - Return `0` if `a` and `b` are equivalent in order.
 * - Return a positive number if `a` should come after `b`.
 *
 * Ordered structures ({@link BinaryHeap}, {@link IndexedBinaryHeap},
 * {@link TreeMap}, and {@link TreeSet}) rely on comparators forming a
 * consistent strict weak ordering: `compare(a, a) === 0`, flipping the
 * arguments flips the sign, and ordering is transitive. Comparators must not
 * throw; if a comparator throws mid-mutation, the structure is left in an
 * unspecified state. {@link RankedMap} is stricter and stays unchanged.
 *
 * @typeParam T - The element type being compared.
 *
 * @example
 * ```ts
 * import { BinaryHeap } from "stellar-ds/heap";
 * import type { Comparator } from "stellar-ds/compare";
 *
 * interface Task {
 *     id: string;
 *     priority: number;
 * }
 *
 * const byPriority: Comparator<Task> = (a, b) =>
 *     a.priority < b.priority ? -1 : a.priority > b.priority ? 1 : 0;
 *
 * const queue = new BinaryHeap<Task>(byPriority, [
 *     { id: "email", priority: 3 },
 *     { id: "billing", priority: 1 },
 * ]);
 * queue.peek()?.id; // "billing"
 * ```
 */
export type Comparator<T> = (a: T, b: T) => number;

/**
 * Default ascending comparator for `number`, `string`, and `bigint` values.
 *
 * Orders numbers before bigints before strings, without coercion.
 * Uses `<` / `>` within a type. Orders `NaN` equal to `NaN` and
 * greater than all non-`NaN` numbers; `-0` and `+0` compare equal (`0`).
 *
 * Time complexity: O(1) for numbers, up to O(L) for L digits or code units.
 *
 * @typeParam T - A `number`, `string`, or `bigint` subtype.
 * @param a - First value.
 * @param b - Second value.
 * @returns `-1`, `1` or `0` for earlier, later or equivalent values.
 *
 * @example
 * ```ts
 * import { defaultCompare } from "stellar-ds/compare";
 *
 * defaultCompare(1, 2); // -1
 * defaultCompare("b", "a"); // 1
 * defaultCompare(3n, 3n); // 0
 * defaultCompare(Infinity, NaN); // -1
 * ```
 */
export function defaultCompare<T extends Comparable>(a: T, b: T): number {
    if (typeof a !== typeof b) {
        return typeof a === "number" || typeof b === "string" ? -1 : 1;
    }
    if (a < b) {
        return -1;
    }
    if (a > b) {
        return 1;
    }
    if (Number.isNaN(a)) {
        return Number.isNaN(b) ? 0 : 1;
    }
    return Number.isNaN(b) ? -1 : 0;
}

/**
 * Returns a comparator with inverted ordering (`(a, b) => compare(b, a)`).
 *
 * Time complexity: O(1).
 *
 * @typeParam T - The element type being compared.
 * @param compare - Base comparator to invert.
 * @returns Inverted comparator.
 * @throws {TypeError} If `compare` is not a function.
 *
 * @example
 * ```ts
 * import { defaultCompare, reverseCompare } from "stellar-ds/compare";
 *
 * const descending = reverseCompare(defaultCompare);
 * descending(1, 2); // 1
 * ```
 */
export function reverseCompare<T>(compare: Comparator<T>): Comparator<T> {
    assertComparator(compare, "reverseCompare()");
    return (a: T, b: T): number => compare(b, a);
}
