import { defaultCompare, type Comparator } from "../src/compare.js";
import { RankedMap } from "../src/ranked-map.js";
import {
    createRng,
    formatStepContext,
    randInt,
    resolveSeed,
} from "./helpers/rng.js";

const highFirst: Comparator<number> = (a, b) => b - a;

function leaderboard(): RankedMap<string, number> {
    return new RankedMap<string, number>(highFirst, [
        ["ada", 910],
        ["grace", 950],
        ["linus", 700],
    ]);
}

interface Row {
    key: number;
    value: number;
    order: number;
}

describe("RankedMap", () => {
    describe("Basics", () => {
        test("ranks entries by value, not by key or insertion order", () => {
            const expected = [
                ["grace", 950],
                ["ada", 910],
                ["linus", 700],
            ];
            const result = leaderboard().toArray();
            expect(result).toEqual(expected as [string, number][]);
        });

        test("answers rank, position and lookup queries", () => {
            const board = leaderboard();
            const expected: unknown[] = [
                1,
                ["grace", 950],
                ["linus", 700],
                910,
                true,
                2,
            ];
            const result: unknown[] = [
                board.rankOf("ada"),
                board.at(0),
                board.at(-1),
                board.get("ada"),
                board.has("linus"),
                board.countBefore(800),
            ];
            expect(result).toEqual(expected);
        });

        test("moves an entry when its value changes", () => {
            const board = leaderboard().set("linus", 999);
            const expected = ["linus", "grace", "ada"];
            const result = [...board.keys()];
            expect(result).toEqual(expected);
        });

        test("from() ranks the smallest value first by default", () => {
            const expected = ["b", "a"];
            const result = [
                ...RankedMap.from([
                    ["a", 2],
                    ["b", 1],
                ]).keys(),
            ];
            expect(result).toEqual(expected);
        });

        test("from() accepts a comparator", () => {
            const expected = [950, 910];
            const result = [
                ...RankedMap.from(
                    [
                        ["a", 910],
                        ["g", 950],
                    ],
                    highFirst
                ).values(),
            ];
            expect(result).toEqual(expected);
        });

        test("slice() follows Array.prototype.slice index rules", () => {
            const values = [0, 1, 2, 3, 4, 5];
            const map = RankedMap.from(
                values.map((v): [number, number] => [v, v])
            );
            const bounds = [
                undefined,
                0,
                1,
                2.9,
                -2,
                -2.9,
                6,
                99,
                -99,
                NaN,
                Infinity,
                -Infinity,
                -0,
            ];
            for (const start of bounds) {
                for (const end of bounds) {
                    const expected = values.slice(start, end);
                    const result = map.slice(start, end).map(([, v]) => v);
                    expect(result).toEqual(expected);
                }
            }
        });
    });

    describe("Edge Cases", () => {
        test("empty reads return undefined or nothing", () => {
            const map = new RankedMap<string, number>(highFirst);
            const expected = [undefined, undefined, undefined, [], 0, false];
            const result = [
                map.at(0),
                map.rankOf("x"),
                map.get("x"),
                map.slice(),
                map.countBefore(5),
                map.delete("x"),
            ];
            expect(result).toEqual(expected);
        });

        test("at() returns undefined out of range or for a fraction", () => {
            const board = leaderboard();
            const expected = [undefined, undefined, undefined, undefined];
            const result = [
                board.at(3),
                board.at(-4),
                board.at(1.5),
                board.at(NaN),
            ];
            expect(result).toEqual(expected);
        });

        test("ties go to whoever reached the value first", () => {
            const board = new RankedMap<string, number>(highFirst)
                .set("a", 5)
                .set("b", 9)
                .set("c", 5)
                .set("b", 5);
            const expected = ["a", "c", "b"];
            const result = [...board.keys()];
            expect(result).toEqual(expected);
        });

        test("an equal value keeps the rank and replaces the stored value", () => {
            interface Score {
                points: number;
                note: string;
            }
            const map = new RankedMap<string, Score>(
                (a, b) => b.points - a.points
            )
                .set("a", { points: 1, note: "old" })
                .set("b", { points: 1, note: "old" });
            const iterator = map[Symbol.iterator]();
            map.set("a", { points: 1, note: "new" });
            const expected = [0, "new", "a"];
            const result = [
                map.rankOf("a"),
                map.get("a")?.note,
                iterator.next().value?.[0],
            ];
            expect(result).toEqual(expected);
        });

        test("countBefore() gives shared competition ranks", () => {
            const board = new RankedMap<string, number>(highFirst, [
                ["a", 10],
                ["b", 8],
                ["c", 8],
                ["d", 5],
            ]);
            const expected = [1, 2, 2, 4];
            const result = [...board.values()].map(
                (score) => board.countBefore(score) + 1
            );
            expect(result).toEqual(expected);
        });

        test("keys follow Map identity, including -0, NaN and objects", () => {
            const object = {};
            const map = new RankedMap<unknown, number>(highFirst)
                .set(-0, 1)
                .set(0, 2)
                .set(NaN, 3)
                .set(object, 4)
                .set(undefined, 5);
            const expected = [4, true, 2, false];
            const result = [
                map.size,
                Object.is(map.at(-1)?.[0], 0),
                map.get(0),
                map.has({}),
            ];
            expect(result).toEqual(expected);
        });

        test("rejects a non-function comparator", () => {
            expect(() => new RankedMap(1 as never)).toThrow(TypeError);
        });

        test("rejects comparator results it cannot order", () => {
            for (const bad of ["1", undefined, null, {}]) {
                const map = new RankedMap<string, number>(() => bad as never);
                expect(() => map.set("a", 1)).toThrow(TypeError);
                expect(() => map.countBefore(1)).toThrow(TypeError);
            }
            const map = new RankedMap<string, number>((a, b) => a - b);
            expect(() => map.set("a", NaN)).toThrow(RangeError);
            map.set("a", 1);
            expect(() => map.set("b", NaN)).toThrow(RangeError);
            expect(() => map.set("a", NaN)).toThrow(RangeError);
            expect(map.toArray()).toEqual([["a", 1]]);
        });

        test("accepts infinite comparator results", () => {
            const byInfinity = (a: number, b: number): number => {
                if (a === b) return 0;
                return a < b ? -Infinity : Infinity;
            };
            const map = new RankedMap<string, number>(byInfinity)
                .set("a", 2)
                .set("b", 1);
            const expected = ["b", "a"];
            const result = [...map.keys()];
            expect(result).toEqual(expected);
        });

        test("a throwing comparator leaves the map unchanged", () => {
            const entries = Array.from(
                { length: 40 },
                (_, i): [number, number] => [i, i]
            );
            let remaining = Infinity;
            const map = new RankedMap<number, number>((a, b) => {
                if (remaining-- <= 0) throw new Error("boom");
                return a - b;
            }, entries);
            // Fail on each comparison in turn, for a new and an existing key.
            for (let calls = 0; calls < 5; calls++) {
                for (const key of [100, 3]) {
                    remaining = calls;
                    expect(() => map.set(key, 20.5)).toThrow("boom");
                    expect(map.size).toBe(40);
                    expect(map.toArray()).toEqual(entries);
                    expect(map.rankOf(3)).toBe(3);
                }
            }
            remaining = 0;
            expect(() => map.countBefore(1)).toThrow("boom");
            // Removal and rank queries never call the comparator.
            expect(map.delete(0)).toBe(true);
            expect(map.rankOf(1)).toBe(0);
        });

        test("a comparator that modifies the map is rejected", () => {
            const mutations: ((map: RankedMap<string, number>) => void)[] = [
                (map) => map.set("new", 0),
                (map) => map.delete("b"),
                (map) => map.clear(),
                // Replacing a value moves nothing, but is still a change.
                (map) => map.set("a", 1),
                (map) => map.delete("missing"),
            ];
            for (const mutate of mutations) {
                let armed = false;
                const map: RankedMap<string, number> = new RankedMap<
                    string,
                    number
                >((a, b) => {
                    if (armed) {
                        armed = false;
                        mutate(map);
                    }
                    return a - b;
                });
                map.set("a", 1).set("b", 2).set("c", 3);
                armed = true;
                expect(() => map.set("d", 4)).toThrow(
                    "RankedMap cannot be modified by its comparator"
                );
                expect(map.has("d")).toBe(false);
                // Still consistent afterwards.
                expect(map.toArray().length).toBe(map.size);
            }
        });

        test("a comparator that clears and then throws erases nothing", () => {
            let armed = false;
            const map: RankedMap<string, number> = new RankedMap<
                string,
                number
            >((a, b) => {
                if (armed) {
                    armed = false;
                    map.clear();
                    throw new Error("unreachable");
                }
                return a - b;
            });
            map.set("a", 1).set("b", 2);
            armed = true;
            expect(() => map.set("c", 3)).toThrow("cannot be modified");
            const expected = [
                ["a", 1],
                ["b", 2],
            ];
            const result = map.toArray();
            expect(result).toEqual(expected as [string, number][]);
            // The guard lifts after the failed call.
            expect(map.set("c", 3).size).toBe(3);
        });

        test("a comparator may read the map", () => {
            const map: RankedMap<string, number> = new RankedMap<
                string,
                number
            >((a, b) => {
                map.get("a");
                map.at(0);
                // Reads that compare may nest inside a comparison.
                if (a !== b && a > 100) map.countBefore(1);
                return a - b;
            });
            map.set("a", 2).set("b", 1);
            const expected = 1;
            const result = map.rankOf("a");
            expect(result).toBe(expected);
        });

        test("fails fast across iterators on rank changes", () => {
            for (const create of [
                (m: RankedMap<string, number>) => m.keys(),
                (m: RankedMap<string, number>) => m.values(),
                (m: RankedMap<string, number>) => m.entries(),
            ]) {
                const map = leaderboard();
                const iterator = create(map);
                map.set("linus", 999);
                expect(() => iterator.next()).toThrow(
                    "RankedMap was modified during iteration"
                );
            }
        });
    });

    describe("Stress Tests", () => {
        test("matches a sorted array through random operations", () => {
            const seed = resolveSeed(71);
            const rng = createRng(seed);
            const map = new RankedMap<number, number>(defaultCompare);
            let rows: Row[] = [];
            let order = 0;
            const sorted = (): Row[] =>
                rows.sort((a, b) => a.value - b.value || a.order - b.order);

            for (let step = 0; step < 6000; step++) {
                const key = randInt(rng, 200);
                const value = randInt(rng, 40);
                const old = rows.find((row) => row.key === key);
                const context = formatStepContext(seed, step);
                if (randInt(rng, 4) === 0) {
                    rows = rows.filter((row) => row.key !== key);
                    expect(map.delete(key), context).toBe(old !== undefined);
                } else {
                    map.set(key, value);
                    if (old === undefined) {
                        rows.push({ key, value, order: order++ });
                    } else if (old.value !== value) {
                        old.value = value;
                        old.order = order++;
                    }
                }
                const model = sorted();
                const at = randInt(rng, model.length + 2) - 1;
                const probe = model.at(at);
                expect(map.size, context).toBe(model.length);
                expect(map.at(at), context).toEqual(
                    probe && [probe.key, probe.value]
                );
                expect(map.rankOf(key), context).toBe(
                    model.some((row) => row.key === key)
                        ? model.findIndex((row) => row.key === key)
                        : undefined
                );
                expect(map.countBefore(value), context).toBe(
                    model.filter((row) => row.value < value).length
                );
                if (step % 100 === 0) {
                    expect(map.toArray(), context).toEqual(
                        model.map((row) => [row.key, row.value])
                    );
                    expect(map.slice(at, at + 7), context).toEqual(
                        model
                            .slice(at, at + 7)
                            .map((row) => [row.key, row.value])
                    );
                }
            }
        });

        test("stays correct with ascending and descending inserts", () => {
            const size = 20_000;
            for (const direction of [1, -1]) {
                const map = new RankedMap<number, number>(defaultCompare);
                for (let i = 0; i < size; i++) map.set(i, i * direction);
                const expected = direction === 1 ? 0 : size - 1;
                const result = map.rankOf(0);
                expect(result).toBe(expected);
                for (let i = 0; i < size; i += 2) map.delete(i);
                expect(map.size).toBe(size / 2);
                expect(map.at(0)?.[0]).toBe(direction === 1 ? 1 : size - 1);
            }
        });
    });
});
