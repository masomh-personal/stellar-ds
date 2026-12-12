import {
    assertPositiveInt,
    assertString,
    MAX_COLLECTION_CAPACITY,
} from "./internal/validation.js";

/**
 * Fixed-memory frequency estimator for strings. Stores no keys and cannot be
 * iterated. Collisions may overestimate a count. O(width × depth) space.
 * @example
 * ```ts
 * import { CountMinSketch } from "stellar-ds/count-min-sketch";
 * const traffic = new CountMinSketch(1024,4);
 * traffic.add("/docs").add("/docs").estimate("/docs"); // 2
 * ```
 */
export class CountMinSketch {
    readonly #width: number;
    readonly #depth: number;
    readonly #counts: Float64Array;
    #size = 0;
    /** Allocates zero counters in O(width × depth).
     * @param width - Positive counters per row.
     * @param depth - Number of rows, between 1 and 64.
     * @throws {TypeError} For non-numeric dimensions.
     * @throws {RangeError} For invalid dimensions or more than 2^30 counters.
     */
    constructor(width: number, depth: number) {
        assertPositiveInt(depth, "CountMinSketch depth", 64);
        assertPositiveInt(
            width,
            "CountMinSketch width",
            Math.floor(MAX_COLLECTION_CAPACITY / depth)
        );
        this.#width = width;
        this.#depth = depth;
        this.#counts = new Float64Array(width * depth);
    }
    /** Counters per row in O(1). */
    get width(): number {
        return this.#width;
    }
    /** Hash row count in O(1). */
    get depth(): number {
        return this.#depth;
    }
    /** Number of events, including duplicates, in O(1). */
    get size(): number {
        return this.#size;
    }
    /** Whether no events have been recorded, in O(1). */
    get isEmpty(): boolean {
        return !this.#size;
    }
    /** Records one event in O(depth × (1 + key length)).
     * @param key - Event identifier.
     * @returns This sketch.
     * @throws {TypeError} For non-string keys.
     */
    add(key: string): this {
        assertString(key, "CountMinSketch.add() key");
        this.#probe(key, true);
        this.#size++;
        return this;
    }
    /** Takes the minimum row count in O(depth × (1 + key length)).
     * @param key - Event identifier.
     * @returns An upper estimate, possibly positive for unseen keys.
     * @throws {TypeError} For non-string keys.
     */
    estimate(key: string): number {
        assertString(key, "CountMinSketch.estimate() key");
        return this.#probe(key, false);
    }
    #probe(key: string, write: boolean): number {
        let min = Infinity;
        for (let row = 0; row < this.depth; row++) {
            let hash = 0x811c9dc5 ^ Math.imul(row, 0x9e3779b9);
            for (let i = 0; i < key.length; i++)
                hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193);
            // Mix high bits into low bits before reducing to a power-of-two width.
            hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
            const index =
                row * this.width +
                (((hash ^ (hash >>> 13)) >>> 0) % this.width);
            const count = this.#counts[index]!;
            if (write) this.#counts[index] = count + 1;
            min = Math.min(min, count);
        }
        return min;
    }
    /** Zeros all counters in O(width × depth).
     * @returns This sketch.
     */
    clear(): this {
        this.#counts.fill(0);
        this.#size = 0;
        return this;
    }
}
