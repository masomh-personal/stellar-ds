const NODE_CONSTRUCT_TOKEN = Symbol("ListNode.construct");

interface ListNodeAccessors {
    getPrev<T>(node: ListNode<T>): ListNode<T> | undefined;
    setPrev<T>(node: ListNode<T>, prev: ListNode<T> | undefined): void;
    getNext<T>(node: ListNode<T>): ListNode<T> | undefined;
    setNext<T>(node: ListNode<T>, next: ListNode<T> | undefined): void;
    getOwner<T>(node: ListNode<T>): DoublyLinkedList<T> | undefined;
    setOwner<T>(
        node: ListNode<T>,
        owner: DoublyLinkedList<T> | undefined
    ): void;
    create<T>(value: T, owner: DoublyLinkedList<T>): ListNode<T>;
}

let nodeAccess!: ListNodeAccessors;

/**
 * Handle to an element inside a {@link DoublyLinkedList}.
 *
 * Node handles enable O(1) `insertBefore`, `insertAfter`, `remove`,
 * `moveToFront`, and `moveToBack` operations. Nodes are created and owned by
 * their parent `DoublyLinkedList` and cannot be constructed directly.
 *
 * @typeParam T - Type of the value stored in the node.
 */
export class ListNode<T> {
    /**
     * Value stored in this node. May be updated in place in O(1) time.
     */
    value: T;

    #prev: ListNode<T> | undefined = undefined;
    #next: ListNode<T> | undefined = undefined;
    #owner: DoublyLinkedList<T> | undefined;

    static {
        nodeAccess = {
            getPrev<U>(node: ListNode<U>): ListNode<U> | undefined {
                return node.#prev;
            },
            setPrev<U>(node: ListNode<U>, prev: ListNode<U> | undefined): void {
                node.#prev = prev;
            },
            getNext<U>(node: ListNode<U>): ListNode<U> | undefined {
                return node.#next;
            },
            setNext<U>(node: ListNode<U>, next: ListNode<U> | undefined): void {
                node.#next = next;
            },
            getOwner<U>(node: ListNode<U>): DoublyLinkedList<U> | undefined {
                return node.#owner;
            },
            setOwner<U>(
                node: ListNode<U>,
                owner: DoublyLinkedList<U> | undefined
            ): void {
                node.#owner = owner;
            },
            create<U>(value: U, owner: DoublyLinkedList<U>): ListNode<U> {
                return new ListNode<U>(value, owner, NODE_CONSTRUCT_TOKEN);
            },
        };
    }

    private constructor(value: T, owner: DoublyLinkedList<T>, token: symbol) {
        if (token !== NODE_CONSTRUCT_TOKEN) {
            throw new TypeError(
                "ListNode cannot be constructed directly; use DoublyLinkedList insertion methods"
            );
        }
        this.value = value;
        this.#owner = owner;
    }

    /**
     * Previous node in the list, or `undefined` if this node is the head or detached.
     *
     * Time complexity: O(1).
     */
    get prev(): ListNode<T> | undefined {
        return this.#prev;
    }

    /**
     * Next node in the list, or `undefined` if this node is the tail or detached.
     *
     * Time complexity: O(1).
     */
    get next(): ListNode<T> | undefined {
        return this.#next;
    }
}

/**
 * Doubly linked list with owner-tracked {@link ListNode} handles.
 *
 * Every splice and reorder operation (`insertBefore`, `insertAfter`, `remove`,
 * `moveToFront`, `moveToBack`) runs in O(1) time and validates that the given
 * node currently belongs to this list instance.
 *
 * @typeParam T - Type of elements stored in the list.
 *
 * @example
 * ```ts
 * import { DoublyLinkedList } from "stellar-ds/linked-list";
 *
 * const list = new DoublyLinkedList<string>();
 * const a = list.pushBack("a");
 * const b = list.pushBack("b");
 * list.moveToFront(b);
 * list.toArray(); // ["b", "a"]
 * list.remove(a); // "a"
 * ```
 */
export class DoublyLinkedList<T> {
    #head: ListNode<T> | undefined = undefined;
    #tail: ListNode<T> | undefined = undefined;
    #size = 0;
    #version = 0;

    /**
     * Creates a new doubly linked list, optionally populated from `initialItems`.
     *
     * Time complexity: O(n) where `n` is the number of initial items.
     *
     * @param initialItems - Optional iterable of initial values.
     */
    constructor(initialItems?: Iterable<T>) {
        if (initialItems !== undefined) {
            for (const item of initialItems) {
                this.pushBack(item);
            }
        }
    }

    /**
     * Creates a `DoublyLinkedList` populated head-to-tail from any iterable.
     *
     * Time complexity: O(n).
     *
     * @typeParam T - Element type.
     * @param items - Iterable of initial values.
     * @returns A new `DoublyLinkedList`.
     */
    static from<T>(items: Iterable<T>): DoublyLinkedList<T> {
        return new DoublyLinkedList<T>(items);
    }

    /**
     * Number of nodes currently in the list.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether the list contains no nodes.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * First node in the list, or `undefined` if empty.
     *
     * Time complexity: O(1).
     */
    get head(): ListNode<T> | undefined {
        return this.#head;
    }

    /**
     * Last node in the list, or `undefined` if empty.
     *
     * Time complexity: O(1).
     */
    get tail(): ListNode<T> | undefined {
        return this.#tail;
    }

    /**
     * Inserts a new value at the front of the list and returns its node handle.
     *
     * Time complexity: O(1).
     *
     * @param value - Value to insert.
     * @returns The newly created `ListNode<T>`.
     */
    pushFront(value: T): ListNode<T> {
        const node = nodeAccess.create(value, this);
        if (this.#head === undefined) {
            this.#head = node;
            this.#tail = node;
        } else {
            nodeAccess.setNext(node, this.#head);
            nodeAccess.setPrev(this.#head, node);
            this.#head = node;
        }
        this.#size++;
        this.#version++;
        return node;
    }

    /**
     * Inserts a new value at the back of the list and returns its node handle.
     *
     * Time complexity: O(1).
     *
     * @param value - Value to insert.
     * @returns The newly created `ListNode<T>`.
     */
    pushBack(value: T): ListNode<T> {
        const node = nodeAccess.create(value, this);
        if (this.#tail === undefined) {
            this.#head = node;
            this.#tail = node;
        } else {
            nodeAccess.setPrev(node, this.#tail);
            nodeAccess.setNext(this.#tail, node);
            this.#tail = node;
        }
        this.#size++;
        this.#version++;
        return node;
    }

    /**
     * Removes and returns the front value, or `undefined` if the list is empty.
     *
     * Time complexity: O(1).
     *
     * @returns The removed front value, or `undefined` when empty.
     */
    popFront(): T | undefined {
        if (this.#head === undefined) {
            return undefined;
        }
        return this.#unlink(this.#head);
    }

    /**
     * Removes and returns the back value, or `undefined` if the list is empty.
     *
     * Time complexity: O(1).
     *
     * @returns The removed back value, or `undefined` when empty.
     */
    popBack(): T | undefined {
        if (this.#tail === undefined) {
            return undefined;
        }
        return this.#unlink(this.#tail);
    }

    /**
     * Returns the front value without removing it, or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The front value, or `undefined` when empty.
     */
    peekFront(): T | undefined {
        return this.#head === undefined ? undefined : this.#head.value;
    }

    /**
     * Returns the back value without removing it, or `undefined` if empty.
     *
     * Time complexity: O(1).
     *
     * @returns The back value, or `undefined` when empty.
     */
    peekBack(): T | undefined {
        return this.#tail === undefined ? undefined : this.#tail.value;
    }

    /**
     * Inserts a new value immediately before `node` and returns the new node handle.
     *
     * Time complexity: O(1).
     *
     * @param node - Existing node belonging to this list.
     * @param value - Value to insert.
     * @returns The newly created `ListNode<T>`.
     * @throws {TypeError} If `node` is not a `ListNode` instance.
     * @throws {RangeError} If `node` is detached or belongs to a different list.
     */
    insertBefore(node: ListNode<T>, value: T): ListNode<T> {
        this.#assertOwnedNode(node, "insertBefore");
        if (node === this.#head) {
            return this.pushFront(value);
        }
        const inserted = nodeAccess.create(value, this);
        const prev = nodeAccess.getPrev(node);
        nodeAccess.setPrev(inserted, prev);
        nodeAccess.setNext(inserted, node);
        if (prev !== undefined) {
            nodeAccess.setNext(prev, inserted);
        }
        nodeAccess.setPrev(node, inserted);
        this.#size++;
        this.#version++;
        return inserted;
    }

    /**
     * Inserts a new value immediately after `node` and returns the new node handle.
     *
     * Time complexity: O(1).
     *
     * @param node - Existing node belonging to this list.
     * @param value - Value to insert.
     * @returns The newly created `ListNode<T>`.
     * @throws {TypeError} If `node` is not a `ListNode` instance.
     * @throws {RangeError} If `node` is detached or belongs to a different list.
     */
    insertAfter(node: ListNode<T>, value: T): ListNode<T> {
        this.#assertOwnedNode(node, "insertAfter");
        if (node === this.#tail) {
            return this.pushBack(value);
        }
        const inserted = nodeAccess.create(value, this);
        const next = nodeAccess.getNext(node);
        nodeAccess.setPrev(inserted, node);
        nodeAccess.setNext(inserted, next);
        if (next !== undefined) {
            nodeAccess.setPrev(next, inserted);
        }
        nodeAccess.setNext(node, inserted);
        this.#size++;
        this.#version++;
        return inserted;
    }

    /**
     * Detaches `node` from the list and returns its stored value.
     *
     * Time complexity: O(1).
     *
     * @param node - Existing node belonging to this list.
     * @returns The value previously held by `node`.
     * @throws {TypeError} If `node` is not a `ListNode` instance.
     * @throws {RangeError} If `node` is detached or belongs to a different list.
     */
    remove(node: ListNode<T>): T {
        this.#assertOwnedNode(node, "remove");
        return this.#unlink(node);
    }

    /**
     * Moves `node` to the front of the list in O(1) without allocating a new node.
     *
     * Time complexity: O(1).
     *
     * @param node - Existing node belonging to this list.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `node` is not a `ListNode` instance.
     * @throws {RangeError} If `node` is detached or belongs to a different list.
     */
    moveToFront(node: ListNode<T>): this {
        this.#assertOwnedNode(node, "moveToFront");
        if (node === this.#head) {
            return this;
        }
        const prev = nodeAccess.getPrev(node);
        const next = nodeAccess.getNext(node);
        if (prev !== undefined) {
            nodeAccess.setNext(prev, next);
        }
        if (next !== undefined) {
            nodeAccess.setPrev(next, prev);
        } else {
            this.#tail = prev;
        }
        nodeAccess.setPrev(node, undefined);
        nodeAccess.setNext(node, this.#head);
        if (this.#head !== undefined) {
            nodeAccess.setPrev(this.#head, node);
        }
        this.#head = node;
        this.#version++;
        return this;
    }

    /**
     * Moves `node` to the back of the list in O(1) without allocating a new node.
     *
     * Time complexity: O(1).
     *
     * @param node - Existing node belonging to this list.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `node` is not a `ListNode` instance.
     * @throws {RangeError} If `node` is detached or belongs to a different list.
     */
    moveToBack(node: ListNode<T>): this {
        this.#assertOwnedNode(node, "moveToBack");
        if (node === this.#tail) {
            return this;
        }
        const prev = nodeAccess.getPrev(node);
        const next = nodeAccess.getNext(node);
        if (prev !== undefined) {
            nodeAccess.setNext(prev, next);
        } else {
            this.#head = next;
        }
        if (next !== undefined) {
            nodeAccess.setPrev(next, prev);
        }
        nodeAccess.setNext(node, undefined);
        nodeAccess.setPrev(node, this.#tail);
        if (this.#tail !== undefined) {
            nodeAccess.setNext(this.#tail, node);
        }
        this.#tail = node;
        this.#version++;
        return this;
    }

    /**
     * Removes and detaches all nodes from the list.
     *
     * Time complexity: O(n) to detach every node handle cleanly.
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size === 0) {
            return this;
        }
        let current = this.#head;
        while (current !== undefined) {
            const next = nodeAccess.getNext(current);
            nodeAccess.setPrev(current, undefined);
            nodeAccess.setNext(current, undefined);
            nodeAccess.setOwner(current, undefined);
            current = next;
        }
        this.#head = undefined;
        this.#tail = undefined;
        this.#size = 0;
        this.#version++;
        return this;
    }

    /**
     * Returns a shallow array copy of all values from head to tail.
     *
     * Time complexity: O(n).
     *
     * @returns Array of values from head to tail.
     */
    toArray(): T[] {
        const result = new Array<T>(this.#size);
        let index = 0;
        let current = this.#head;
        while (current !== undefined) {
            result[index++] = current.value;
            current = nodeAccess.getNext(current);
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
        return this.#iterate(this.#version);
    }

    *#iterate(expectedVersion: number): IterableIterator<T> {
        if (this.#version !== expectedVersion) {
            throw new Error("DoublyLinkedList was modified during iteration");
        }
        let current = this.#head;
        while (current !== undefined) {
            yield current.value;
            if (this.#version !== expectedVersion) {
                throw new Error(
                    "DoublyLinkedList was modified during iteration"
                );
            }
            current = nodeAccess.getNext(current);
        }
    }

    #assertOwnedNode(node: ListNode<T>, method: string): void {
        if (!(node instanceof ListNode)) {
            throw new TypeError(
                `DoublyLinkedList.${method}() expects a ListNode instance, received ${typeof node}`
            );
        }
        const owner = nodeAccess.getOwner(node);
        if (owner === undefined) {
            throw new RangeError(
                `DoublyLinkedList.${method}() received a detached ListNode that is no longer in any list`
            );
        }
        if (owner !== this) {
            throw new RangeError(
                `DoublyLinkedList.${method}() received a ListNode belonging to a different DoublyLinkedList`
            );
        }
    }

    #unlink(node: ListNode<T>): T {
        const prev = nodeAccess.getPrev(node);
        const next = nodeAccess.getNext(node);
        if (prev !== undefined) {
            nodeAccess.setNext(prev, next);
        } else {
            this.#head = next;
        }
        if (next !== undefined) {
            nodeAccess.setPrev(next, prev);
        } else {
            this.#tail = prev;
        }
        nodeAccess.setPrev(node, undefined);
        nodeAccess.setNext(node, undefined);
        nodeAccess.setOwner(node, undefined);
        this.#size--;
        this.#version++;
        return node.value;
    }
}
