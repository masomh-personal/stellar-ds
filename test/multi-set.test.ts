import { MultiSet } from "../src/multi-set.js";
import { createRng, randInt } from "./helpers/rng.js";

describe("MultiSet", () => {
    describe("Basics", () => {
        test("groups occurrences and counts distinct values", () => {
            const bag = MultiSet.from([1, 2, 1, 1]);
            expect(bag.toArray()).toEqual([1, 1, 1, 2]);
            expect(bag.distinctSize).toBe(2);
            expect(bag.deleteAll(1)).toBe(3);
            expect(bag.has(1)).toBe(false);
            expect(bag.clear().isEmpty).toBe(true);
            expect(bag.clear().add(1).count(1)).toBe(1);
        });
    });
    describe("Edge Cases", () => {
        test("invalidates on multiplicity change", () => {
            const bag = new MultiSet<undefined>();
            const it = bag[Symbol.iterator]();
            bag.add(undefined);
            expect(() => it.next()).toThrow("MultiSet was modified");
            expect([...bag]).toEqual([undefined]);
        });
    });
    describe("Stress Tests", () => {
        test("matches explicit occurrences", () => {
            const rng = createRng(998),
                bag = new MultiSet<number>();
            let ref: number[] = [];
            for (let i = 0; i < 5000; i++) {
                const k = randInt(rng, 20),
                    op = randInt(rng, 5),
                    n = ref.filter((x) => x === k).length;
                expect(bag.count(k)).toBe(n);
                if (op < 3) {
                    bag.add(k);
                    ref.push(k);
                } else if (op === 3) {
                    expect(bag.delete(k)).toBe(n > 0);
                    if (n) ref.splice(ref.indexOf(k), 1);
                } else {
                    expect(bag.deleteAll(k)).toBe(n);
                    ref = ref.filter((x) => x !== k);
                }
                expect(bag.size).toBe(ref.length);
            }
        });
    });
});

describe("MultiSet counts and mostCommon", () => {
    describe("Basics", () => {
        test("counts() keeps first-insertion order", () => {
            const expected: [string, number][] = [
                ["a", 1],
                ["b", 3],
                ["c", 1],
            ];
            const bag = MultiSet.from(["a", "b", "c", "b", "b"]);
            const result = [...bag.counts()];
            expect(result).toEqual(expected);
        });

        test("mostCommon() ranks by count, ties by first insertion", () => {
            const expected: [string, number][] = [
                ["b", 3],
                ["a", 1],
            ];
            const bag = MultiSet.from(["a", "b", "c", "b", "b"]);
            const result = bag.mostCommon(2);
            expect(result).toEqual(expected);
        });
    });

    describe("Edge Cases", () => {
        test("k may be zero or exceed distinctSize", () => {
            const expected = [[], [[undefined, 2]]];
            const bag = MultiSet.from([undefined, undefined]);
            const result = [bag.mostCommon(0), bag.mostCommon(10)];
            expect(result).toEqual(expected as [undefined, number][][]);
        });

        test("invalid k is rejected", () => {
            const bag = new MultiSet<number>();
            expect(() => bag.mostCommon(-1)).toThrow(RangeError);
            expect(() => bag.mostCommon(1.5)).toThrow(RangeError);
            expect(() => bag.mostCommon("1" as unknown as number)).toThrow(
                TypeError
            );
        });
    });
});
