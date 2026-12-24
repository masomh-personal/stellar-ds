import { Buckets } from "./internal/buckets.js";
import type { Comparator } from "./compare.js";
import { TreeMap } from "./tree-map.js";
import { assertComparator } from "./internal/validation.js";

/**
 * Distinct pairs grouped by key in comparator order and then by value insertion order.
 * Uses O(n) space for n pairs across d keys. Value membership uses native Set equality.
 * @example
 * ```ts
 * import { OrderedMultiMap } from "stellar-ds/ordered-multi-map";
 * const labels = new OrderedMultiMap<number,string>((a,b)=>a-b);
 * labels.add(2,"api").add(2,"web").get(2); // ["api","web"]
 * ```
 */
export class OrderedMultiMap<K, V> {
    readonly #index: TreeMap<K, Set<V>>;
    readonly #pairs: Buckets<K, V>;

    /**
     * Creates an empty map ordered by `compare`.
     *
     * Time complexity: O(1).
     *
     * @param compare - Key comparator. Equivalent keys share one bucket.
     * @throws {TypeError} If `compare` is not a function.
     */
    constructor(compare: Comparator<K>) {
        assertComparator(compare, "OrderedMultiMap");
        this.#index = new TreeMap(compare);
        this.#pairs = new Buckets("OrderedMultiMap", this.#index);
    }

    /**
     * Creates a map from `[key, value]` pairs.
     *
     * Time complexity: O(n log n).
     *
     * @param entries - Input pairs.
     * @param compare - Key comparator.
     * @returns A new map.
     * @throws {TypeError} If `compare` is not a function.
     */
    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        compare: Comparator<K>
    ): OrderedMultiMap<K, V> {
        const result = new OrderedMultiMap<K, V>(compare);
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
     * Time complexity: O(log d).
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
     * Time complexity: O(log d + b) for b members.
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
     * Time complexity: O(log d).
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
     * Time complexity: O(log d).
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
     * Time complexity: O(log d).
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
     * Iterates over pairs with keys in the inclusive interval `[low, high]`.
     *
     * Time complexity: O(log d + k) for k pairs.
     *
     * @param low - First allowed key.
     * @param high - Last allowed key.
     * @returns A lazy pair iterator in key order.
     * @throws {Error} If the map is structurally modified during iteration.
     */
    range(low: K, high: K): IterableIterator<[K, V]> {
        return this.#pairs.iterate(this.#index.range(low, high));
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
const builtInIterator = OrderedMultiMap.prototype[Symbol.iterator];
