import { Buckets } from "./internal/buckets.js";

/**
 * Distinct pairs grouped by key in insertion order and then by value insertion order.
 * Uses O(n) space for n pairs across d keys. Value membership uses native Set equality.
 * @example
 * ```ts
 * import { MultiMap } from "stellar-ds/multi-map";
 * const labels = new MultiMap<number,string>();
 * labels.add(2,"api").add(2,"web").get(2); // ["api","web"]
 * ```
 */
export class MultiMap<K, V> {
    readonly #index = new Map<K, Set<V>>();
    readonly #pairs = new Buckets("MultiMap", this.#index);

    /**
     * Creates a map from `[key, value]` pairs.
     *
     * Time complexity: expected O(n).
     *
     * @param entries - Input pairs.
     * @returns A new map.
     */
    static from<K, V>(entries: Iterable<readonly [K, V]>): MultiMap<K, V> {
        const result = new MultiMap<K, V>();
        for (const [key, value] of entries) {
            result.add(key, value);
        }
        return result;
    }

    /**
     * Number of distinct pairs.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#pairs.size;
    }

    /**
     * Number of distinct keys.
     *
     * Time complexity: O(1).
     */
    get keyCount(): number {
        return this.#index.size;
    }

    /**
     * Whether no pairs remain.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.size === 0;
    }

    /**
     * Inserts a pair unless it already exists.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Bucket key.
     * @param value - Bucket member.
     * @returns `this` for method chaining.
     */
    add(key: K, value: V): this {
        this.#pairs.add(key, value);
        return this;
    }

    /**
     * Returns the values stored under `key`.
     *
     * Time complexity: expected O(1 + b) for b members.
     *
     * @param key - Bucket key.
     * @returns A detached array, empty for missing keys.
     */
    get(key: K): V[] {
        return Array.from(this.#index.get(key) ?? []);
    }

    /**
     * Returns whether the pair exists.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Bucket key.
     * @param value - Member to find.
     * @returns `true` if present, `false` otherwise.
     */
    has(key: K, value: V): boolean {
        return this.#index.get(key)?.has(value) ?? false;
    }

    /**
     * Removes a pair and drops its bucket when empty.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Bucket key.
     * @param value - Member to remove.
     * @returns Whether the pair existed.
     */
    delete(key: K, value: V): boolean {
        return this.#pairs.delete(key, value);
    }

    /**
     * Removes a key and all of its values.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Bucket key.
     * @returns Whether the key existed.
     */
    deleteKey(key: K): boolean {
        return this.#pairs.deleteKey(key);
    }

    /**
     * Removes all pairs.
     *
     * Time complexity: O(d) or better.
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        this.#pairs.clear();
        return this;
    }

    /**
     * Returns all pairs in grouped order.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh array of pairs.
     */
    toArray(): [K, V][] {
        if (this[Symbol.iterator] !== builtInIterator) {
            return Array.from(this);
        }
        return this.#pairs.toArray();
    }

    /**
     * Iterates over all pairs in grouped order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the map is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return this.#pairs.iterate();
    }
}

// Lets toArray() skip iteration only while builtInIterator is not replaced.
const builtInIterator = MultiMap.prototype[Symbol.iterator];
