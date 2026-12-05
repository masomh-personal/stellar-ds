/**
 * Last-In, First-Out (LIFO) stack backed by a native JavaScript array.
 *
 * Iterating a `Stack` yields elements in LIFO order (top to bottom) and
 * fails fast if the stack is structurally modified during iteration.
 *
 * @typeParam T - Type of elements stored in the stack.
 *
 * @example
 * ```ts
 * import { Stack } from "stellar-ds/stack";
 *
 * const stack = Stack.from([1, 2, 3]);
 * stack.peek(); // 3
 * stack.pop(); // 3
 * stack.toArray(); // [2, 1]
 * ```
 */
export class Stack<T> {
    readonly #items: T[] = [];
    #version = 0;

    /**
     * Creates a new stack, optionally initialized by pushing elements from
     * `initialItems` in iteration order (the last yielded element becomes the top).
     *
     * Time complexity: O(n) where `n` is the number of initial items.
     *
     * @param initialItems - Optional iterable of initial elements.
     */
    constructor(initialItems?: Iterable<T>) {
        if (initialItems !== undefined) {
            for (const item of initialItems) {
                this.#items.push(item);
            }
        }
    }

    /**
     * Creates a `Stack` from any iterable.
     *
     * Time complexity: O(n).
     *
     * @typeParam T - Element type.
     * @param items - Elements to push in iteration order.
     * @returns A new `Stack` containing the elements.
     */
    static from<T>(items: Iterable<T>): Stack<T> {
        return new Stack<T>(items);
    }

    /**
     * Number of elements currently in the stack.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#items.length;
    }

    /**
     * Whether the stack contains no elements.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#items.length === 0;
    }

    /**
     * Pushes a value onto the top of the stack.
     *
     * Time complexity: O(1) amortized.
     *
     * @param value - Value to push.
     * @returns `this` for method chaining.
     */
    push(value: T): this {
        this.#items.push(value);
        this.#version++;
        return this;
    }

    /**
     * Removes and returns the top element, or `undefined` if the stack is empty.
     *
     * Time complexity: O(1).
     *
     * @returns The removed top element, or `undefined` when empty.
     */
    pop(): T | undefined {
        if (this.#items.length === 0) {
            return undefined;
        }
        this.#version++;
        return this.#items.pop();
    }

    /**
     * Returns the top element without removing it, or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The top element, or `undefined` when empty.
     */
    peek(): T | undefined {
        const len = this.#items.length;
        if (len === 0) {
            return undefined;
        }
        return this.#items[len - 1];
    }

    /**
     * Removes all elements from the stack.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#items.length > 0) {
            this.#items.length = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns a shallow array copy of all elements in LIFO order (top to bottom).
     *
     * Time complexity: O(n).
     *
     * @returns Array of elements from top to bottom.
     */
    toArray(): T[] {
        const len = this.#items.length;
        const result = new Array<T>(len);
        for (let i = 0; i < len; i++) {
            result[i] = this.#items[len - 1 - i] as T;
        }
        return result;
    }

    /**
     * Iterates over elements in LIFO order (top to bottom).
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the stack is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return this.#iterate(this.#version);
    }

    *#iterate(expectedVersion: number): IterableIterator<T> {
        if (this.#version !== expectedVersion) {
            throw new Error("Stack was modified during iteration");
        }
        for (let i = this.#items.length - 1; i >= 0; i--) {
            yield this.#items[i] as T;
            if (this.#version !== expectedVersion) {
                throw new Error("Stack was modified during iteration");
            }
        }
    }
}
