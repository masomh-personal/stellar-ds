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
    /** Creates an empty list in O(1).
     * @param compare - Pure ordering function.
     * @param random - Independent uniform draws in [0,1), defaults to Math.random.
     * @throws {TypeError} If either argument is not a function.
     */
    constructor(compare: Comparator<T>, random: () => number = Math.random) {
        assertComparator(compare, "SkipList");
        if (typeof random !== "function")
            throw new TypeError(
                `SkipList random must be a function, received ${typeof random}`
            );
        this.#compare = compare;
        this.#random = random;
    }
    /** Populates a list in expected O(n log n).
     * @param items - Values to insert.
     * @param compare - Ordering function.
     * @returns A sorted list of unique values.
     * @throws {TypeError} For a non-function comparator.
     */
    static from<T>(items: Iterable<T>, compare: Comparator<T>): SkipList<T> {
        const list = new SkipList(compare);
        for (const item of items) list.add(item);
        return list;
    }
    /** Distinct item count in O(1). */
    get size(): number {
        return this.#size;
    }
    /** Whether empty, in O(1). */
    get isEmpty(): boolean {
        return !this.#size;
    }
    #seek(value: T, path?: Links<T>[]): Tower<T> | undefined {
        let current = this.#head;
        for (let i = current.next.length - 1; i >= 0; i--) {
            let next = current.next[i];
            while (next && this.#compare(next.value, value) < 0) {
                current = next;
                next = current.next[i];
            }
            if (path) path[i] = current;
        }
        return current.next[0];
    }
    /** Searches in expected O(log n).
     * @param value - Search target.
     * @returns Whether an equivalent item exists.
     */
    has(value: T): boolean {
        const node = this.#seek(value);
        return !!node && this.#compare(node.value, value) === 0;
    }
    /** Inserts a new item in expected O(log n).
     * @param value - Item to insert.
     * @returns This list.
     */
    add(value: T): this {
        const path: Links<T>[] = [];
        const existing = this.#seek(value, path);
        if (existing && this.#compare(existing.value, value) === 0) return this;
        const node: Tower<T> = { value, next: [] };
        // 32 levels suffice for a JavaScript array-sized working set.
        let height = 1;
        while (height < 32 && this.#random() < 0.5) height++;
        for (let i = 0; i < height; i++) {
            const prev = path[i] ?? this.#head;
            node.next.push(prev.next[i]);
            prev.next[i] = node;
        }
        this.#size++;
        this.#version++;
        return this;
    }
    /** Removes a value in expected O(log n).
     * @param value - Item to remove.
     * @returns Whether the value existed.
     */
    delete(value: T): boolean {
        const path: Links<T>[] = [];
        const node = this.#seek(value, path);
        if (!node || this.#compare(node.value, value) !== 0) return false;
        for (let i = 0; i < node.next.length; i++)
            path[i]!.next[i] = node.next[i];
        while (this.#head.next.length > 1 && !this.#head.next.at(-1))
            this.#head.next.pop();
        this.#size--;
        this.#version++;
        return true;
    }
    /** Iterates an inclusive interval in expected O(log n + k).
     * @param low - First allowed value.
     * @param high - Last allowed value.
     * @returns Matching items in order.
     * @throws {Error} On structural changes.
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
    /** Drops all levels in O(1).
     * @returns This list.
     */
    clear(): this {
        if (this.size) {
            this.#size = 0;
            this.#head.next = [undefined];
            this.#version++;
        }
        return this;
    }
    /** Copies all elements in O(n).
     * @returns A sorted array.
     */
    toArray(): T[] {
        return Array.from(this);
    }
    /** Iterates all values in O(n).
     * @returns A sorted iterator.
     * @throws {Error} On structural changes.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return checkedIterator(
            "SkipList",
            () => this.#version,
            this.#walk(this.#head.next[0])
        );
    }
}
