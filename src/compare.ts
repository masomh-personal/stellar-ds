/**
 * Primitive types supported natively by {@link defaultCompare}.
 *
 * `number` and `string` values have well-defined relational ordering via `<`
 * and `>` in JavaScript. For objects, dates, or compound keys, pass a custom
 * {@link Comparator} instead.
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
export type Comparable = number | string;

/**
 * Pure ordering function following the `Array.prototype.sort` convention.
 *
 * - Return a negative number if `a` should come before `b`.
 * - Return `0` if `a` and `b` are equivalent in order.
 * - Return a positive number if `a` should come after `b`.
 *
 * Ordered structures ({@link BinaryHeap}, {@link IndexedBinaryHeap},
 * {@link TreeMap}, and {@link TreeSet}) rely on comparators forming a
 * consistent strict weak ordering: `compare(a, a) === 0`, flipping the
 * arguments flips the sign, and ordering is transitive.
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
 * Default ascending comparator for numbers and strings using relational
 * operators (`<` / `>`) rather than subtraction.
 *
 * Avoids `a - b` pitfalls such as `NaN` on strings, overflow on extreme
 * numbers, or `Infinity - Infinity === NaN`.
 *
 * Time complexity: O(1).
 *
 * @typeParam T - A `number` or `string` subtype.
 * @param a - First value.
 * @param b - Second value.
 * @returns `-1` if `a < b`, `1` if `a > b`, otherwise `0`.
 *
 * @example
 * ```ts
 * import { defaultCompare } from "stellar-ds/compare";
 * import { TreeMap } from "stellar-ds/tree-map";
 *
 * defaultCompare(1, 2); // -1
 * defaultCompare("b", "a"); // 1
 * defaultCompare(3, 3); // 0
 *
 * // Pass explicitly when constructing an ordered structure
 * const scores = new TreeMap<string, number>(defaultCompare);
 * scores.set("ada", 98).set("grace", 99);
 * ```
 */
export function defaultCompare<T extends Comparable>(a: T, b: T): number {
    if (a < b) {
        return -1;
    }
    if (a > b) {
        return 1;
    }
    return 0;
}

/**
 * Returns a new comparator with inverted ordering.
 *
 * Useful for turning any ascending comparator into a descending one (for
 * example, building a max-heap or reverse-sorted `TreeMap`) without duplicating
 * comparison logic.
 *
 * Time complexity: O(1).
 *
 * @typeParam T - The element type being compared.
 * @param compare - Base comparator to invert.
 * @returns A comparator equivalent to `(a, b) => compare(b, a)`.
 * @throws {TypeError} If `compare` is not a function.
 *
 * @example
 * ```ts
 * import { defaultCompare, reverseCompare } from "stellar-ds/compare";
 * import { TreeSet } from "stellar-ds/tree-set";
 *
 * const descending = reverseCompare(defaultCompare);
 * descending(1, 2); // 1
 *
 * // Store scores in descending order
 * const leaderboard = new TreeSet<number>(descending, [42, 99, 17]);
 * leaderboard.toArray(); // [99, 42, 17]
 * ```
 */
export function reverseCompare<T>(compare: Comparator<T>): Comparator<T> {
    if (typeof compare !== "function") {
        throw new TypeError(
            `reverseCompare() requires a comparator function, received ${typeof compare}`
        );
    }
    return (a: T, b: T): number => compare(b, a);
}
