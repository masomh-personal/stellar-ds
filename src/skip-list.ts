import type { Comparator } from "./compare.js";
import { assertComparator } from "./internal/validation.js";
import { checkedIterator } from "./internal/iteration.js";

interface Links<T> {
    next: (Tower<T> | undefined)[];
}

interface Tower<T> extends Links<T> {
    value: T;
}

/**
 * Sorted unique values linked at geometrically distributed heights.
 * Expected O(n) storage and O(log n) point operations, worst-case O(n) time.
 * @example
 * ```ts
 * import { SkipList } from "stellar-ds/skip-list";
 * const list = SkipList.from([4,1,1,2],(a,b)=>a-b);
 * [...list.range(1,2)]; // [1,2]
 * ```
 */
export class SkipList<T> {
    readonly #head: Links<T> = { next: [undefined] };
    readonly #compare: Comparator<T>;
    readonly #random: () => number;
    #size = 0;
    #version = 0;

    /**
     * Creates an empty list ordered by `compare`.
     *
     * Time complexity: O(1).
     *
     * @param compare - Pure ordering function.
     * @param random - Independent uniform draws in [0,1), defaults to Math.random.
     * @throws {TypeError} If either argument is not a function.
     */
    constructor(compare: Comparator<T>, random: () => number = Math.random) {
        assertComparator(compare, "SkipList");
        if (typeof random !== "function") {
            throw new TypeError(
                `SkipList random must be a function, received ${typeof random}`
            );
        }
        this.#compare = compare;
        this.#random = random;
    }

    /**
     * Creates a list of the unique values in `items`.
     *
     * Time complexity: expected O(n log n).
     *
     * @param items - Values to insert.
     * @param compare - Ordering function.
     * @returns A sorted list.
     * @throws {TypeError} If `compare` is not a function.
     */
    static from<T>(items: Iterable<T>, compare: Comparator<T>): SkipList<T> {
        const list = new SkipList(compare);
        for (const item of items) {
            list.add(item);
        }
        return list;
    }

    /**
     * Number of distinct values.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether the list has no values.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return !this.#size;
    }

    #seek(value: T, path?: Links<T>[]): Tower<T> | undefined {
        let current = this.#head;
        for (let level = current.next.length - 1; level >= 0; level--) {
            let next = current.next[level];
            while (next && this.#compare(next.value, value) < 0) {
                current = next;
                next = current.next[level];
            }
            if (path) {
                path[level] = current;
            }
        }
        return current.next[0];
    }

    /**
     * Returns whether an equivalent value exists.
     *
     * Time complexity: expected O(log n).
     *
     * @param value - Search target.
     * @returns `true` if present, `false` otherwise.
     */
    has(value: T): boolean {
        const node = this.#seek(value);
        return !!node && this.#compare(node.value, value) === 0;
    }

    /**
     * Inserts `value` unless an equivalent one exists.
     *
     * Time complexity: expected O(log n).
     *
     * @param value - Value to insert.
     * @returns `this` for method chaining.
     */
    add(value: T): this {
        const path: Links<T>[] = [];
        const existing = this.#seek(value, path);
        if (existing && this.#compare(existing.value, value) === 0) {
            return this;
        }
        const node: Tower<T> = { value, next: [] };
        // 32 levels suffice for a JavaScript array-sized working set.
        let height = 1;
        while (height < 32 && this.#random() < 0.5) {
            height++;
        }
        for (let level = 0; level < height; level++) {
            const prev = path[level] ?? this.#head;
            node.next.push(prev.next[level]);
            prev.next[level] = node;
        }
        this.#size++;
        this.#version++;
        return this;
    }

    /**
     * Removes the value equivalent to `value`.
     *
     * Time complexity: expected O(log n).
     *
     * @param value - Value to remove.
     * @returns Whether the value existed.
     */
    delete(value: T): boolean {
        const path: Links<T>[] = [];
        const node = this.#seek(value, path);
        if (!node || this.#compare(node.value, value) !== 0) {
            return false;
        }
        for (let level = 0; level < node.next.length; level++) {
            (path[level] as Links<T>).next[level] = node.next[level];
        }
        while (this.#head.next.length > 1 && !this.#head.next.at(-1)) {
            this.#head.next.pop();
        }
        this.#size--;
        this.#version++;
        return true;
    }

    /**
     * Iterates over the inclusive interval `[low, high]`.
     *
     * Time complexity: expected O(log n + k).
     *
     * @param low - First allowed value.
     * @param high - Last allowed value.
     * @returns Matching values in order.
     * @throws {Error} If the list is structurally modified during iteration.
     */
    range(low: T, high: T): IterableIterator<T> {
        return checkedIterator(
            "SkipList",
            () => this.#version,
            this.#walk(this.#seek(low), [high])
        );
    }

    *#walk(node: Tower<T> | undefined, end?: [T]): IterableIterator<T> {
        while (node && (!end || this.#compare(node.value, end[0]) <= 0)) {
            yield node.value;
            node = node.next[0];
        }
    }

    /**
     * Removes all values.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.size) {
            this.#size = 0;
            this.#head.next = [undefined];
            this.#version++;
        }
        return this;
    }

    /**
     * Returns all values in sorted order.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh sorted array.
     */
    toArray(): T[] {
        return Array.from(this);
    }

    /**
     * Iterates over all values in sorted order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the list is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return checkedIterator(
            "SkipList",
            () => this.#version,
            this.#walk(this.#head.next[0])
        );
    }
}
