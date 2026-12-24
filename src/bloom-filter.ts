import { BitSet } from "./bit-set.js";
import {
    assertFiniteNumber,
    assertPositiveInt,
    assertString,
} from "./internal/validation.js";

function fnv1a32(value: string, seed: number): number {
    let hash = seed >>> 0;
    for (let i = 0; i < value.length; i++) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash >>> 0;
}

function murmix32(value: string): number {
    let h = 0x9e3779b9;
    for (let i = 0; i < value.length; i++) {
        h = Math.imul(h ^ value.charCodeAt(i), 0x85ebca6b) >>> 0;
        h ^= h >>> 13;
    }
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
}

// Factor once at allocation instead of computing a GCD for every lookup.
// At most nine distinct prime factors fit in the supported 30-bit modulus.
function primeFactors(n: number): number[] {
    const factors: number[] = [];
    for (let p = 2; p * p <= n; p++) {
        if (n % p !== 0) {
            continue;
        }
        factors.push(p);
        while (n % p === 0) {
            n /= p;
        }
    }
    if (n > 1) {
        factors.push(n);
    }
    return factors;
}

/**
 * Space-efficient probabilistic membership filter backed by {@link BitSet}.
 *
 * Uses Kirsch-Mitzenmacher double hashing (`h1(x) + i * h2(x)`) to test set
 * membership in O(value.length + k) time with zero false negatives and a tunable false
 * positive rate. Ideal for cache-penetration guards, crawler URL deduplication,
 * and blocklist pre-filtering.
 *
 * Because a Bloom filter hashes inputs irreversibly and does not store the
 * original strings, it is intentionally non-iterable and does not expose
 * `[Symbol.iterator]` or `toArray`.
 *
 * @example
 * ```ts
 * import { BloomFilter } from "stellar-ds/bloom-filter";
 *
 * // Cache-penetration guard for ~10,000 keys at 1% false-positive rate
 * const seenUrls = BloomFilter.optimal(10_000, 0.01);
 * seenUrls.add("https://example.com/a").add("https://example.com/b");
 * seenUrls.has("https://example.com/a"); // true
 * seenUrls.has("https://example.com/never-seen"); // false (with ~99% probability)
 * ```
 */
export class BloomFilter {
    readonly #bits: BitSet;
    readonly #bitCount: number;
    readonly #hashCount: number;
    readonly #factors: number[];
    #size = 0;

    /**
     * Creates a new `BloomFilter` with `bitCount` bits and `hashCount` hash functions.
     *
     * Time complexity: O(bitCount / 32).
     *
     * @param bitCount - Number of bits in the filter (positive integer `<= 1073741824`).
     * @param hashCount - Number of hash probes per element (positive integer `<= 64`).
     * @throws {TypeError} If `bitCount` or `hashCount` is not a number.
     * @throws {RangeError} If `bitCount` or `hashCount` is out of range.
     */
    constructor(bitCount: number, hashCount: number) {
        assertPositiveInt(bitCount, "BloomFilter bitCount");
        assertPositiveInt(hashCount, "BloomFilter hashCount", 64);
        this.#bitCount = bitCount;
        this.#hashCount = hashCount;
        this.#factors = primeFactors(bitCount);
        this.#bits = new BitSet(bitCount);
    }

    /**
     * Uses theoretical sizing, not a bound on the observed rate. Small filters,
     * correlated probes and the 64-probe cap can exceed the target
     * `falsePositiveRate` (defaults to `0.01`, i.e., 1%).
     *
     * Formulas:
     * - `m = max(32, ceil(-(n * ln(p)) / (ln(2)^2)))`
     * - `k = min(64, max(1, round((m / n) * ln(2))))`
     *
     * Time complexity: O(m / 32).
     *
     * @param expectedItems - Expected distinct item count (positive integer `<= 1073741824`).
     * @param falsePositiveRate - Desired false-positive probability in `(0, 1)` (default `0.01`).
     * @returns Optimally sized `BloomFilter`.
     * @throws {TypeError} If `expectedItems` or `falsePositiveRate` is not a number.
     * @throws {RangeError} If `expectedItems` is not an integer in `[1, 1073741824]`,
     * `falsePositiveRate` is outside `(0, 1)`, or the computed bit count exceeds `1073741824`.
     */
    static optimal(
        expectedItems: number,
        falsePositiveRate = 0.01
    ): BloomFilter {
        assertPositiveInt(expectedItems, "BloomFilter expectedItems");
        assertFiniteNumber(falsePositiveRate, "BloomFilter falsePositiveRate");
        if (falsePositiveRate <= 0 || falsePositiveRate >= 1) {
            throw new RangeError(
                `BloomFilter falsePositiveRate must be in (0, 1), received ${String(falsePositiveRate)}`
            );
        }
        const ln2 = Math.LN2;
        const bitCount = Math.max(
            32,
            Math.ceil(
                (-expectedItems * Math.log(falsePositiveRate)) / (ln2 * ln2)
            )
        );
        const hashCount = Math.min(
            64,
            Math.max(1, Math.round((bitCount / expectedItems) * ln2))
        );
        return new BloomFilter(bitCount, hashCount);
    }

    /**
     * Number of `add()` calls performed since construction or last `clear()`.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#size;
    }

    /**
     * Whether no items have been added to the filter.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#size === 0;
    }

    /**
     * Total number of bits configured for this filter.
     *
     * Time complexity: O(1).
     */
    get bitCount(): number {
        return this.#bitCount;
    }

    /**
     * Number of hash probes computed per item.
     *
     * Time complexity: O(1).
     */
    get hashCount(): number {
        return this.#hashCount;
    }

    /**
     * Number of bits currently set to `1` in the backing `BitSet`.
     *
     * Time complexity: O(1).
     */
    get setBitCount(): number {
        return this.#bits.size;
    }

    /**
     * Adds `value` to the filter by setting its `hashCount` bit positions.
     *
     * Time complexity: O(hashCount + value.length).
     *
     * @param value - String item to add.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `value` is not a string.
     */
    add(value: string): this {
        assertString(value, "BloomFilter.add() value");
        this.#probe(value, true);
        this.#size++;
        return this;
    }

    /**
     * Tests whether `value` may be in the filter.
     *
     * - `false` guarantees `value` was **never** added (zero false negatives).
     * - `true` means `value` was probably added (subject to false positive rate).
     *
     * Time complexity: O(hashCount + value.length).
     *
     * @param value - String item to test.
     * @returns `true` if all probe bits are set, `false` otherwise.
     * @throws {TypeError} If `value` is not a string.
     */
    has(value: string): boolean {
        assertString(value, "BloomFilter.has() value");
        if (this.#size === 0) {
            return false;
        }
        return this.#probe(value, false);
    }

    /**
     * Estimates the current false-positive probability based on the fraction of
     * set bits: `(setBitCount / bitCount) ^ hashCount`.
     *
     * Time complexity: O(1).
     *
     * @returns Estimated false-positive rate in `[0, 1]`.
     */
    estimatedFalsePositiveRate(): number {
        return (this.#bits.size / this.#bitCount) ** this.#hashCount;
    }

    /**
     * Resets all bits to `0` and `size` to `0`.
     *
     * Time complexity: O(bitCount / 32).
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#size > 0 || !this.#bits.isEmpty) {
            this.#bits.clear();
            this.#size = 0;
        }
        return this;
    }

    #probe(value: string, write: boolean): boolean {
        const h1 = fnv1a32(value, 0x811c9dc5);
        const m = this.#bitCount;
        // A stride coprime to m visits every bit before repeating. Keep the
        // arithmetic exact: wrapping at 2^32 breaks cycles for arbitrary m.
        let step = murmix32(value) % m;
        for (let i = 0; i < this.#factors.length; i++) {
            if (step % (this.#factors[i] as number) !== 0) {
                continue;
            }
            step++;
            i = -1;
        }
        let index = h1 % m;
        for (let i = 0; i < this.#hashCount; i++) {
            if (write) {
                this.#bits.set(index);
            } else if (!this.#bits.has(index)) {
                return false;
            }
            index += step;
            if (index >= m) {
                index -= m;
            }
        }
        return true;
    }
}
