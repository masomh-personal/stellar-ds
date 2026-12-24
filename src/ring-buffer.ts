import { assertPositiveInt } from "./internal/validation.js";

/**
 * Fixed-capacity circular ring buffer that overwrites the oldest element when full.
 *
 * Ideal for bounded sliding windows, rolling telemetry/metrics, and log tail
 * buffers where allocations must remain O(1) and memory usage strictly capped.
 * Unlike {@link Deque}, `RingBuffer` accepts any positive integer capacity and
 * never resizes after construction.
 *
 * V8 switches to much slower array storage above 2^25 (33,554,432) slots.
 *
 * @typeParam T - Type of elements stored in the buffer.
 *
 * @example
 * ```ts
 * import { RingBuffer } from "stellar-ds/ring-buffer";
 *
 * const rb = new RingBuffer<number>(3);
 * rb.push(1).push(2).push(3).push(4);
 * rb.toArray(); // [2, 3, 4]
 * rb.peekFront(); // 2
 * rb.peekBack(); // 4
 * ```
 */
export class RingBuffer<T> {
    readonly #buffer: (T | undefined)[];
    readonly #capacity: number;
    #head = 0;
    #size = 0;
    #version = 0;

    /**
     * Creates a new empty `RingBuffer` with a fixed `capacity`.
     *
     * Time complexity: O(capacity).
     *
     * @param capacity - Fixed maximum number of elements (positive integer `<= 1073741824`).
     * @throws {TypeError} If `capacity` is not a number.
     * @throws {RangeError} If `capacity` is not a positive integer `<= 1073741824`.
     */
    constructor(capacity: number) {
        assertPositiveInt(capacity, "RingBuffer capacity");
        this.#capacity = capacity;
        this.#buffer = new Array<T | undefined>(capacity);
    }

    /**
     * Creates a `RingBuffer` of fixed `capacity` populated from `items`.
     *
     * If `items` yields more than `capacity` elements, only the most recent
     * `capacity` elements are retained.
     *
     * Time complexity: O(n).
     *
     * @typeParam T - Element type.
     * @param items - Iterable of initial elements.
     * @param capacity - Fixed maximum number of elements.
     * @returns A new `RingBuffer`.
     * @throws {TypeError} If `capacity` is not a number.
     * @throws {RangeError} If `capacity` is not a positive integer `<= 1073741824`.
     */
    static from<T>(items: Iterable<T>, capacity: number): RingBuffer<T> {
        const buffer = new RingBuffer<T>(capacity);
        for (const item of items) {
            buffer.push(item);
        }
        return buffer;
    }

    /**
     * Number of elements currently stored in the buffer.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Fixed maximum number of elements the buffer can hold.
     *
     * Time complexity: O(1).
     */
    get capacity(): number {
        return this.#capacity;
    }

    /**
     * Whether the buffer contains no elements.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * Whether the buffer has reached its fixed capacity.
     *
     * Time complexity: O(1).
     */
    get isFull(): boolean {
        return this.#size === this.#capacity;
    }

    /**
     * Appends `value` to the back of the buffer. If the buffer is full,
     * overwrites the oldest (front) element.
     *
     * Time complexity: O(1).
     *
     * @param value - Value to append.
     * @returns `this` for method chaining.
     */
    push(value: T): this {
        if (this.#size === this.#capacity) {
            this.#buffer[this.#head] = value;
            this.#head = this.#head + 1 === this.#capacity ? 0 : this.#head + 1;
        } else {
            const tailIndex = (this.#head + this.#size) % this.#capacity;
            this.#buffer[tailIndex] = value;
            this.#size++;
        }
        this.#version++;
        return this;
    }

    /**
     * Removes and returns the oldest (front) element, or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The removed front element, or `undefined` when empty.
     */
    popFront(): T | undefined {
        if (this.#size === 0) {
            return undefined;
        }
        const value = this.#buffer[this.#head] as T;
        this.#buffer[this.#head] = undefined;
        this.#head = this.#head + 1 === this.#capacity ? 0 : this.#head + 1;
        this.#size--;
        this.#version++;
        return value;
    }

    /**
     * Removes and returns the newest (back) element, or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The removed back element, or `undefined` when empty.
     */
    popBack(): T | undefined {
        if (this.#size === 0) {
            return undefined;
        }
        const tailIndex = (this.#head + this.#size - 1) % this.#capacity;
        const value = this.#buffer[tailIndex] as T;
        this.#buffer[tailIndex] = undefined;
        this.#size--;
        this.#version++;
        return value;
    }

    /**
     * Returns the oldest (front) element without removing it, or `undefined` if empty.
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
     * Returns the newest (back) element without removing it, or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The back element, or `undefined` when empty.
     */
    peekBack(): T | undefined {
        if (this.#size === 0) {
            return undefined;
        }
        const tailIndex = (this.#head + this.#size - 1) % this.#capacity;
        return this.#buffer[tailIndex] as T;
    }

    /**
     * Returns the element at `index` (from oldest at `0` to newest at `size - 1`),
     * supporting negative indices counted from the newest element (`-1`),
     * or `undefined` if out of bounds or non-integer.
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
        return this.#buffer[(this.#head + resolved) % this.#capacity] as T;
    }

    /**
     * Removes all elements and clears backing slots for garbage collection
     * while preserving the fixed capacity.
     *
     * Time complexity: O(size).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0) {
            const len = this.#size;
            const cap = this.#capacity;
            let idx = this.#head;
            for (let i = 0; i < len; i++) {
                this.#buffer[idx] = undefined;
                idx = idx + 1 === cap ? 0 : idx + 1;
            }
            this.#head = 0;
            this.#size = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns a shallow array copy of all elements from oldest to newest.
     *
     * Time complexity: O(n).
     *
     * @returns Array of elements from oldest to newest.
     */
    toArray(): T[] {
        const len = this.#size;
        const cap = this.#capacity;
        const result = new Array<T>(len);
        let idx = this.#head;
        for (let i = 0; i < len; i++) {
            result[i] = this.#buffer[idx] as T;
            idx = idx + 1 === cap ? 0 : idx + 1;
        }
        return result;
    }

    /**
     * Iterates over elements from oldest to newest.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the buffer is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return this.#iterate(this.#version);
    }

    *#iterate(expectedVersion: number): IterableIterator<T> {
        if (this.#version !== expectedVersion) {
            throw new Error("RingBuffer was modified during iteration");
        }
        const len = this.#size;
        const cap = this.#capacity;
        let idx = this.#head;
        for (let i = 0; i < len; i++) {
            yield this.#buffer[idx] as T;
            if (this.#version !== expectedVersion) {
                throw new Error("RingBuffer was modified during iteration");
            }
            idx = idx + 1 === cap ? 0 : idx + 1;
        }
    }
}
