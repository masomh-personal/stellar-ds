import { checkedIterator } from "./internal/iteration.js";

interface Node<T> {
    readonly value: T;
    next: Node<T> | undefined;
}

/**
 * Singly linked list with O(1) insertion at both ends and removal at the front.
 * Uses O(n) space.
 *
 * It has no node handles and no `popBack`, which would cost O(n). Use
 * `DoublyLinkedList` or `Deque` for those.
 *
 * @typeParam T - Type of stored values.
 *
 * @example
 * ```ts
 * import { SinglyLinkedList } from "stellar-ds/singly-linked-list";
 *
 * const list = SinglyLinkedList.from([2, 3]);
 * list.pushFront(1).reverse();
 * list.toArray(); // [3, 2, 1]
 * list.popFront(); // 3
 * ```
 */
export class SinglyLinkedList<T> {
    #head: Node<T> | undefined = undefined;
    #tail: Node<T> | undefined = undefined;
    #size = 0;
    #version = 0;

    /**
     * Creates a list, optionally populated head to tail from `initialItems`.
     *
     * Time complexity: O(n).
     *
     * @param initialItems - Optional iterable of values.
     */
    constructor(initialItems?: Iterable<T>) {
        if (initialItems !== undefined) {
            for (const item of initialItems) {
                this.pushBack(item);
            }
        }
    }

    /**
     * Creates a list populated head to tail from `items`.
     *
     * Time complexity: O(n).
     *
     * @typeParam T - Element type.
     * @param items - Iterable of values.
     * @returns A new `SinglyLinkedList`.
     */
    static from<T>(items: Iterable<T>): SinglyLinkedList<T> {
        return new SinglyLinkedList<T>(items);
    }

    /**
     * Number of values in the list.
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
        return this.#size === 0;
    }

    /**
     * Inserts a value at the front.
     *
     * Time complexity: O(1).
     *
     * @param value - Value to insert.
     * @returns `this` for method chaining.
     */
    pushFront(value: T): this {
        this.#head = { value, next: this.#head };
        this.#tail ??= this.#head;
        this.#size++;
        this.#version++;
        return this;
    }

    /**
     * Inserts a value at the back.
     *
     * Time complexity: O(1).
     *
     * @param value - Value to insert.
     * @returns `this` for method chaining.
     */
    pushBack(value: T): this {
        const node: Node<T> = { value, next: undefined };
        if (this.#tail === undefined) {
            this.#head = node;
        } else {
            this.#tail.next = node;
        }
        this.#tail = node;
        this.#size++;
        this.#version++;
        return this;
    }

    /**
     * Removes and returns the front value.
     *
     * Time complexity: O(1).
     *
     * @returns The removed value, or `undefined` when empty.
     */
    popFront(): T | undefined {
        const node = this.#head;
        if (node === undefined) {
            return undefined;
        }
        this.#head = node.next;
        if (this.#head === undefined) {
            this.#tail = undefined;
        }
        this.#size--;
        this.#version++;
        return node.value;
    }

    /**
     * Returns the front value without removing it.
     *
     * Time complexity: O(1).
     *
     * @returns The front value, or `undefined` when empty.
     */
    peekFront(): T | undefined {
        return this.#head?.value;
    }

    /**
     * Returns the back value without removing it.
     *
     * Time complexity: O(1).
     *
     * @returns The back value, or `undefined` when empty.
     */
    peekBack(): T | undefined {
        return this.#tail?.value;
    }

    /**
     * Reverses the list in place. Lists with fewer than two values are
     * unchanged and keep active iterators valid.
     *
     * Time complexity: O(n).
     *
     * @returns `this` for method chaining.
     */
    reverse(): this {
        if (this.#size < 2) {
            return this;
        }
        let previous: Node<T> | undefined;
        let current = this.#head;
        this.#tail = current;
        while (current !== undefined) {
            const next: Node<T> | undefined = current.next;
            current.next = previous;
            previous = current;
            current = next;
        }
        this.#head = previous;
        this.#version++;
        return this;
    }

    /**
     * Removes all values.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0) {
            this.#head = undefined;
            this.#tail = undefined;
            this.#size = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns all values from head to tail.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh array of values.
     */
    toArray(): T[] {
        const result: T[] = [];
        for (let node = this.#head; node !== undefined; node = node.next) {
            result.push(node.value);
        }
        return result;
    }

    /**
     * Iterates over values from head to tail.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the list is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<T> {
        return checkedIterator(
            "SinglyLinkedList",
            () => this.#version,
            this.#values()
        );
    }

    *#values(): IterableIterator<T> {
        for (let node = this.#head; node !== undefined; node = node.next) {
            yield node.value;
        }
    }
}
