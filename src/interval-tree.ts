import { assertFiniteNumber } from "./internal/validation.js";
import { checkedIterator } from "./internal/iteration.js";

interface Node<T> {
    start: number;
    end: number;
    value: T;
    max: number;
    height: number;
    left: Node<T> | undefined;
    right: Node<T> | undefined;
}

function validate(start: number, end: number): void {
    assertFiniteNumber(start, "IntervalTree start");
    assertFiniteNumber(end, "IntervalTree end");
    if (start > end) {
        throw new RangeError(
            `IntervalTree expects start <= end, received [${start}, ${end}]`
        );
    }
}

function compare<T>(start: number, end: number, node: Node<T>): number {
    return start - node.start || end - node.end;
}

function update<T>(node: Node<T>): Node<T> {
    node.height = 1 + Math.max(node.left?.height ?? 0, node.right?.height ?? 0);
    node.max = Math.max(
        node.end,
        node.left?.max ?? -Infinity,
        node.right?.max ?? -Infinity
    );
    return node;
}

function balance<T>(node: Node<T>): number {
    return (node.left?.height ?? 0) - (node.right?.height ?? 0);
}

function rotateLeft<T>(node: Node<T>): Node<T> {
    const root = node.right as Node<T>;
    node.right = root.left;
    root.left = update(node);
    return update(root);
}

function rotateRight<T>(node: Node<T>): Node<T> {
    const root = node.left as Node<T>;
    node.left = root.right;
    root.right = update(node);
    return update(root);
}

function repair<T>(node: Node<T>): Node<T> {
    if (balance(node) > 1) {
        if (balance(node.left as Node<T>) < 0) {
            node.left = rotateLeft(node.left as Node<T>);
        }
        return rotateRight(node);
    }

    if (balance(node) < -1) {
        if (balance(node.right as Node<T>) > 0) {
            node.right = rotateRight(node.right as Node<T>);
        }
        return rotateLeft(node);
    }

    return update(node);
}

/**
 * Closed intervals ordered by start then end in an AVL tree. Each subtree
 * tracks its maximum end so queries can skip non-overlapping branches.
 * O(n) storage, O(log n) traversal stack.
 * @example
 * ```ts
 * import { IntervalTree } from "stellar-ds/interval-tree";
 * const shifts = new IntervalTree<string>().set(9,12,"Ada");
 * [...shifts.atPoint(12)]; // [[9,12,"Ada"]]
 * ```
 */
export class IntervalTree<T> {
    #root: Node<T> | undefined;
    #version = 0;
    #size = 0;

    /**
     * Creates a tree from `[start, end, value]` triples. The last value wins per interval.
     *
     * Time complexity: O(n log n).
     *
     * @param entries - Triples of start, end and value.
     * @returns A new tree.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    static from<T>(
        entries: Iterable<readonly [number, number, T]>
    ): IntervalTree<T> {
        const tree = new IntervalTree<T>();
        for (const [start, end, value] of entries) {
            tree.set(start, end, value);
        }
        return tree;
    }

    /**
     * Number of intervals.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether the tree has no intervals.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return !this.#size;
    }

    /**
     * Inserts an interval or replaces its value.
     *
     * Time complexity: O(log n).
     *
     * @param start - Inclusive lower bound.
     * @param end - Inclusive upper bound.
     * @param value - Interval payload.
     * @returns `this` for method chaining.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    set(start: number, end: number, value: T): this {
        validate(start, end);
        this.#root = this.#insert(this.#root, start, end, value);
        return this;
    }

    // Recursion is bounded by the AVL height, independent of insertion order.
    #insert(
        node: Node<T> | undefined,
        start: number,
        end: number,
        value: T
    ): Node<T> {
        if (!node) {
            this.#size++;
            this.#version++;
            return {
                start,
                end,
                value,
                height: 1,
                max: end,
                left: undefined,
                right: undefined,
            };
        }
        const order = compare(start, end, node);
        if (order === 0) {
            node.value = value;
            return node;
        }
        if (order < 0) {
            node.left = this.#insert(node.left, start, end, value);
        } else {
            node.right = this.#insert(node.right, start, end, value);
        }
        return repair(node);
    }

    /**
     * Returns the value stored for exactly these bounds.
     *
     * Time complexity: O(log n).
     *
     * @param start - Inclusive lower bound.
     * @param end - Inclusive upper bound.
     * @returns The payload, or `undefined` when absent.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    get(start: number, end: number): T | undefined {
        validate(start, end);
        let node = this.#root;
        while (node) {
            const order = compare(start, end, node);
            if (order === 0) {
                return node.value;
            }
            node = order < 0 ? node.left : node.right;
        }
        return undefined;
    }

    /**
     * Removes the interval with exactly these bounds.
     *
     * Time complexity: O(log n).
     *
     * @param start - Inclusive lower bound.
     * @param end - Inclusive upper bound.
     * @returns Whether an interval existed.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    delete(start: number, end: number): boolean {
        validate(start, end);
        const size = this.size;
        this.#root = this.#remove(this.#root, start, end);
        return size !== this.size;
    }

    #remove(
        node: Node<T> | undefined,
        start: number,
        end: number
    ): Node<T> | undefined {
        if (!node) {
            return undefined;
        }
        const order = compare(start, end, node);
        if (order < 0) {
            node.left = this.#remove(node.left, start, end);
        } else if (order > 0) {
            node.right = this.#remove(node.right, start, end);
        } else {
            if (!node.left || !node.right) {
                this.#size--;
                this.#version++;
                return node.left ?? node.right;
            }
            let next = node.right;
            while (next.left) {
                next = next.left;
            }
            node.start = next.start;
            node.end = next.end;
            node.value = next.value;
            node.right = this.#remove(node.right, next.start, next.end);
        }
        return repair(node);
    }

    /**
     * Iterates over intervals that intersect `[start, end]`, including touching endpoints.
     *
     * Time complexity: O(visited nodes), O(n) worst case.
     *
     * @param start - Inclusive lower bound.
     * @param end - Inclusive upper bound.
     * @returns A sorted iterator of matching triples.
     * @throws {TypeError} If a bound is not a number.
     * @throws {RangeError} For reversed or nonfinite bounds.
     * @throws {Error} If the tree is structurally modified during iteration.
     */
    overlaps(
        start: number,
        end: number
    ): IterableIterator<[number, number, T]> {
        validate(start, end);
        return checkedIterator(
            "IntervalTree",
            () => this.#version,
            this.#walk(start, end)
        );
    }

    /**
     * Iterates over intervals that contain `point`.
     *
     * Time complexity: O(n) worst case.
     *
     * @param point - Position to check.
     * @returns A sorted iterator of matching triples.
     * @throws {TypeError} If `point` is not a number.
     * @throws {RangeError} If `point` is not finite.
     * @throws {Error} If the tree is structurally modified during iteration.
     */
    atPoint(point: number): IterableIterator<[number, number, T]> {
        return this.overlaps(point, point);
    }

    *#walk(start: number, end: number): IterableIterator<[number, number, T]> {
        const stack: Node<T>[] = [];
        let current = this.#root;
        while (current || stack.length) {
            while (current && current.max >= start) {
                stack.push(current);
                current = current.left;
            }
            const node = stack.pop();
            if (!node || node.start > end) {
                return;
            }
            if (node.end >= start) {
                yield [node.start, node.end, node.value];
            }
            current = node.right;
        }
    }

    /**
     * Removes all intervals.
     *
     * Time complexity: O(1).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.size) {
            this.#root = undefined;
            this.#size = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns all intervals in sorted order.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh array of triples.
     */
    toArray(): [number, number, T][] {
        return Array.from(this);
    }

    /**
     * Iterates over all intervals in sorted order.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the tree is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[number, number, T]> {
        return checkedIterator(
            "IntervalTree",
            () => this.#version,
            this.#walk(-Infinity, Infinity)
        );
    }
}
