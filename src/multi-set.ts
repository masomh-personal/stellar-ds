import { checkedIterator } from "./internal/iteration.js";

/**
 * Bag of repeated values with O(d) storage for d distinct values.
 * @example
 * ```ts
 * import { MultiSet } from "stellar-ds/multi-set";
 * MultiSet.from(["red","blue","red"]).count("red"); // 2
 * ```
 */
export class MultiSet<T> {
    readonly #counts = new Map<T, number>();
    #size = 0;
    #version = 0;
    /** Counts items in expected O(n).
     * @param items - Input occurrences.
     * @returns A new bag.
     */
    static from<T>(items: Iterable<T>): MultiSet<T> {
        const bag = new MultiSet<T>();
        for (const item of items) bag.add(item);
        return bag;
    }
    /** Total occurrence count in O(1). */
    get size(): number {
        return this.#size;
    }
    /** Number of unique values in O(1). */
    get distinctSize(): number {
        return this.#counts.size;
    }
    /** Whether no occurrences remain, in O(1). */
    get isEmpty(): boolean {
        return !this.#size;
    }
    /** Counts a value in expected O(1).
     * @param value - Value to count.
     * @returns Its multiplicity or zero.
     */
    count(value: T): number {
        return this.#counts.get(value) ?? 0;
    }
    /** Tests membership in expected O(1).
     * @param value - Value to find.
     * @returns Whether at least one occurrence exists.
     */
    has(value: T): boolean {
        return this.#counts.has(value);
    }
    /** Inserts one occurrence in expected O(1).
     * @param value - Value to add.
     * @returns This bag.
     */
    add(value: T): this {
        this.#counts.set(value, this.count(value) + 1);
        this.#size++;
        this.#version++;
        return this;
    }
    /** Removes one occurrence in expected O(1).
     * @param value - Value to remove.
     * @returns Whether an occurrence was removed.
     */
    delete(value: T): boolean {
        const n = this.count(value);
        if (!n) return false;
        if (n === 1) this.#counts.delete(value);
        else this.#counts.set(value, n - 1);
        this.#size--;
        this.#version++;
        return true;
    }
    /** Removes all occurrences in expected O(1).
     * @param value - Value to remove.
     * @returns The number removed.
     */
    deleteAll(value: T): number {
        const n = this.count(value);
        if (this.#counts.delete(value)) {
            this.#size -= n;
            this.#version++;
        }
        return n;
    }
    /** Clears all counts in O(d) or better.
     * @returns This bag.
     */
    clear(): this {
        if (this.#size) this.#version++;
        this.#size = 0;
        this.#counts.clear();
        return this;
    }
    /** Expands occurrences in O(n).
     * @returns A fresh array grouped in first-insertion order.
     */
    toArray(): T[] {
        return Array.from(this);
    }
    /** Visits occurrences grouped by first insertion in O(n).
     * @returns A lazy iterator.
     * @throws {Error} On any count change.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return checkedIterator("MultiSet", () => this.#version, this.#items());
    }
    *#items(): IterableIterator<T> {
        for (const [value, count] of this.#counts)
            for (let i = 0; i < count; i++) yield value;
    }
}
