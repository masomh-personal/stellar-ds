import { checkedIterator } from "./internal/iteration.js";
import { assertNonNegativeInt } from "./internal/validation.js";

/**
 * Bag of repeated values with O(d) storage for d distinct values.
 *
 * @typeParam T - Type of counted values.
 *
 * @example
 * ```ts
 * import { MultiSet } from "stellar-ds/multi-set";
 *
 * const colors = MultiSet.from(["red", "blue", "red"]);
 * colors.count("red"); // 2
 * colors.mostCommon(1); // [["red", 2]]
 * ```
 */
export class MultiSet<T> {
    readonly #counts = new Map<T, number>();
    #size = 0;
    #version = 0;

    /**
     * Creates a bag holding every occurrence in `items`.
     *
     * Time complexity: expected O(n).
     *
     * @param items - Input occurrences.
     * @returns A new bag.
     */
    static from<T>(items: Iterable<T>): MultiSet<T> {
        const bag = new MultiSet<T>();
        for (const item of items) {
            bag.add(item);
        }
        return bag;
    }

    /**
     * Total occurrence count.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Number of unique values.
     *
     * Time complexity: O(1).
     */
    get distinctSize(): number {
        return this.#counts.size;
    }

    /**
     * Whether no occurrences remain.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * Returns how many times `value` occurs.
     *
     * Time complexity: expected O(1).
     *
     * @param value - Value to count.
     * @returns Its multiplicity, or `0` if absent.
     */
    count(value: T): number {
        return this.#counts.get(value) ?? 0;
    }

    /**
     * Returns whether at least one occurrence of `value` exists.
     *
     * Time complexity: expected O(1).
     *
     * @param value - Value to find.
     * @returns `true` if present, `false` otherwise.
     */
    has(value: T): boolean {
        return this.#counts.has(value);
    }

    /**
     * Inserts one occurrence of `value`.
     *
     * Time complexity: expected O(1).
     *
     * @param value - Value to add.
     * @returns `this` for method chaining.
     */
    add(value: T): this {
        this.#counts.set(value, this.count(value) + 1);
        this.#size++;
        this.#version++;
        return this;
    }

    /**
     * Removes one occurrence of `value`.
     *
     * Time complexity: expected O(1).
     *
     * @param value - Value to remove.
     * @returns Whether an occurrence was removed.
     */
    delete(value: T): boolean {
        const count = this.count(value);
        if (count === 0) {
            return false;
        }
        if (count === 1) {
            this.#counts.delete(value);
        } else {
            this.#counts.set(value, count - 1);
        }
        this.#size--;
        this.#version++;
        return true;
    }

    /**
     * Removes every occurrence of `value`.
     *
     * Time complexity: expected O(1).
     *
     * @param value - Value to remove.
     * @returns The number of occurrences removed.
     */
    deleteAll(value: T): number {
        const count = this.count(value);
        if (this.#counts.delete(value)) {
            this.#size -= count;
            this.#version++;
        }
        return count;
    }

    /**
     * Removes all occurrences.
     *
     * Time complexity: O(d) or better.
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0) {
            this.#version++;
        }
        this.#size = 0;
        this.#counts.clear();
        return this;
    }

    /**
     * Iterates over `[value, count]` pairs in first-insertion order.
     *
     * Time complexity: O(d).
     *
     * @returns A lazy iterator over distinct values and their counts.
     * @throws {Error} If any count changes during iteration.
     */
    counts(): IterableIterator<[T, number]> {
        return checkedIterator("MultiSet", () => this.#version, this.#counts);
    }

    /**
     * Returns the `k` most frequent values with their counts, highest first.
     * Ties keep first-insertion order.
     *
     * Time complexity: O(d log d).
     *
     * @param k - Maximum number of pairs. It may exceed `distinctSize`.
     * @returns A fresh array of `[value, count]` pairs.
     * @throws {TypeError} If `k` is not a number.
     * @throws {RangeError} If `k` is not an integer in `[0, 1073741824]`.
     */
    mostCommon(k: number): [T, number][] {
        assertNonNegativeInt(k, "MultiSet.mostCommon() k");
        return Array.from(this.#counts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, k);
    }

    /**
     * Returns every occurrence, grouped by value in first-insertion order.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh array of occurrences.
     */
    toArray(): T[] {
        if (this[Symbol.iterator] !== builtInIterator) {
            return Array.from(this);
        }
        const result: T[] = [];
        for (const [value, count] of this.#counts) {
            for (let copy = 0; copy < count; copy++) {
                result.push(value);
            }
        }
        return result;
    }

    /**
     * Iterates over occurrences, grouped by value in first-insertion order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If any count changes during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return checkedIterator("MultiSet", () => this.#version, this.#items());
    }

    *#items(): IterableIterator<T> {
        for (const [value, count] of this.#counts) {
            for (let copy = 0; copy < count; copy++) {
                yield value;
            }
        }
    }
}

// Lets toArray() skip iteration only while builtInIterator is not replaced.
const builtInIterator = MultiSet.prototype[Symbol.iterator];
