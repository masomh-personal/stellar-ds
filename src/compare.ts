/**
 * Primitive types supported by {@link defaultCompare}.
 */
export type Comparable = number | string;

/**
 * Pure ordering function following the `Array.prototype.sort` convention.
 *
 * - Return a negative number if `a` should come before `b`.
 * - Return `0` if `a` and `b` are equivalent in order.
 * - Return a positive number if `a` should come after `b`.
 *
 * @typeParam T - The element type being compared.
 */
export type Comparator<T> = (a: T, b: T) => number;

/**
 * Default ascending comparator for numbers and strings using relational
 * operators (`<` / `>`) rather than subtraction.
 *
 * Avoids `a - b` pitfalls such as `NaN` on strings or `Infinity - Infinity`.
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
 *
 * defaultCompare(1, 2); // -1
 * defaultCompare("b", "a"); // 1
 * defaultCompare(3, 3); // 0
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
 *
 * const descending = reverseCompare(defaultCompare);
 * descending(1, 2); // 1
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
