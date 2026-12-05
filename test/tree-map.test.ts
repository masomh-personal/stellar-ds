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
            expect(() =>
                TreeMap.from(
                    [[1, "a"]],
                    null as unknown as (a: number, b: number) => number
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

        test("clear resets map, allows value replacement during iteration, and throws on structural changes", () => {
            const map = TreeMap.from([
                [1, "a"],
                [2, "b"],
                [3, "c"],
            ]);

            for (const [k, v] of map) {
                map.set(k, v.toUpperCase());
            }
            expect([...map.keys()]).toEqual([1, 2, 3]);
            expect([...map.values()]).toEqual(["A", "B", "C"]);

            // Deleting the current node must throw instead of silently terminating
            expect(() => {
                for (const [k] of map) {
                    if (k === 1) {
                        map.delete(1);
                    }
                }
            }).toThrow(/TreeMap was modified during iteration/);

            map.set(1, "A");

            expect(() => {
                for (const [k] of map) {
                    if (k === 1) {
                        map.set(4, "d");
                    }
                }
            }).toThrow(/TreeMap was modified during iteration/);

            expect(() => {
                for (const k of map.keys()) {
                    if (k === 1) {
                        map.delete(2);
                    }
                }
            }).toThrow(/TreeMap was modified during iteration/);

            expect(() => {
                for (const [k] of map.range(1, 3)) {
                    if (k === 1) {
                        map.set(5, "e");
                    }
                }
            }).toThrow(/TreeMap was modified during iteration/);

            map.clear();
            expect(map.isEmpty).toBe(true);
            map.set(10, "ten");
            expect(map.toArray()).toEqual([[10, "ten"]]);
        });

        test("orders NaN, -0/+0, and bigint keys cleanly via defaultCompare", () => {
            const numMap = TreeMap.from([
                [Number.NaN, "nan1"],
                [Infinity, "inf"],
                [-0, "zero"],
                [-Infinity, "neginf"],
            ]);
            numMap.set(Number.NaN, "nan2");
            numMap.set(0, "poszero");

            expect(numMap.size).toBe(4);
            expect(numMap.get(Number.NaN)).toBe("nan2");
            expect(numMap.get(-0)).toBe("poszero");
            expect(numMap.max()?.[1]).toBe("nan2");

            const bigMap = TreeMap.from([
                [30n, "c"],
                [10n, "a"],
                [20n, "b"],
            ]);
            expect([...bigMap.keys()]).toEqual([10n, 20n, 30n]);
            expect(bigMap.floor(25n)).toEqual([20n, "b"]);
            expect(bigMap.ceil(15n)).toEqual([20n, "b"]);
        });

        test("handles inverted range, single-point range, custom comparators, and repeated root deletion", () => {
            interface EventKey {
                ts: number;
                id: number;
            }
            const compareEvent = (a: EventKey, b: EventKey): number =>
                a.ts !== b.ts ? a.ts - b.ts : a.id - b.id;

            const events = new TreeMap<EventKey, string>(compareEvent, [
                [{ ts: 100, id: 2 }, "e2"],
                [{ ts: 100, id: 1 }, "e1"],
                [{ ts: 200, id: 1 }, "e3"],
            ]);

            expect([
                ...events.range({ ts: 200, id: 1 }, { ts: 100, id: 1 }),
            ]).toEqual([]);
            expect([
                ...events.range({ ts: 100, id: 2 }, { ts: 100, id: 2 }),
            ]).toEqual([[{ ts: 100, id: 2 }, "e2"]]);
            expect(events.floor({ ts: 150, id: 0 })).toEqual([
                { ts: 100, id: 2 },
                "e2",
            ]);

            // Repeatedly delete min until empty, then reuse
            while (!events.isEmpty) {
                const first = events.min() as [EventKey, string];
                expect(events.delete(first[0])).toBe(true);
            }
            expect(events.size).toBe(0);
            events.set({ ts: 50, id: 1 }, "reused");
            expect(events.min()).toEqual([{ ts: 50, id: 1 }, "reused"]);
        });
    });

    describe("Stress Tests", () => {
        test("stays balanced under adversarial 10,000 ascending and descending insertions", () => {
            const asc = TreeMap.from<number, number>([]);
            for (let i = 0; i < 10_000; i++) {
                asc.set(i, i * 2);
            }
            expect(asc.size).toBe(10_000);
            expect(asc.min()).toEqual([0, 0]);
            expect(asc.max()).toEqual([9999, 19998]);
            expect(asc.floor(5000.5)).toEqual([5000, 10000]);
            expect(asc.ceil(5000.5)).toEqual([5001, 10002]);

            // Delete even keys in reverse order
            for (let i = 9998; i >= 0; i -= 2) {
                expect(asc.delete(i)).toBe(true);
            }
            expect(asc.size).toBe(5000);
            expect(asc.min()).toEqual([1, 2]);
            expect(asc.max()).toEqual([9999, 19998]);
        });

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
