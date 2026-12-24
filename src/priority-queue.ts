import {
    defaultCompare,
    reverseCompare,
    type Comparable,
    type Comparator,
} from "./compare.js";
import { BinaryHeap } from "./heap.js";
import { checkedIterator } from "./internal/iteration.js";
import { assertComparator } from "./internal/validation.js";

interface Entry<T> {
    readonly value: T;
    readonly order: number;
}

/** Whether a factory's first argument holds values rather than a comparator. */
function isItemsArgument<T>(
    source: Comparator<T> | Iterable<T> | undefined,
    initialItems: unknown
): source is Iterable<T> | undefined {
    if (initialItems !== undefined) {
        return false;
    }
    const iterable = source as Partial<Iterable<T>> | null | undefined;
    return (
        source === undefined ||
        typeof iterable?.[Symbol.iterator] === "function"
    );
}

/**
 * Stable priority queue composed over {@link BinaryHeap}. Values with equal
 * priority leave in the order they were added (first in, first out). Uses O(n)
 * space.
 *
 * Use `BinaryHeap` instead when tie order does not matter.
 *
 * @typeParam T - Type of queued values.
 *
 * @example
 * ```ts
 * import { PriorityQueue } from "stellar-ds/priority-queue";
 *
 * const jobs = new PriorityQueue<{ id: string; rank: number }>(
 *     (a, b) => a.rank - b.rank
 * );
 * jobs.enqueue({ id: "a", rank: 2 }).enqueue({ id: "b", rank: 1 });
 * jobs.enqueue({ id: "c", rank: 1 });
 * jobs.dequeue()?.id; // "b"
 * jobs.dequeue()?.id; // "c"
 * ```
 */
export class PriorityQueue<T> {
    readonly #heap: BinaryHeap<Entry<T>>;
    #nextOrder = 0;
    #version = 0;

    /**
     * Creates a queue ordered by `compare`, where `compare(a, b) < 0` means `a`
     * leaves first.
     *
     * Time complexity: O(n) for `initialItems`, O(1) otherwise.
     *
     * @param compare - Comparator defining priority.
     * @param initialItems - Optional values, queued in iteration order.
     * @throws {TypeError} If `compare` is not a function.
     */
    constructor(compare: Comparator<T>, initialItems?: Iterable<T>) {
        assertComparator(compare, "PriorityQueue");
        const entries: Entry<T>[] = [];
        for (const value of initialItems ?? []) {
            entries.push({ value, order: this.#nextOrder++ });
        }
        this.#heap = new BinaryHeap<Entry<T>>(
            (a, b) => compare(a.value, b.value) || a.order - b.order,
            entries
        );
    }

    /**
     * Creates a queue where the smallest value leaves first. Defaults to
     * {@link defaultCompare}.
     *
     * Time complexity: O(n) when initialized from an iterable, O(1) otherwise.
     */
    static min(initialItems?: Iterable<number>): PriorityQueue<number>;
    static min(initialItems: Iterable<string>): PriorityQueue<string>;
    static min(initialItems: Iterable<bigint>): PriorityQueue<bigint>;
    static min<T extends Comparable = number>(
        initialItems?: Iterable<T>
    ): PriorityQueue<T>;
    static min<T>(
        compare: Comparator<T>,
        initialItems?: Iterable<T>
    ): PriorityQueue<T>;
    static min<T>(
        compareOrItems?: Comparator<T> | Iterable<T>,
        initialItems?: Iterable<T>
    ): PriorityQueue<T> {
        if (isItemsArgument(compareOrItems, initialItems)) {
            return new PriorityQueue<T>(
                defaultCompare as unknown as Comparator<T>,
                compareOrItems
            );
        }
        assertComparator(compareOrItems, "PriorityQueue");
        return new PriorityQueue<T>(compareOrItems, initialItems);
    }

    /**
     * Creates a queue where the largest value leaves first. Equal values still
     * leave first in, first out.
     *
     * Time complexity: O(n) when initialized from an iterable, O(1) otherwise.
     */
    static max(initialItems?: Iterable<number>): PriorityQueue<number>;
    static max(initialItems: Iterable<string>): PriorityQueue<string>;
    static max(initialItems: Iterable<bigint>): PriorityQueue<bigint>;
    static max<T extends Comparable = number>(
        initialItems?: Iterable<T>
    ): PriorityQueue<T>;
    static max<T>(
        compare: Comparator<T>,
        initialItems?: Iterable<T>
    ): PriorityQueue<T>;
    static max<T>(
        compareOrItems?: Comparator<T> | Iterable<T>,
        initialItems?: Iterable<T>
    ): PriorityQueue<T> {
        if (isItemsArgument(compareOrItems, initialItems)) {
            return new PriorityQueue<T>(
                reverseCompare(defaultCompare) as unknown as Comparator<T>,
                compareOrItems
            );
        }
        assertComparator(compareOrItems, "PriorityQueue");
        return new PriorityQueue<T>(
            reverseCompare(compareOrItems),
            initialItems
        );
    }

    /**
     * Creates a queue from an iterable.
     *
     * Time complexity: O(n).
     *
     * @typeParam T - Element type.
     * @param items - Initial values.
     * @param compare - Comparator defining priority.
     * @returns A new `PriorityQueue`.
     * @throws {TypeError} If `compare` is not a function.
     */
    static from<T>(
        items: Iterable<T>,
        compare: Comparator<T>
    ): PriorityQueue<T> {
        return new PriorityQueue<T>(compare, items);
    }

    /**
     * Number of queued values.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#heap.size;
    }

    /**
     * Whether the queue has no values.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#heap.isEmpty;
    }

    /**
     * Adds a value.
     *
     * Time complexity: O(log n).
     *
     * @param value - Value to queue.
     * @returns `this` for method chaining.
     */
    enqueue(value: T): this {
        this.#heap.push({ value, order: this.#nextOrder++ });
        this.#version++;
        return this;
    }

    /**
     * Removes and returns the value with the highest priority.
     *
     * Time complexity: O(log n).
     *
     * @returns The removed value, or `undefined` when empty.
     */
    dequeue(): T | undefined {
        if (this.#heap.isEmpty) {
            return undefined;
        }
        this.#version++;
        return this.#heap.pop()?.value;
    }

    /**
     * Returns the value with the highest priority without removing it.
     *
     * Time complexity: O(1).
     *
     * @returns The next value, or `undefined` when empty.
     */
    peek(): T | undefined {
        return this.#heap.peek()?.value;
    }

    /**
     * Removes all values.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (!this.#heap.isEmpty) {
            this.#heap.clear();
            this.#nextOrder = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns all values in dequeue order without consuming the queue.
     *
     * Time complexity: O(n log n).
     *
     * @returns A fresh array of values.
     */
    toArray(): T[] {
        return this.#heap.toSortedArray().map((entry) => entry.value);
    }

    /**
     * Iterates over values in dequeue order without consuming the queue.
     *
     * Time complexity: O(n log n), with an O(n) sorted snapshot.
     *
     * @throws {Error} If the queue is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return checkedIterator(
            "PriorityQueue",
            () => this.#version,
            this.#sorted()
        );
    }

    *#sorted(): IterableIterator<T> {
        yield* this.toArray();
    }
}
