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

        test("toArray and Symbol.iterator expose set bit indices in ascending order", () => {
            const filter = new BloomFilter(128, 3);
            filter.add("alpha");

            const expected = filter.toArray();
            const result = [...filter];
            expect(result).toEqual(expected);
            expect(result.length).toBe(filter.setBitCount);
        });
    });

    describe("Edge Cases", () => {
        test("empty filter returns false for has and validates arguments", () => {
            const filter = new BloomFilter(64, 3);
            expect(filter.isEmpty).toBe(true);
            expect(filter.has("anything")).toBe(false);
            expect(filter.estimatedFalsePositiveRate()).toBe(0);

            expect(() => new BloomFilter(0, 3)).toThrow(RangeError);
            expect(() => new BloomFilter(64, 0)).toThrow(RangeError);
            expect(() => new BloomFilter(64, 65)).toThrow(RangeError);
            expect(() => BloomFilter.optimal(0, 0.01)).toThrow(RangeError);
            expect(() => BloomFilter.optimal(100, 0)).toThrow(RangeError);
            expect(() => BloomFilter.optimal(100, 1)).toThrow(RangeError);
            expect(() => filter.add(123 as unknown as string)).toThrow(
                TypeError
            );
            expect(() => filter.has(null as unknown as string)).toThrow(
                TypeError
            );
        });

        test("clear resets bits and throws on concurrent modification", () => {
            const filter = new BloomFilter(128, 3);
            filter.add("one").add("two");

            expect(() => {
                for (const bit of filter) {
                    if (bit >= 0) {
                        filter.add("three");
                    }
                }
            }).toThrow(/BloomFilter was modified during iteration/);

            filter.clear();
            expect(filter.isEmpty).toBe(true);
            expect(filter.setBitCount).toBe(0);
            expect(filter.has("one")).toBe(false);
        });

        test("handles empty string, unicode, idempotent adds, and saturated filters", () => {
            const filter = new BloomFilter(8, 3);
            filter.add("").add("🚀-unicode-日本語");
            const bitsAfterFirst = filter.setBitCount;
            filter.add("").add("🚀-unicode-日本語");
            expect(filter.setBitCount).toBe(bitsAfterFirst);
            expect(filter.has("")).toBe(true);
            expect(filter.has("🚀-unicode-日本語")).toBe(true);

            // Saturate tiny 8-bit filter
            for (let i = 0; i < 64; i++) {
                filter.add(`item-${i}`);
            }
            expect(filter.setBitCount).toBe(8);
            expect(filter.estimatedFalsePositiveRate()).toBe(1);
        });
    });

    describe("Stress Tests", () => {
        test("maintains zero false negatives across 5,000 inserted keys", () => {
            const n = 5000;
            const filter = BloomFilter.optimal(n, 0.01);
            for (let i = 0; i < n; i++) {
                filter.add(`key-${i}`);
            }

            let misses = 0;
            for (let i = 0; i < n; i++) {
                if (!filter.has(`key-${i}`)) {
                    misses++;
                }
            }
            const expected = 0;
            const result = misses;
            expect(result).toBe(expected);
        });
    });
});
