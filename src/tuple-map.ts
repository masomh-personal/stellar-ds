import { checkedIterator } from "./internal/iteration.js";
import { normalizeKey } from "./internal/keys.js";

/**
 * Any leading part of a key `K`, from `[]` up to the whole key.
 *
 * @typeParam K - Tuple key type.
 */
export type TuplePrefix<K extends readonly unknown[]> = K extends readonly [
    infer Head,
    ...infer Tail,
]
    ? [] | [Head, ...TuplePrefix<Tail>]
    : number extends K["length"]
      ? K[number][]
      : K extends readonly []
        ? []
        : K extends readonly [(infer Head)?, ...infer Tail]
          ? [] | [Head, ...TuplePrefix<Tail>]
          : [];

// Every level but the last holds another Map. The last holds values.
type Level = Map<unknown, unknown>;

/**
 * Checks that `value` is an array and reads its length once, since a proxy can
 * report anything.
 */
function checkedLength(
    value: unknown,
    method: string,
    noun: "key" | "prefix"
): number {
    if (!Array.isArray(value)) {
        throw new TypeError(
            `TupleMap ${method}() ${noun} must be an array, received ${value === null ? "null" : typeof value}`
        );
    }
    const length = value.length;
    // Only a prefix may be empty.
    if (!Number.isInteger(length) || length < (noun === "key" ? 1 : 0)) {
        throw new RangeError(
            `TupleMap ${method}() ${noun} must have ${noun === "key" ? "at least one part" : "a valid length"}, received length ${String(length)}`
        );
    }
    return length;
}

/**
 * Reads every part by index before the map is touched, so a getter that throws
 * or changes the map cannot leave a write half done or a read out of date.
 */
function copyParts(
    value: unknown,
    method: string,
    noun: "key" | "prefix" = "key"
): unknown[] {
    const length = checkedLength(value, method, noun);
    // Sized up front: growing an empty array reserves far more than a key needs.
    const parts = new Array<unknown>(length);
    for (let i = 0; i < length; i++) {
        parts[i] = (value as readonly unknown[])[i];
    }
    return parts;
}

/**
 * Map keyed by several values together, for example `[productId, region]`.
 *
 * Each part is compared like a `Map` key, so `1` and `"1"` differ and objects
 * match by reference. Keys of different lengths are different keys. Stored as
 * nested maps, one tree per key length, so keys that share their leading parts
 * share storage. Iteration does not follow insertion order: it goes through one
 * key length at a time, grouping keys by their leading parts.
 *
 * @typeParam K - Tuple key type, such as `[string, string]`.
 * @typeParam V - Value type.
 *
 * @example
 * ```ts
 * import { TupleMap } from "stellar-ds/tuple-map";
 *
 * const stock = new TupleMap<[product: string, region: string], number>();
 * stock.set(["kb-1", "eu"], 4).set(["kb-1", "us"], 9);
 * stock.get(["kb-1", "us"]); // 9
 * [...stock.prefixEntries(["kb-1"])].length; // 2
 * ```
 */
export class TupleMap<K extends readonly [unknown, ...unknown[]], V> {
    // One tree per key length, so ["a"] and ["a", "b"] cannot collide.
    readonly #roots = new Map<number, Level>();
    #size = 0;
    #version = 0;

    /**
     * Creates a map.
     *
     * Time complexity: O(n * m) for n entries with m-part keys.
     *
     * @param initialEntries - Optional `[key, value]` pairs, later ones win.
     * @throws {TypeError} If a key is not an array.
     * @throws {RangeError} If a key is empty.
     */
    constructor(initialEntries?: Iterable<readonly [K, V]>) {
        if (initialEntries !== undefined) {
            for (const [key, value] of initialEntries) {
                this.set(key, value);
            }
        }
    }

    /**
     * Creates a map from `[key, value]` entries.
     *
     * Time complexity: O(n * m).
     *
     * @param entries - `[key, value]` pairs.
     * @returns A new map.
     * @throws {TypeError} If a key is not an array.
     * @throws {RangeError} If a key is empty.
     */
    static from<K extends readonly [unknown, ...unknown[]], V>(
        entries: Iterable<readonly [K, V]>
    ): TupleMap<K, V> {
        return new TupleMap<K, V>(entries);
    }

    /**
     * Number of entries.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether the map has no entries.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * Returns whether `key` is present.
     *
     * Time complexity: expected O(m) for m key parts.
     *
     * @param key - Key to check.
     * @throws {TypeError} If `key` is not an array.
     * @throws {RangeError} If `key` is empty.
     */
    has(key: K): boolean {
        const parts = copyParts(key, "has");
        return this.#leaf(parts)?.has(parts[parts.length - 1]) ?? false;
    }

    /**
     * Returns the value for `key`, or `undefined` if absent.
     *
     * Time complexity: expected O(m) for m key parts.
     *
     * @param key - Key to look up.
     * @throws {TypeError} If `key` is not an array.
     * @throws {RangeError} If `key` is empty.
     */
    get(key: K): V | undefined {
        const parts = copyParts(key, "get");
        return this.#leaf(parts)?.get(parts[parts.length - 1]) as V | undefined;
    }

    /**
     * Inserts or updates `key`. The array is read, not kept, so changing it
     * afterwards does not affect the map. Updating a value does not invalidate
     * iterators.
     *
     * Time complexity: expected O(m) for m key parts.
     *
     * @param key - Key to insert or update.
     * @param value - Value to store.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `key` is not an array.
     * @throws {RangeError} If `key` is empty.
     */
    set(key: K, value: V): this {
        const parts = copyParts(key, "set");
        const length = parts.length;
        let level = this.#roots.get(length);
        if (level === undefined) {
            level = new Map();
            this.#roots.set(length, level);
        }
        for (let i = 0; i < length - 1; i++) {
            let next = level.get(parts[i]) as Level | undefined;
            if (next === undefined) {
                next = new Map();
                level.set(parts[i], next);
            }
            level = next;
        }
        const before = level.size;
        level.set(parts[length - 1], value);
        if (level.size !== before) {
            this.#size++;
            this.#version++;
        }
        return this;
    }

    /**
     * Removes `key` if present, along with any levels left empty.
     *
     * Time complexity: expected O(m) for m key parts.
     *
     * @param key - Key to delete.
     * @returns Whether the key existed.
     * @throws {TypeError} If `key` is not an array.
     * @throws {RangeError} If `key` is empty.
     */
    delete(key: K): boolean {
        const parts = copyParts(key, "delete");
        const length = parts.length;
        const path: Level[] = [];
        let level = this.#roots.get(length);
        for (let i = 0; level !== undefined && i < length - 1; i++) {
            path.push(level);
            level = level.get(parts[i]) as Level | undefined;
        }
        if (level === undefined || !level.delete(parts[length - 1])) {
            return false;
        }
        for (let i = path.length - 1; i >= 0 && level.size === 0; i--) {
            level = path[i] as Level;
            level.delete(parts[i]);
        }
        if (level.size === 0) {
            this.#roots.delete(length);
        }
        this.#size--;
        this.#version++;
        return true;
    }

    /**
     * Removes all entries.
     *
     * Time complexity: O(n) or better.
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0) {
            this.#roots.clear();
            this.#size = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Iterates over the entries whose key starts with `prefix`, including a key
     * equal to it. An empty prefix matches everything.
     *
     * Time complexity: expected O(d * (p + 1) + k * m) for a prefix of p parts,
     * k matching entries of up to m parts and d distinct key lengths.
     *
     * @param prefix - Leading key parts.
     * @returns An iterator of `[key, value]` entries with fresh key arrays.
     * @throws {TypeError} If `prefix` is not an array.
     * @throws {Error} If the map is modified during iteration.
     */
    prefixEntries(prefix: Readonly<TuplePrefix<K>>): IterableIterator<[K, V]> {
        const parts = copyParts(prefix, "prefixEntries", "prefix");
        // Yielded keys copy the prefix, so give it the `-0` handling of `Map`.
        return this.#checked(this.#walk(parts.map(normalizeKey)));
    }

    /**
     * Iterates over all keys, each a fresh array.
     *
     * Time complexity: O(n * m).
     *
     * @throws {Error} If the map is modified during iteration.
     */
    keys(): IterableIterator<K> {
        return this.#checked(pick(this.#walk([]), 0)) as IterableIterator<K>;
    }

    /**
     * Iterates over all values.
     *
     * Time complexity: O(n * m).
     *
     * @throws {Error} If the map is modified during iteration.
     */
    values(): IterableIterator<V> {
        return this.#checked(pick(this.#walk([]), 1)) as IterableIterator<V>;
    }

    /**
     * Iterates over all `[key, value]` entries.
     *
     * Time complexity: O(n * m).
     *
     * @throws {Error} If the map is modified during iteration.
     */
    entries(): IterableIterator<[K, V]> {
        return this.#checked(this.#walk([]));
    }

    /**
     * Returns all entries.
     *
     * Time complexity: O(n * m).
     *
     * @returns A fresh array of `[key, value]` entries.
     */
    toArray(): [K, V][] {
        return Array.from(this);
    }

    /**
     * Iterates over all `[key, value]` entries.
     *
     * Time complexity: O(n * m).
     *
     * @throws {Error} If the map is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return this.entries();
    }

    #leaf(parts: readonly unknown[]): Level | undefined {
        let level = this.#roots.get(parts.length);
        for (let i = 0; level !== undefined && i < parts.length - 1; i++) {
            level = level.get(parts[i]) as Level | undefined;
        }
        return level;
    }

    #checked<T>(items: Iterable<T>): IterableIterator<T> {
        return checkedIterator("TupleMap", () => this.#version, items);
    }

    *#walk(prefix: unknown[]): IterableIterator<[K, V]> {
        for (const [length, root] of this.#roots) {
            if (length < prefix.length) {
                continue;
            }
            // Follow the prefix. A full-length prefix ends on a value.
            let node: unknown = root;
            let found = true;
            for (const part of prefix) {
                const level = node as Level;
                if (!level.has(part)) {
                    found = false;
                    break;
                }
                node = level.get(part);
            }
            if (!found) {
                continue;
            }
            if (prefix.length === length) {
                yield [[...prefix] as unknown as K, node as V];
                continue;
            }
            yield* descend<K, V>(node as Level, prefix, length);
        }
    }
}

function* pick<K, V>(
    entries: Iterable<[K, V]>,
    index: 0 | 1
): IterableIterator<K | V> {
    for (const entry of entries) {
        yield entry[index];
    }
}

// A stack rather than recursion, so very long keys cannot overflow.
function* descend<K, V>(
    start: Level,
    prefix: readonly unknown[],
    length: number
): IterableIterator<[K, V]> {
    const path = [...prefix];
    const stack = [start.entries()];
    while (stack.length > 0) {
        const next = (stack.at(-1) as MapIterator<[unknown, unknown]>).next();
        if (next.done === true) {
            stack.pop();
            if (stack.length > 0) {
                path.pop();
            }
            continue;
        }
        const [part, child] = next.value;
        if (path.length === length - 1) {
            yield [[...path, part] as unknown as K, child as V];
        } else {
            path.push(part);
            stack.push((child as Level).entries());
        }
    }
}
