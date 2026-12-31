import {
    nextPowerOfTwo,
    resolveInitialCapacity,
} from "./internal/validation.js";

/**
 * Double-ended queue backed by a power-of-2 circular ring buffer.
 *
 * Uses bitmask indexing (`index & (capacity - 1)`) for O(1) amortized push
 * and pop at both ends, clears removed slots to `undefined` for garbage
 * collection, and shrinks with hysteresis (`size <= capacity / 4`) to avoid
 * resize thrashing.
 *
 * V8 switches to much slower array storage above 2^25 (33,554,432) slots.
 *
 * @typeParam T - Type of elements stored in the deque.
 *
 * @example
 * ```ts
 * import { Deque } from "stellar-ds/deque";
 *
 * const deque = Deque.from([2, 3]);
 * deque.pushFront(1).pushBack(4);
 * deque.at(-1); // 4
 * deque.toArray(); // [1, 2, 3, 4]
 * ```
 */
export class Deque<T> {
    #buffer: (T | undefined)[];
    #head = 0;
    #size = 0;
    #version = 0;
    // The buffer never shrinks below the capacity it started with.
    readonly #minCapacity: number;

    /**
     * Creates a new empty `Deque`.
     *
     * Time complexity: O(1) without a capacity, O(capacity) with one.
     *
     * @param initialCapacity - Optional capacity hint (rounded up to a power of 2, minimum 16). The deque never shrinks below it.
     * @throws {TypeError} If `initialCapacity` is defined and not a number.
     * @throws {RangeError} If `initialCapacity` is not a finite non-negative integer `<= 1073741824`.
     */
    constructor(initialCapacity?: number) {
        const capacity = resolveInitialCapacity(initialCapacity, "Deque");
        this.#buffer = new Array<T | undefined>(capacity);
        this.#minCapacity = capacity;
    }

    /**
     * Creates a `Deque` populated front-to-back from any iterable.
     *
     * Time complexity: O(n).
     *
     * @typeParam T - Element type.
     * @param items - Iterable of initial elements.
     * @returns A new `Deque` containing the elements in iteration order.
     */
    static from<T>(items: Iterable<T>): Deque<T> {
        const deque = new Deque<T>();
        for (const item of items) {
            deque.pushBack(item);
        }
        return deque;
    }

    /**
     * Number of elements currently in the deque.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether the deque contains no elements.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * Inserts a value at the front of the deque.
     *
     * Time complexity: O(1) amortized.
     *
     * @param value - Value to insert.
     * @returns `this` for method chaining.
     * @throws {RangeError} If growing would exceed maximum capacity (`2^30`).
     */
    pushFront(value: T): this {
        if (this.#size === this.#buffer.length) {
            this.#grow();
        }
        const mask = this.#buffer.length - 1;
        this.#head = (this.#head - 1) & mask;
        this.#buffer[this.#head] = value;
        this.#size++;
        this.#version++;
        return this;
    }

    /**
     * Inserts a value at the back of the deque.
     *
     * Time complexity: O(1) amortized.
     *
     * @param value - Value to insert.
     * @returns `this` for method chaining.
     * @throws {RangeError} If growing would exceed maximum capacity (`2^30`).
     */
    pushBack(value: T): this {
        if (this.#size === this.#buffer.length) {
            this.#grow();
        }
        const mask = this.#buffer.length - 1;
        const tailIndex = (this.#head + this.#size) & mask;
        this.#buffer[tailIndex] = value;
        this.#size++;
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
    popFront(): T | undefined {
        if (this.#size === 0) {
            return undefined;
        }
        const mask = this.#buffer.length - 1;
        const value = this.#buffer[this.#head] as T;
        this.#buffer[this.#head] = undefined;
        this.#head = (this.#head + 1) & mask;
        this.#size--;
        this.#version++;
        this.#maybeShrink();
        return value;
    }

    /**
     * Removes and returns the back element, or `undefined` if empty.
     *
     * Time complexity: O(1) amortized.
     *
     * @returns The removed back element, or `undefined` when empty.
     */
    popBack(): T | undefined {
        if (this.#size === 0) {
            return undefined;
        }
        const mask = this.#buffer.length - 1;
        const tailIndex = (this.#head + this.#size - 1) & mask;
        const value = this.#buffer[tailIndex] as T;
        this.#buffer[tailIndex] = undefined;
        this.#size--;
        this.#version++;
        this.#maybeShrink();
        return value;
    }

    /**
     * Returns the front element without removing it, or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The front element, or `undefined` when empty.
     */
    peekFront(): T | undefined {
        if (this.#size === 0) {
            return undefined;
        }
        return this.#buffer[this.#head] as T;
    }

    /**
     * Returns the back element without removing it, or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The back element, or `undefined` when empty.
     */
    peekBack(): T | undefined {
        if (this.#size === 0) {
            return undefined;
        }
        const mask = this.#buffer.length - 1;
        return this.#buffer[(this.#head + this.#size - 1) & mask] as T;
    }

    /**
     * Returns the element at `index`, supporting negative indices counted from
     * the back (`-1` is the last element), or `undefined` if out of bounds.
     *
     * Time complexity: O(1).
     *
     * @param index - Zero-based integer index (negative counts from the back).
     * @returns Element at `index`, or `undefined` if out of bounds or non-integer.
     */
    at(index: number): T | undefined {
        if (!Number.isInteger(index)) {
            return undefined;
        }
        const resolved = index < 0 ? this.#size + index : index;
        if (resolved < 0 || resolved >= this.#size) {
            return undefined;
        }
        const mask = this.#buffer.length - 1;
        return this.#buffer[(this.#head + resolved) & mask] as T;
    }

    /**
     * Removes all elements and resets the backing buffer to its initial capacity.
     *
     * Time complexity: O(1) without a capacity hint, O(initial capacity) with one.
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0) {
            this.#buffer = new Array<T | undefined>(this.#minCapacity);
            this.#head = 0;
            this.#size = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns a shallow array copy of all elements from front to back.
     *
     * Time complexity: O(n).
     *
     * @returns Array of elements from front to back.
     */
    toArray(): T[] {
        const len = this.#size;
        const result = new Array<T>(len);
        const mask = this.#buffer.length - 1;
        const head = this.#head;
        for (let i = 0; i < len; i++) {
            result[i] = this.#buffer[(head + i) & mask] as T;
        }
        return result;
    }

    /**
     * Iterates over elements from front to back.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the deque is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return this.#iterate(this.#version);
    }

    *#iterate(expectedVersion: number): IterableIterator<T> {
        if (this.#version !== expectedVersion) {
            throw new Error("Deque was modified during iteration");
        }
        const len = this.#size;
        const mask = this.#buffer.length - 1;
        const head = this.#head;
        for (let i = 0; i < len; i++) {
            yield this.#buffer[(head + i) & mask] as T;
            if (this.#version !== expectedVersion) {
                throw new Error("Deque was modified during iteration");
            }
        }
    }

    #grow(): void {
        this.#resize(nextPowerOfTwo(this.#buffer.length * 2));
    }

    #maybeShrink(): void {
        const currentCapacity = this.#buffer.length;
        if (
            currentCapacity > this.#minCapacity &&
            this.#size <= currentCapacity >>> 2
        ) {
            this.#resize(currentCapacity >>> 1);
        }
    }

    #resize(newCapacity: number): void {
        const nextBuffer = new Array<T | undefined>(newCapacity);
        const oldMask = this.#buffer.length - 1;
        const head = this.#head;
        const len = this.#size;
        for (let i = 0; i < len; i++) {
            nextBuffer[i] = this.#buffer[(head + i) & oldMask];
        }
        this.#buffer = nextBuffer;
        this.#head = 0;
    }
}
