import { checkedIterator } from "./internal/iteration.js";
import { assertString } from "./internal/validation.js";
import { TrieMap } from "./trie.js";

/**
 * Set of strings with prefix queries, composed over {@link TrieMap}. The empty
 * string is a valid member.
 *
 * @example
 * ```ts
 * import { TrieSet } from "stellar-ds/trie-set";
 *
 * const commands = TrieSet.from(["git commit", "git checkout", "ls"]);
 * [...commands.prefixValues("git c")]; // ["git commit", "git checkout"]
 * commands.longestPrefixOf("ls -la"); // "ls"
 * ```
 */
export class TrieSet {
    readonly #map = new TrieMap<undefined>();
    #version = 0;

    /**
     * Creates a set, optionally populated from `initialItems`.
     *
     * Time complexity: O(total string length).
     *
     * @param initialItems - Optional iterable of strings.
     * @throws {TypeError} If an item is not a string.
     */
    constructor(initialItems?: Iterable<string>) {
        if (initialItems !== undefined) {
            for (const item of initialItems) {
                this.add(item);
            }
        }
    }

    /**
     * Creates a `TrieSet` populated from `items`.
     *
     * Time complexity: O(total string length).
     *
     * @param items - Iterable of strings.
     * @returns A new `TrieSet`.
     * @throws {TypeError} If an item is not a string.
     */
    static from(items: Iterable<string>): TrieSet {
        return new TrieSet(items);
    }

    /**
     * Number of stored strings.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#map.size;
    }

    /**
     * Whether the set has no strings.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#map.isEmpty;
    }

    /**
     * Adds `value` if not already present.
     *
     * Time complexity: O(m) where m is `value.length`.
     *
     * @param value - String to add.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `value` is not a string.
     */
    add(value: string): this {
        assertString(value, "TrieSet.add() value");
        const previousSize = this.#map.size;
        this.#map.set(value, undefined);
        if (this.#map.size !== previousSize) {
            this.#version++;
        }
        return this;
    }

    /**
     * Returns whether `value` is stored.
     *
     * Time complexity: O(m) where m is `value.length`.
     *
     * @param value - String to check.
     * @returns `true` if present, `false` otherwise.
     * @throws {TypeError} If `value` is not a string.
     */
    has(value: string): boolean {
        assertString(value, "TrieSet.has() value");
        return this.#map.has(value);
    }

    /**
     * Removes `value` if present.
     *
     * Time complexity: O(m) where m is `value.length`.
     *
     * @param value - String to remove.
     * @returns Whether the string was removed.
     * @throws {TypeError} If `value` is not a string.
     */
    delete(value: string): boolean {
        assertString(value, "TrieSet.delete() value");
        const deleted = this.#map.delete(value);
        if (deleted) {
            this.#version++;
        }
        return deleted;
    }

    /**
     * Returns whether any stored string starts with `prefix`.
     *
     * Time complexity: O(m) where m is `prefix.length`.
     *
     * @param prefix - Prefix to test.
     * @returns `true` if a stored string starts with `prefix`.
     * @throws {TypeError} If `prefix` is not a string.
     */
    hasPrefix(prefix: string): boolean {
        assertString(prefix, "TrieSet.hasPrefix() prefix");
        return this.#map.hasPrefix(prefix);
    }

    /**
     * Iterates over stored strings that start with `prefix`.
     *
     * Time complexity: O(m + k) where k is the total length of the matches.
     *
     * @param prefix - Prefix to filter by.
     * @returns A lazy iterator of matching strings.
     * @throws {TypeError} If `prefix` is not a string.
     * @throws {Error} If the set is modified during iteration.
     */
    prefixValues(prefix: string): IterableIterator<string> {
        assertString(prefix, "TrieSet.prefixValues() prefix");
        return checkedIterator(
            "TrieSet",
            () => this.#version,
            this.#map.prefixKeys(prefix)
        );
    }

    /**
     * Returns the longest stored string that is a prefix of `text`.
     *
     * Time complexity: O(m) where m is `text.length`.
     *
     * @param text - Text to match.
     * @returns The matching string, or `undefined` when none matches.
     * @throws {TypeError} If `text` is not a string.
     */
    longestPrefixOf(text: string): string | undefined {
        assertString(text, "TrieSet.longestPrefixOf() text");
        return this.#map.longestPrefixOf(text)?.[0];
    }

    /**
     * Removes all strings.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (!this.#map.isEmpty) {
            this.#map.clear();
            this.#version++;
        }
        return this;
    }

    /**
     * Returns all strings in depth-first order.
     *
     * Time complexity: O(total string length).
     *
     * @returns A fresh array of strings.
     */
    toArray(): string[] {
        return Array.from(this);
    }

    /**
     * Iterates over all strings in depth-first order.
     *
     * Time complexity: O(total string length).
     *
     * @throws {Error} If the set is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<string> {
        return checkedIterator(
            "TrieSet",
            () => this.#version,
            this.#map.keys()
        );
    }
}
