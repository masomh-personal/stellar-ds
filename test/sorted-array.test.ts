import { SortedArray } from "../src/sorted-array.js";
import { createRng, randInt } from "./helpers/rng.js";
describe("SortedArray", () => {
    describe("Basics", () => {
        test("preserves comparator ties through bulk and incremental inserts", () => {
            const seq = SortedArray.from(
                ["red", "a", "bee"],
                (a, b) => a.length - b.length
            ).add("car");
            expect(seq.toArray()).toEqual(["a", "red", "bee", "car"]);
            expect(seq.at(-1)).toBe("car");
            expect(seq.lowerBound("cat")).toBe(1);
            expect(seq.upperBound("cat")).toBe(4);
            seq.delete("cat");
            expect(seq.at(1)).toBe("bee");
        });
    });
    describe("Edge Cases", () => {
        test("orders undefined, rejects invalid comparators and invalidates ranges", () => {
            const seq = SortedArray.from(
                [2, undefined, 1],
                (a, b) => (a ?? 0) - (b ?? 0)
            );
            expect([...seq]).toEqual([undefined, 1, 2]);
            expect(seq.at(0.5)).toBeUndefined();
            const range = seq.range(undefined, 2);
            range.next();
            seq.clear();
            expect(() => range.next()).toThrow("SortedArray was modified");
            expect(seq.clear().isEmpty).toBe(true);
            expect(() => new SortedArray(0 as never)).toThrow(TypeError);
        });
    });
    describe("Stress Tests", () => {
        test("bounds agree with linear scans", () => {
            const rng = createRng(4),
                ref: number[] = [],
                seq = new SortedArray<number>((a, b) => a - b);
            for (let i = 0; i < 5000; i++) {
                const v = randInt(rng, 100);
                if (randInt(rng, 2)) {
                    seq.add(v);
                    ref.push(v);
                    ref.sort((a, b) => a - b);
                } else {
                    expect(seq.delete(v)).toBe(ref.includes(v));
                    if (ref.includes(v)) ref.splice(ref.indexOf(v), 1);
                }
                expect(seq.has(v)).toBe(ref.includes(v));
                if (i % 20 === 0)
                    expect([...seq.range(v, v + 6)]).toEqual(
                        ref.filter((x) => x >= v && x <= v + 6)
                    );
            }
            expect(seq.toArray()).toEqual(ref);
        });
    });
});
