import { checkedIterator } from "./internal/iteration.js";
import { normalizeKey } from "./internal/keys.js";
import { assertFiniteNumber } from "./internal/validation.js";

/**
 * Axis-aligned rectangle. Both edges are included, so a point has equal minimum
 * and maximum.
 */
export interface BoundingBox {
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
}

const MAX_CHILDREN = 9;
const MIN_CHILDREN = 4;

interface Rect {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}

interface Entry<T> extends Rect {
    item: T;
    height: 0;
    parent: Node<T> | undefined;
}

interface Node<T> extends Rect {
    /** 1 for a leaf, whose children are entries. */
    height: number;
    children: Child<T>[];
    parent: Node<T> | undefined;
}

type Child<T> = Node<T> | Entry<T>;

function readBox(box: BoundingBox, method: string): Rect {
    if (typeof box !== "object" || box === null) {
        throw new TypeError(
            `SpatialIndex ${method}() box must be an object, received ${box === null ? "null" : typeof box}`
        );
    }
    // Each property is read once, so a getter cannot change its answer later.
    const { minX, minY, maxX, maxY } = box;
    const rect = { minX, minY, maxX, maxY };
    // Messages are built only on failure: building them per call is slow.
    if (
        !Number.isFinite(minX) ||
        !Number.isFinite(minY) ||
        !Number.isFinite(maxX) ||
        !Number.isFinite(maxY) ||
        minX > maxX ||
        minY > maxY
    ) {
        rejectBox(rect, method);
    }
    return rect;
}

function rejectBox(rect: Rect, method: string): never {
    const label = `SpatialIndex ${method}() box`;
    assertFiniteNumber(rect.minX, `${label} minX`);
    assertFiniteNumber(rect.minY, `${label} minY`);
    assertFiniteNumber(rect.maxX, `${label} maxX`);
    assertFiniteNumber(rect.maxY, `${label} maxY`);
    throw new RangeError(
        `${label} expects minX <= maxX and minY <= maxY, received [${rect.minX}, ${rect.minY}, ${rect.maxX}, ${rect.maxY}]`
    );
}

function intersects(a: Rect, b: Rect): boolean {
    return (
        a.minX <= b.maxX &&
        a.maxX >= b.minX &&
        a.minY <= b.maxY &&
        a.maxY >= b.minY
    );
}

function contains(outer: Rect, inner: Rect): boolean {
    return (
        outer.minX <= inner.minX &&
        outer.maxX >= inner.maxX &&
        outer.minY <= inner.minY &&
        outer.maxY >= inner.maxY
    );
}

function extend(target: Rect, by: Rect): void {
    if (by.minX < target.minX) target.minX = by.minX;
    if (by.minY < target.minY) target.minY = by.minY;
    if (by.maxX > target.maxX) target.maxX = by.maxX;
    if (by.maxY > target.maxY) target.maxY = by.maxY;
}

function copyRect(target: Rect, from: Rect): void {
    target.minX = from.minX;
    target.minY = from.minY;
    target.maxX = from.maxX;
    target.maxY = from.maxY;
}

function emptyRect(): Rect {
    return {
        minX: Infinity,
        minY: Infinity,
        maxX: -Infinity,
        maxY: -Infinity,
    };
}

// Huge coordinates can make these Infinity or NaN. That only weakens how
// children are grouped, never which ones a search finds.
function area(a: Rect): number {
    return (a.maxX - a.minX) * (a.maxY - a.minY);
}

function margin(a: Rect): number {
    return a.maxX - a.minX + (a.maxY - a.minY);
}

function unionArea(a: Rect, b: Rect): number {
    return (
        (Math.max(a.maxX, b.maxX) - Math.min(a.minX, b.minX)) *
        (Math.max(a.maxY, b.maxY) - Math.min(a.minY, b.minY))
    );
}

function overlapArea(a: Rect, b: Rect): number {
    const width = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
    const height = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
    return width > 0 && height > 0 ? width * height : 0;
}

/** Recomputes a node's bounds. Returns whether they changed. */
function refit<T>(node: Node<T>): boolean {
    const { minX, minY, maxX, maxY } = node;
    node.minX = Infinity;
    node.minY = Infinity;
    node.maxX = -Infinity;
    node.maxY = -Infinity;
    for (const child of node.children) {
        extend(node, child);
    }
    return (
        node.minX !== minX ||
        node.minY !== minY ||
        node.maxX !== maxX ||
        node.maxY !== maxY
    );
}

function createNode<T>(height: number, children: Child<T>[]): Node<T> {
    const node: Node<T> = {
        minX: Infinity,
        minY: Infinity,
        maxX: -Infinity,
        maxY: -Infinity,
        height,
        children,
        parent: undefined,
    };
    for (const child of children) {
        child.parent = node;
        extend(node, child);
    }
    return node;
}

function createEntry<T>(item: T, { minX, minY, maxX, maxY }: Rect): Entry<T> {
    return { minX, minY, maxX, maxY, item, height: 0, parent: undefined };
}

const byX = (a: Rect, b: Rect): number => a.minX - b.minX || a.maxX - b.maxX;
const byY = (a: Rect, b: Rect): number => a.minY - b.minY || a.maxY - b.maxY;

// Scratch space for splits, which never overlap: no user code runs inside one.
const prefixes: Rect[] = Array.from({ length: MAX_CHILDREN + 1 }, emptyRect);
const suffixes: Rect[] = Array.from({ length: MAX_CHILDREN + 1 }, emptyRect);

/** Fills `prefixes[i]` with the bounds of 0..i and `suffixes[i]` of i..end. */
function sweep(children: readonly Rect[]): void {
    const last = children.length - 1;
    copyRect(prefixes[0] as Rect, children[0] as Rect);
    copyRect(suffixes[last] as Rect, children[last] as Rect);
    for (let i = 1; i <= last; i++) {
        const forward = prefixes[i] as Rect;
        copyRect(forward, prefixes[i - 1] as Rect);
        extend(forward, children[i] as Rect);
        const backward = suffixes[last - i] as Rect;
        copyRect(backward, suffixes[last - i + 1] as Rect);
        extend(backward, children[last - i] as Rect);
    }
}

/** Total margin over every legal cut, used to choose the split axis. */
function marginSum(children: readonly Rect[]): number {
    sweep(children);
    let sum = 0;
    for (let cut = MIN_CHILDREN; cut <= children.length - MIN_CHILDREN; cut++) {
        sum +=
            margin(prefixes[cut - 1] as Rect) + margin(suffixes[cut] as Rect);
    }
    return sum;
}

/** An R*-style split: reorders `children` and returns where to cut them. */
function chooseSplit(children: Rect[]): number {
    const xSum = marginSum(children.sort(byX));
    const ySum = marginSum(children.sort(byY));
    if (xSum < ySum) {
        children.sort(byX);
    }
    sweep(children);
    let best = MIN_CHILDREN;
    let bestOverlap = Infinity;
    let bestArea = Infinity;
    for (let cut = MIN_CHILDREN; cut <= children.length - MIN_CHILDREN; cut++) {
        const left = prefixes[cut - 1] as Rect;
        const right = suffixes[cut] as Rect;
        const overlap = overlapArea(left, right);
        const total = area(left) + area(right);
        if (
            overlap < bestOverlap ||
            (overlap === bestOverlap && total < bestArea)
        ) {
            best = cut;
            bestOverlap = overlap;
            bestArea = total;
        }
    }
    return best;
}

type Key = (rect: Rect) => number;

const byMinX: Key = (rect) => rect.minX;
const byMinY: Key = (rect) => rect.minY;

/**
 * Quickselect: reorders `items[from..to)` so that nothing before `at` has a
 * larger key than anything from `at` onwards.
 */
function select<T extends Rect>(
    items: T[],
    at: number,
    from: number,
    to: number,
    key: Key
): void {
    let low = from;
    let high = to - 1;
    while (high > low) {
        // The median of three keeps sorted input away from the worst case.
        const a = key(items[low] as T);
        const b = key(items[(low + high) >>> 1] as T);
        const c = key(items[high] as T);
        const pivot = Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
        let i = low;
        let j = high;
        while (i <= j) {
            while (key(items[i] as T) < pivot) i++;
            while (key(items[j] as T) > pivot) j--;
            if (i <= j) {
                const swap = items[i] as T;
                items[i++] = items[j] as T;
                items[j--] = swap;
            }
        }
        if (at <= j) {
            high = j;
        } else if (at >= i) {
            low = i;
        } else {
            return;
        }
    }
}

/** Partitions `items` at each of the ascending `cuts`, halving as it goes. */
function selectAll<T extends Rect>(
    items: T[],
    cuts: readonly number[],
    key: Key,
    from: number,
    to: number,
    first = 0,
    last = cuts.length
): void {
    if (first >= last) {
        return;
    }
    const middle = (first + last) >>> 1;
    const at = cuts[middle] as number;
    select(items, at, from, to, key);
    selectAll(items, cuts, key, from, at, first, middle);
    selectAll(items, cuts, key, at, to, middle + 1, last);
}

/** Where to cut `length` items into groups of four to nine. */
function groupEnds(length: number): number[] {
    const ends: number[] = [];
    for (let at = 0; at < length;) {
        const left = length - at;
        // Halve the tail rather than leave a group below the minimum.
        at +=
            left > MAX_CHILDREN && left < MAX_CHILDREN + MIN_CHILDREN
                ? Math.ceil(left / 2)
                : Math.min(left, MAX_CHILDREN);
        ends.push(at);
    }
    return ends;
}

/** Sort-Tile-Recursive packing of one tree level. */
function pack<T>(children: Child<T>[], height: number): Node<T>[] {
    const nodeCount = Math.ceil(children.length / MAX_CHILDREN);
    const sliceSize = Math.ceil(Math.sqrt(nodeCount)) * MAX_CHILDREN;
    const sliceEnds: number[] = [];
    for (let at = 0; at < children.length;) {
        at += sliceSize;
        // Absorb a short final slice into this one.
        if (children.length - at < MIN_CHILDREN) {
            at = children.length;
        }
        sliceEnds.push(at);
    }
    selectAll(children, sliceEnds, byMinX, 0, children.length);
    const nodes: Node<T>[] = [];
    let start = 0;
    for (const end of sliceEnds) {
        const slice = children.slice(start, end);
        const ends = groupEnds(slice.length);
        selectAll(slice, ends, byMinY, 0, slice.length);
        let from = 0;
        for (const to of ends) {
            nodes.push(createNode(height, slice.slice(from, to)));
            from = to;
        }
        start = end;
    }
    return nodes;
}

/** Adds every item under `start`, with no further box tests. */
function collect<T>(start: Node<T>, result: T[]): void {
    const stack: Node<T>[] = [start];
    while (stack.length > 0) {
        const node = stack.pop() as Node<T>;
        for (const child of node.children) {
            if (node.height === 1) {
                result.push((child as Entry<T>).item);
            } else {
                stack.push(child as Node<T>);
            }
        }
    }
}

/**
 * Finds what lies inside a rectangle among items that have a position and size,
 * and keeps up as they move, for example drivers on a map.
 *
 * A dynamic R-tree plus an item index: items are looked up like `Map` keys, so
 * moving or removing one needs only the item, not its old box. Boxes are
 * copied, and edges that touch count as overlapping. O(n) space.
 *
 * @typeParam T - Item type.
 *
 * @example
 * ```ts
 * import { SpatialIndex } from "stellar-ds/spatial-index";
 *
 * const drivers = new SpatialIndex<string>();
 * drivers.set("ada", { minX: 2, minY: 3, maxX: 2, maxY: 3 });
 * drivers.search({ minX: 0, minY: 0, maxX: 5, maxY: 5 }); // ["ada"]
 * drivers.set("ada", { minX: 8, minY: 8, maxX: 8, maxY: 8 });
 * drivers.hasOverlap({ minX: 0, minY: 0, maxX: 5, maxY: 5 }); // false
 * ```
 */
export class SpatialIndex<T> {
    readonly #entries = new Map<T, Entry<T>>();
    #root: Node<T> = createNode<T>(1, []);
    #version = 0;

    /**
     * Creates an index. Initial entries are packed in one pass, which is usually
     * faster than adding them one by one.
     *
     * Time complexity: expected O(n log n).
     *
     * @param initialEntries - Optional `[item, box]` pairs, later ones win.
     * @throws {TypeError} If a box or coordinate has the wrong type.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    constructor(initialEntries?: Iterable<readonly [T, BoundingBox]>) {
        if (initialEntries === undefined) {
            return;
        }
        for (const [item, box] of initialEntries) {
            const rect = readBox(box, "constructor");
            const key = normalizeKey(item);
            this.#entries.set(key, createEntry(key, rect));
        }
        let level: Child<T>[] = [...this.#entries.values()];
        let height = 1;
        while (level.length > MAX_CHILDREN) {
            level = pack(level, height);
            height++;
        }
        this.#root = createNode(height, level);
    }

    /**
     * Creates an index from `[item, box]` entries.
     *
     * Time complexity: expected O(n log n).
     *
     * @param entries - `[item, box]` pairs.
     * @returns A new index.
     * @throws {TypeError} If a box or coordinate has the wrong type.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    static from<T>(
        entries: Iterable<readonly [T, BoundingBox]>
    ): SpatialIndex<T> {
        return new SpatialIndex<T>(entries);
    }

    /**
     * Number of items.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#entries.size;
    }

    /**
     * Whether the index has no items.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#entries.size === 0;
    }

    /**
     * Returns whether `item` is indexed.
     *
     * Time complexity: expected O(1).
     *
     * @param item - Item to check.
     */
    has(item: T): boolean {
        return this.#entries.has(item);
    }

    /**
     * Returns a copy of the box of `item`, or `undefined` if absent.
     *
     * Time complexity: expected O(1).
     *
     * @param item - Item to look up.
     */
    get(item: T): BoundingBox | undefined {
        const entry = this.#entries.get(item);
        return entry === undefined
            ? undefined
            : {
                  minX: entry.minX,
                  minY: entry.minY,
                  maxX: entry.maxX,
                  maxY: entry.maxY,
              };
    }

    /**
     * Adds `item`, or moves it if already indexed. A short move inside the
     * same group is updated in place. Moving an item does not invalidate
     * iterators.
     *
     * Time complexity: typically O(log n).
     *
     * @param item - Item to add or move.
     * @param box - Its position and size.
     * @returns `this` for method chaining.
     * @throws {TypeError} If the box or a coordinate has the wrong type.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    set(item: T, box: BoundingBox): this {
        const rect = readBox(box, "set");
        const entry = this.#entries.get(item);
        if (entry === undefined) {
            const key = normalizeKey(item);
            const added = createEntry(key, rect);
            this.#entries.set(key, added);
            this.#insert(added);
            this.#version++;
            return this;
        }
        const leaf = entry.parent as Node<T>;
        const staysPut = leaf === this.#root || contains(leaf, rect);
        if (!staysPut) {
            this.#detach(entry);
        }
        entry.minX = rect.minX;
        entry.minY = rect.minY;
        entry.maxX = rect.maxX;
        entry.maxY = rect.maxY;
        if (staysPut) {
            let node: Node<T> | undefined = leaf;
            while (node !== undefined && refit(node)) {
                node = node.parent;
            }
        } else {
            this.#insert(entry);
        }
        return this;
    }

    /**
     * Removes `item` if indexed.
     *
     * Time complexity: typically O(log n).
     *
     * @param item - Item to remove.
     * @returns Whether the item existed.
     */
    delete(item: T): boolean {
        const entry = this.#entries.get(item);
        if (entry === undefined) {
            return false;
        }
        this.#entries.delete(item);
        this.#detach(entry);
        this.#version++;
        return true;
    }

    /**
     * Returns every item whose box overlaps or touches `box`, in no particular
     * order. The result is a snapshot, so the index can be changed while
     * looping over it.
     *
     * Time complexity: typically O(log n + k) for k results, up to O(n).
     *
     * @param box - Area to search.
     * @returns A fresh array of items.
     * @throws {TypeError} If the box or a coordinate has the wrong type.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    search(box: BoundingBox): T[] {
        const query = readBox(box, "search");
        const result: T[] = [];
        const stack: Node<T>[] = [this.#root];
        while (stack.length > 0) {
            const node = stack.pop() as Node<T>;
            const children = node.children;
            for (let i = 0; i < children.length; i++) {
                const child = children[i] as Child<T>;
                if (!intersects(query, child)) {
                    continue;
                }
                if (node.height === 1) {
                    result.push((child as Entry<T>).item);
                } else if (contains(query, child)) {
                    collect(child as Node<T>, result);
                } else {
                    stack.push(child as Node<T>);
                }
            }
        }
        return result;
    }

    /**
     * Returns whether any item overlaps or touches `box`, stopping at the first.
     *
     * Time complexity: typically O(log n), up to O(n).
     *
     * @param box - Area to check.
     * @throws {TypeError} If the box or a coordinate has the wrong type.
     * @throws {RangeError} For reversed or nonfinite bounds.
     */
    hasOverlap(box: BoundingBox): boolean {
        const query = readBox(box, "hasOverlap");
        const stack: Node<T>[] = [this.#root];
        while (stack.length > 0) {
            const node = stack.pop() as Node<T>;
            for (const child of node.children) {
                if (!intersects(query, child)) {
                    continue;
                }
                // Every node holds at least one item, so covering one is enough.
                if (node.height === 1 || contains(query, child)) {
                    return true;
                }
                stack.push(child as Node<T>);
            }
        }
        return false;
    }

    /**
     * Removes all items.
     *
     * Time complexity: O(n) or better.
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.size > 0) {
            this.#entries.clear();
            this.#root = createNode<T>(1, []);
            this.#version++;
        }
        return this;
    }

    /**
     * Returns all `[item, box]` entries in the order items were added.
     *
     * Time complexity: O(n).
     *
     * @returns A fresh array.
     */
    toArray(): [T, BoundingBox][] {
        return Array.from(this);
    }

    /**
     * Iterates over `[item, box]` entries in the order items were added.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If an item is added or removed during iteration.
     */
    [Symbol.iterator](): IterableIterator<[T, BoundingBox]> {
        return checkedIterator(
            "SpatialIndex",
            () => this.#version,
            this.#walk()
        );
    }

    *#walk(): IterableIterator<[T, BoundingBox]> {
        for (const { item, minX, minY, maxX, maxY } of this.#entries.values()) {
            yield [item, { minX, minY, maxX, maxY }];
        }
    }

    /** Places an entry, or a subtree being reinserted, at its own height. */
    #insert(child: Child<T>): void {
        let node = this.#root;
        extend(node, child);
        while (node.height > child.height + 1) {
            let best = node.children[0] as Node<T>;
            let bestGrowth = Infinity;
            let bestArea = Infinity;
            for (const option of node.children as Node<T>[]) {
                const size = area(option);
                const growth = unionArea(option, child) - size;
                if (
                    growth < bestGrowth ||
                    (growth === bestGrowth && size < bestArea)
                ) {
                    best = option;
                    bestGrowth = growth;
                    bestArea = size;
                }
            }
            node = best;
            extend(node, child);
        }
        node.children.push(child);
        child.parent = node;
        this.#splitUpward(node);
    }

    #splitUpward(start: Node<T>): void {
        let node = start;
        while (node.children.length > MAX_CHILDREN) {
            const cut = chooseSplit(node.children);
            const sibling = createNode(node.height, node.children.splice(cut));
            refit(node);
            const parent = node.parent;
            if (parent === undefined) {
                this.#root = createNode(node.height + 1, [node, sibling]);
                return;
            }
            sibling.parent = parent;
            parent.children.push(sibling);
            node = parent;
        }
    }

    /** Unlinks an entry and repairs any group left too small. */
    #detach(entry: Entry<T>): void {
        const orphans: Child<T>[] = [];
        let node = entry.parent as Node<T>;
        node.children.splice(node.children.indexOf(entry), 1);
        entry.parent = undefined;
        while (node.parent !== undefined) {
            const parent: Node<T> = node.parent;
            if (node.children.length < MIN_CHILDREN) {
                parent.children.splice(parent.children.indexOf(node), 1);
                for (const child of node.children) {
                    orphans.push(child);
                }
            } else {
                refit(node);
            }
            node = parent;
        }
        refit(node);
        // Tallest first: collection ran bottom-up, so reverse it. A branching
        // root has two or more children and lost at most one, so each orphan
        // still has somewhere to go.
        for (let i = orphans.length - 1; i >= 0; i--) {
            this.#insert(orphans[i] as Child<T>);
        }
        while (this.#root.height > 1 && this.#root.children.length === 1) {
            this.#root = this.#root.children[0] as Node<T>;
            this.#root.parent = undefined;
        }
    }
}
