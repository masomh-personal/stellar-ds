import { checkedIterator } from "./internal/iteration.js";
import { normalizeKey } from "./internal/keys.js";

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

    /**
     * Creates a map from `[key, value]` pairs.
     *
     * Time complexity: expected O(n).
     *
     * @param entries - Key and value pairs.
     * @returns A new map.
     * @throws {RangeError} If a value belongs to another key.
     */
    static from<K, V>(entries: Iterable<readonly [K, V]>): BiMap<K, V> {
        const result = new BiMap<K, V>();
        for (const [key, value] of entries) {
            result.set(key, value);
        }
        return result;
    }

    /**
     * Number of pairs.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#forward.size;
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
     * Returns whether `key` exists.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Forward key.
     * @returns `true` if present, `false` otherwise.
     */
    has(key: K): boolean {
        return this.#forward.has(key);
    }

    /**
     * Returns whether `value` exists.
     *
     * Time complexity: expected O(1).
     *
     * @param value - Reverse key.
     * @returns `true` if present, `false` otherwise.
     */
    hasValue(value: V): boolean {
        return this.#reverse.has(value);
    }

    /**
     * Returns the value paired with `key`.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Forward key.
     * @returns The value, or `undefined` when absent.
     */
    get(key: K): V | undefined {
        return this.#forward.get(key);
    }

    /**
     * Returns the key paired with `value`.
     *
     * Time complexity: expected O(1).
     *
     * @param value - Reverse key.
     * @returns The key, or `undefined` when absent.
     */
    getKey(value: V): K | undefined {
        return this.#reverse.get(value);
    }

    /**
     * Inserts a pair or replaces the value of `key`. Replacing a value keeps iteration order.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Forward key.
     * @param value - Unique value.
     * @returns `this` for method chaining.
     * @throws {RangeError} If a different key owns the value.
     */
    set(key: K, value: V): this {
        key = normalizeKey(key);
        value = normalizeKey(value);
        if (this.#reverse.has(value)) {
            const owner = this.#reverse.get(value);
            if (owner === key || Object.is(owner, key)) {
                return this;
            }
            throw new RangeError(
                "BiMap.set() requires a unique value, received a value already assigned to another key"
            );
        }
        if (this.has(key)) {
            this.#reverse.delete(this.#forward.get(key) as V);
        } else {
            this.#version++;
        }
        this.#forward.set(key, value);
        this.#reverse.set(value, key);
        return this;
    }

    /**
     * Removes the pair for `key`.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Forward key.
     * @returns Whether a pair was removed.
     */
    delete(key: K): boolean {
        if (!this.has(key)) {
            return false;
        }
        this.#reverse.delete(this.#forward.get(key) as V);
        this.#forward.delete(key);
        this.#version++;
        return true;
    }

    /**
     * Removes the pair for `value`.
     *
     * Time complexity: expected O(1).
     *
     * @param value - Reverse key.
     * @returns Whether a pair was removed.
     */
    deleteValue(value: V): boolean {
        return (
            this.hasValue(value) && this.delete(this.#reverse.get(value) as K)
        );
    }

    /**
     * Removes all pairs.
     *
     * Time complexity: O(n) or better.
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.size) {
            this.#version++;
        }
        this.#forward.clear();
        this.#reverse.clear();
        return this;
    }

    /**
     * Returns all pairs in key insertion order.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh array of pairs.
     */
    toArray(): [K, V][] {
        return Array.from(this.#forward);
    }

    /**
     * Iterates over pairs in key insertion order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the map is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return checkedIterator("BiMap", () => this.#version, this.#forward);
    }
}
