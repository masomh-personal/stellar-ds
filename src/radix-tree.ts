import { assertString } from "./internal/validation.js";
import { checkedIterator } from "./internal/iteration.js";

interface Branch<V> {
    label: string;
    entry: [string, V] | undefined;
    children: Map<string, Branch<V>>;
}

function branch<V>(label: string, entry?: [string, V]): Branch<V> {
    return { label, entry, children: new Map() };
}

function shared(label: string, key: string, offset: number): number {
    let length = 0;
    while (length < label.length && key[offset + length] === label[length]) {
        length++;
    }
    return length;
}

/**
 * Path-compressed UTF-16 prefix index. Retains full keys at terminal nodes
 * and O(n) branches. A prefix may end inside a compressed edge.
 * @example
 * ```ts
 * import { RadixTree } from "stellar-ds/radix-tree";
 * const routes = new RadixTree<number>().set("/api",1).set("/api/v2",2);
 * routes.longestPrefixOf("/api/v2/users"); // ["/api/v2",2]
 * ```
 */
export class RadixTree<V> {
    #root = branch<V>("");
    #size = 0;
    #version = 0;

    /**
     * Creates an index from `[key, value]` pairs. The last value wins per key.
     *
     * Time complexity: O(total key length).
     *
     * @param entries - Key and value pairs.
     * @returns A new index.
     * @throws {TypeError} If any key is not a string.
     */
    static from<V>(entries: Iterable<readonly [string, V]>): RadixTree<V> {
        const result = new RadixTree<V>();
        for (const [key, value] of entries) {
            result.set(key, value);
        }
        return result;
    }

    /**
     * Number of stored keys.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether the index has no keys.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return !this.size;
    }

    /**
     * Inserts `key` or replaces its value.
     *
     * Time complexity: O(m) comparisons plus copying split edge labels.
     *
     * @param key - UTF-16 key, possibly empty.
     * @param value - Associated value.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `key` is not a string.
     */
    set(key: string, value: V): this {
        assertString(key, "RadixTree.set() key");
        let node = this.#root;
        let offset = 0;
        while (offset < key.length) {
            const unit = key[offset] as string;
            const child = node.children.get(unit);
            if (!child) {
                const leaf = branch<V>(key.slice(offset));
                node.children.set(unit, leaf);
                node = leaf;
                break;
            }
            const common = shared(child.label, key, offset);
            offset += common;
            if (common === child.label.length) {
                node = child;
                continue;
            }
            const split = branch<V>(child.label.slice(0, common));
            child.label = child.label.slice(common);
            split.children.set(child.label[0] as string, child);
            node.children.set(unit, split);
            node = split;
        }
        if (!node.entry) {
            this.#size++;
            this.#version++;
        }
        node.entry = [key, value];
        return this;
    }

    #find(
        key: string,
        prefix = false,
        path?: Branch<V>[]
    ): Branch<V> | undefined {
        let node = this.#root;
        let offset = 0;
        while (offset < key.length) {
            const child = node.children.get(key[offset] as string);
            if (!child) {
                return undefined;
            }
            const common = shared(child.label, key, offset);
            offset += common;
            if (prefix && offset === key.length) {
                return child;
            }
            if (common < child.label.length) {
                return undefined;
            }
            path?.push(node);
            node = child;
        }
        return node;
    }

    /**
     * Returns the value stored under `key`.
     *
     * Time complexity: O(m).
     *
     * @param key - Exact key.
     * @returns The value, or `undefined` when absent.
     * @throws {TypeError} If `key` is not a string.
     */
    get(key: string): V | undefined {
        assertString(key, "RadixTree.get() key");
        return this.#find(key)?.entry?.[1];
    }

    /**
     * Returns whether `key` is stored.
     *
     * Time complexity: O(m).
     *
     * @param key - Exact key.
     * @returns `true` if present, `false` otherwise.
     * @throws {TypeError} If `key` is not a string.
     */
    has(key: string): boolean {
        assertString(key, "RadixTree.has() key");
        return !!this.#find(key)?.entry;
    }

    /**
     * Removes `key` and merges edges that no longer branch.
     *
     * Time complexity: O(m) comparisons plus copying merged edge labels.
     *
     * @param key - Exact key.
     * @returns Whether a key was removed.
     * @throws {TypeError} If `key` is not a string.
     */
    delete(key: string): boolean {
        assertString(key, "RadixTree.delete() key");
        const path: Branch<V>[] = [];
        let node = this.#find(key, false, path);
        if (!node?.entry) {
            return false;
        }
        node.entry = undefined;
        while (path.length && !node.entry && node.children.size < 2) {
            const parent = path.pop() as Branch<V>;
            const first = node.label[0] as string;
            const child = node.children.values().next().value;
            if (child) {
                child.label = node.label + child.label;
                parent.children.set(first, child);
                break;
            }
            parent.children.delete(first);
            node = parent;
        }
        this.#size--;
        this.#version++;
        return true;
    }

    /**
     * Returns the entry for the longest stored key that is a prefix of `text`.
     *
     * Time complexity: O(m).
     *
     * @param text - Text to search.
     * @returns A fresh pair, or `undefined` when no key matches.
     * @throws {TypeError} If `text` is not a string.
     */
    longestPrefixOf(text: string): [string, V] | undefined {
        assertString(text, "RadixTree.longestPrefixOf() text");
        let node = this.#root;
        let match = node.entry;
        let offset = 0;
        while (offset < text.length) {
            const child = node.children.get(text[offset] as string);
            if (!child || !text.startsWith(child.label, offset)) {
                break;
            }
            offset += child.label.length;
            node = child;
            if (node.entry) {
                match = node.entry;
            }
        }
        return match && [...match];
    }

    /**
     * Iterates over entries whose keys start with `prefix`, depth-first in child insertion order.
     *
     * Time complexity: O(m + k) for k matches.
     *
     * @param prefix - Initial substring.
     * @returns A lazy iterator of matching pairs.
     * @throws {TypeError} If `prefix` is not a string.
     * @throws {Error} If the index is structurally modified during iteration.
     */
    prefixEntries(prefix: string): IterableIterator<[string, V]> {
        assertString(prefix, "RadixTree.prefixEntries() prefix");
        return checkedIterator(
            "RadixTree",
            () => this.#version,
            this.#walk(this.#find(prefix, true))
        );
    }

    *#walk(node: Branch<V> | undefined): IterableIterator<[string, V]> {
        if (!node) {
            return;
        }
        const stack = [node];
        while (stack.length) {
            const current = stack.pop() as Branch<V>;
            if (current.entry) {
                yield [...current.entry];
            }
            const children = Array.from(current.children.values());
            for (let index = children.length - 1; index >= 0; index--) {
                stack.push(children[index] as Branch<V>);
            }
        }
    }

    /**
     * Removes all keys.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.size) {
            this.#root = branch("");
            this.#size = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns all pairs in depth-first order.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh array of pairs.
     */
    toArray(): [string, V][] {
        return Array.from(this);
    }

    /**
     * Iterates over all pairs in depth-first order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the index is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[string, V]> {
        return this.prefixEntries("");
    }
}
