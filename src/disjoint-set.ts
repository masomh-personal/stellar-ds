import { normalizeKey } from "./internal/keys.js";

/**
 * Disjoint-set (Union-Find) data structure with iterative path compression
 * and union by size.
 *
 * Tracks a partition of distinct elements into disjoint sets, supporting
 * near-constant O(α(n)) amortized `find`, `union`, `connected`, and
 * `componentSize` queries.
 *
 * @typeParam T - Type of elements tracked in the disjoint set.
 *
 * @example
 * ```ts
 * import { DisjointSet } from "stellar-ds/disjoint-set";
 *
 * const ds = DisjointSet.from(["a", "b", "c", "d"]);
 * ds.union("a", "b");
 * ds.union("b", "c");
 * ds.connected("a", "c"); // true
 * ds.componentCount; // 2
 * ```
 */
export class DisjointSet<T> {
    readonly #indices: Map<T, number>;
    #items: T[];
    #parent: number[];
    #componentSize: number[];
    #components = 0;
    #version = 0;

    /**
     * Creates a new `DisjointSet`, optionally pre-populated with singleton sets
     * from `initialItems`.
     *
     * Time complexity: O(n) where n is the number of initial items.
     *
     * @param initialItems - Optional iterable of initial elements.
     */
    constructor(initialItems?: Iterable<T>) {
        this.#indices = new Map<T, number>();
        this.#items = [];
        this.#parent = [];
        this.#componentSize = [];
        if (initialItems !== undefined) {
            for (const item of initialItems) {
                this.#ensureId(item);
            }
        }
    }

    /**
     * Creates a `DisjointSet` containing each unique element of `items` as its
     * own singleton component.
     *
     * Time complexity: O(n).
     *
     * @typeParam T - Element type.
     * @param items - Iterable of initial elements.
     * @returns A new `DisjointSet`.
     */
    static from<T>(items: Iterable<T>): DisjointSet<T> {
        return new DisjointSet<T>(items);
    }

    /**
     * Total number of distinct elements in the disjoint set.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#items.length;
    }

    /**
     * Whether the disjoint set contains no elements.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#items.length === 0;
    }

    /**
     * Number of disjoint components currently tracked.
     *
     * Time complexity: O(1).
     */
    get componentCount(): number {
        return this.#components;
    }

    /**
     * Adds `value` as a new singleton component if it is not already present.
     *
     * Time complexity: O(1) amortized.
     *
     * @param value - Element to add.
     * @returns `this` for method chaining.
     */
    add(value: T): this {
        this.#ensureId(value);
        return this;
    }

    /**
     * Returns whether `value` is present in the disjoint set.
     *
     * Time complexity: O(1).
     *
     * @param value - Element to check.
     * @returns `true` if present, `false` otherwise.
     */
    has(value: T): boolean {
        return this.#indices.has(value);
    }

    /**
     * Returns the canonical representative element of `value`'s component,
     * or `undefined` if `value` is not present.
     *
     * Time complexity: O(α(n)) amortized.
     *
     * @param value - Element whose component representative to find.
     * @returns Representative element, or `undefined` if `value` is absent.
     */
    find(value: T): T | undefined {
        const id = this.#indices.get(value);
        if (id === undefined) {
            return undefined;
        }
        const rootId = this.#findRoot(id);
        return this.#items[rootId] as T;
    }

    /**
     * Merges the components containing `a` and `b`.
     *
     * If either `a` or `b` is not yet present, it is added automatically before
     * merging. Merging two already-present elements does not change membership
     * or iteration order and does not invalidate active iterators.
     *
     * Time complexity: O(α(n)) amortized.
     *
     * @param a - First element.
     * @param b - Second element.
     * @returns `true` if two distinct components were merged, `false` if `a` and `b` were already connected.
     */
    union(a: T, b: T): boolean {
        const idA = this.#ensureId(a);
        const idB = this.#ensureId(b);
        const rootA = this.#findRoot(idA);
        const rootB = this.#findRoot(idB);
        if (rootA === rootB) {
            return false;
        }

        const sizeA = this.#componentSize[rootA] as number;
        const sizeB = this.#componentSize[rootB] as number;
        if (sizeA < sizeB) {
            this.#parent[rootA] = rootB;
            this.#componentSize[rootB] = sizeA + sizeB;
        } else {
            this.#parent[rootB] = rootA;
            this.#componentSize[rootA] = sizeA + sizeB;
        }

        this.#components--;
        return true;
    }

    /**
     * Returns whether `a` and `b` are both present and belong to the same
     * component.
     *
     * Time complexity: O(α(n)) amortized.
     *
     * @param a - First element.
     * @param b - Second element.
     * @returns `true` if both elements exist and share a component, `false` otherwise.
     */
    connected(a: T, b: T): boolean {
        const idA = this.#indices.get(a);
        const idB = this.#indices.get(b);
        if (idA === undefined || idB === undefined) {
            return false;
        }
        return this.#findRoot(idA) === this.#findRoot(idB);
    }

    /**
     * Returns the number of elements in `value`'s component, or `0` if `value`
     * is not present.
     *
     * Time complexity: O(α(n)) amortized.
     *
     * @param value - Element to query.
     * @returns Component size, or `0` if `value` is absent.
     */
    componentSize(value: T): number {
        const id = this.#indices.get(value);
        if (id === undefined) {
            return 0;
        }
        const rootId = this.#findRoot(id);
        return this.#componentSize[rootId] as number;
    }

    /**
     * Returns all disjoint components as arrays of their member elements.
     *
     * Time complexity: O(n α(n)).
     *
     * @returns Array of component arrays in insertion order.
     */
    components(): T[][] {
        const groups = new Map<number, T[]>();
        const len = this.#items.length;
        for (let i = 0; i < len; i++) {
            const rootId = this.#findRoot(i);
            let group = groups.get(rootId);
            if (group === undefined) {
                group = [];
                groups.set(rootId, group);
            }
            group.push(this.#items[i] as T);
        }
        return Array.from(groups.values());
    }

    /**
     * Removes all elements and components from the disjoint set.
     *
     * Time complexity: O(n) or better, depending on Map.clear().
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#items.length > 0) {
            this.#indices.clear();
            this.#items = [];
            this.#parent = [];
            this.#componentSize = [];
            this.#components = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns a shallow array copy of all elements in insertion order.
     *
     * Time complexity: O(n).
     *
     * @returns Array of all tracked elements.
     */
    toArray(): T[] {
        return this.#items.slice();
    }

    /**
     * Iterates over all tracked elements in insertion order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If elements are added or cleared during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return this.#iterate(this.#version);
    }

    *#iterate(expectedVersion: number): IterableIterator<T> {
        if (this.#version !== expectedVersion) {
            throw new Error("DisjointSet was modified during iteration");
        }
        const len = this.#items.length;
        for (let i = 0; i < len; i++) {
            yield this.#items[i] as T;
            if (this.#version !== expectedVersion) {
                throw new Error("DisjointSet was modified during iteration");
            }
        }
    }

    #ensureId(value: T): number {
        const existing = this.#indices.get(value);
        if (existing !== undefined) {
            return existing;
        }
        const id = this.#items.length;
        this.#indices.set(value, id);
        this.#items.push(normalizeKey(value));
        this.#parent.push(id);
        this.#componentSize.push(1);
        this.#components++;
        this.#version++;
        return id;
    }

    #findRoot(id: number): number {
        let root = id;
        while ((this.#parent[root] as number) !== root) {
            root = this.#parent[root] as number;
        }
        // Full iterative path compression avoids recursion depth limits.
        let current = id;
        while (current !== root) {
            const next = this.#parent[current] as number;
            this.#parent[current] = root;
            current = next;
        }
        return root;
    }
}
