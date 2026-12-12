import { createRng, randInt } from "./helpers/rng.js";
import { BitSet } from "../src/bit-set.js";

describe("BitSet", () => {
    describe("Basics", () => {
        test("supports set, has, unset, toggle, size, and ordered iteration", () => {
            const bs = new BitSet();
            bs.set(5).set(0).set(31).set(32).set(63).set(64);

            const expected = [0, 5, 31, 32, 63, 64];
            const arrayResult = bs.toArray();
            const iterResult = [...bs];
            expect(arrayResult).toEqual(expected);
            expect(iterResult).toEqual(expected);
            expect(bs.size).toBe(6);
            expect(bs.has(31)).toBe(true);
            expect(bs.has(30)).toBe(false);

            bs.unset(31).toggle(31).toggle(5);
            const expectedAfter = [0, 31, 32, 63, 64];
            const resultAfter = bs.toArray();
            expect(resultAfter).toEqual(expectedAfter);
            expect(bs.size).toBe(5);
        });

        test("from builds a BitSet from an iterable of indices", () => {
            const bs = BitSet.from([10, 2, 10, 33]);

            const expected = [2, 10, 33];
            const result = bs.toArray();
            expect(result).toEqual(expected);
            expect(bs.size).toBe(3);
        });

        test("computes union, intersection, difference, symmetricDifference, and equals", () => {
            const a = BitSet.from([0, 1, 31, 32, 100]);
            const b = BitSet.from([1, 2, 31, 64]);

            expect(a.union(b).toArray()).toEqual([0, 1, 2, 31, 32, 64, 100]);
            expect(a.intersection(b).toArray()).toEqual([1, 31]);
            expect(a.difference(b).toArray()).toEqual([0, 32, 100]);
            expect(a.symmetricDifference(b).toArray()).toEqual([
                0, 2, 32, 64, 100,
            ]);

            const copyA = BitSet.from([100, 32, 31, 1, 0]);
            expect(a.equals(copyA)).toBe(true);
            expect(a.equals(b)).toBe(false);
        });
    });

    describe("Edge Cases", () => {
        test("sparse growth scans trailing words without changing the smaller set", () => {
            const small = BitSet.from([31]);
            const sparse = BitSet.from([2 ** 20]);
            const expected = [31, 2 ** 20];
            expect(sparse.bitLength).toBeGreaterThan(2 ** 20);
            expect(small.union(sparse).toArray()).toEqual(expected);
            expect(sparse.symmetricDifference(small).toArray()).toEqual(
                expected
            );
            expect(small.toArray()).toEqual([31]);
        });
        test("empty bit set returns safe defaults", () => {
            const bs = new BitSet();

            const expected = [0, true, 0, false, false, false, []];
            const result = [
                bs.size,
                bs.isEmpty,
                bs.bitLength,
                bs.has(0),
                bs.has(-1),
                bs.has(1.5),
                bs.toArray(),
            ];
            expect(result).toEqual(expected);
        });

        test("validates initialBits, indices, and BitSet operands", () => {
            expect(() => new BitSet(-1)).toThrow(RangeError);
            expect(() => new BitSet(1.5)).toThrow(RangeError);
            expect(() => new BitSet(Number.NaN)).toThrow(RangeError);
            expect(() => new BitSet(2 ** 30 + 1)).toThrow(
                /BitSet initialBits must be a non-negative integer/
            );
            expect(() => new BitSet("64" as unknown as number)).toThrow(
                TypeError
            );

            const bs = new BitSet(64);
            expect(bs.bitLength).toBe(64);

            expect(() => bs.set(-1)).toThrow(RangeError);
            expect(() => bs.set(1.2)).toThrow(RangeError);
            expect(() => bs.set(2 ** 30)).toThrow(RangeError);
            expect(() => bs.set("1" as unknown as number)).toThrow(TypeError);
            expect(() => bs.unset(-1)).toThrow(RangeError);
            expect(() => bs.unset(null as unknown as number)).toThrow(
                TypeError
            );
            expect(() => bs.toggle(Number.POSITIVE_INFINITY)).toThrow(
                RangeError
            );
            expect(() => bs.toggle("2" as unknown as number)).toThrow(
                TypeError
            );

            expect(() => bs.union({} as BitSet)).toThrow(TypeError);
            expect(() => bs.intersection(null as unknown as BitSet)).toThrow(
                TypeError
            );
            expect(() => bs.difference(undefined as unknown as BitSet)).toThrow(
                TypeError
            );
            expect(() =>
                bs.symmetricDifference([] as unknown as BitSet)
            ).toThrow(TypeError);
            expect(() => bs.equals("bad" as unknown as BitSet)).toThrow(
                TypeError
            );
        });

        test("equals ignores trailing zero words from different capacities and detects differing bits", () => {
            const small = BitSet.from([1, 5]);
            const large = new BitSet(256);
            large.set(1).set(5).set(200).unset(200);

            expect(small.equals(large)).toBe(true);
            expect(large.equals(small)).toBe(true);

            // Same cardinality, differing bits
            expect(BitSet.from([1, 5]).equals(BitSet.from([1, 6]))).toBe(false);
            // Difference where lhs has strictly more words than rhs
            expect(
                BitSet.from([1, 100, 200])
                    .difference(BitSet.from([1]))
                    .toArray()
            ).toEqual([100, 200]);
        });

        test("idempotent set/unset do not change size or invalidate iterators, and self-ops hold", () => {
            const bs = BitSet.from([0, 31, 32, 63, 64, 1024]);
            // Idempotent set/unset during iteration must NOT throw
            const visited: number[] = [];
            for (const bit of bs) {
                visited.push(bit);
                bs.set(31);
                bs.unset(9999);
            }
            expect(visited).toEqual([0, 31, 32, 63, 64, 1024]);
            expect(bs.size).toBe(6);

            // Set algebra identities against self
            expect(bs.union(bs).equals(bs)).toBe(true);
            expect(bs.intersection(bs).equals(bs)).toBe(true);
            expect(bs.difference(bs).isEmpty).toBe(true);
            expect(bs.symmetricDifference(bs).isEmpty).toBe(true);
        });

        test("clear zeroes all bits and supports reuse", () => {
            const bs = BitSet.from([0, 31, 63]);
            bs.clear();

            expect(bs.isEmpty).toBe(true);
            expect(bs.size).toBe(0);
            expect(bs.has(31)).toBe(false);

            bs.set(7);
            const expected = [7];
            const result = bs.toArray();
            expect(result).toEqual(expected);
        });

        test("toArray returns a fresh copy that does not mutate the bit set", () => {
            const bs = BitSet.from([1, 2]);
            const copy = bs.toArray();
            copy.push(99);

            const expected = [1, 2];
            const result = bs.toArray();
            expect(result).toEqual(expected);
        });

        test("throws on concurrent modification during iteration", () => {
            const bs = BitSet.from([1, 2, 3]);

            expect(() => {
                for (const bit of bs) {
                    if (bit === 1) {
                        bs.set(10);
                    }
                }
            }).toThrow(/BitSet was modified during iteration/);
        });
    });

    describe("Stress Tests", () => {
        test("matches native Set<number> under 10,000 deterministic operations", () => {
            const bs = new BitSet();
            const ref = new Set<number>();
            const domain = 2048;

            const rng = createRng(20261204);

            for (let step = 0; step < 10_000; step++) {
                const op = randInt(rng, 4);
                const index = randInt(rng, domain);

                if (op === 0) {
                    bs.set(index);
                    ref.add(index);
                } else if (op === 1) {
                    bs.unset(index);
                    ref.delete(index);
                } else if (op === 2) {
                    bs.toggle(index);
                    if (ref.has(index)) {
                        ref.delete(index);
                    } else {
                        ref.add(index);
                    }
                } else {
                    const expected = ref.has(index);
                    const result = bs.has(index);
                    expect(result).toBe(expected);
                }
            }

            const expected = Array.from(ref).sort((a, b) => a - b);
            const result = bs.toArray();
            expect(result).toEqual(expected);
            expect(bs.size).toBe(expected.length);
        });
    });
});
