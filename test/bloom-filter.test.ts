import { BloomFilter } from "../src/bloom-filter.js";

describe("BloomFilter", () => {
    describe("Basics", () => {
        test("guarantees zero false negatives and low false positives for optimal sizing", () => {
            const filter = BloomFilter.optimal(500, 0.01);
            for (let i = 0; i < 500; i++) {
                filter.add(`https://example.com/item/${i}`);
            }

            expect(filter.size).toBe(500);
            expect(filter.isEmpty).toBe(false);
            expect(filter.bitCount).toBeGreaterThan(0);
            expect(filter.hashCount).toBeGreaterThan(0);
            expect(filter.setBitCount).toBeGreaterThan(0);

            for (let i = 0; i < 500; i++) {
                expect(filter.has(`https://example.com/item/${i}`)).toBe(true);
            }

            let falsePositives = 0;
            for (let i = 500; i < 1500; i++) {
                if (filter.has(`https://example.com/item/${i}`)) {
                    falsePositives++;
                }
            }
            // At 1% target FPR over 1,000 probes, expect well under 40 false positives.
            expect(falsePositives).toBeLessThan(40);
            expect(filter.estimatedFalsePositiveRate()).toBeGreaterThan(0);
            expect(filter.estimatedFalsePositiveRate()).toBeLessThan(0.05);
        });

        test("is intentionally non-iterable and does not expose toArray", () => {
            const filter = new BloomFilter(128, 3);
            filter.add("alpha");

            const expectedHasIterator = false;
            const expectedHasToArray = false;
            const resultHasIterator = Symbol.iterator in filter;
            const resultHasToArray = "toArray" in filter;
            expect(resultHasIterator).toBe(expectedHasIterator);
            expect(resultHasToArray).toBe(expectedHasToArray);
        });
    });

    describe("Edge Cases", () => {
        test("tiny and composite filters visit distinct bits before repeating", () => {
            for (let m = 1; m <= 64; m++)
                expect(new BloomFilter(m, 64).add("24").setBitCount).toBe(m);
            for (const f of [
                new BloomFilter(6, 6),
                BloomFilter.optimal(1, 1e-30),
                BloomFilter.optimal(1, 0.99),
            ]) {
                f.add("24").add("😀");
                expect(f.has("24")).toBe(true);
                expect(f.has("😀")).toBe(true);
                expect(f.hashCount).toBeLessThanOrEqual(64);
                expect(f.setBitCount).toBeLessThanOrEqual(f.bitCount);
            }
        });
        test("empty filter returns false for has and validates arguments with clear messages", () => {
            const filter = new BloomFilter(64, 3);
            expect(filter.isEmpty).toBe(true);
            expect(filter.has("anything")).toBe(false);
            expect(filter.estimatedFalsePositiveRate()).toBe(0);

            // RangeError with accurate parameter labels (never "bitCount capacity")
            expect(() => new BloomFilter(0, 3)).toThrow(RangeError);
            expect(() => new BloomFilter(0, 3)).toThrow(
                /^BloomFilter bitCount must be a positive integer/
            );
            expect(() => new BloomFilter(64, 0)).toThrow(RangeError);
            expect(() => new BloomFilter(64, 65)).toThrow(
                /^BloomFilter hashCount must be a positive integer <= 64/
            );
            expect(() => BloomFilter.optimal(0, 0.01)).toThrow(
                /^BloomFilter expectedItems must be a positive integer/
            );
            expect(() => BloomFilter.optimal(100, 0)).toThrow(RangeError);
            expect(() => BloomFilter.optimal(100, 1)).toThrow(RangeError);
            expect(() => BloomFilter.optimal(100, Number.NaN)).toThrow(
                RangeError
            );
            expect(() =>
                BloomFilter.optimal(100, Number.POSITIVE_INFINITY)
            ).toThrow(RangeError);

            // TypeError on wrong runtime types
            expect(() => new BloomFilter("64" as unknown as number, 3)).toThrow(
                TypeError
            );
            expect(() => new BloomFilter(64, "3" as unknown as number)).toThrow(
                TypeError
            );
            expect(() =>
                BloomFilter.optimal("100" as unknown as number, 0.01)
            ).toThrow(TypeError);
            expect(() =>
                BloomFilter.optimal(100, "0.01" as unknown as number)
            ).toThrow(TypeError);
            expect(() => filter.add(123 as unknown as string)).toThrow(
                TypeError
            );
            expect(() => filter.has(null as unknown as string)).toThrow(
                TypeError
            );
        });

        test("clear resets bits and allows reuse", () => {
            const filter = new BloomFilter(128, 3);
            filter.add("one").add("two");

            const returned = filter.clear();
            expect(returned).toBe(filter);
            expect(filter.isEmpty).toBe(true);
            expect(filter.size).toBe(0);
            expect(filter.setBitCount).toBe(0);
            expect(filter.has("one")).toBe(false);

            // Idempotent clear on already-empty filter
            filter.clear();
            expect(filter.isEmpty).toBe(true);

            filter.add("three");
            expect(filter.has("three")).toBe(true);
            expect(filter.size).toBe(1);
        });

        test("handles empty string, unicode, idempotent adds, and saturated filters", () => {
            const filter = new BloomFilter(8, 3);
            filter.add("").add("unicode-test-value");
            const bitsAfterFirst = filter.setBitCount;
            filter.add("").add("unicode-test-value");
            expect(filter.setBitCount).toBe(bitsAfterFirst);
            expect(filter.has("")).toBe(true);
            expect(filter.has("unicode-test-value")).toBe(true);

            // Saturate tiny 8-bit filter
            for (let i = 0; i < 64; i++) {
                filter.add(`item-${i}`);
            }
            expect(filter.setBitCount).toBe(8);
            expect(filter.estimatedFalsePositiveRate()).toBe(1);
        });
    });

    describe("Stress Tests", () => {
        test("automatic sizing limits collisions on a one-key sample", () => {
            const filter = BloomFilter.optimal(1, 0.01).add("24");
            let positives = 0;
            for (let i = 0; i < 10_000; i++) {
                if (filter.has(`probe:${i}`)) positives++;
            }
            expect(positives).toBeLessThan(100);
        });
        test("measured false-positive rate stays within tolerance at 10,000 items for 0.01 and 0.001", () => {
            const n = 10_000;
            const probeCount = 10_000;

            for (const [targetRate, maxMeasuredRate] of [
                [0.01, 0.025],
                [0.001, 0.005],
            ] as const) {
                const filter = BloomFilter.optimal(n, targetRate);
                for (let i = 0; i < n; i++) {
                    filter.add(`in-${targetRate}-${i}`);
                }

                let misses = 0;
                for (let i = 0; i < n; i++) {
                    if (!filter.has(`in-${targetRate}-${i}`)) {
                        misses++;
                    }
                }
                expect(misses).toBe(0);

                let falsePositives = 0;
                for (let i = 0; i < probeCount; i++) {
                    if (filter.has(`out-${targetRate}-${i}`)) {
                        falsePositives++;
                    }
                }
                const measuredRate = falsePositives / probeCount;
                expect(measuredRate).toBeLessThan(maxMeasuredRate);
            }
        });
    });
});
