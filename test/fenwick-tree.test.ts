import { FenwickTree } from "../src/fenwick-tree.js";

describe("FenwickTree", () => {
    describe("Basics", () => {
        test("supports O(n) from, O(log n) add, set, prefixSum, and rangeSum", () => {
            const ft = FenwickTree.from([10, 20, 30, 40, 50]);

            expect(ft.size).toBe(5);
            expect(ft.at(2)).toBe(30);
            expect(ft.prefixSum(0)).toBe(10);
            expect(ft.prefixSum(4)).toBe(150);
            expect(ft.rangeSum(1, 3)).toBe(90);

            ft.add(2, 5); // [10, 20, 35, 40, 50]
            expect(ft.rangeSum(1, 3)).toBe(95);

            ft.set(0, 100); // [100, 20, 35, 40, 50]
            expect(ft.prefixSum(4)).toBe(245);

            const expected = [100, 20, 35, 40, 50];
            const result = ft.toArray();
            expect(result).toEqual(expected);
            expect([...ft]).toEqual(expected);
        });

        test("rangeSum returns 0 when left > right", () => {
            const ft = FenwickTree.from([1, 2, 3]);
            const expected = 0;
            const result = ft.rangeSum(2, 1);
            expect(result).toBe(expected);
        });
    });

    describe("Edge Cases", () => {
        test("validates length and index bounds", () => {
            expect(() => new FenwickTree(-1)).toThrow(RangeError);
            expect(() => new FenwickTree(1.5)).toThrow(RangeError);

            const empty = new FenwickTree(0);
            expect(empty.isEmpty).toBe(true);
            expect(empty.at(0)).toBe(undefined);
            expect(() => empty.prefixSum(0)).toThrow(RangeError);

            const ft = new FenwickTree(3);
            expect(ft.at(-1)).toBe(undefined);
            expect(ft.at(3)).toBe(undefined);
            expect(ft.at(1.5)).toBe(undefined);
            expect(() => ft.add(-1, 1)).toThrow(RangeError);
            expect(() => ft.set(3, 1)).toThrow(RangeError);
            expect(() => ft.rangeSum(0, 3)).toThrow(RangeError);
        });

        test("clear zeroes values and throws on concurrent modification", () => {
            const ft = FenwickTree.from([5, 6, 7]);

            expect(() => {
                for (const v of ft) {
                    if (v === 5) {
                        ft.add(1, 2);
                    }
                }
            }).toThrow(/FenwickTree was modified during iteration/);

            ft.clear();
            expect(ft.toArray()).toEqual([0, 0, 0]);
            expect(ft.prefixSum(2)).toBe(0);
        });

        test("handles single-element trees, negative numbers, and non-integer index rejections", () => {
            const single = FenwickTree.from([-42]);
            expect(single.prefixSum(0)).toBe(-42);
            expect(single.rangeSum(0, 0)).toBe(-42);
            single.add(0, 12);
            expect(single.at(0)).toBe(-30);

            expect(() => single.add(0.5, 1)).toThrow(RangeError);
            expect(() => single.set(Number.NaN, 1)).toThrow(RangeError);
            expect(() => single.prefixSum(Number.POSITIVE_INFINITY)).toThrow(
                RangeError
            );
        });
    });

    describe("Stress Tests", () => {
        test("matches brute-force array sums under 5,000 deterministic ops", () => {
            const n = 256;
            const ref = new Array<number>(n).fill(0);
            const ft = new FenwickTree(n);

            let seed = 55555;
            const nextRand = (): number => {
                seed = (seed * 1664525 + 1013904223) >>> 0;
                return seed;
            };

            for (let step = 0; step < 5000; step++) {
                const op = nextRand() % 3;
                const idx = nextRand() % n;
                if (op === 0) {
                    const delta = (nextRand() % 200) - 100;
                    ft.add(idx, delta);
                    ref[idx] = (ref[idx] as number) + delta;
                } else if (op === 1) {
                    const val = (nextRand() % 200) - 100;
                    ft.set(idx, val);
                    ref[idx] = val;
                } else {
                    const a = nextRand() % n;
                    const b = nextRand() % n;
                    const left = Math.min(a, b);
                    const right = Math.max(a, b);
                    let expected = 0;
                    for (let i = left; i <= right; i++) {
                        expected += ref[i] as number;
                    }
                    const result = ft.rangeSum(left, right);
                    expect(result).toBe(expected);
                }
            }
        });
    });
});
