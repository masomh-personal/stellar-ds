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
        test("mixed primitives preserve a transitive order without coercion", () => {
            const values = [
                -Infinity,
                0,
                1,
                Infinity,
                NaN,
                -1n,
                1n,
                "",
                "1",
                "x",
            ];
            for (const [i, a] of values.entries())
                for (const [j, b] of values.entries()) {
                    const expected = Math.sign(i - j);
                    const result = defaultCompare(a, b);
                    expect(result).toBe(expected);
                }
        });
        test("defaultCompare orders bigint values ascending", () => {
            const expected = [-1, 1, 0];
            const result = [
                defaultCompare(-10n, 10n),
                defaultCompare(9007199254740993n, 9007199254740992n),
                defaultCompare(0n, 0n),
            ];
            expect(result).toEqual(expected);
        });

        test("defaultCompare handles Infinity, -Infinity, negative zero, and NaN total ordering", () => {
            const expected = [-1, 0, 0, 0, 0, 1, -1, 1, -1];
            const result = [
                defaultCompare(-Infinity, Infinity),
                defaultCompare(Infinity, Infinity),
                defaultCompare(-Infinity, -Infinity),
                defaultCompare(-0, 0),
                defaultCompare(Number.NaN, Number.NaN),
                defaultCompare(Number.NaN, Infinity),
                defaultCompare(Infinity, Number.NaN),
                defaultCompare(Number.NaN, -Infinity),
                defaultCompare(-Infinity, Number.NaN),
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
