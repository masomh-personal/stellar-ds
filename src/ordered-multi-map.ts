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
    /** Creates a sorted index in O(1).
     * @param compare - Key comparator. Equivalent keys share one bucket.
     * @throws {TypeError} If compare is not a function.
     */
    constructor(compare: Comparator<K>) {
        assertComparator(compare, "OrderedMultiMap");
        this.#index = new TreeMap(compare);
        this.#pairs = new Buckets("OrderedMultiMap", this.#index);
    }
    /** Builds a pair index in O(n log n).
     * @param entries - Input pairs.
     * @param compare - Key comparator.
     * @throws {TypeError} If compare is not a function.
     * @returns A new map.
     */
    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        compare: Comparator<K>
    ): OrderedMultiMap<K, V> {
        const result = new OrderedMultiMap<K, V>(compare);
        for (const [k, v] of entries) result.add(k, v);
        return result;
    }
    /** Pair count in O(1). */
    get size(): number {
        return this.#pairs.size;
    }
    /** Distinct key count in O(1). */
    get keyCount(): number {
        return this.#index.size;
    }
    /** Whether no pairs remain, in O(1). */
    get isEmpty(): boolean {
        return this.size === 0;
    }
    /** Inserts a distinct pair in O(log d).
     * @param key - Bucket key.
     * @param value - Bucket member.
     * @returns This map.
     */
    add(key: K, value: V): this {
        this.#pairs.add(key, value);
        return this;
    }
    /** Copies b members in O(log d + b).
     * @param key - Bucket key.
     * @returns A detached array, empty for missing keys.
     */
    get(key: K): V[] {
        return Array.from(this.#index.get(key) ?? []);
    }
    /** Tests a pair in O(log d).
     * @param key - Bucket key.
     * @param value - Member to find.
     * @returns Whether the pair exists.
     */
    has(key: K, value: V): boolean {
        return this.#index.get(key)?.has(value) ?? false;
    }
    /** Removes a pair and cleans up empty buckets in O(log d).
     * @param key - Bucket key.
     * @param value - Member to remove.
     * @returns Whether the pair existed.
     */
    delete(key: K, value: V): boolean {
        return this.#pairs.delete(key, value);
    }
    /** Drops a bucket in O(log d).
     * @param key - Bucket key.
     * @returns Whether the key existed.
     */
    deleteKey(key: K): boolean {
        return this.#pairs.deleteKey(key);
    }
    /** Clears the key index in O(d) or better.
     * @returns This map.
     */
    clear(): this {
        this.#pairs.clear();
        return this;
    }
    /** Traverses an inclusive key interval in O(log d + k) for k pairs.
     * @param low - First allowed key.
     * @param high - Last allowed key.
     * @returns A lazy pair iterator in key order.
     * @throws {Error} On structural changes.
     */
    range(low: K, high: K): IterableIterator<[K, V]> {
        return this.#pairs.iterate(this.#index.range(low, high));
    }
    /** Copies all pairs in O(n).
     * @returns A fresh array of pairs.
     */
    toArray(): [K, V][] {
        return Array.from(this);
    }
    /** Visits all pairs in O(n).
     * @returns A lazy iterator in grouped order.
     * @throws {Error} On structural changes.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return this.#pairs.iterate();
    }
}
