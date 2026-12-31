import { Deque } from "./deque.js";
import { resolveInitialCapacity } from "./internal/validation.js";

/**
 * First-In, First-Out (FIFO) queue composed over {@link Deque}.
 *
 * Exposes a minimal queue surface (`enqueue`, `dequeue`, `peek`) while
 * delegating ring-buffer storage and resizing to `Deque<T>`.
 *
 * @typeParam T - Type of elements stored in the queue.
 *
 * @example
 * ```ts
 * import { Queue } from "stellar-ds/queue";
 *
 * const queue = Queue.from(["a", "b"]);
 * queue.enqueue("c");
 * queue.dequeue(); // "a"
 * queue.toArray(); // ["b", "c"]
 * ```
 */
export class Queue<T> {
    readonly #deque: Deque<T>;
    #version = 0;

    /**
     * Creates a new empty `Queue`.
     *
     * Time complexity: O(1) without a capacity, O(capacity) with one.
     *
     * @param initialCapacity - Optional capacity hint (rounded up to a power of 2, minimum 16). The queue never shrinks below it.
     * @throws {TypeError} If `initialCapacity` is defined and not a number.
     * @throws {RangeError} If `initialCapacity` is not a finite non-negative integer `<= 1073741824`.
     */
    constructor(initialCapacity?: number) {
        if (initialCapacity === undefined) {
            this.#deque = new Deque<T>();
        } else {
            const capacity = resolveInitialCapacity(initialCapacity, "Queue");
            this.#deque = new Deque<T>(capacity);
        }
    }

    /**
     * Creates a `Queue` populated in FIFO order from any iterable.
     *
     * Time complexity: O(n).
     *
     * @typeParam T - Element type.
     * @param items - Iterable of initial elements.
     * @returns A new `Queue` containing the elements in iteration order.
     */
    static from<T>(items: Iterable<T>): Queue<T> {
        const queue = new Queue<T>();
        for (const item of items) {
            queue.enqueue(item);
        }
        return queue;
    }

    /**
     * Number of elements currently in the queue.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#deque.size;
    }

    /**
     * Whether the queue contains no elements.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#deque.isEmpty;
    }

    /**
     * Appends a value to the back of the queue.
     *
     * Time complexity: O(1) amortized.
     *
     * @param value - Value to enqueue.
     * @returns `this` for method chaining.
     */
    enqueue(value: T): this {
        this.#deque.pushBack(value);
        this.#version++;
        return this;
    }

    /**
     * Removes and returns the front element, or `undefined` if empty.
     *
     * Time complexity: O(1) amortized.
     *
     * @returns The removed front element, or `undefined` when empty.
     */
    dequeue(): T | undefined {
        if (this.#deque.isEmpty) {
            return undefined;
        }
        this.#version++;
        return this.#deque.popFront();
    }

    /**
     * Returns the front element without removing it, or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The front element, or `undefined` when empty.
     */
    peek(): T | undefined {
        return this.#deque.peekFront();
    }

    /**
     * Removes all elements from the queue.
     *
     * Time complexity: O(1) without a capacity hint, O(initial capacity) with one.
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (!this.#deque.isEmpty) {
            this.#deque.clear();
            this.#version++;
        }
        return this;
    }

    /**
     * Returns a shallow array copy of all elements in FIFO order (front to back).
     *
     * Time complexity: O(n).
     *
     * @returns Array of elements from front to back.
     */
    toArray(): T[] {
        return this.#deque.toArray();
    }

    /**
     * Iterates over elements in FIFO order (front to back).
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the queue is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return this.#iterate(this.#version);
    }

    *#iterate(expectedVersion: number): IterableIterator<T> {
        if (this.#version !== expectedVersion) {
            throw new Error("Queue was modified during iteration");
        }
        const length = this.#deque.size;
        for (let index = 0; index < length; index++) {
            yield this.#deque.at(index) as T;
            if (this.#version !== expectedVersion) {
                throw new Error("Queue was modified during iteration");
            }
        }
    }
}
