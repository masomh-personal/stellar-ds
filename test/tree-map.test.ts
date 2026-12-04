import { TreeMap } from "../src/tree-map.js";

describe("TreeMap", () => {
    describe("Basics", () => {
        test("maintains keys in sorted order with min, max, floor, ceil, and range", () => {
            const map = TreeMap.from([
                [30, "thirty"],
                [10, "ten"],
                [50, "fifty"],
                [20, "twenty"],
                [40, "forty"],
            ]);

            const expected: [number, string][] = [
                [10, "ten"],
                [20, "twenty"],
                [30, "thirty"],
                [40, "forty"],
                [50, "fifty"],
            ];
            const result = map.toArray();
            expect(result).toEqual(expected);
            expect(map.min()).toEqual([10, "ten"]);
            expect(map.max()).toEqual([50, "fifty"]);
            expect(map.floor(25)).toEqual([20, "twenty"]);
            expect(map.floor(20)).toEqual([20, "twenty"]);
            expect(map.floor(5)).toBe(undefined);
            expect(map.ceil(25)).toEqual([30, "thirty"]);
            expect(map.ceil(30)).toEqual([30, "thirty"]);
            expect(map.ceil(55)).toBe(undefined);

            const expectedRange: [number, string][] = [
                [20, "twenty"],
                [30, "thirty"],
                [40, "forty"],
            ];
            const resultRange = [...map.range(15, 45)];
            expect(resultRange).toEqual(expectedRange);
        });

        test("updates existing keys and deletes leaf, single-child, and two-child nodes", () => {
            const map = TreeMap.from([
                [4, "d"],
                [2, "b"],
                [6, "f"],
                [1, "a"],
                [3, "c"],
                [5, "e"],
                [7, "g"],
            ]);
            map.set(4, "D");
            expect(map.get(4)).toBe("D");
            expect(map.size).toBe(7);

            expect(map.delete(1)).toBe(true);
            expect(map.delete(4)).toBe(true);
            expect(map.delete(6)).toBe(true);
            expect(map.delete(99)).toBe(false);

            const expected: [number, string][] = [
                [2, "b"],
                [3, "c"],
                [5, "e"],
                [7, "g"],
            ];
            const result = [...map];
            expect(result).toEqual(expected);
            expect(map.size).toBe(4);
        });
    });

    describe("Edge Cases", () => {
        test("empty map returns undefined and rejects non-function comparator", () => {
            expect(
                () =>
                    new TreeMap(
                        "bad" as unknown as (a: number, b: number) => number
                    )
            ).toThrow(TypeError);

            const map = TreeMap.from<number, string>([]);
            const expected = [
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                false,
                [],
            ];
            const result = [
                map.get(1),
                map.min(),
                map.max(),
                map.floor(1),
                map.ceil(1),
                map.delete(1),
                [...map.range(0, 10)],
            ];
            expect(result).toEqual(expected);
            expect(map.isEmpty).toBe(true);
        });

        test("supports undefined as an explicit stored value", () => {
            const map = TreeMap.from<number, string | undefined>([
                [1, undefined],
                [2, "two"],
            ]);

            expect(map.has(1)).toBe(true);
            expect(map.get(1)).toBe(undefined);
            expect(map.min()).toEqual([1, undefined]);
        });

        test("clear resets map and throws on concurrent modification", () => {
            const map = TreeMap.from([
                [1, "a"],
                [2, "b"],
                [3, "c"],
            ]);

            expect(() => {
                for (const [k] of map) {
                    if (k === 1) {
                        map.set(4, "d");
                    }
                }
            }).toThrow(/TreeMap was modified during iteration/);

            map.clear();
            expect(map.isEmpty).toBe(true);
            map.set(10, "ten");
            expect(map.toArray()).toEqual([[10, "ten"]]);
        });
    });

    describe("Stress Tests", () => {
        test("matches sorted reference Map under 8,000 deterministic mixed ops", () => {
            const map = TreeMap.from<number, number>([]);
            const ref = new Map<number, number>();

            let seed = 314159;
            const nextRand = (): number => {
                seed = (seed * 1664525 + 1013904223) >>> 0;
                return seed;
            };

            for (let step = 0; step < 8000; step++) {
                const op = nextRand() % 3;
                const key = nextRand() % 512;
                if (op === 0 || op === 1) {
                    map.set(key, step);
                    ref.set(key, step);
                } else {
                    const expected = ref.delete(key);
                    const result = map.delete(key);
                    expect(result).toBe(expected);
                }
            }

            const expected = [...ref.entries()].sort((a, b) => a[0] - b[0]);
            const result = map.toArray();
            expect(result).toEqual(expected);
            expect(map.size).toBe(expected.length);
            expect(map.min()).toEqual(expected[0]);
            expect(map.max()).toEqual(expected[expected.length - 1]);
        });
    });
});
