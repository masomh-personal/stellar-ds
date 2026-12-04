import { MAX_RING_BUFFER_CAPACITY } from "./internal/capacity.js";

const MAX_BIT_SET_CAPACITY = MAX_RING_BUFFER_CAPACITY;

function popcount32(x: number): number {
    let v = x - ((x >>> 1) & 0x55555555);
    v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
    return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function assertValidIndex(index: number, method: string): void {
    if (
        typeof index !== "number" ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= MAX_BIT_SET_CAPACITY
    ) {
        throw new RangeError(
            `BitSet.${method}() index must be a non-negative integer < ${MAX_BIT_SET_CAPACITY}, received ${String(index)}`
        );
    }
}

function assertBitSetInstance(
    other: unknown,
    method: string
): asserts other is BitSet {
    if (!(other instanceof BitSet)) {
        throw new TypeError(
            `BitSet.${method}() expects a BitSet instance, received ${typeof other}`
        );
    }
}

/**
 * Compact bit set backed by a dynamically growing `Uint32Array`.
 *
 * Represents sets of non-negative integers using 1 bit per element (~32x
 * smaller than `boolean[]` or `Set<number>`), supporting O(1) bit queries and
 * word-level bitwise set operations (`union`, `intersection`, `difference`,
 * `symmetricDifference`).
 *
 * @example
 * ```ts
 * import { BitSet } from "stellar-ds/bit-set";
 *
 * const a = BitSet.from([1, 3, 5]);
 * const b = BitSet.from([3, 4, 5]);
 * a.intersection(b).toArray(); // [3, 5]
 * a.union(b).size; // 4
 * ```
 */
export class BitSet {
    #words: Uint32Array;
    #size = 0;
    #version = 0;

    /**
     * Creates a new empty `BitSet`.
     *
     * Time complexity: O(initialBits / 32).
     *
     * @param initialBits - Optional initial bit capacity hint (non-negative integer `<= 1073741824`).
     * @throws {RangeError} If `initialBits` is not a non-negative integer `<= 1073741824`.
     */
    constructor(initialBits?: number) {
        if (initialBits === undefined) {
            this.#words = new Uint32Array(0);
            return;
        }
        if (
            typeof initialBits !== "number" ||
            !Number.isInteger(initialBits) ||
            initialBits < 0 ||
            initialBits > MAX_BIT_SET_CAPACITY
        ) {
            throw new RangeError(
                `BitSet initialBits must be a non-negative integer <= ${MAX_BIT_SET_CAPACITY}, received ${String(initialBits)}`
            );
        }
        const wordCount = initialBits === 0 ? 0 : ((initialBits - 1) >>> 5) + 1;
        this.#words = new Uint32Array(wordCount);
    }

    /**
     * Creates a `BitSet` with bits set for every index in `indices`.
     *
     * Time complexity: O(n).
     *
     * @param indices - Iterable of non-negative integer bit indices.
     * @returns A new `BitSet`.
     * @throws {RangeError} If any index is not a non-negative integer `< 1073741824`.
     */
    static from(indices: Iterable<number>): BitSet {
        const bitSet = new BitSet();
        for (const index of indices) {
            bitSet.set(index);
        }
        return bitSet;
    }

    /**
     * Number of set (`1`) bits in the bit set.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether no bits are set.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * Current allocated bit capacity (always a multiple of 32).
     *
     * Time complexity: O(1).
     */
    get bitLength(): number {
        return this.#words.length * 32;
    }

    /**
     * Returns whether the bit at `index` is set (`1`).
     *
     * Returns `false` for out-of-bounds or non-integer indices without throwing.
     *
     * Time complexity: O(1).
     *
     * @param index - Non-negative integer bit index.
     * @returns `true` if the bit is set, `false` otherwise.
     */
    has(index: number): boolean {
        if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= MAX_BIT_SET_CAPACITY
        ) {
            return false;
        }
        const wordIndex = index >>> 5;
        if (wordIndex >= this.#words.length) {
            return false;
        }
        return ((this.#words[wordIndex] as number) & (1 << (index & 31))) !== 0;
    }

    /**
     * Sets the bit at `index` to `1`, growing the backing `Uint32Array` if needed.
     *
     * Time complexity: O(1) amortized.
     *
     * @param index - Non-negative integer bit index `< 1073741824`.
     * @returns `this` for method chaining.
     * @throws {RangeError} If `index` is not a non-negative integer `< 1073741824`.
     */
    set(index: number): this {
        assertValidIndex(index, "set");
        const wordIndex = index >>> 5;
        this.#ensureWord(wordIndex);
        const mask = 1 << (index & 31);
        const prev = this.#words[wordIndex] as number;
        if ((prev & mask) === 0) {
            this.#words[wordIndex] = prev | mask;
            this.#size++;
            this.#version++;
        }
        return this;
    }

    /**
     * Clears the bit at `index` to `0`.
     *
     * Time complexity: O(1).
     *
     * @param index - Non-negative integer bit index `< 1073741824`.
     * @returns `this` for method chaining.
     * @throws {RangeError} If `index` is not a non-negative integer `< 1073741824`.
     */
    unset(index: number): this {
        assertValidIndex(index, "unset");
        const wordIndex = index >>> 5;
        if (wordIndex >= this.#words.length) {
            return this;
        }
        const mask = 1 << (index & 31);
        const prev = this.#words[wordIndex] as number;
        if ((prev & mask) !== 0) {
            this.#words[wordIndex] = prev & ~mask;
            this.#size--;
            this.#version++;
        }
        return this;
    }

    /**
     * Flips the bit at `index` (`0` to `1`, or `1` to `0`).
     *
     * Time complexity: O(1) amortized.
     *
     * @param index - Non-negative integer bit index `< 1073741824`.
     * @returns `this` for method chaining.
     * @throws {RangeError} If `index` is not a non-negative integer `< 1073741824`.
     */
    toggle(index: number): this {
        assertValidIndex(index, "toggle");
        const wordIndex = index >>> 5;
        this.#ensureWord(wordIndex);
        const mask = 1 << (index & 31);
        const prev = this.#words[wordIndex] as number;
        this.#words[wordIndex] = prev ^ mask;
        this.#size += (prev & mask) === 0 ? 1 : -1;
        this.#version++;
        return this;
    }

    /**
     * Returns a new `BitSet` containing all bits set in either `this` or `other`.
     *
     * Time complexity: O(W) where W is the maximum word count.
     *
     * @param other - Another `BitSet`.
     * @returns A new `BitSet` representing `this ∪ other`.
     * @throws {TypeError} If `other` is not a `BitSet`.
     */
    union(other: BitSet): BitSet {
        assertBitSetInstance(other, "union");
        const a = this.#words;
        const b = other.#words;
        const maxLen = Math.max(a.length, b.length);
        const minLen = Math.min(a.length, b.length);
        const out = new Uint32Array(maxLen);
        let count = 0;
        for (let i = 0; i < minLen; i++) {
            const word = ((a[i] as number) | (b[i] as number)) >>> 0;
            out[i] = word;
            count += popcount32(word);
        }
        const longer = a.length >= b.length ? a : b;
        for (let i = minLen; i < maxLen; i++) {
            const word = longer[i] as number;
            out[i] = word;
            count += popcount32(word);
        }
        return BitSet.#fromWords(out, count);
    }

    /**
     * Returns a new `BitSet` containing bits set in both `this` and `other`.
     *
     * Time complexity: O(W) where W is the minimum word count.
     *
     * @param other - Another `BitSet`.
     * @returns A new `BitSet` representing `this ∩ other`.
     * @throws {TypeError} If `other` is not a `BitSet`.
     */
    intersection(other: BitSet): BitSet {
        assertBitSetInstance(other, "intersection");
        const a = this.#words;
        const b = other.#words;
        const minLen = Math.min(a.length, b.length);
        const out = new Uint32Array(minLen);
        let count = 0;
        for (let i = 0; i < minLen; i++) {
            const word = ((a[i] as number) & (b[i] as number)) >>> 0;
            out[i] = word;
            count += popcount32(word);
        }
        return BitSet.#fromWords(out, count);
    }

    /**
     * Returns a new `BitSet` containing bits set in `this` but not in `other`.
     *
     * Time complexity: O(W) where W is `this`'s word count.
     *
     * @param other - Another `BitSet`.
     * @returns A new `BitSet` representing `this \ other`.
     * @throws {TypeError} If `other` is not a `BitSet`.
     */
    difference(other: BitSet): BitSet {
        assertBitSetInstance(other, "difference");
        const a = this.#words;
        const b = other.#words;
        const minLen = Math.min(a.length, b.length);
        const out = new Uint32Array(a.length);
        let count = 0;
        for (let i = 0; i < minLen; i++) {
            const word = ((a[i] as number) & ~(b[i] as number)) >>> 0;
            out[i] = word;
            count += popcount32(word);
        }
        for (let i = minLen; i < a.length; i++) {
            const word = a[i] as number;
            out[i] = word;
            count += popcount32(word);
        }
        return BitSet.#fromWords(out, count);
    }

    /**
     * Returns a new `BitSet` containing bits set in either `this` or `other`,
     * but not both.
     *
     * Time complexity: O(W) where W is the maximum word count.
     *
     * @param other - Another `BitSet`.
     * @returns A new `BitSet` representing `this △ other`.
     * @throws {TypeError} If `other` is not a `BitSet`.
     */
    symmetricDifference(other: BitSet): BitSet {
        assertBitSetInstance(other, "symmetricDifference");
        const a = this.#words;
        const b = other.#words;
        const maxLen = Math.max(a.length, b.length);
        const minLen = Math.min(a.length, b.length);
        const out = new Uint32Array(maxLen);
        let count = 0;
        for (let i = 0; i < minLen; i++) {
            const word = ((a[i] as number) ^ (b[i] as number)) >>> 0;
            out[i] = word;
            count += popcount32(word);
        }
        const longer = a.length >= b.length ? a : b;
        for (let i = minLen; i < maxLen; i++) {
            const word = longer[i] as number;
            out[i] = word;
            count += popcount32(word);
        }
        return BitSet.#fromWords(out, count);
    }

    /**
     * Returns whether `this` and `other` have the exact same set bits.
     *
     * Time complexity: O(W).
     *
     * @param other - Another `BitSet`.
     * @returns `true` if both bit sets contain identical indices, `false` otherwise.
     * @throws {TypeError} If `other` is not a `BitSet`.
     */
    equals(other: BitSet): boolean {
        assertBitSetInstance(other, "equals");
        if (this.#size !== other.#size) {
            return false;
        }
        const a = this.#words;
        const b = other.#words;
        const minLen = Math.min(a.length, b.length);
        for (let i = 0; i < minLen; i++) {
            if (a[i] !== b[i]) {
                return false;
            }
        }
        const longer = a.length >= b.length ? a : b;
        for (let i = minLen; i < longer.length; i++) {
            if (longer[i] !== 0) {
                return false;
            }
        }
        return true;
    }

    /**
     * Clears all bits to `0`.
     *
     * Time complexity: O(W).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0) {
            this.#words.fill(0);
            this.#size = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns an ascending array of all set bit indices.
     *
     * Time complexity: O(W + k) where W is word count and k is `size`.
     *
     * @returns Sorted array of set bit indices.
     */
    toArray(): number[] {
        const result = new Array<number>(this.#size);
        const words = this.#words;
        let outIndex = 0;
        for (let w = 0; w < words.length; w++) {
            let word = words[w] as number;
            while (word !== 0) {
                const lsb = word & -word;
                result[outIndex++] = (w << 5) + (31 - Math.clz32(lsb));
                word ^= lsb;
            }
        }
        return result;
    }

    /**
     * Iterates over all set bit indices in ascending order.
     *
     * Time complexity: O(W + k) where W is word count and k is `size`.
     *
     * @throws {Error} If the bit set is modified during iteration.
     */
    *[Symbol.iterator](): IterableIterator<number> {
        const expectedVersion = this.#version;
        const words = this.#words;
        for (let w = 0; w < words.length; w++) {
            let word = words[w] as number;
            while (word !== 0) {
                if (this.#version !== expectedVersion) {
                    throw new Error("BitSet was modified during iteration");
                }
                const lsb = word & -word;
                yield (w << 5) + (31 - Math.clz32(lsb));
                word ^= lsb;
            }
        }
    }

    #ensureWord(wordIndex: number): void {
        if (wordIndex < this.#words.length) {
            return;
        }
        let nextLength = this.#words.length === 0 ? 1 : this.#words.length;
        while (nextLength <= wordIndex) {
            nextLength *= 2;
        }
        const maxWords = MAX_BIT_SET_CAPACITY >>> 5;
        if (nextLength > maxWords) {
            nextLength = maxWords;
        }
        const nextWords = new Uint32Array(nextLength);
        nextWords.set(this.#words);
        this.#words = nextWords;
    }

    static #fromWords(words: Uint32Array, size: number): BitSet {
        const bitSet = new BitSet();
        bitSet.#words = words;
        bitSet.#size = size;
        return bitSet;
    }
}
