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
    /** Builds a pair index in expected O(n).
 * @param entries - Input pairs.

 * @returns A new map.
 */
    static from<K, V>(entries: Iterable<readonly [K, V]>): MultiMap<K, V> {
        const result = new MultiMap<K, V>();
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
    /** Inserts a distinct pair in expected O(1).
     * @param key - Bucket key.
     * @param value - Bucket member.
     * @returns This map.
     */
    add(key: K, value: V): this {
        this.#pairs.add(key, value);
        return this;
    }
    /** Copies b members in expected O(1 + b).
     * @param key - Bucket key.
     * @returns A detached array, empty for missing keys.
     */
    get(key: K): V[] {
        return Array.from(this.#index.get(key) ?? []);
    }
    /** Tests a pair in expected O(1).
     * @param key - Bucket key.
     * @param value - Member to find.
     * @returns Whether the pair exists.
     */
    has(key: K, value: V): boolean {
        return this.#index.get(key)?.has(value) ?? false;
    }
    /** Removes a pair and cleans up empty buckets in expected O(1).
     * @param key - Bucket key.
     * @param value - Member to remove.
     * @returns Whether the pair existed.
     */
    delete(key: K, value: V): boolean {
        return this.#pairs.delete(key, value);
    }
    /** Drops a bucket in expected O(1).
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
