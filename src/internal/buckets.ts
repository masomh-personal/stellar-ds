import type { TreeMap } from "../tree-map.js";
import { checkedIterator } from "./iteration.js";

type Index<K, V> = Map<K, Set<V>> | TreeMap<K, Set<V>>;

function* flatten<K, V>(
    entries: Iterable<[K, Set<V>]>
): IterableIterator<[K, V]> {
    for (const [key, values] of entries) {
        for (const value of values) {
            yield [key, value];
        }
    }
}

/** Shared distinct-pair accounting over either key index. */
export class Buckets<K, V> {
    readonly #index: Index<K, V>;
    readonly #name: string;
    #version = 0;
    size = 0;

    /**
     * Wraps `index`. `name` is the owner reported by iteration errors.
     *
     * Time complexity: O(1).
     */
    constructor(name: string, index: Index<K, V>) {
        this.#name = name;
        this.#index = index;
    }

    /**
     * Inserts a pair unless it already exists.
     *
     * Time complexity: one index operation.
     */
    add(key: K, value: V): void {
        let bucket = this.#index.get(key);
        if (!bucket) {
            bucket = new Set();
            this.#index.set(key, bucket);
        }
        if (bucket.has(value)) {
            return;
        }
        bucket.add(value);
        this.size++;
        this.#version++;
    }

    /**
     * Removes a pair and drops its bucket when empty.
     *
     * Time complexity: one index operation.
     */
    delete(key: K, value: V): boolean {
        const bucket = this.#index.get(key);
        if (!bucket?.delete(value)) {
            return false;
        }
        if (!bucket.size) {
            this.#index.delete(key);
        }
        this.size--;
        this.#version++;
        return true;
    }

    /**
     * Removes a key and all of its values.
     *
     * Time complexity: one index operation.
     */
    deleteKey(key: K): boolean {
        const bucket = this.#index.get(key);
        if (!bucket) {
            return false;
        }
        this.#index.delete(key);
        this.size -= bucket.size;
        this.#version++;
        return true;
    }

    /**
     * Removes all pairs.
     *
     * Time complexity: O(d) or better.
     */
    clear(): void {
        if (this.size) {
            this.#version++;
        }
        this.#index.clear();
        this.size = 0;
    }

    /**
     * Copies all pairs in index order.
     *
     * Time complexity: O(n).
     */
    toArray(): [K, V][] {
        const result: [K, V][] = [];
        for (const [key, values] of this.#index) {
            for (const value of values) {
                result.push([key, value]);
            }
        }
        return result;
    }

    /**
     * Iterates lazily over `entries` and fails fast on structural changes.
     *
     * Time complexity: O(k) for k pairs.
     */
    iterate(
        entries: Iterable<[K, Set<V>]> = this.#index
    ): IterableIterator<[K, V]> {
        return checkedIterator(
            this.#name,
            () => this.#version,
            flatten(entries)
        );
    }
}
