import { createRng, randInt } from "./helpers/rng.js";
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
        test("query overflow leaves the individual finite ranges readable", () => {
            const tree = FenwickTree.from([
                Number.MAX_VALUE,
                0,
                Number.MAX_VALUE,
            ]);
            expect(() => tree.prefixSum(2)).toThrow(RangeError);
            expect(tree.rangeSum(2, 2)).toBe(Number.MAX_VALUE);
        });
        test("validates length, finite values, and index bounds with TypeError/RangeError split", () => {
            expect(() => new FenwickTree(-1)).toThrow(RangeError);
            expect(() => new FenwickTree(1.5)).toThrow(RangeError);
            expect(() => new FenwickTree("3" as unknown as number)).toThrow(
                TypeError
            );

            const empty = new FenwickTree(0);
            expect(empty.isEmpty).toBe(true);
            expect(empty.at(0)).toBe(undefined);
            expect(() => empty.prefixSum(0)).toThrow(RangeError);
            expect(() => empty.prefixSum(0)).toThrow(/empty structure/);

            const ft = new FenwickTree(3);
            expect(ft.at(-1)).toBe(undefined);
            expect(ft.at(3)).toBe(undefined);
            expect(ft.at(1.5)).toBe(undefined);
            expect(() => ft.add(-1, 1)).toThrow(RangeError);
            expect(() => ft.set(3, 1)).toThrow(RangeError);
            expect(() => ft.rangeSum(0, 3)).toThrow(RangeError);
            expect(() => ft.add("0" as unknown as number, 1)).toThrow(
                TypeError
            );
            expect(() => ft.add(0, "1" as unknown as number)).toThrow(
                TypeError
            );
            expect(() => ft.add(0, Number.NaN)).toThrow(RangeError);
            expect(() => ft.add(0, Number.POSITIVE_INFINITY)).toThrow(
                RangeError
            );
            expect(() => ft.set(0, Number.NEGATIVE_INFINITY)).toThrow(
                RangeError
            );
            expect(() => FenwickTree.from([1, Number.NaN])).toThrow(RangeError);
            expect(() =>
                FenwickTree.from([1, "2" as unknown as number])
            ).toThrow(TypeError);
        });

        test("set avoids floating-point drift on large-to-small overwrites", () => {
            const ft = new FenwickTree(2);
            ft.set(0, 1e17);
            ft.set(0, 1);

            const expected = 1;
            const result = ft.at(0);
            expect(result).toBe(expected);
            expect(ft.prefixSum(0)).toBe(expected);
            expect(ft.rangeSum(0, 1)).toBe(expected);
        });
        test("compensates adjacent magnitudes and rejects overflow atomically", () => {
            const ft = FenwickTree.from([1e17, 1, 3]);
            expect(ft.rangeSum(1, 2)).toBe(4);
            ft.set(0, 2);
            expect(ft.prefixSum(2)).toBe(6);
            ft.clear().set(0, Number.MAX_VALUE);
            expect(() => ft.add(1, Number.MAX_VALUE)).toThrow(RangeError);
            expect(ft.at(1)).toBe(0);
            ft.set(0, -Number.MAX_VALUE);
            expect(ft.prefixSum(1)).toBe(-Number.MAX_VALUE);
            expect(() =>
                FenwickTree.from([Number.MAX_VALUE, Number.MAX_VALUE])
            ).toThrow(RangeError);
        });

        test("checks compensated totals when each node is complete", () => {
            // Each term rounds away at MAX_VALUE, but two overflow together.
            const max = Number.MAX_VALUE;
            const term = 2 ** 969;
            expect(() => FenwickTree.from([max, term, term, 0])).toThrow(
                RangeError
            );
            const tree = FenwickTree.from([max, term, term, -term]);
            expect(tree.prefixSum(3)).toBe(max);
        });

        test("rejects compensated ancestor overflow before writing any node", () => {
            for (const sign of [1, -1]) {
                const max = sign * Number.MAX_VALUE;
                const term = sign * 2 ** 969;
                const expected = [max, term, 0, 0];
                for (const operation of ["add", "set"] as const) {
                    const tree = FenwickTree.from(expected);
                    expect(() => tree[operation](2, term)).toThrow(RangeError);
                    expect(tree.toArray()).toEqual(expected);
                    expect(tree.rangeSum(2, 2)).toBe(0);
                    expect(tree.prefixSum(3)).toBe(max);
                    expect(tree.set(0, 0).prefixSum(3)).toBe(term);
                }
            }
        });

        test("identical replacements skip arithmetic but preserve zero sign changes", () => {
            const max = Number.MAX_VALUE;
            const tree = FenwickTree.from([-max, max, max, 0]);
            expect(tree.set(0, -max).add(0, 0)).toBe(tree);
            expect(tree.prefixSum(3)).toBe(max);
            expect(tree.set(3, -0).at(3)).toBe(-0);
            expect(tree.set(3, 0).at(3)).toBe(0);
        });

        test("clear zeroes values while preserving length, and live updates during iteration are observed", () => {
            const ft = FenwickTree.from([5, 6, 7]);

            const seen: number[] = [];
            for (const v of ft) {
                seen.push(v);
                if (v === 5) {
                    ft.add(1, 2);
                }
            }
            const expectedSeen = [5, 8, 7];
            expect(seen).toEqual(expectedSeen);

            ft.clear();
            expect(ft.size).toBe(3);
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

            const rng = createRng(55555);

            for (let step = 0; step < 5000; step++) {
                const op = randInt(rng, 3);
                const idx = randInt(rng, n);
                if (op === 0) {
                    const delta = randInt(rng, 200) - 100;
                    ft.add(idx, delta);
                    ref[idx] = (ref[idx] as number) + delta;
                } else if (op === 1) {
                    const val = randInt(rng, 200) - 100;
                    ft.set(idx, val);
                    ref[idx] = val;
                } else {
                    const a = randInt(rng, n);
                    const b = randInt(rng, n);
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
