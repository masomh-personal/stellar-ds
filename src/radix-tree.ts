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
    let i = 0;
    while (i < label.length && key[offset + i] === label[i]) i++;
    return i;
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
    /** Builds an index by repeated insertion.
     * @param entries - Key and value pairs.
     * @returns A new index. Last value wins per key.
     * @throws {TypeError} For non-string keys.
     */
    static from<V>(entries: Iterable<readonly [string, V]>): RadixTree<V> {
        const result = new RadixTree<V>();
        for (const [k, v] of entries) result.set(k, v);
        return result;
    }
    /** Stored key count in O(1). */
    get size(): number {
        return this.#size;
    }
    /** Whether empty, in O(1). */
    get isEmpty(): boolean {
        return !this.size;
    }
    /** Inserts or replaces in O(m) comparisons plus copying split edge labels.
     * @param key - UTF-16 key, possibly empty.
     * @param value - Associated value.
     * @returns This index.
     * @throws {TypeError} For a non-string key.
     */
    set(key: string, value: V): this {
        assertString(key, "RadixTree.set() key");
        let node = this.#root;
        let offset = 0;
        while (offset < key.length) {
            const ch = key[offset]!;
            const child = node.children.get(ch);
            if (!child) {
                const leaf = branch<V>(key.slice(offset));
                node.children.set(ch, leaf);
                node = leaf;
                break;
            }
            const n = shared(child.label, key, offset);
            offset += n;
            if (n === child.label.length) {
                node = child;
                continue;
            }
            const split = branch<V>(child.label.slice(0, n));
            child.label = child.label.slice(n);
            split.children.set(child.label[0]!, child);
            node.children.set(ch, split);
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
            const child = node.children.get(key[offset]!);
            if (!child) return undefined;
            const n = shared(child.label, key, offset);
            offset += n;
            if (prefix && offset === key.length) return child;
            if (n < child.label.length) return undefined;
            path?.push(node);
            node = child;
        }
        return node;
    }
    /** Looks up a key in O(m).
     * @param key - Exact key.
     * @returns The stored value or undefined.
     * @throws {TypeError} For a non-string key.
     */
    get(key: string): V | undefined {
        assertString(key, "RadixTree.get() key");
        return this.#find(key)?.entry?.[1];
    }
    /** Checks membership in O(m).
     * @param key - Exact key.
     * @returns Whether the key exists.
     * @throws {TypeError} For a non-string key.
     */
    has(key: string): boolean {
        assertString(key, "RadixTree.has() key");
        return !!this.#find(key)?.entry;
    }
    /** Prunes a key in O(m) comparisons plus copying merged edge labels.
     * @param key - Exact key.
     * @returns Whether a key was removed.
     * @throws {TypeError} For a non-string key.
     */
    delete(key: string): boolean {
        assertString(key, "RadixTree.delete() key");
        const path: Branch<V>[] = [];
        let node = this.#find(key, false, path);
        if (!node?.entry) return false;
        node.entry = undefined;
        while (path.length && !node.entry && node.children.size < 2) {
            const parent = path.pop()!;
            const first = node.label[0]!;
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
    /** Finds the longest matching key in O(m).
     * @param text - Text to search.
     * @returns A fresh matching pair or undefined.
     * @throws {TypeError} For non-string text.
     */
    longestPrefixOf(text: string): [string, V] | undefined {
        assertString(text, "RadixTree.longestPrefixOf() text");
        let node = this.#root,
            match = node.entry;
        let offset = 0;
        while (offset < text.length) {
            const child = node.children.get(text[offset]!);
            if (!child || !text.startsWith(child.label, offset)) break;
            offset += child.label.length;
            node = child;
            if (node.entry) match = node.entry;
        }
        return match && [...match];
    }
    /** Visits matching entries in O(m + k) for k matches.
     * @param prefix - Initial substring.
     * @returns A depth-first iterator in child insertion order.
     * @throws {TypeError} For non-string prefixes.
     * @throws {Error} On structural changes.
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
        if (!node) return;
        const stack = [node];
        while (stack.length) {
            const current = stack.pop()!;
            if (current.entry) yield [...current.entry];
            const children = Array.from(current.children.values());
            for (let i = children.length - 1; i >= 0; i--)
                stack.push(children[i]!);
        }
    }
    /** Drops the root in O(1).
     * @returns This index.
     */
    clear(): this {
        if (this.size) {
            this.#root = branch("");
            this.#size = 0;
            this.#version++;
        }
        return this;
    }
    /** Copies pairs in O(n).
     * @returns A depth-first snapshot.
     */
    toArray(): [string, V][] {
        return Array.from(this);
    }
    /** Visits all pairs in O(n).
     * @returns A depth-first iterator.
     * @throws {Error} On structural changes.
     */
    [Symbol.iterator](): IterableIterator<[string, V]> {
        return this.prefixEntries("");
    }
}
