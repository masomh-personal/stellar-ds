import { createRng, randInt } from "./helpers/rng.js";
import { SegmentTree } from "../src/segment-tree.js";

describe("SegmentTree", () => {
    describe("Basics", () => {
        test("supports sum, min, and max static factories with O(log n) updates and queries", () => {
            const sumTree = SegmentTree.sum([2, 5, 1, 4, 9, 3]);
            expect(sumTree.query(0, 5)).toBe(24);
            expect(sumTree.query(1, 3)).toBe(10);
            sumTree.set(2, 11);
            expect(sumTree.query(1, 3)).toBe(20);
            expect(sumTree.at(2)).toBe(11);

            const minTree = SegmentTree.min([8, 3, 7, 1, 9, 2]);
            expect(minTree.query(0, 2)).toBe(3);
            expect(minTree.query(2, 5)).toBe(1);
            minTree.set(3, 10);
            expect(minTree.query(2, 5)).toBe(2);

            const maxTree = SegmentTree.max([12, 45, 19, 88, 31, 24]);
            expect(maxTree.query(0, 2)).toBe(45);
            expect(maxTree.query(2, 5)).toBe(88);
            maxTree.set(3, 20);
            expect(maxTree.query(2, 5)).toBe(31);
        });

        test("preserves left-to-right associativity for non-commutative monoids", () => {
            const concatTree = new SegmentTree<string>(
                ["a", "b", "c", "d", "e"],
                (x, y) => x + y,
                ""
            );

            const expected1 = "bcd";
            const result1 = concatTree.query(1, 3);
            expect(result1).toBe(expected1);

            concatTree.set(2, "X");
            const expected2 = "abXde";
            const result2 = concatTree.query(0, 4);
            expect(result2).toBe(expected2);
        });
    });

    describe("Edge Cases", () => {
        test("noncommutative object values and identity can be frozen and reused", () => {
            const identity = Object.freeze({ text: "" });
            const tree = new SegmentTree(
                [{ text: "a" }, { text: "b" }, { text: "c" }],
                (a, b) => ({ text: a.text + b.text }),
                identity
            );
            expect(tree.query(0, 2).text).toBe("abc");
            tree.clear().set(1, { text: "x" });
            expect(tree.query(0, 2).text).toBe("x");
            expect(tree.at(0)).toBe(identity);
        });
        test("validates combine function and index bounds", () => {
            expect(
                () =>
                    new SegmentTree<number>(
                        [1, 2],
                        null as unknown as (a: number, b: number) => number,
                        0
                    )
            ).toThrow(TypeError);

            const empty = SegmentTree.sum([]);
            expect(empty.isEmpty).toBe(true);
            expect(empty.at(0)).toBe(undefined);
            expect(() => empty.query(0, 0)).toThrow(RangeError);
            expect(() => empty.query(0, 0)).toThrow(/empty structure/);

            const tree = SegmentTree.sum([1, 2, 3]);
            expect(tree.query(2, 1)).toBe(0);
            expect(tree.at(-1)).toBe(undefined);
            expect(tree.at(3)).toBe(undefined);
            expect(() => tree.set(-1, 5)).toThrow(RangeError);
            expect(() => tree.query(0, 3)).toThrow(RangeError);
            expect(() => tree.set("0" as unknown as number, 5)).toThrow(
                TypeError
            );
            expect(() => tree.query("0" as unknown as number, 2)).toThrow(
                TypeError
            );
        });

        test("min and max propagate NaN consistently regardless of operand order", () => {
            const minA = SegmentTree.min([Number.NaN, 5, 1]);
            const minB = SegmentTree.min([1, 5, Number.NaN]);
            expect(Number.isNaN(minA.query(0, 2))).toBe(true);
            expect(Number.isNaN(minB.query(0, 2))).toBe(true);

            const maxA = SegmentTree.max([Number.NaN, 5, 1]);
            const maxB = SegmentTree.max([1, 5, Number.NaN]);
            expect(Number.isNaN(maxA.query(0, 2))).toBe(true);
            expect(Number.isNaN(maxB.query(0, 2))).toBe(true);
        });

        test("clear resets to identity while preserving length, and live updates during iteration are observed", () => {
            const tree = SegmentTree.sum([1, 2, 3]);

            const seen: number[] = [];
            for (const v of tree) {
                seen.push(v);
                if (v === 1) {
                    tree.set(1, 20);
                }
            }
            const expectedSeen = [1, 20, 3];
            expect(seen).toEqual(expectedSeen);

            tree.clear();
            expect(tree.size).toBe(3);
            expect(tree.toArray()).toEqual([0, 0, 0]);
            expect(tree.query(0, 2)).toBe(0);
        });

        test("supports composite telemetry rollup monoid and rejects non-integer indices", () => {
            interface Bucket {
                min: number;
                max: number;
                sum: number;
                count: number;
            }
            const identity: Bucket = {
                min: Number.POSITIVE_INFINITY,
                max: Number.NEGATIVE_INFINITY,
                sum: 0,
                count: 0,
            };
            const combine = (a: Bucket, b: Bucket): Bucket => ({
                min: a.min < b.min ? a.min : b.min,
                max: a.max > b.max ? a.max : b.max,
                sum: a.sum + b.sum,
                count: a.count + b.count,
            });
            const leaf = (v: number): Bucket => ({
                min: v,
                max: v,
                sum: v,
                count: 1,
            });

            const telemetry = new SegmentTree<Bucket>(
                [10, 40, 20, 50, 30].map(leaf),
                combine,
                identity
            );

            const expected: Bucket = { min: 20, max: 50, sum: 110, count: 3 };
            const result = telemetry.query(1, 3);
            expect(result).toEqual(expected);

            expect(() => telemetry.set(1.5, leaf(5))).toThrow(RangeError);
            expect(() => telemetry.query(Number.NaN, 2)).toThrow(RangeError);
        });
    });

    describe("Stress Tests", () => {
        test("matches brute-force range minimum under 5,000 deterministic ops", () => {
            const n = 200;
            const ref = Array.from({ length: n }, (_, i) => (i * 37) % 1000);
            const tree = SegmentTree.min(ref);

            const rng = createRng(88888);

            for (let step = 0; step < 5000; step++) {
                if (randInt(rng, 2) === 0) {
                    const idx = randInt(rng, n);
                    const val = randInt(rng, 1000);
                    tree.set(idx, val);
                    ref[idx] = val;
                } else {
                    const a = randInt(rng, n);
                    const b = randInt(rng, n);
                    const left = Math.min(a, b);
                    const right = Math.max(a, b);
                    let expected = Number.POSITIVE_INFINITY;
                    for (let i = left; i <= right; i++) {
                        if ((ref[i] as number) < expected) {
                            expected = ref[i] as number;
                        }
                    }
                    const result = tree.query(left, right);
                    expect(result).toBe(expected);
                }
            }
        });
    });
});
