import { defaultCompare, type Comparable, type Comparator } from "./compare.js";
import { checkedIterator } from "./internal/iteration.js";
import { normalizeKey } from "./internal/keys.js";
import { assertComparator } from "./internal/validation.js";

// Weight-balanced tree (Adams): a subtree's weight is its size plus one, and
// neither side may weigh more than DELTA times the other.
const DELTA = 3;
const GAMMA = 2;

interface RankNode<K, V> {
    key: K;
    value: V;
    size: number;
    left: RankNode<K, V> | undefined;
    right: RankNode<K, V> | undefined;
    parent: RankNode<K, V> | undefined;
}

function sizeOf<K, V>(node: RankNode<K, V> | undefined): number {
    return node === undefined ? 0 : node.size;
}

function updateSize<K, V>(node: RankNode<K, V>): void {
    node.size = sizeOf(node.left) + sizeOf(node.right) + 1;
}

function leftmost<K, V>(node: RankNode<K, V>): RankNode<K, V> {
    let current = node;
    while (current.left !== undefined) {
        current = current.left;
    }
    return current;
}

function successor<K, V>(node: RankNode<K, V>): RankNode<K, V> | undefined {
    if (node.right !== undefined) {
        return leftmost(node.right);
    }
    let current = node;
    while (current.parent !== undefined && current === current.parent.right) {
        current = current.parent;
    }
    return current.parent;
}

/** Applies `Array.prototype.slice` index rules to one bound. */
function sliceBound(
    index: number | undefined,
    size: number,
    fallback: number
): number {
    if (index === undefined) {
        return fallback;
    }
    const whole = Math.trunc(index) || 0;
    return whole < 0 ? Math.max(size + whole, 0) : Math.min(whole, size);
}

/**
 * Map ordered by value that answers "what rank is this key?" and "who is at
 * rank N?", for example a leaderboard.
 *
 * Rank `0` is the value that sorts first under `compare`, so pass a descending
 * comparator to put the highest score on top. Among equal values, the one that
 * reached it first ranks higher. Keys are looked up like `Map` keys. Uses a
 * size-balanced tree plus a key index, O(n) space.
 *
 * Ranks update only through {@link RankedMap.set}, so do not edit a stored
 * object's score in place: pass a new object. To build one map per batch, write
 * `batches.map((batch) => RankedMap.from(batch))`, because `from` reads a
 * second argument as the comparator.
 *
 * @typeParam K - Key type.
 * @typeParam V - Value type, ordered by `compare`.
 *
 * @example
 * ```ts
 * import { RankedMap } from "stellar-ds/ranked-map";
 *
 * const scores = new RankedMap<string, number>((a, b) => b - a);
 * scores.set("ada", 910).set("grace", 950).set("linus", 700);
 * scores.rankOf("ada"); // 1
 * scores.at(0); // ["grace", 950]
 * ```
 */
export class RankedMap<K, V> {
    readonly #nodes = new Map<K, RankNode<K, V>>();
    readonly #compare: Comparator<V>;
    #root: RankNode<K, V> | undefined = undefined;
    #version = 0;
    // True while the comparator runs, when changes are refused.
    #comparing = false;

    /**
     * Creates a map ranked by `compare`.
     *
     * Time complexity: O(n log n) when `initialEntries` is provided, O(1)
     * otherwise.
     *
     * @param compare - Orders values. A negative result ranks `a` first.
     * @param initialEntries - Optional `[key, value]` pairs, later ones win.
     * @throws {TypeError} If `compare` is not a function.
     */
    constructor(
        compare: Comparator<V>,
        initialEntries?: Iterable<readonly [K, V]>
    ) {
        assertComparator(compare, "RankedMap");
        this.#compare = compare;
        if (initialEntries !== undefined) {
            for (const [key, value] of initialEntries) {
                this.set(key, value);
            }
        }
    }

    /**
     * Creates a map from `[key, value]` entries. Defaults to
     * {@link defaultCompare}, which ranks the smallest value first.
     *
     * Time complexity: O(n log n).
     *
     * @param entries - `[key, value]` pairs.
     * @returns A new map.
     * @throws {TypeError} If `compare` is given and is not a function.
     */
    static from<K>(
        entries: Iterable<readonly [K, number]>
    ): RankedMap<K, number>;
    static from<K>(
        entries: Iterable<readonly [K, string]>
    ): RankedMap<K, string>;
    static from<K>(
        entries: Iterable<readonly [K, bigint]>
    ): RankedMap<K, bigint>;
    static from<K, V extends Comparable>(
        entries: Iterable<readonly [K, V]>
    ): RankedMap<K, V>;
    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        compare: Comparator<V>
    ): RankedMap<K, V>;
    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        compare?: Comparator<V>
    ): RankedMap<K, V> {
        return new RankedMap<K, V>(
            compare === undefined
                ? (defaultCompare as unknown as Comparator<V>)
                : compare,
            entries
        );
    }

    /**
     * Number of entries.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#nodes.size;
    }

    /**
     * Whether the map has no entries.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#nodes.size === 0;
    }

    /**
     * Returns whether `key` is present.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to check.
     */
    has(key: K): boolean {
        return this.#nodes.has(key);
    }

    /**
     * Returns the value for `key`, or `undefined` if absent.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to look up.
     */
    get(key: K): V | undefined {
        return this.#nodes.get(key)?.value;
    }

    /**
     * Inserts or updates `key`. A value that compares equal to the old one keeps
     * the entry's rank and does not invalidate iterators. Any other value ranks
     * the entry behind everyone already holding that value.
     *
     * All comparisons finish before anything changes, so a comparator that
     * throws leaves the map as it was.
     *
     * Time complexity: O(log n).
     *
     * @param key - Key to insert or update.
     * @param value - Value that decides the rank.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `compare` returns a non-number.
     * @throws {RangeError} If `compare` returns `NaN`.
     * @throws {Error} If `compare` tries to modify the map.
     */
    set(key: K, value: V): this {
        this.#assertNotComparing();
        const node = this.#nodes.get(key);
        if (node !== undefined) {
            if (this.#compareValues(value, node.value) === 0) {
                node.value = value;
                return this;
            }
        } else if (this.#root === undefined) {
            // Catches a value the comparator cannot order, such as `NaN`.
            this.#compareValues(value, value);
        }
        let rank = this.#countThrough(value, true);
        if (node !== undefined) {
            if (this.#rankOfNode(node) < rank) {
                rank--;
            }
            this.#remove(node);
        }
        this.#insert(rank, normalizeKey(key), value);
        this.#version++;
        return this;
    }

    /**
     * Removes `key` if present. Never calls the comparator.
     *
     * Time complexity: O(log n).
     *
     * @param key - Key to delete.
     * @returns Whether the key existed.
     * @throws {Error} If called by `compare`.
     */
    delete(key: K): boolean {
        this.#assertNotComparing();
        const node = this.#nodes.get(key);
        if (node === undefined) {
            return false;
        }
        this.#remove(node);
        this.#version++;
        return true;
    }

    /**
     * Returns the zero-based rank of `key`, or `undefined` if absent.
     *
     * Time complexity: O(log n).
     *
     * @param key - Key to rank.
     */
    rankOf(key: K): number | undefined {
        const node = this.#nodes.get(key);
        return node === undefined ? undefined : this.#rankOfNode(node);
    }

    /**
     * Returns the entry at `rank`, or `undefined` if there is none.
     *
     * Time complexity: O(log n).
     *
     * @param rank - Zero-based integer, negative from the end.
     * @returns The `[key, value]` entry.
     */
    at(rank: number): [K, V] | undefined {
        if (!Number.isInteger(rank)) {
            return undefined;
        }
        const node = this.#nodeAt(rank < 0 ? this.size + rank : rank);
        return node === undefined ? undefined : [node.key, node.value];
    }

    /**
     * Returns the entries from rank `start` up to, but not including, `end`,
     * with the same index rules as `Array.prototype.slice`.
     *
     * Time complexity: O(log n + k) for k entries.
     *
     * @param start - First rank, negative from the end. Defaults to `0`.
     * @param end - Rank to stop before. Defaults to `size`.
     * @returns A fresh array of `[key, value]` entries in rank order.
     */
    slice(start?: number, end?: number): [K, V][] {
        const size = this.size;
        const from = sliceBound(start, size, 0);
        let count = sliceBound(end, size, size) - from;
        const result: [K, V][] = [];
        let node = count > 0 ? this.#nodeAt(from) : undefined;
        while (node !== undefined && count > 0) {
            result.push([node.key, node.value]);
            node = successor(node);
            count--;
        }
        return result;
    }

    /**
     * Returns how many entries rank strictly ahead of `value`. Entries that tie
     * it are not counted, so `countBefore(score) + 1` is the shared position
     * that `score` would hold (1, 2, 2, 4).
     *
     * Time complexity: O(log n).
     *
     * @param value - Value to place.
     * @returns A count in `[0, size]`.
     * @throws {TypeError} If `compare` returns a non-number.
     * @throws {RangeError} If `compare` returns `NaN`.
     * @throws {Error} If `compare` tries to modify the map.
     */
    countBefore(value: V): number {
        if (this.#root === undefined) {
            this.#compareValues(value, value);
            return 0;
        }
        return this.#countThrough(value, false);
    }

    /**
     * Removes all entries.
     *
     * Time complexity: O(n) or better.
     *
     * @returns `this` for method chaining.
     * @throws {Error} If called by `compare`.
     */
    clear(): this {
        this.#assertNotComparing();
        if (this.size > 0) {
            this.#nodes.clear();
            this.#root = undefined;
            this.#version++;
        }
        return this;
    }

    /**
     * Iterates over keys in rank order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the map is modified during iteration.
     */
    keys(): IterableIterator<K> {
        return this.#iterate((node) => node.key);
    }

    /**
     * Iterates over values in rank order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the map is modified during iteration.
     */
    values(): IterableIterator<V> {
        return this.#iterate((node) => node.value);
    }

    /**
     * Iterates over `[key, value]` entries in rank order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the map is modified during iteration.
     */
    entries(): IterableIterator<[K, V]> {
        return this.#iterate((node): [K, V] => [node.key, node.value]);
    }

    /**
     * Returns all entries in rank order.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh array of `[key, value]` entries.
     */
    toArray(): [K, V][] {
        return this.slice();
    }

    /**
     * Iterates over `[key, value]` entries in rank order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the map is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return this.entries();
    }

    #iterate<T>(read: (node: RankNode<K, V>) => T): IterableIterator<T> {
        return checkedIterator(
            "RankedMap",
            () => this.#version,
            this.#walk(read)
        );
    }

    *#walk<T>(read: (node: RankNode<K, V>) => T): IterableIterator<T> {
        let node = this.#root === undefined ? undefined : leftmost(this.#root);
        while (node !== undefined) {
            yield read(node);
            node = successor(node);
        }
    }

    #assertNotComparing(): void {
        if (this.#comparing) {
            throw new Error("RankedMap cannot be modified by its comparator");
        }
    }

    /** Calls the comparator and rejects results the tree cannot act on. */
    #compareValues(a: V, b: V): number {
        // Restored rather than cleared: the comparator may call `countBefore`.
        const outer = this.#comparing;
        this.#comparing = true;
        let result: number;
        try {
            result = this.#compare(a, b);
        } finally {
            this.#comparing = outer;
        }
        if (typeof result !== "number") {
            throw new TypeError(
                `RankedMap comparator must return a number, received ${typeof result}`
            );
        }
        if (Number.isNaN(result)) {
            throw new RangeError(
                "RankedMap comparator must return a number, received NaN"
            );
        }
        return result;
    }

    /** Counts entries ranked ahead of `value`, and ties too if `withTies`. */
    #countThrough(value: V, withTies: boolean): number {
        let node = this.#root;
        let count = 0;
        while (node !== undefined) {
            const order = this.#compareValues(node.value, value);
            if (order < 0 || (withTies && order === 0)) {
                count += sizeOf(node.left) + 1;
                node = node.right;
            } else {
                node = node.left;
            }
        }
        return count;
    }

    #rankOfNode(node: RankNode<K, V>): number {
        let rank = sizeOf(node.left);
        let current = node;
        while (current.parent !== undefined) {
            if (current === current.parent.right) {
                rank += sizeOf(current.parent.left) + 1;
            }
            current = current.parent;
        }
        return rank;
    }

    #nodeAt(rank: number): RankNode<K, V> | undefined {
        let node = this.#root;
        let remaining = rank;
        while (node !== undefined) {
            const before = sizeOf(node.left);
            if (remaining === before) {
                return node;
            }
            if (remaining < before) {
                node = node.left;
            } else {
                remaining -= before + 1;
                node = node.right;
            }
        }
        return undefined;
    }

    #insert(rank: number, key: K, value: V): void {
        let parent: RankNode<K, V> | undefined = undefined;
        let current = this.#root;
        let remaining = rank;
        let goLeft = false;
        while (current !== undefined) {
            parent = current;
            const before = sizeOf(current.left);
            goLeft = remaining <= before;
            if (goLeft) {
                current = current.left;
            } else {
                remaining -= before + 1;
                current = current.right;
            }
        }
        const node: RankNode<K, V> = {
            key,
            value,
            size: 1,
            left: undefined,
            right: undefined,
            parent,
        };
        if (parent === undefined) {
            this.#root = node;
        } else if (goLeft) {
            parent.left = node;
        } else {
            parent.right = node;
        }
        this.#nodes.set(key, node);
        this.#rebalanceFrom(parent);
    }

    #remove(node: RankNode<K, V>): void {
        this.#nodes.delete(node.key);
        let target = node;
        if (node.left !== undefined && node.right !== undefined) {
            // Move the successor's entry here, then unlink the successor.
            target = leftmost(node.right);
            node.key = target.key;
            node.value = target.value;
            this.#nodes.set(node.key, node);
        }
        const child = target.left ?? target.right;
        const parent = target.parent;
        this.#replaceChild(parent, target, child);
        target.left = undefined;
        target.right = undefined;
        target.parent = undefined;
        this.#rebalanceFrom(parent);
    }

    #replaceChild(
        parent: RankNode<K, V> | undefined,
        old: RankNode<K, V>,
        next: RankNode<K, V> | undefined
    ): void {
        if (parent === undefined) {
            this.#root = next;
        } else if (parent.left === old) {
            parent.left = next;
        } else {
            parent.right = next;
        }
        if (next !== undefined) {
            next.parent = parent;
        }
    }

    #rebalanceFrom(start: RankNode<K, V> | undefined): void {
        let node = start;
        while (node !== undefined) {
            updateSize(node);
            node = this.#balance(node).parent;
        }
    }

    /** Restores balance at `node` and returns the root of its subtree. */
    #balance(node: RankNode<K, V>): RankNode<K, V> {
        const left = sizeOf(node.left) + 1;
        const right = sizeOf(node.right) + 1;
        if (right > DELTA * left) {
            const child = node.right as RankNode<K, V>;
            if (sizeOf(child.left) + 1 >= GAMMA * (sizeOf(child.right) + 1)) {
                this.#rotateRight(child);
            }
            return this.#rotateLeft(node);
        }
        if (left > DELTA * right) {
            const child = node.left as RankNode<K, V>;
            if (sizeOf(child.right) + 1 >= GAMMA * (sizeOf(child.left) + 1)) {
                this.#rotateLeft(child);
            }
            return this.#rotateRight(node);
        }
        return node;
    }

    #rotateLeft(node: RankNode<K, V>): RankNode<K, V> {
        const up = node.right as RankNode<K, V>;
        node.right = up.left;
        if (up.left !== undefined) {
            up.left.parent = node;
        }
        this.#replaceChild(node.parent, node, up);
        up.left = node;
        node.parent = up;
        updateSize(node);
        updateSize(up);
        return up;
    }

    #rotateRight(node: RankNode<K, V>): RankNode<K, V> {
        const up = node.left as RankNode<K, V>;
        node.left = up.right;
        if (up.right !== undefined) {
            up.right.parent = node;
        }
        this.#replaceChild(node.parent, node, up);
        up.right = node;
        node.parent = up;
        updateSize(node);
        updateSize(up);
        return up;
    }
}
