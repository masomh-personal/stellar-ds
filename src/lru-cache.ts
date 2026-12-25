import { assertPositiveInt } from "./internal/validation.js";
import { normalizeKey } from "./internal/keys.js";
import { DoublyLinkedList, type ListNode } from "./linked-list.js";

/**
 * Least-Recently-Used (LRU) cache backed by a key index and a linked list.
 *
 * Expected O(1) lookups with direct access to the eviction candidate.
 * Uses O(capacity) space. Entries are ordered from least-recently-used to
 * most-recently-used.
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
    readonly #map = new Map<K, ListNode<[K, V]>>();
    #order = new DoublyLinkedList<[K, V]>();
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
        return this.#map.get(key)?.value[1];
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
        const node = this.#map.get(key);
        if (!node) {
            return undefined;
        }
        if (node === this.#order.tail) {
            return node.value[1];
        }
        this.#order.moveToBack(node);
        this.#version++;
        return node.value[1];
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
        const node = this.#map.get(key);
        if (node) {
            node.value[1] = value;
            if (node === this.#order.tail) {
                return this;
            }
            this.#order.moveToBack(node);
        } else {
            if (this.isFull) {
                this.evict();
            }
            this.#map.set(
                key,
                this.#order.pushBack([normalizeKey(key), value])
            );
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
        const node = this.#map.get(key);
        if (!node) {
            return false;
        }
        this.#order.remove(node);
        this.#map.delete(key);
        this.#version++;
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
        const oldest = this.#order.popFront();
        if (!oldest) {
            return undefined;
        }
        this.#map.delete(oldest[0]);
        this.#version++;
        return oldest;
    }

    /**
     * Removes all entries from the cache.
     *
     * Time complexity: O(n) or better, depending on Map.clear().
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#map.size > 0) {
            this.#map.clear();
            this.#order = new DoublyLinkedList();
            this.#version++;
        }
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
        return this.#order.toArray().map(([key, value]) => [key, value]);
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

    *#iterateKeys(expectedVersion: number): IterableIterator<K> {
        if (this.#version !== expectedVersion) {
            throw new Error("LRUCache was modified during iteration");
        }
        for (let node = this.#order.head; node; node = node.next) {
            yield node.value[0];
            if (this.#version !== expectedVersion) {
                throw new Error("LRUCache was modified during iteration");
            }
        }
    }

    *#iterateValues(expectedVersion: number): IterableIterator<V> {
        if (this.#version !== expectedVersion) {
            throw new Error("LRUCache was modified during iteration");
        }
        for (let node = this.#order.head; node; node = node.next) {
            yield node.value[1];
            if (this.#version !== expectedVersion) {
                throw new Error("LRUCache was modified during iteration");
            }
        }
    }

    *#iterateEntries(expectedVersion: number): IterableIterator<[K, V]> {
        if (this.#version !== expectedVersion) {
            throw new Error("LRUCache was modified during iteration");
        }
        for (let node = this.#order.head; node; node = node.next) {
            yield [node.value[0], node.value[1]];
            if (this.#version !== expectedVersion) {
                throw new Error("LRUCache was modified during iteration");
            }
        }
    }
}

// Lets toArray() skip iteration only while builtInEntries is not replaced.
const builtInEntries = LRUCache.prototype.entries;
