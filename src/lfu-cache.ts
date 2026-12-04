import { assertPositiveCapacity } from "./internal/capacity.js";
import { DoublyLinkedList, type ListNode } from "./linked-list.js";

interface LFUEntry<K, V> {
    key: K;
    value: V;
    freq: number;
}

/**
 * Least-Frequently-Used (LFU) cache with O(1) `get`, `set`, `delete`, and
 * eviction, composed over {@link DoublyLinkedList} frequency buckets.
 *
 * Evicts the entry with the lowest access frequency, breaking ties by evicting
 * the least-recently-used entry within that frequency bucket. Ideal for hot-key
 * caches and CDN/API tiers where one-off scans should not evict frequently
 * accessed items.
 *
 * @typeParam K - Type of cache keys.
 * @typeParam V - Type of cached values.
 *
 * @example
 * ```ts
 * import { LFUCache } from "stellar-ds/lfu-cache";
 *
 * // Hot-key cache resistant to one-off scan pollution
 * const cache = new LFUCache<string, string>(2);
 * cache.set("hot", "payload-a").set("cold", "payload-b");
 * cache.get("hot"); // frequency("hot") = 2
 * cache.set("scan", "payload-c"); // evicts "cold" (freq 1), keeps "hot" (freq 2)
 * cache.has("hot"); // true
 * ```
 */
export class LFUCache<K, V> {
    #nodes: Map<K, ListNode<LFUEntry<K, V>>> = new Map();
    #buckets: Map<number, DoublyLinkedList<LFUEntry<K, V>>> = new Map();
    #capacity: number;
    #minFreq = 0;
    #version = 0;

    /**
     * Creates a new empty `LFUCache` with the given maximum `capacity`.
     *
     * Time complexity: O(1).
     *
     * @param capacity - Maximum number of entries to retain (positive integer `<= 1073741824`).
     * @throws {RangeError} If `capacity` is not a positive integer `<= 1073741824`.
     */
    constructor(capacity: number) {
        assertPositiveCapacity(capacity, "LFUCache");
        this.#capacity = capacity;
    }

    /**
     * Creates an `LFUCache` populated from an iterable of `[key, value]` entries.
     *
     * Time complexity: O(n).
     *
     * @typeParam K - Key type.
     * @typeParam V - Value type.
     * @param entries - Iterable of `[key, value]` pairs.
     * @param capacity - Maximum number of entries to retain.
     * @returns A new `LFUCache`.
     * @throws {RangeError} If `capacity` is not a positive integer `<= 1073741824`.
     */
    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        capacity: number
    ): LFUCache<K, V> {
        const cache = new LFUCache<K, V>(capacity);
        for (const [key, value] of entries) {
            cache.set(key, value);
        }
        return cache;
    }

    /**
     * Number of entries currently stored in the cache.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#nodes.size;
    }

    /**
     * Maximum number of entries the cache can hold.
     *
     * Time complexity: O(1).
     */
    get capacity(): number {
        return this.#capacity;
    }

    /**
     * Whether the cache contains no entries.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#nodes.size === 0;
    }

    /**
     * Whether the cache has reached its maximum capacity.
     *
     * Time complexity: O(1).
     */
    get isFull(): boolean {
        return this.#nodes.size === this.#capacity;
    }

    /**
     * Returns whether `key` exists in the cache without incrementing its frequency.
     *
     * Time complexity: O(1).
     *
     * @param key - Key to check.
     * @returns `true` if present, `false` otherwise.
     */
    has(key: K): boolean {
        return this.#nodes.has(key);
    }

    /**
     * Returns the cached value for `key` without incrementing its frequency,
     * or `undefined` if absent.
     *
     * Time complexity: O(1).
     *
     * @param key - Key to look up.
     * @returns Cached value, or `undefined` when absent.
     */
    peek(key: K): V | undefined {
        return this.#nodes.get(key)?.value.value;
    }

    /**
     * Returns the current access frequency of `key`, or `0` if absent.
     *
     * Time complexity: O(1).
     *
     * @param key - Key to inspect.
     * @returns Positive access frequency, or `0` when absent.
     */
    frequency(key: K): number {
        return this.#nodes.get(key)?.value.freq ?? 0;
    }

    /**
     * Returns the cached value for `key` and increments its access frequency,
     * or returns `undefined` if absent.
     *
     * Time complexity: O(1).
     *
     * @param key - Key to look up.
     * @returns Cached value, or `undefined` when absent.
     */
    get(key: K): V | undefined {
        const node = this.#nodes.get(key);
        if (node === undefined) {
            return undefined;
        }
        this.#touch(node);
        this.#version++;
        return node.value.value;
    }

    /**
     * Inserts or updates `key` with `value`.
     *
     * - Updating an existing key increments its frequency and marks it most-recently-used in its new bucket.
     * - Inserting a new key when full evicts the least-frequently-used (LRU tie-broken) entry first.
     *
     * Time complexity: O(1).
     *
     * @param key - Key to insert or update.
     * @param value - Value to associate with `key`.
     * @returns `this` for method chaining.
     */
    set(key: K, value: V): this {
        const existing = this.#nodes.get(key);
        if (existing !== undefined) {
            existing.value.value = value;
            this.#touch(existing);
            this.#version++;
            return this;
        }

        if (this.#nodes.size >= this.#capacity) {
            this.#evictLowest();
        }

        const entry: LFUEntry<K, V> = { key, value, freq: 1 };
        const bucket = this.#getOrCreateBucket(1);
        const node = bucket.pushBack(entry);
        this.#nodes.set(key, node);
        this.#minFreq = 1;
        this.#version++;
        return this;
    }

    /**
     * Removes `key` from the cache if present.
     *
     * Time complexity: O(1).
     *
     * @param key - Key to remove.
     * @returns `true` if `key` existed and was removed, `false` otherwise.
     */
    delete(key: K): boolean {
        const node = this.#nodes.get(key);
        if (node === undefined) {
            return false;
        }
        const freq = node.value.freq;
        const bucket = this.#buckets.get(freq) as DoublyLinkedList<
            LFUEntry<K, V>
        >;
        bucket.remove(node);
        if (bucket.isEmpty) {
            this.#buckets.delete(freq);
            if (this.#minFreq === freq) {
                this.#recomputeMinFreq();
            }
        }
        this.#nodes.delete(key);
        this.#version++;
        return true;
    }

    /**
     * Explicitly removes and returns the least-frequently-used (LRU tie-broken)
     * `[key, value]` pair, or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The evicted `[key, value]` tuple, or `undefined` when empty.
     */
    evict(): [K, V] | undefined {
        const evicted = this.#evictLowest();
        if (evicted === undefined) {
            return undefined;
        }
        this.#version++;
        return evicted;
    }

    /**
     * Removes all entries from the cache.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#nodes.size > 0) {
            this.#nodes.clear();
            this.#buckets.clear();
            this.#minFreq = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Iterates over all `[key, value]` entries.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    *entries(): IterableIterator<[K, V]> {
        const expectedVersion = this.#version;
        for (const node of this.#nodes.values()) {
            if (this.#version !== expectedVersion) {
                throw new Error("LFUCache was modified during iteration");
            }
            yield [node.value.key, node.value.value];
        }
    }

    /**
     * Iterates over all keys in the cache.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    *keys(): IterableIterator<K> {
        for (const [key] of this.entries()) {
            yield key;
        }
    }

    /**
     * Iterates over all values in the cache.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    *values(): IterableIterator<V> {
        for (const [, value] of this.entries()) {
            yield value;
        }
    }

    /**
     * Returns a shallow array copy of all `[key, value]` entries.
     *
     * Time complexity: O(n).
     *
     * @returns Array of `[key, value]` tuples.
     */
    toArray(): [K, V][] {
        return Array.from(this.entries());
    }

    /**
     * Iterates over all `[key, value]` entries.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return this.entries();
    }

    #getOrCreateBucket(freq: number): DoublyLinkedList<LFUEntry<K, V>> {
        let bucket = this.#buckets.get(freq);
        if (bucket === undefined) {
            bucket = new DoublyLinkedList<LFUEntry<K, V>>();
            this.#buckets.set(freq, bucket);
        }
        return bucket;
    }

    #touch(node: ListNode<LFUEntry<K, V>>): void {
        const entry = node.value;
        const oldFreq = entry.freq;
        const oldBucket = this.#buckets.get(oldFreq) as DoublyLinkedList<
            LFUEntry<K, V>
        >;
        oldBucket.remove(node);
        if (oldBucket.isEmpty) {
            this.#buckets.delete(oldFreq);
            if (this.#minFreq === oldFreq) {
                this.#minFreq = oldFreq + 1;
            }
        }
        entry.freq = oldFreq + 1;
        const nextBucket = this.#getOrCreateBucket(entry.freq);
        const nextNode = nextBucket.pushBack(entry);
        this.#nodes.set(entry.key, nextNode);
    }

    #evictLowest(): [K, V] | undefined {
        const bucket = this.#buckets.get(this.#minFreq);
        if (bucket === undefined || bucket.isEmpty) {
            return undefined;
        }
        const evicted = bucket.popFront() as LFUEntry<K, V>;
        this.#nodes.delete(evicted.key);
        if (bucket.isEmpty) {
            this.#buckets.delete(this.#minFreq);
            this.#recomputeMinFreq();
        }
        return [evicted.key, evicted.value];
    }

    #recomputeMinFreq(): void {
        if (this.#buckets.size === 0) {
            this.#minFreq = 0;
            return;
        }
        let min = Number.POSITIVE_INFINITY;
        for (const freq of this.#buckets.keys()) {
            if (freq < min) {
                min = freq;
            }
        }
        this.#minFreq = min;
    }
}
