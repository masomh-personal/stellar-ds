import { defaultCompare, reverseCompare } from "../src/compare.js";

describe("compare", () => {
    describe("Basics", () => {
        test("defaultCompare orders numbers ascending", () => {
            const expected = [-1, 1, 0];
            const result = [
                defaultCompare(1, 2),
                defaultCompare(2, 1),
                defaultCompare(5, 5),
            ];
            expect(result).toEqual(expected);
        });

        test("defaultCompare orders strings lexicographically", () => {
            const expected = [-1, 1, 0];
            const result = [
                defaultCompare("apple", "banana"),
                defaultCompare("zebra", "ant"),
                defaultCompare("same", "same"),
            ];
            expect(result).toEqual(expected);
        });

        test("reverseCompare inverts any comparator", () => {
            const desc = reverseCompare(defaultCompare);
            const expected = [1, -1, 0];
            const result = [desc(1, 2), desc(2, 1), desc(3, 3)];
            expect(result).toEqual(expected);
        });
    });

    describe("Edge Cases", () => {
        test("defaultCompare handles Infinity, -Infinity, and negative zero safely", () => {
            const expected = [-1, 0, 0, 0];
            const result = [
                defaultCompare(-Infinity, Infinity),
                defaultCompare(Infinity, Infinity),
                defaultCompare(-Infinity, -Infinity),
                defaultCompare(-0, 0),
            ];
            expect(result).toEqual(expected);
        });

        test("reverseCompare throws TypeError for non-function input", () => {
            expect(() =>
                reverseCompare(
                    "not-a-fn" as unknown as (a: number, b: number) => number
                )
            ).toThrow(TypeError);
            expect(() =>
                reverseCompare(
                    null as unknown as (a: number, b: number) => number
                )
            ).toThrow(/requires a comparator function/);
        });
    });
});
