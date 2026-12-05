import { TreeSet } from "../src/tree-set.js";

describe("TreeSet", () => {
    describe("Basics", () => {
        test("maintains unique sorted elements with min, max, floor, ceil, and range", () => {
            const set = TreeSet.from([40, 10, 30, 10, 20, 50]);

            const expected = [10, 20, 30, 40, 50];
            const result = set.toArray();
            expect(result).toEqual(expected);
            expect(set.size).toBe(5);
            expect(set.min()).toBe(10);
            expect(set.max()).toBe(50);
            expect(set.floor(25)).toBe(20);
            expect(set.ceil(25)).toBe(30);
            expect([...set.range(15, 45)]).toEqual([20, 30, 40]);

            expect(set.delete(30)).toBe(true);
            expect(set.delete(30)).toBe(false);
            expect([...set]).toEqual([10, 20, 40, 50]);
        });
    });

    describe("Edge Cases", () => {
        test("empty set returns undefined and validates comparator", () => {
            expect(
                () =>
                    new TreeSet(
                        123 as unknown as (a: number, b: number) => number
                    )
            ).toThrow(TypeError);
            expect(() =>
                TreeSet.from(
                    [1, 2],
                    null as unknown as (a: number, b: number) => number
                )
            ).toThrow(TypeError);

            const set = TreeSet.from<number>([]);
            expect(set.isEmpty).toBe(true);
            expect(set.min()).toBe(undefined);
            expect(set.max()).toBe(undefined);
            expect(set.floor(1)).toBe(undefined);
            expect(set.ceil(1)).toBe(undefined);
        });

        test("handles NaN, -0/+0, bigint, and boundary floor/ceil/range queries", () => {
            const nums = TreeSet.from([
                Number.NaN,
                1,
                -0,
                0,
                Number.NaN,
                Infinity,
            ]);
            expect(nums.size).toBe(4);
            expect(Number.isNaN(nums.max())).toBe(true);
            expect(nums.has(Number.NaN)).toBe(true);

            const bigs = TreeSet.from([3n, 1n, 2n]);
            expect(bigs.toArray()).toEqual([1n, 2n, 3n]);
            expect(bigs.floor(0n)).toBe(undefined);
            expect(bigs.ceil(4n)).toBe(undefined);
            expect([...bigs.range(3n, 1n)]).toEqual([]);
            expect([...bigs.range(2n, 2n)]).toEqual([2n]);
        });

        test("throws TreeSet-specific error on concurrent modification", () => {
            const set = TreeSet.from([1, 2, 3]);

            expect(() => {
                for (const v of set) {
                    if (v === 1) {
                        set.add(4);
                    }
                }
            }).toThrow(/TreeSet was modified during iteration/);

            expect(() => {
                for (const v of set.range(1, 5)) {
                    if (v === 1) {
                        set.delete(2);
                    }
                }
            }).toThrow(/TreeSet was modified during iteration/);
        });
    });

    describe("Stress Tests", () => {
        test("matches sorted Set under 5,000 deterministic operations", () => {
            const set = TreeSet.from<number>([]);
            const ref = new Set<number>();

            let seed = 271828;
            const nextRand = (): number => {
                seed = (seed * 1664525 + 1013904223) >>> 0;
                return seed;
            };

            for (let step = 0; step < 5000; step++) {
                const op = nextRand() % 3;
                const val = nextRand() % 400;
                if (op < 2) {
                    set.add(val);
                    ref.add(val);
                } else {
                    const expected = ref.delete(val);
                    const result = set.delete(val);
                    expect(result).toBe(expected);
                }
            }

            const expected = [...ref].sort((a, b) => a - b);
            const result = set.toArray();
            expect(result).toEqual(expected);
        });
    });
});
