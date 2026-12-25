import { defaultCompare, type Comparable, type Comparator } from "./compare.js";
import { assertComparator } from "./internal/validation.js";

const BLACK = 0;
const RED = 1;

interface RBNode<K, V> {
    key: K;
    value: V;
    color: 0 | 1;
    left: RBNode<K, V> | undefined;
    right: RBNode<K, V> | undefined;
    parent: RBNode<K, V> | undefined;
}

function isRed<K, V>(node: RBNode<K, V> | undefined): boolean {
    return node !== undefined && node.color === RED;
}

/**
 * Sorted key-value map backed by a Red-Black self-balancing binary search tree.
 *
 * Guarantees O(log n) worst-case `get`, `set`, `delete`, `min`, `max`,
 * `floor`, and `ceil`, plus O(log n + k) inclusive `range(low, high)` queries
 * and O(n) sorted in-order iteration.
 *
 * @typeParam K - Type of keys ordered by `compare`.
 * @typeParam V - Type of associated values.
 *
 * @example
 * ```ts
 * import { TreeMap } from "stellar-ds/tree-map";
 *
 * // Time-series window / order-book lookup
 * const prices = TreeMap.from([
 *     [100, "bid-a"],
 *     [105, "bid-b"],
 *     [110, "bid-c"],
 * ]);
 *
 * prices.floor(107); // [105, "bid-b"]
 * prices.ceil(107); // [110, "bid-c"]
 * [...prices.range(100, 108)]; // [[100, "bid-a"], [105, "bid-b"]]
 * ```
 */
export class TreeMap<K, V> {
    #root: RBNode<K, V> | undefined = undefined;
    readonly #compare: Comparator<K>;
    #size = 0;
    #version = 0;

    /**
     * Creates a new `TreeMap` ordered by `compare`.
     *
     * Time complexity: O(n log n) when `initialEntries` is provided, O(1) otherwise.
     *
     * @param compare - Comparator ordering keys (`compare(a, b) < 0` means `a < b`).
     * @param initialEntries - Optional iterable of `[key, value]` pairs.
     * @throws {TypeError} If `compare` is not a function.
     */
    constructor(
        compare: Comparator<K>,
        initialEntries?: Iterable<readonly [K, V]>
    ) {
        assertComparator(compare, "TreeMap");
        this.#compare = compare;
        if (initialEntries !== undefined) {
            for (const [key, value] of initialEntries) {
                this.set(key, value);
            }
        }
    }

    /**
     * Creates a `TreeMap` populated from `[key, value]` entries.
     * Defaults to {@link defaultCompare} when keys are `number | string | bigint`.
     *
     * Time complexity: O(n log n).
     */
    static from<V>(entries: Iterable<readonly [number, V]>): TreeMap<number, V>;
    static from<V>(entries: Iterable<readonly [string, V]>): TreeMap<string, V>;
    static from<V>(entries: Iterable<readonly [bigint, V]>): TreeMap<bigint, V>;
    static from<K extends Comparable = number, V = unknown>(
        entries: Iterable<readonly [K, V]>
    ): TreeMap<K, V>;
    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        compare: Comparator<K>
    ): TreeMap<K, V>;
    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        compare?: Comparator<K>
    ): TreeMap<K, V> {
        const cmp =
            compare === undefined
                ? (defaultCompare as unknown as Comparator<K>)
                : compare;
        return new TreeMap<K, V>(cmp, entries);
    }

    /**
     * Number of key-value entries in the map.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether the map contains no entries.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * Returns whether `key` exists in the map.
     *
     * Time complexity: O(log n).
     *
     * @param key - Key to check.
     * @returns `true` if present, `false` otherwise.
     */
    has(key: K): boolean {
        return this.#findNode(key) !== undefined;
    }

    /**
     * Returns the value associated with `key`, or `undefined` if absent.
     *
     * Time complexity: O(log n).
     *
     * @param key - Key to look up.
     * @returns Associated value, or `undefined` when absent.
     */
    get(key: K): V | undefined {
        return this.#findNode(key)?.value;
    }

    /**
     * Inserts or updates `key` with `value`.
     *
     * Updating the value of an existing key does not structurally mutate the
     * tree or invalidate active iterators.
     *
     * Time complexity: O(log n).
     *
     * @param key - Key to insert or update.
     * @param value - Value to associate with `key`.
     * @returns `this` for method chaining.
     */
    set(key: K, value: V): this {
        let parent: RBNode<K, V> | undefined = undefined;
        let current = this.#root;
        let lastCmp = 0;

        while (current !== undefined) {
            parent = current;
            lastCmp = this.#compare(key, current.key);
            if (lastCmp === 0) {
                current.value = value;
                return this;
            }
            current = lastCmp < 0 ? current.left : current.right;
        }

        const node: RBNode<K, V> = {
            key,
            value,
            color: RED,
            left: undefined,
            right: undefined,
            parent,
        };

        if (parent === undefined) {
            this.#root = node;
        } else if (lastCmp < 0) {
            parent.left = node;
        } else {
            parent.right = node;
        }

        this.#size++;
        this.#version++;
        this.#fixInsert(node);
        return this;
    }

    /**
     * Removes `key` from the map if present.
     *
     * Time complexity: O(log n).
     *
     * @param key - Key to delete.
     * @returns `true` if `key` existed and was removed, `false` otherwise.
     */
    delete(key: K): boolean {
        const target = this.#findNode(key);
        if (target === undefined) {
            return false;
        }
        this.#removeNode(target);
        return true;
    }

    #removeNode(target: RBNode<K, V>): void {
        let y = target;
        let yOriginalColor = y.color;
        let x: RBNode<K, V> | undefined;
        let xParent: RBNode<K, V> | undefined;

        if (target.left === undefined) {
            x = target.right;
            xParent = target.parent;
            this.#transplant(target, target.right);
        } else if (target.right === undefined) {
            x = target.left;
            xParent = target.parent;
            this.#transplant(target, target.left);
        } else {
            y = this.#minNode(target.right);
            yOriginalColor = y.color;
            x = y.right;
            if (y.parent === target) {
                xParent = y;
            } else {
                xParent = y.parent;
                this.#transplant(y, y.right);
                y.right = target.right;
                y.right.parent = y;
            }
            this.#transplant(target, y);
            y.left = target.left;
            y.left.parent = y;
            y.color = target.color;
        }

        target.left = undefined;
        target.right = undefined;
        target.parent = undefined;

        this.#size--;
        this.#version++;

        if (yOriginalColor === BLACK) {
            this.#fixDelete(x, xParent);
        }
    }

    /**
     * Returns the `[key, value]` entry with the smallest key, or `undefined` if empty.
     *
     * Time complexity: O(log n).
     */
    min(): [K, V] | undefined {
        if (this.#root === undefined) {
            return undefined;
        }
        const node = this.#minNode(this.#root);
        return [node.key, node.value];
    }

    /**
     * Returns the `[key, value]` entry with the largest key, or `undefined` if empty.
     *
     * Time complexity: O(log n).
     */
    max(): [K, V] | undefined {
        if (this.#root === undefined) {
            return undefined;
        }
        const node = this.#maxNode(this.#root);
        return [node.key, node.value];
    }

    /**
     * Removes and returns the entry with the smallest key, or `undefined` if empty.
     *
     * Time complexity: O(log n).
     *
     * @returns The removed `[key, value]` entry.
     */
    popMin(): [K, V] | undefined {
        if (this.#root === undefined) {
            return undefined;
        }
        const node = this.#minNode(this.#root);
        this.#removeNode(node);
        return [node.key, node.value];
    }

    /**
     * Removes and returns the entry with the largest key, or `undefined` if empty.
     *
     * Time complexity: O(log n).
     *
     * @returns The removed `[key, value]` entry.
     */
    popMax(): [K, V] | undefined {
        if (this.#root === undefined) {
            return undefined;
        }
        const node = this.#maxNode(this.#root);
        this.#removeNode(node);
        return [node.key, node.value];
    }

    /**
     * Returns the `[key, value]` entry with the greatest key `<= key`,
     * or `undefined` if all keys are greater than `key` (or the map is empty).
     *
     * Time complexity: O(log n).
     *
     * @param key - Upper bound key.
     */
    floor(key: K): [K, V] | undefined {
        let current = this.#root;
        let best: RBNode<K, V> | undefined = undefined;
        while (current !== undefined) {
            const cmp = this.#compare(key, current.key);
            if (cmp === 0) {
                return [current.key, current.value];
            }
            if (cmp > 0) {
                best = current;
                current = current.right;
            } else {
                current = current.left;
            }
        }
        return best === undefined ? undefined : [best.key, best.value];
    }

    /**
     * Returns the `[key, value]` entry with the smallest key `>= key`,
     * or `undefined` if all keys are less than `key` (or the map is empty).
     *
     * Time complexity: O(log n).
     *
     * @param key - Lower bound key.
     */
    ceil(key: K): [K, V] | undefined {
        const node = this.#lowerBoundNode(key);
        return node === undefined ? undefined : [node.key, node.value];
    }

    /**
     * Returns the entry with the greatest key strictly `< key`, or `undefined`
     * if there is none. The strict form of {@link TreeMap.floor}.
     *
     * Time complexity: O(log n).
     *
     * @param key - Exclusive upper bound key.
     * @returns The preceding `[key, value]` entry.
     */
    lower(key: K): [K, V] | undefined {
        let current = this.#root;
        let best: RBNode<K, V> | undefined = undefined;
        while (current !== undefined) {
            if (this.#compare(key, current.key) > 0) {
                best = current;
                current = current.right;
            } else {
                current = current.left;
            }
        }
        return best === undefined ? undefined : [best.key, best.value];
    }

    /**
     * Returns the entry with the smallest key strictly `> key`, or `undefined`
     * if there is none. The strict form of {@link TreeMap.ceil}.
     *
     * Time complexity: O(log n).
     *
     * @param key - Exclusive lower bound key.
     * @returns The following `[key, value]` entry.
     */
    higher(key: K): [K, V] | undefined {
        let current = this.#root;
        let best: RBNode<K, V> | undefined = undefined;
        while (current !== undefined) {
            if (this.#compare(key, current.key) < 0) {
                best = current;
                current = current.left;
            } else {
                current = current.right;
            }
        }
        return best === undefined ? undefined : [best.key, best.value];
    }

    /**
     * Iterates over all `[key, value]` entries with `low <= key <= high` in
     * ascending key order.
     *
     * Time complexity: O(log n + k) where k is the number of yielded entries.
     *
     * @param low - Inclusive lower bound key.
     * @param high - Inclusive upper bound key.
     * @throws {Error} If the map is structurally modified during iteration.
     */
    range(low: K, high: K): IterableIterator<[K, V]> {
        return this.#iterateRange(low, high, this.#version);
    }

    /**
     * Removes all entries from the map.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0) {
            this.#root = undefined;
            this.#size = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Iterates over all keys in ascending order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the map is structurally modified during iteration.
     */
    keys(): IterableIterator<K> {
        return this.#iterateKeys(this.#version);
    }

    /**
     * Iterates over all values in ascending key order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the map is structurally modified during iteration.
     */
    values(): IterableIterator<V> {
        return this.#iterateValues(this.#version);
    }

    /**
     * Iterates over all `[key, value]` entries in ascending key order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the map is structurally modified during iteration.
     */
    entries(): IterableIterator<[K, V]> {
        return this.#iterateEntries(this.#version);
    }

    /**
     * Returns a shallow array copy of all `[key, value]` entries in ascending key order.
     *
     * Time complexity: O(n).
     *
     * @returns Sorted array of `[key, value]` tuples.
     */
    toArray(): [K, V][] {
        return Array.from(this.entries());
    }

    /**
     * Iterates over all `[key, value]` entries in ascending key order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the map is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return this.entries();
    }

    *#iterateRange(
        low: K,
        high: K,
        expectedVersion: number
    ): IterableIterator<[K, V]> {
        if (this.#version !== expectedVersion) {
            throw new Error("TreeMap was modified during iteration");
        }
        if (this.#compare(low, high) > 0 || this.#root === undefined) {
            return;
        }
        let current = this.#lowerBoundNode(low);
        while (current !== undefined && this.#compare(current.key, high) <= 0) {
            yield [current.key, current.value];
            if (this.#version !== expectedVersion) {
                throw new Error("TreeMap was modified during iteration");
            }
            current = this.#successor(current);
        }
    }

    *#iterateEntries(expectedVersion: number): IterableIterator<[K, V]> {
        if (this.#version !== expectedVersion) {
            throw new Error("TreeMap was modified during iteration");
        }
        let current =
            this.#root === undefined ? undefined : this.#minNode(this.#root);
        while (current !== undefined) {
            yield [current.key, current.value];
            if (this.#version !== expectedVersion) {
                throw new Error("TreeMap was modified during iteration");
            }
            current = this.#successor(current);
        }
    }

    *#iterateKeys(expectedVersion: number): IterableIterator<K> {
        if (this.#version !== expectedVersion) {
            throw new Error("TreeMap was modified during iteration");
        }
        let current =
            this.#root === undefined ? undefined : this.#minNode(this.#root);
        while (current !== undefined) {
            yield current.key;
            if (this.#version !== expectedVersion) {
                throw new Error("TreeMap was modified during iteration");
            }
            current = this.#successor(current);
        }
    }

    *#iterateValues(expectedVersion: number): IterableIterator<V> {
        if (this.#version !== expectedVersion) {
            throw new Error("TreeMap was modified during iteration");
        }
        let current =
            this.#root === undefined ? undefined : this.#minNode(this.#root);
        while (current !== undefined) {
            yield current.value;
            if (this.#version !== expectedVersion) {
                throw new Error("TreeMap was modified during iteration");
            }
            current = this.#successor(current);
        }
    }

    #findNode(key: K): RBNode<K, V> | undefined {
        let current = this.#root;
        while (current !== undefined) {
            const cmp = this.#compare(key, current.key);
            if (cmp === 0) {
                return current;
            }
            current = cmp < 0 ? current.left : current.right;
        }
        return undefined;
    }

    #lowerBoundNode(key: K): RBNode<K, V> | undefined {
        let current = this.#root;
        let best: RBNode<K, V> | undefined = undefined;
        while (current !== undefined) {
            const cmp = this.#compare(key, current.key);
            if (cmp === 0) {
                return current;
            }
            if (cmp < 0) {
                best = current;
                current = current.left;
            } else {
                current = current.right;
            }
        }
        return best;
    }

    #minNode(node: RBNode<K, V>): RBNode<K, V> {
        let current = node;
        while (current.left !== undefined) {
            current = current.left;
        }
        return current;
    }

    #maxNode(node: RBNode<K, V>): RBNode<K, V> {
        let current = node;
        while (current.right !== undefined) {
            current = current.right;
        }
        return current;
    }

    #successor(node: RBNode<K, V>): RBNode<K, V> | undefined {
        if (node.right !== undefined) {
            return this.#minNode(node.right);
        }
        let current: RBNode<K, V> | undefined = node;
        let parent = current.parent;
        while (parent !== undefined && current === parent.right) {
            current = parent;
            parent = parent.parent;
        }
        return parent;
    }

    #rotateLeft(x: RBNode<K, V>): void {
        const y = x.right as RBNode<K, V>;
        x.right = y.left;
        if (y.left !== undefined) {
            y.left.parent = x;
        }
        y.parent = x.parent;
        if (x.parent === undefined) {
            this.#root = y;
        } else if (x === x.parent.left) {
            x.parent.left = y;
        } else {
            x.parent.right = y;
        }
        y.left = x;
        x.parent = y;
    }

    #rotateRight(y: RBNode<K, V>): void {
        const x = y.left as RBNode<K, V>;
        y.left = x.right;
        if (x.right !== undefined) {
            x.right.parent = y;
        }
        x.parent = y.parent;
        if (y.parent === undefined) {
            this.#root = x;
        } else if (y === y.parent.right) {
            y.parent.right = x;
        } else {
            y.parent.left = x;
        }
        x.right = y;
        y.parent = x;
    }

    #transplant(u: RBNode<K, V>, v: RBNode<K, V> | undefined): void {
        if (u.parent === undefined) {
            this.#root = v;
        } else if (u === u.parent.left) {
            u.parent.left = v;
        } else {
            u.parent.right = v;
        }
        if (v !== undefined) {
            v.parent = u.parent;
        }
    }

    #fixInsert(node: RBNode<K, V>): void {
        let z = node;
        while (z.parent !== undefined && z.parent.color === RED) {
            const parent = z.parent;
            const grand = parent.parent as RBNode<K, V>;
            if (parent === grand.left) {
                const uncle = grand.right;
                if (isRed(uncle)) {
                    parent.color = BLACK;
                    (uncle as RBNode<K, V>).color = BLACK;
                    grand.color = RED;
                    z = grand;
                } else {
                    if (z === parent.right) {
                        z = parent;
                        this.#rotateLeft(z);
                    }
                    const nextParent = z.parent as RBNode<K, V>;
                    const nextGrand = nextParent.parent as RBNode<K, V>;
                    nextParent.color = BLACK;
                    nextGrand.color = RED;
                    this.#rotateRight(nextGrand);
                }
            } else {
                const uncle = grand.left;
                if (isRed(uncle)) {
                    parent.color = BLACK;
                    (uncle as RBNode<K, V>).color = BLACK;
                    grand.color = RED;
                    z = grand;
                } else {
                    if (z === parent.left) {
                        z = parent;
                        this.#rotateRight(z);
                    }
                    const nextParent = z.parent as RBNode<K, V>;
                    const nextGrand = nextParent.parent as RBNode<K, V>;
                    nextParent.color = BLACK;
                    nextGrand.color = RED;
                    this.#rotateLeft(nextGrand);
                }
            }
        }
        if (this.#root !== undefined) {
            this.#root.color = BLACK;
        }
    }

    #fixDelete(
        startNode: RBNode<K, V> | undefined,
        startParent: RBNode<K, V> | undefined
    ): void {
        let x = startNode;
        let parent = startParent;

        while (x !== this.#root && !isRed(x)) {
            if (parent === undefined) {
                break;
            }
            if (x === parent.left) {
                let sibling = parent.right as RBNode<K, V>;
                if (sibling.color === RED) {
                    sibling.color = BLACK;
                    parent.color = RED;
                    this.#rotateLeft(parent);
                    sibling = parent.right as RBNode<K, V>;
                }
                if (!isRed(sibling.left) && !isRed(sibling.right)) {
                    sibling.color = RED;
                    x = parent;
                    parent = x.parent;
                } else {
                    if (!isRed(sibling.right)) {
                        if (sibling.left !== undefined) {
                            sibling.left.color = BLACK;
                        }
                        sibling.color = RED;
                        this.#rotateRight(sibling);
                        sibling = parent.right as RBNode<K, V>;
                    }
                    sibling.color = parent.color;
                    parent.color = BLACK;
                    if (sibling.right !== undefined) {
                        sibling.right.color = BLACK;
                    }
                    this.#rotateLeft(parent);
                    x = this.#root;
                    parent = undefined;
                }
            } else {
                let sibling = parent.left as RBNode<K, V>;
                if (sibling.color === RED) {
                    sibling.color = BLACK;
                    parent.color = RED;
                    this.#rotateRight(parent);
                    sibling = parent.left as RBNode<K, V>;
                }
                if (!isRed(sibling.right) && !isRed(sibling.left)) {
                    sibling.color = RED;
                    x = parent;
                    parent = x.parent;
                } else {
                    if (!isRed(sibling.left)) {
                        if (sibling.right !== undefined) {
                            sibling.right.color = BLACK;
                        }
                        sibling.color = RED;
                        this.#rotateLeft(sibling);
                        sibling = parent.left as RBNode<K, V>;
                    }
                    sibling.color = parent.color;
                    parent.color = BLACK;
                    if (sibling.left !== undefined) {
                        sibling.left.color = BLACK;
                    }
                    this.#rotateRight(parent);
                    x = this.#root;
                    parent = undefined;
                }
            }
        }

        if (x !== undefined) {
            x.color = BLACK;
        }
    }
}
