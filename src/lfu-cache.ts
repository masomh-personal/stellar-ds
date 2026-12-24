import { assertPositiveInt } from "./internal/validation.js";
import { normalizeKey } from "./internal/keys.js";
import { DoublyLinkedList, type ListNode } from "./linked-list.js";

interface FrequencyBucket<K, V> {
    freq: number;
    readonly items: DoublyLinkedList<LFUEntry<K, V>>;
}

interface LFUEntry<K, V> {
    readonly key: K;
    value: V;
    bucketNode: ListNode<FrequencyBucket<K, V>>;
}

/**
 * Least-Frequently-Used (LFU) cache with expected O(1) `get`, `set`,
 * `delete` and `evict`, composed over a {@link DoublyLinkedList} of
 * ascending frequency buckets.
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
    readonly #nodes: Map<K, ListNode<LFUEntry<K, V>>> = new Map();
    #freqList: DoublyLinkedList<FrequencyBucket<K, V>> = new DoublyLinkedList();
    readonly #capacity: number;
    #version = 0;

    /**
     * Creates a new empty `LFUCache` with the given maximum `capacity`.
     *
     * Time complexity: O(1).
     *
     * @param capacity - Maximum number of entries to retain (positive integer `<= 1073741824`).
     * @throws {TypeError} If `capacity` is not a number.
     * @throws {RangeError} If `capacity` is not a positive integer `<= 1073741824`.
     */
    constructor(capacity: number) {
        assertPositiveInt(capacity, "LFUCache capacity");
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
     * @throws {TypeError} If `capacity` is not a number.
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
     * Time complexity: expected O(1).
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
     * Time complexity: expected O(1).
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
     * Time complexity: expected O(1).
     *
     * @param key - Key to inspect.
     * @returns Positive access frequency, or `0` when absent.
     */
    frequency(key: K): number {
        return this.#nodes.get(key)?.value.bucketNode.value.freq ?? 0;
    }

    /**
     * Returns the cached value for `key` and increments its access frequency,
     * or returns `undefined` if absent.
     *
     * Time complexity: expected O(1).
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
        return node.value.value;
    }

    /**
     * Inserts or updates `key` with `value`.
     *
     * - Updating an existing key increments its frequency and marks it most-recently-used in its new bucket.
     * - Inserting a new key when full evicts the least-frequently-used (LRU tie-broken) entry first.
     *
     * Time complexity: expected O(1).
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
            return this;
        }

        if (this.#nodes.size >= this.#capacity) {
            this.#evictLowest();
        }

        let firstBucketNode = this.#freqList.head;
        if (firstBucketNode === undefined || firstBucketNode.value.freq !== 1) {
            firstBucketNode = this.#freqList.pushFront({
                freq: 1,
                items: new DoublyLinkedList<LFUEntry<K, V>>(),
            });
        }

        const entry: LFUEntry<K, V> = {
            key: normalizeKey(key),
            value,
            bucketNode: firstBucketNode,
        };
        const node = firstBucketNode.value.items.pushBack(entry);
        this.#nodes.set(key, node);
        this.#version++;
        return this;
    }

    /**
     * Removes `key` from the cache if present.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to remove.
     * @returns `true` if `key` existed and was removed, `false` otherwise.
     */
    delete(key: K): boolean {
        const node = this.#nodes.get(key);
        if (node === undefined) {
            return false;
        }
        const bucketNode = node.value.bucketNode;
        const bucket = bucketNode.value;
        bucket.items.remove(node);
        if (bucket.items.isEmpty) {
            this.#freqList.remove(bucketNode);
        }
        this.#nodes.delete(key);
        this.#version++;
        return true;
    }

    /**
     * Explicitly removes and returns the least-frequently-used (LRU tie-broken)
     * `[key, value]` pair, or `undefined` if empty.
     *
     * Time complexity: expected O(1).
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
     * Time complexity: O(n) or better, depending on Map.clear().
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#nodes.size > 0) {
            this.#nodes.clear();
            this.#freqList = new DoublyLinkedList<FrequencyBucket<K, V>>();
            this.#version++;
        }
        return this;
    }

    /**
     * Iterates over all `[key, value]` entries in insertion order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is structurally modified during iteration.
     */
    entries(): IterableIterator<[K, V]> {
        return this.#iterateEntries(this.#version);
    }

    /**
     * Iterates over all keys in the cache in insertion order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is structurally modified during iteration.
     */
    keys(): IterableIterator<K> {
        return this.#iterateKeys(this.#version);
    }

    /**
     * Iterates over all values in the cache in insertion order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is structurally modified during iteration.
     */
    values(): IterableIterator<V> {
        return this.#iterateValues(this.#version);
    }

    /**
     * Returns a shallow array copy of all `[key, value]` entries.
     *
     * Time complexity: O(n).
     *
     * @returns Array of `[key, value]` tuples.
     */
    toArray(): [K, V][] {
        const result = new Array<[K, V]>(this.#nodes.size);
        let i = 0;
        for (const node of this.#nodes.values()) {
            result[i++] = [node.value.key, node.value.value];
        }
        return result;
    }

    /**
     * Iterates over all `[key, value]` entries in insertion order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return this.entries();
    }

    *#iterateEntries(expectedVersion: number): IterableIterator<[K, V]> {
        if (this.#version !== expectedVersion) {
            throw new Error("LFUCache was modified during iteration");
        }
        for (const node of this.#nodes.values()) {
            yield [node.value.key, node.value.value];
            if (this.#version !== expectedVersion) {
                throw new Error("LFUCache was modified during iteration");
            }
        }
    }

    *#iterateKeys(expectedVersion: number): IterableIterator<K> {
        if (this.#version !== expectedVersion) {
            throw new Error("LFUCache was modified during iteration");
        }
        for (const key of this.#nodes.keys()) {
            yield key;
            if (this.#version !== expectedVersion) {
                throw new Error("LFUCache was modified during iteration");
            }
        }
    }

    *#iterateValues(expectedVersion: number): IterableIterator<V> {
        if (this.#version !== expectedVersion) {
            throw new Error("LFUCache was modified during iteration");
        }
        for (const node of this.#nodes.values()) {
            yield node.value.value;
            if (this.#version !== expectedVersion) {
                throw new Error("LFUCache was modified during iteration");
            }
        }
    }

    #touch(node: ListNode<LFUEntry<K, V>>): void {
        const entry = node.value;
        const bucketNode = entry.bucketNode;
        const bucket = bucketNode.value;
        const nextFreq = bucket.freq + 1;
        let nextBucketNode = bucketNode.next;

        // A lone entry with no freq + 1 bucket ahead can keep its bucket.
        if (
            bucket.items.size === 1 &&
            nextBucketNode?.value.freq !== nextFreq
        ) {
            bucket.freq = nextFreq;
            return;
        }

        bucket.items.remove(node);

        if (
            nextBucketNode === undefined ||
            nextBucketNode.value.freq !== nextFreq
        ) {
            nextBucketNode = this.#freqList.insertAfter(bucketNode, {
                freq: nextFreq,
                items: new DoublyLinkedList<LFUEntry<K, V>>(),
            });
        }

        if (bucket.items.isEmpty) {
            this.#freqList.remove(bucketNode);
        }

        entry.bucketNode = nextBucketNode;
        const nextNode = nextBucketNode.value.items.pushBack(entry);
        this.#nodes.set(entry.key, nextNode);
    }

    #evictLowest(): [K, V] | undefined {
        const minBucketNode = this.#freqList.head;
        if (minBucketNode === undefined) {
            return undefined;
        }
        const bucket = minBucketNode.value;
        const evicted = bucket.items.popFront() as LFUEntry<K, V>;
        if (bucket.items.isEmpty) {
            this.#freqList.remove(minBucketNode);
        }
        this.#nodes.delete(evicted.key);
        return [evicted.key, evicted.value];
    }
}
