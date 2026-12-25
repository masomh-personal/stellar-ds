import { assertFiniteNumber } from "./validation.js";

/** Whether both ends are included (`"[]"`) or the end is excluded (`"[)"`). */
export interface IntervalOptions {
    /** `"[]"` by default. */
    readonly bounds?: "[]" | "[)" | undefined;
}

export interface IntervalNode<T> {
    start: number;
    end: number;
    value: T;
    max: number;
    height: number;
    left: IntervalNode<T> | undefined;
    right: IntervalNode<T> | undefined;
}

function compare<T>(start: number, end: number, node: IntervalNode<T>): number {
    return start - node.start || end - node.end;
}

function update<T>(node: IntervalNode<T>): IntervalNode<T> {
    node.height = 1 + Math.max(node.left?.height ?? 0, node.right?.height ?? 0);
    node.max = Math.max(
        node.end,
        node.left?.max ?? -Infinity,
        node.right?.max ?? -Infinity
    );
    return node;
}

function balance<T>(node: IntervalNode<T>): number {
    return (node.left?.height ?? 0) - (node.right?.height ?? 0);
}

function rotateLeft<T>(node: IntervalNode<T>): IntervalNode<T> {
    const root = node.right as IntervalNode<T>;
    node.right = root.left;
    root.left = update(node);
    return update(root);
}

function rotateRight<T>(node: IntervalNode<T>): IntervalNode<T> {
    const root = node.left as IntervalNode<T>;
    node.left = root.right;
    root.right = update(node);
    return update(root);
}

function repair<T>(node: IntervalNode<T>): IntervalNode<T> {
    if (balance(node) > 1) {
        if (balance(node.left as IntervalNode<T>) < 0) {
            node.left = rotateLeft(node.left as IntervalNode<T>);
        }
        return rotateRight(node);
    }

    if (balance(node) < -1) {
        if (balance(node.right as IntervalNode<T>) > 0) {
            node.right = rotateRight(node.right as IntervalNode<T>);
        }
        return rotateLeft(node);
    }

    return update(node);
}

/**
 * AVL tree of intervals ordered by start then end. Each subtree tracks its
 * maximum end so queries can skip branches.
 */
export class IntervalIndex<T> {
    readonly #name: string;
    // Built once: concatenating them on every call slowed inserts.
    readonly #startLabel: string;
    readonly #endLabel: string;
    readonly #halfOpen: boolean;
    #root: IntervalNode<T> | undefined = undefined;
    /** Distinct intervals. */
    size = 0;
    /** Bumped on every insertion, removal and clear. */
    version = 0;

    constructor(name: string, options: IntervalOptions | undefined) {
        this.#name = name;
        this.#startLabel = `${name} start`;
        this.#endLabel = `${name} end`;
        if (options !== undefined) {
            if (typeof options !== "object" || options === null) {
                throw new TypeError(
                    `${name} options must be an object, received ${options === null ? "null" : typeof options}`
                );
            }
        }
        const bounds = options?.bounds === undefined ? "[]" : options.bounds;
        if (typeof bounds !== "string") {
            throw new TypeError(
                `${name} bounds must be a string, received ${bounds === null ? "null" : typeof bounds}`
            );
        }
        if (bounds !== "[]" && bounds !== "[)") {
            throw new RangeError(
                `${name} bounds must be "[]" or "[)", received "${String(bounds)}"`
            );
        }
        this.#halfOpen = bounds === "[)";
    }

    validate(start: number, end: number): void {
        assertFiniteNumber(start, this.#startLabel);
        assertFiniteNumber(end, this.#endLabel);
        if (start > end) {
            throw new RangeError(
                `${this.#name} expects start <= end, received [${start}, ${end}]`
            );
        }
        if (this.#halfOpen && start === end) {
            throw new RangeError(
                `${this.#name} expects start < end for "[)" bounds, received [${start}, ${end})`
            );
        }
    }

    /** Inserts an interval, or replaces the value stored for these bounds. */
    set(start: number, end: number, value: T): void {
        this.#root = this.#insert(this.#root, start, end, value);
    }

    // Recursion is bounded by the AVL height, independent of insertion order.
    #insert(
        node: IntervalNode<T> | undefined,
        start: number,
        end: number,
        value: T
    ): IntervalNode<T> {
        if (!node) {
            this.size++;
            this.version++;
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

    find(start: number, end: number): IntervalNode<T> | undefined {
        let node = this.#root;
        while (node) {
            const order = compare(start, end, node);
            if (order === 0) {
                return node;
            }
            node = order < 0 ? node.left : node.right;
        }
        return undefined;
    }

    delete(start: number, end: number): boolean {
        const size = this.size;
        this.#root = this.#remove(this.#root, start, end);
        return size !== this.size;
    }
    #remove(
        node: IntervalNode<T> | undefined,
        start: number,
        end: number
    ): IntervalNode<T> | undefined {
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
                this.size--;
                this.version++;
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

    clear(): void {
        if (this.size) {
            this.#root = undefined;
            this.size = 0;
            this.version++;
        }
    }

    /** Validates a query range, then returns its matches lazily. */
    overlapping(start: number, end: number): Iterable<[number, number, T]> {
        this.validate(start, end);
        return this.#walk(start, end, this.#halfOpen, this.#halfOpen);
    }

    /** Validates a point, then returns the intervals that contain it. */
    containing(
        point: number,
        label = `${this.#name} point`
    ): Iterable<[number, number, T]> {
        assertFiniteNumber(point, label);
        // A half-open interval includes a point at its start, not at its end.
        return this.#walk(point, point, false, this.#halfOpen);
    }

    all(): Iterable<[number, number, T]> {
        return this.#walk(-Infinity, Infinity, false, false);
    }

    // A match has node.start before `end` and node.end after `start`. A strict
    // flag makes that comparison exclude equality.
    *#walk(
        start: number,
        end: number,
        startStrict: boolean,
        endStrict: boolean
    ): IterableIterator<[number, number, T]> {
        const stack: IntervalNode<T>[] = [];
        let current = this.#root;
        while (current || stack.length) {
            while (
                current &&
                (endStrict ? current.max > start : current.max >= start)
            ) {
                stack.push(current);
                current = current.left;
            }
            const node = stack.pop();
            if (!node || (startStrict ? node.start >= end : node.start > end)) {
                return;
            }
            if (endStrict ? node.end > start : node.end >= start) {
                yield [node.start, node.end, node.value];
            }
            current = node.right;
        }
    }

    /** One root-to-leaf descent: O(log n) even without a match. */
    hasOverlap(start: number, end: number): boolean {
        this.validate(start, end);
        const open = this.#halfOpen;
        let node = this.#root;
        while (node) {
            const startsInTime = open ? node.start < end : node.start <= end;
            if (startsInTime && (open ? node.end > start : node.end >= start)) {
                return true;
            }
            // If the left subtree reaches `start` but holds no match, every
            // interval to the right starts too late as well.
            const max = node.left?.max ?? -Infinity;
            node = (open ? max > start : max >= start) ? node.left : node.right;
        }
        return false;
    }
}
