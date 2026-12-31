import { assertPositiveInt } from "./internal/validation.js";
import { normalizeKey } from "./internal/keys.js";
import { SlotOrder } from "./internal/slot-order.js";

/**
 * Least-Recently-Used (LRU) cache backed by a key index and array slots.
 *
 * Expected O(1) lookups with direct access to the eviction candidate.
 * Uses O(capacity) space. Entries are ordered from least-recently-used to
 * most-recently-used. Slots freed by `delete` or `evict` are reused, and the
 * backing arrays keep their length until `clear()`.
 *
 * @typeParam K - Type of cache keys.
 * @typeParam V - Type of cached values.
 *
 * @example
 * ```ts
 * import { LRUCache } from "stellar-ds/lru-cache";
 *
 * const cache = new LRUCache<string, number>(2);
 * cache.set("a", 1).set("b", 2);
 * cache.get("a"); // 1 ("a" is now most-recently-used)
 * cache.set("c", 3); // evicts "b"
 * cache.has("b"); // false
 * ```
 */
export class LRUCache<K, V> {
    // Each entry has a slot: its key and value live at that index, and
    // `#order` links the slots from oldest to newest.
    readonly #map = new Map<K, number>();
    #order = new SlotOrder();
    #keys: (K | undefined)[] = [];
    #values: (V | undefined)[] = [];
    readonly #capacity: number;
    #version = 0;

    /**
     * Creates a new empty `LRUCache` with the given maximum `capacity`.
     *
     * Time complexity: O(1).
     *
     * @param capacity - Maximum number of entries to retain (positive integer `<= 1073741824`).
     * @throws {TypeError} If `capacity` is not a number.
     * @throws {RangeError} If `capacity` is not a positive integer `<= 1073741824`.
     */
    constructor(capacity: number) {
        assertPositiveInt(capacity, "LRUCache capacity");
        this.#capacity = capacity;
    }

    /**
     * Creates an `LRUCache` populated from an iterable of `[key, value]` entries.
     *
     * Entries are inserted in iteration order; if `entries` yields more than
     * `capacity` distinct keys, older entries are evicted as newer ones arrive.
     *
     * Time complexity: O(n).
     *
     * @typeParam K - Key type.
     * @typeParam V - Value type.
     * @param entries - Iterable of `[key, value]` pairs.
     * @param capacity - Maximum number of entries to retain.
     * @returns A new `LRUCache` containing the most recent entries up to `capacity`.
     * @throws {TypeError} If `capacity` is not a number.
     * @throws {RangeError} If `capacity` is not a positive integer `<= 1073741824`.
     */
    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        capacity: number
    ): LRUCache<K, V> {
        const cache = new LRUCache<K, V>(capacity);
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
        return this.#map.size;
    }

    /**
     * Maximum number of entries the cache can hold before evicting.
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
        return this.#map.size === 0;
    }

    /**
     * Whether the cache has reached its maximum capacity.
     *
     * Time complexity: O(1).
     */
    get isFull(): boolean {
        return this.#map.size === this.#capacity;
    }

    /**
     * Returns whether `key` exists in the cache without updating its recency.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to check.
     * @returns `true` if `key` is present, `false` otherwise.
     */
    has(key: K): boolean {
        return this.#map.has(key);
    }

    /**
     * Returns the value associated with `key` without updating its recency,
     * or `undefined` if not present.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to look up.
     * @returns Cached value, or `undefined` when absent.
     */
    peek(key: K): V | undefined {
        const slot = this.#map.get(key);
        if (slot === undefined) {
            return undefined;
        }
        return this.#values[slot] as V;
    }

    /**
     * Returns the value associated with `key` and marks it as most-recently-used,
     * or returns `undefined` if `key` is not present.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to look up.
     * @returns Cached value, or `undefined` when absent.
     */
    get(key: K): V | undefined {
        const slot = this.#map.get(key);
        if (slot === undefined) {
            return undefined;
        }
        if (slot !== this.#order.tail) {
            this.#order.moveToBack(slot);
            this.#version++;
        }
        return this.#values[slot] as V;
    }

    /**
     * Inserts or updates `key` with `value` and marks it as most-recently-used.
     * If inserting a new key exceeds `capacity`, the least-recently-used entry
     * is evicted.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to insert or update.
     * @param value - Value to associate with `key`.
     * @returns `this` for method chaining.
     */
    set(key: K, value: V): this {
        const slot = this.#map.get(key);
        if (slot !== undefined) {
            this.#values[slot] = value;
            if (slot === this.#order.tail) {
                return this;
            }
            this.#order.moveToBack(slot);
        } else {
            if (this.isFull) {
                this.evict();
            }
            const added = this.#order.add();
            this.#keys[added] = normalizeKey(key);
            this.#values[added] = value;
            this.#map.set(key, added);
        }
        this.#version++;
        return this;
    }

    /**
     * Removes the entry for `key` if present.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to remove.
     * @returns `true` if the key existed and was removed, `false` otherwise.
     */
    delete(key: K): boolean {
        const slot = this.#map.get(key);
        if (slot === undefined) {
            return false;
        }
        this.#remove(key, slot);
        return true;
    }

    /**
     * Removes and returns the least-recently-used `[key, value]` pair,
     * or `undefined` if the cache is empty.
     *
     * Time complexity: expected O(1).
     *
     * @returns The evicted `[key, value]` tuple, or `undefined` when empty.
     */
    evict(): [K, V] | undefined {
        const slot = this.#order.head;
        if (slot === -1) {
            return undefined;
        }
        const key = this.#keys[slot] as K;
        const value = this.#values[slot] as V;
        this.#remove(key, slot);
        return [key, value];
    }

    /**
     * Removes all entries and releases their slots. Iterators on an already
     * empty cache stay valid.
     *
     * Time complexity: O(n) or better, depending on Map.clear().
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#map.size > 0) {
            this.#version++;
        }
        // Freed slots remain after the last delete or eviction.
        this.#map.clear();
        this.#order = new SlotOrder();
        this.#keys = [];
        this.#values = [];
        return this;
    }

    /**
     * Iterates over keys from least-recently-used to most-recently-used.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    keys(): IterableIterator<K> {
        return this.#iterateKeys(this.#version);
    }

    /**
     * Iterates over values from least-recently-used to most-recently-used.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    values(): IterableIterator<V> {
        return this.#iterateValues(this.#version);
    }

    /**
     * Iterates over `[key, value]` entries from least-recently-used to
     * most-recently-used.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    entries(): IterableIterator<[K, V]> {
        return this.#iterateEntries(this.#version);
    }

    /**
     * Returns a shallow array copy of `[key, value]` entries ordered from
     * least-recently-used to most-recently-used.
     *
     * Time complexity: O(n).
     *
     * @returns Array of `[key, value]` tuples in LRU-to-MRU order.
     */
    toArray(): [K, V][] {
        if (this.entries !== builtInEntries) {
            return Array.from(this.entries());
        }
        const result: [K, V][] = [];
        let slot = this.#order.head;
        for (; slot !== -1; slot = this.#order.next(slot)) {
            result.push([this.#keys[slot] as K, this.#values[slot] as V]);
        }
        return result;
    }

    /**
     * Iterates over `[key, value]` entries from least-recently-used to
     * most-recently-used.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return this.entries();
    }

    /** Frees the slot and releases its references until it is reused. */
    #remove(key: K, slot: number): void {
        this.#order.remove(slot);
        this.#map.delete(key);
        this.#keys[slot] = undefined;
        this.#values[slot] = undefined;
        this.#version++;
    }

    *#iterateKeys(expectedVersion: number): IterableIterator<K> {
        if (this.#version !== expectedVersion) {
            throw new Error("LRUCache was modified during iteration");
        }
        let slot = this.#order.head;
        for (; slot !== -1; slot = this.#order.next(slot)) {
            yield this.#keys[slot] as K;
            if (this.#version !== expectedVersion) {
                throw new Error("LRUCache was modified during iteration");
            }
        }
    }

    *#iterateValues(expectedVersion: number): IterableIterator<V> {
        if (this.#version !== expectedVersion) {
            throw new Error("LRUCache was modified during iteration");
        }
        let slot = this.#order.head;
        for (; slot !== -1; slot = this.#order.next(slot)) {
            yield this.#values[slot] as V;
            if (this.#version !== expectedVersion) {
                throw new Error("LRUCache was modified during iteration");
            }
        }
    }

    *#iterateEntries(expectedVersion: number): IterableIterator<[K, V]> {
        if (this.#version !== expectedVersion) {
            throw new Error("LRUCache was modified during iteration");
        }
        let slot = this.#order.head;
        for (; slot !== -1; slot = this.#order.next(slot)) {
            yield [this.#keys[slot] as K, this.#values[slot] as V];
            if (this.#version !== expectedVersion) {
                throw new Error("LRUCache was modified during iteration");
            }
        }
    }
}

// Lets toArray() skip iteration only while builtInEntries is not replaced.
const builtInEntries = LRUCache.prototype.entries;
