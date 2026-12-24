import { assertString } from "./internal/validation.js";

interface TrieNode<V> {
    children: Map<string, TrieNode<V>> | undefined;
    hasValue: boolean;
    value: V | undefined;
}

function createNode<V>(): TrieNode<V> {
    return {
        children: undefined,
        hasValue: false,
        value: undefined,
    };
}

/**
 * Prefix tree (Trie) mapping string keys to arbitrary values.
 *
 * Provides O(m) lookup, insertion, deletion (with automatic branch pruning),
 * prefix search, and longest-prefix matching where `m` is key length.
 *
 * @typeParam V - Type of values associated with string keys.
 *
 * @example
 * ```ts
 * import { TrieMap } from "stellar-ds/trie";
 *
 * // Autocomplete / command palette index
 * const commands = TrieMap.from([
 *     ["git commit", "Record changes"],
 *     ["git checkout", "Switch branches"],
 *     ["git status", "Show working tree status"],
 * ]);
 *
 * [...commands.prefixKeys("git c")]; // ["git commit", "git checkout"]
 * commands.longestPrefixOf("git status --short"); // ["git status", "Show working tree status"]
 * ```
 */
export class TrieMap<V> {
    #root: TrieNode<V>;
    #size = 0;
    #version = 0;

    /**
     * Creates a new `TrieMap`, optionally populated from `[key, value]` entries.
     *
     * Time complexity: O(total key length).
     *
     * @param initialEntries - Optional iterable of `[key, value]` pairs.
     * @throws {TypeError} If any key in `initialEntries` is not a string.
     */
    constructor(initialEntries?: Iterable<readonly [string, V]>) {
        this.#root = createNode<V>();
        if (initialEntries !== undefined) {
            for (const [key, value] of initialEntries) {
                this.set(key, value);
            }
        }
    }

    /**
     * Creates a `TrieMap` populated from an iterable of `[key, value]` entries.
     *
     * Time complexity: O(total key length).
     *
     * @typeParam V - Value type.
     * @param entries - Iterable of `[key, value]` pairs.
     * @returns A new `TrieMap`.
     * @throws {TypeError} If any key is not a string.
     */
    static from<V>(entries: Iterable<readonly [string, V]>): TrieMap<V> {
        return new TrieMap<V>(entries);
    }

    /**
     * Number of key-value entries stored in the trie.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether the trie contains no entries.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * Inserts or updates `key` with `value`.
     *
     * Updating the value of an existing key does not structurally mutate the
     * trie or invalidate active iterators.
     *
     * Time complexity: O(m) where m is `key.length`.
     *
     * @param key - String key to insert or update.
     * @param value - Value to associate with `key`.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `key` is not a string.
     */
    set(key: string, value: V): this {
        assertString(key, "TrieMap.set() key");
        let node = this.#root;
        for (let i = 0; i < key.length; i++) {
            const ch = key[i] as string;
            let next: TrieNode<V> | undefined = node.children?.get(ch);
            if (next === undefined) {
                next = createNode<V>();
                node.children ??= new Map<string, TrieNode<V>>();
                node.children.set(ch, next);
            }
            node = next;
        }
        node.value = value;
        if (!node.hasValue) {
            node.hasValue = true;
            this.#size++;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns the value associated with `key`, or `undefined` if not present.
     *
     * Time complexity: O(m) where m is `key.length`.
     *
     * @param key - String key to look up.
     * @returns Stored value, or `undefined` when absent.
     * @throws {TypeError} If `key` is not a string.
     */
    get(key: string): V | undefined {
        assertString(key, "TrieMap.get() key");
        const node = this.#findNode(key);
        return node !== undefined && node.hasValue ? node.value : undefined;
    }

    /**
     * Returns whether `key` exists in the trie.
     *
     * Time complexity: O(m) where m is `key.length`.
     *
     * @param key - String key to check.
     * @returns `true` if `key` is stored, `false` otherwise.
     * @throws {TypeError} If `key` is not a string.
     */
    has(key: string): boolean {
        assertString(key, "TrieMap.has() key");
        const node = this.#findNode(key);
        return node !== undefined && node.hasValue;
    }

    /**
     * Returns whether at least one stored key starts with `prefix`.
     *
     * Time complexity: O(m) where m is `prefix.length`.
     *
     * @param prefix - Prefix string to test.
     * @returns `true` if any stored key starts with `prefix`, `false` otherwise.
     * @throws {TypeError} If `prefix` is not a string.
     */
    hasPrefix(prefix: string): boolean {
        assertString(prefix, "TrieMap.hasPrefix() prefix");
        if (this.#size === 0) {
            return false;
        }
        return this.#findNode(prefix) !== undefined;
    }

    /**
     * Deletes `key` if present and prunes any now-empty branch nodes.
     *
     * Time complexity: O(m) where m is `key.length`.
     *
     * @param key - String key to delete.
     * @returns `true` if `key` existed and was removed, `false` otherwise.
     * @throws {TypeError} If `key` is not a string.
     */
    delete(key: string): boolean {
        assertString(key, "TrieMap.delete() key");
        const path: [TrieNode<V>, string][] = [];
        let node = this.#root;
        for (let i = 0; i < key.length; i++) {
            const ch = key[i] as string;
            const next: TrieNode<V> | undefined = node.children?.get(ch);
            if (next === undefined) {
                return false;
            }
            path.push([node, ch]);
            node = next;
        }
        if (!node.hasValue) {
            return false;
        }
        node.hasValue = false;
        node.value = undefined;
        this.#size--;
        this.#version++;

        // Prune empty trailing nodes so memory and hasPrefix() stay accurate.
        let curr = node;
        for (let i = path.length - 1; i >= 0; i--) {
            if (curr.hasValue || curr.children?.size) {
                break;
            }
            const [parent, ch] = path[i] as [TrieNode<V>, string];
            parent.children?.delete(ch);
            curr = parent;
        }
        return true;
    }

    /**
     * Returns the `[key, value]` entry for the longest stored key that is a
     * prefix of `text`, or `undefined` if no stored key is a prefix of `text`.
     *
     * Useful for URL route matching, IP/phone prefix routing, and tokenizers.
     *
     * Time complexity: O(m) where m is `text.length`.
     *
     * @param text - Input string to match against stored prefixes.
     * @returns Longest matching `[key, value]` tuple, or `undefined`.
     * @throws {TypeError} If `text` is not a string.
     */
    longestPrefixOf(text: string): [string, V] | undefined {
        assertString(text, "TrieMap.longestPrefixOf() text");
        let node = this.#root;
        let matchLen = node.hasValue ? 0 : -1;
        let matchValue = node.value;

        for (let i = 0; i < text.length; i++) {
            const next: TrieNode<V> | undefined = node.children?.get(
                text[i] as string
            );
            if (next === undefined) {
                break;
            }
            node = next;
            if (node.hasValue) {
                matchLen = i + 1;
                matchValue = node.value;
            }
        }

        if (matchLen === -1) {
            return undefined;
        }
        return [text.slice(0, matchLen), matchValue as V];
    }

    /**
     * Iterates over all `[key, value]` entries whose keys start with `prefix`.
     *
     * Time complexity: O(m + k) where m is `prefix.length` and k is the total
     * characters in matching keys.
     *
     * @param prefix - Prefix to filter by.
     * @throws {TypeError} If `prefix` is not a string.
     * @throws {Error} If the trie is structurally modified during iteration.
     */
    prefixEntries(prefix: string): IterableIterator<[string, V]> {
        assertString(prefix, "TrieMap.prefixEntries() prefix");
        return this.#iteratePrefixEntries(prefix, this.#version);
    }

    /**
     * Iterates over all keys starting with `prefix`.
     *
     * Time complexity: O(m + k).
     *
     * @param prefix - Prefix to filter by.
     * @throws {TypeError} If `prefix` is not a string.
     * @throws {Error} If the trie is structurally modified during iteration.
     */
    prefixKeys(prefix: string): IterableIterator<string> {
        assertString(prefix, "TrieMap.prefixKeys() prefix");
        return this.#iteratePrefixKeys(prefix, this.#version);
    }

    /**
     * Removes all entries from the trie.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0) {
            this.#root = createNode<V>();
            this.#size = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Iterates over all stored keys.
     *
     * Time complexity: O(total key length).
     *
     * @throws {Error} If the trie is structurally modified during iteration.
     */
    keys(): IterableIterator<string> {
        return this.#iterateKeys(this.#root, "", this.#version);
    }

    /**
     * Iterates over all stored values.
     *
     * Time complexity: O(total key length).
     *
     * @throws {Error} If the trie is structurally modified during iteration.
     */
    values(): IterableIterator<V> {
        return this.#iterateValues(this.#root, this.#version);
    }

    /**
     * Iterates over all `[key, value]` entries in depth-first traversal order.
     *
     * Time complexity: O(total key length).
     *
     * @throws {Error} If the trie is structurally modified during iteration.
     */
    entries(): IterableIterator<[string, V]> {
        return this.#iterateEntries(this.#root, "", this.#version);
    }

    /**
     * Returns a shallow array copy of all `[key, value]` entries.
     *
     * Time complexity: O(total key length).
     *
     * @returns Array of `[key, value]` tuples.
     */
    toArray(): [string, V][] {
        return Array.from(this.entries());
    }

    /**
     * Iterates over all `[key, value]` entries.
     *
     * Time complexity: O(total key length).
     *
     * @throws {Error} If the trie is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[string, V]> {
        return this.entries();
    }

    #findNode(prefix: string): TrieNode<V> | undefined {
        let node: TrieNode<V> | undefined = this.#root;
        for (let i = 0; i < prefix.length; i++) {
            const children: Map<string, TrieNode<V>> | undefined =
                node.children;
            node =
                children === undefined
                    ? undefined
                    : children.get(prefix[i] as string);
            if (node === undefined) {
                return undefined;
            }
        }
        return node;
    }

    *#iteratePrefixEntries(
        prefix: string,
        expectedVersion: number
    ): IterableIterator<[string, V]> {
        if (this.#version !== expectedVersion) {
            throw new Error("TrieMap was modified during iteration");
        }
        const startNode = this.#findNode(prefix);
        if (startNode === undefined) {
            return;
        }
        yield* this.#iterateEntries(startNode, prefix, expectedVersion);
    }

    *#iteratePrefixKeys(
        prefix: string,
        expectedVersion: number
    ): IterableIterator<string> {
        if (this.#version !== expectedVersion) {
            throw new Error("TrieMap was modified during iteration");
        }
        const startNode = this.#findNode(prefix);
        if (startNode === undefined) {
            return;
        }
        yield* this.#iterateKeys(startNode, prefix, expectedVersion);
    }

    *#iterateEntries(
        startNode: TrieNode<V>,
        startPrefix: string,
        expectedVersion: number
    ): IterableIterator<[string, V]> {
        if (this.#version !== expectedVersion) {
            throw new Error("TrieMap was modified during iteration");
        }
        // Explicit stack avoids recursion limits on very long keys.
        const stack: [TrieNode<V>, string][] = [[startNode, startPrefix]];
        while (stack.length > 0) {
            const [node, prefix] = stack.pop() as [TrieNode<V>, string];
            if (node.hasValue) {
                yield [prefix, node.value as V];
                if (this.#version !== expectedVersion) {
                    throw new Error("TrieMap was modified during iteration");
                }
            }
            if (node.children?.size) {
                const entries = Array.from(node.children.entries());
                for (let i = entries.length - 1; i >= 0; i--) {
                    const [ch, child] = entries[i] as [string, TrieNode<V>];
                    stack.push([child, prefix + ch]);
                }
            }
        }
    }

    *#iterateKeys(
        startNode: TrieNode<V>,
        startPrefix: string,
        expectedVersion: number
    ): IterableIterator<string> {
        if (this.#version !== expectedVersion) {
            throw new Error("TrieMap was modified during iteration");
        }
        const stack: [TrieNode<V>, string][] = [[startNode, startPrefix]];
        while (stack.length > 0) {
            const [node, prefix] = stack.pop() as [TrieNode<V>, string];
            if (node.hasValue) {
                yield prefix;
                if (this.#version !== expectedVersion) {
                    throw new Error("TrieMap was modified during iteration");
                }
            }
            if (node.children?.size) {
                const entries = Array.from(node.children.entries());
                for (let i = entries.length - 1; i >= 0; i--) {
                    const [ch, child] = entries[i] as [string, TrieNode<V>];
                    stack.push([child, prefix + ch]);
                }
            }
        }
    }

    *#iterateValues(
        startNode: TrieNode<V>,
        expectedVersion: number
    ): IterableIterator<V> {
        if (this.#version !== expectedVersion) {
            throw new Error("TrieMap was modified during iteration");
        }
        const stack: TrieNode<V>[] = [startNode];
        while (stack.length > 0) {
            const node = stack.pop() as TrieNode<V>;
            if (node.hasValue) {
                yield node.value as V;
                if (this.#version !== expectedVersion) {
                    throw new Error("TrieMap was modified during iteration");
                }
            }
            if (node.children?.size) {
                const children = Array.from(node.children.values());
                for (let i = children.length - 1; i >= 0; i--) {
                    stack.push(children[i] as TrieNode<V>);
                }
            }
        }
    }
}
