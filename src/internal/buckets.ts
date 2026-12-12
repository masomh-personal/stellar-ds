import type { TreeMap } from "../tree-map.js";
import { checkedIterator } from "./iteration.js";

type Index<K, V> = Map<K, Set<V>> | TreeMap<K, Set<V>>;

function* flatten<K, V>(
    entries: Iterable<[K, Set<V>]>
): IterableIterator<[K, V]> {
    for (const [key, values] of entries)
        for (const value of values) yield [key, value];
}

/** Shared distinct-pair accounting over either key index. */
export class Buckets<K, V> {
    readonly #index: Index<K, V>;
    readonly #name: string;
    #version = 0;
    size = 0;
    constructor(name: string, index: Index<K, V>) {
        this.#name = name;
        this.#index = index;
    }
    add(key: K, value: V): void {
        let bucket = this.#index.get(key);
        if (!bucket) {
            bucket = new Set();
            this.#index.set(key, bucket);
        }
        if (bucket.has(value)) return;
        bucket.add(value);
        this.size++;
        this.#version++;
    }
    delete(key: K, value: V): boolean {
        const bucket = this.#index.get(key);
        if (!bucket?.delete(value)) return false;
        if (!bucket.size) this.#index.delete(key);
        this.size--;
        this.#version++;
        return true;
    }
    deleteKey(key: K): boolean {
        const bucket = this.#index.get(key);
        if (!bucket) return false;
        this.#index.delete(key);
        this.size -= bucket.size;
        this.#version++;
        return true;
    }
    clear(): void {
        if (this.size) this.#version++;
        this.#index.clear();
        this.size = 0;
    }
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
