import { checkedIterator } from "./internal/iteration.js";

/**
 * One-to-one map with two native indexes. Expected O(1) operations and O(n) space.
 * @example
 * ```ts
 * import { BiMap } from "stellar-ds/bi-map";
 * const codes = new BiMap<string,number>().set("open",1);
 * codes.getKey(1); // "open"
 * ```
 */
export class BiMap<K, V> {
    readonly #forward = new Map<K, V>();
    readonly #reverse = new Map<V, K>();
    #version = 0;

    /** Builds both indexes in expected O(n).
     * @param entries - Key and value pairs.
     * @returns A new map.
     * @throws {RangeError} If a value belongs to another key.
     */
    static from<K, V>(entries: Iterable<readonly [K, V]>): BiMap<K, V> {
        const result = new BiMap<K, V>();
        for (const [key, value] of entries) result.set(key, value);
        return result;
    }
    /** Pair count in O(1). */
    get size(): number {
        return this.#forward.size;
    }
    /** Whether no pairs remain, in O(1). */
    get isEmpty(): boolean {
        return this.size === 0;
    }
    /** Checks a key in expected O(1).
     * @param key - Forward key.
     * @returns Whether the key exists.
     */
    has(key: K): boolean {
        return this.#forward.has(key);
    }
    /** Checks a value in expected O(1).
     * @param value - Reverse key.
     * @returns Whether the value exists.
     */
    hasValue(value: V): boolean {
        return this.#reverse.has(value);
    }
    /** Looks up a value in expected O(1).
     * @param key - Forward key.
     * @returns Its value or undefined.
     */
    get(key: K): V | undefined {
        return this.#forward.get(key);
    }
    /** Looks up a key in expected O(1).
     * @param value - Reverse key.
     * @returns Its key or undefined.
     */
    getKey(value: V): K | undefined {
        return this.#reverse.get(value);
    }
    /** Inserts or replaces a pair in expected O(1). Replacing a value preserves iteration order.
     * @param key - Forward key.
     * @param value - Unique value.
     * @returns This map.
     * @throws {RangeError} If a different key owns the value.
     */
    set(key: K, value: V): this {
        if (this.#reverse.has(value)) {
            const owner = this.#reverse.get(value);
            if (owner === key || Object.is(owner, key)) return this;
            throw new RangeError(
                "BiMap.set() requires a unique value, received a value already assigned to another key"
            );
        }
        if (this.has(key)) this.#reverse.delete(this.#forward.get(key) as V);
        else this.#version++;
        this.#forward.set(key, value);
        this.#reverse.set(value, key);
        return this;
    }
    /** Removes a pair in expected O(1).
     * @param key - Forward key.
     * @returns Whether a pair was removed.
     */
    delete(key: K): boolean {
        if (!this.has(key)) return false;
        this.#reverse.delete(this.#forward.get(key) as V);
        this.#forward.delete(key);
        this.#version++;
        return true;
    }
    /** Removes a pair in expected O(1).
     * @param value - Reverse key.
     * @returns Whether a pair was removed.
     */
    deleteValue(value: V): boolean {
        return (
            this.hasValue(value) && this.delete(this.#reverse.get(value) as K)
        );
    }
    /** Clears both indexes in O(n) or better.
     * @returns This map.
     */
    clear(): this {
        if (this.size) this.#version++;
        this.#forward.clear();
        this.#reverse.clear();
        return this;
    }
    /** Copies pairs in O(n).
     * @returns A fresh array in key insertion order.
     */
    toArray(): [K, V][] {
        return Array.from(this.#forward);
    }
    /** Visits pairs in insertion order in O(n).
     * @returns A lazy iterator.
     * @throws {Error} On structural changes.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return checkedIterator("BiMap", () => this.#version, this.#forward);
    }
}
