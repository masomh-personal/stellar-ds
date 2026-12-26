import { TupleMap } from "../src/tuple-map.js";
import {
    createRng,
    formatStepContext,
    randInt,
    resolveSeed,
} from "./helpers/rng.js";

type Key = [string, string];

/** A key whose part `at` calls `onRead` with the read number each time. */
function trapped(at: 0 | 1, onRead: (read: number) => void): Key {
    const parts: Key = ["a", "x"];
    const value = parts[at];
    let reads = 0;
    Object.defineProperty(parts, at, {
        get: (): string => {
            onRead(++reads);
            return value;
        },
    });
    return parts;
}

function stock(): TupleMap<Key, number> {
    return new TupleMap<Key, number>([
        [["kb", "eu"], 4],
        [["kb", "us"], 9],
        [["mouse", "eu"], 2],
    ]);
}

describe("TupleMap", () => {
    describe("Basics", () => {
        test("looks values up by every part of the key", () => {
            const map = stock();
            const expected = [9, true, false, undefined, 3, false];
            const result = [
                map.get(["kb", "us"]),
                map.has(["mouse", "eu"]),
                map.has(["mouse", "us"]),
                map.get(["pad", "eu"]),
                map.size,
                map.isEmpty,
            ];
            expect(result).toEqual(expected);
        });

        test("prefixEntries() lists the keys under leading parts", () => {
            const expected = [
                [["kb", "eu"], 4],
                [["kb", "us"], 9],
            ];
            const result = [...stock().prefixEntries(["kb"])];
            expect(result).toEqual(expected as [Key, number][]);
        });

        test("an empty or full-length prefix works", () => {
            const map = stock();
            const expected: unknown[] = [3, [[["kb", "us"], 9]], []];
            const result: unknown[] = [
                [...map.prefixEntries([])].length,
                [...map.prefixEntries(["kb", "us"])],
                [...map.prefixEntries(["kb", "nowhere"])],
            ];
            expect(result).toEqual(expected);
        });

        test("updates, deletes and iterates", () => {
            const map = stock().set(["kb", "eu"], 1);
            const expected: unknown[] = [
                true,
                false,
                [1, 9],
                [
                    ["kb", "eu"],
                    ["kb", "us"],
                ],
            ];
            const result: unknown[] = [
                map.delete(["mouse", "eu"]),
                map.delete(["mouse", "eu"]),
                [...map.values()],
                [...map.keys()],
            ];
            expect(result).toEqual(expected);
        });

        test("from() works as an array callback", () => {
            const batches: [Key, number][][] = [[[["a", "b"], 1]], []];
            const expected = [1, 0];
            const result = batches.map(TupleMap.from).map((map) => map.size);
            expect(result).toEqual(expected);
        });
    });

    describe("Edge Cases", () => {
        test("compares parts like native Map keys", () => {
            const object = {};
            const map = new TupleMap<[unknown, unknown], string>()
                .set([1, "a"], "number")
                .set(["1", "a"], "string")
                .set([NaN, -0], "nan")
                .set([object, undefined], "object");
            const expected = [
                "number",
                "string",
                "nan",
                "object",
                undefined,
                4,
            ];
            const result = [
                map.get([1, "a"]),
                map.get(["1", "a"]),
                map.get([NaN, 0]),
                map.get([object, undefined]),
                map.get([{}, undefined]),
                map.size,
            ];
            expect(result).toEqual(expected);
        });

        test("reports -0 parts as +0 from every reader", () => {
            const map = new TupleMap<[number, number], string>().set(
                [-0, -0],
                "zero"
            );
            const keys = [
                ...map.keys(),
                ...[...map.prefixEntries([-0])].map(([key]) => key),
                ...[...map.prefixEntries([-0, -0])].map(([key]) => key),
            ];
            const expected = [true, true, true];
            const result = keys.map((key) =>
                key.every((part) => Object.is(part, 0))
            );
            expect(result).toEqual(expected);
        });

        test("does not confuse parts that joined strings would", () => {
            const map = new TupleMap<Key, number>()
                .set(["a|b", "c"], 1)
                .set(["a", "b|c"], 2);
            const expected = [1, 2];
            const result = [map.get(["a|b", "c"]), map.get(["a", "b|c"])];
            expect(result).toEqual(expected);
        });

        test("keys of different lengths are different keys", () => {
            const map = new TupleMap<[string, ...string[]], number>()
                .set(["a"], 1)
                .set(["a", "b"], 2)
                .set(["a", "b", "c"], 3);
            expect([map.get(["a"]), map.get(["a", "b"])]).toEqual([1, 2]);
            expect([...map.prefixEntries(["a", "b"])].length).toBe(2);
            expect(map.delete(["a", "b"])).toBe(true);
            const expected = [true, false, true, 2];
            const result = [
                map.has(["a"]),
                map.has(["a", "b"]),
                map.has(["a", "b", "c"]),
                map.size,
            ];
            expect(result).toEqual(expected);
        });

        test("keeps its own copy of the key", () => {
            const key: Key = ["a", "b"];
            const map = new TupleMap<Key, number>().set(key, 1);
            key[0] = "changed";
            const [first] = map.keys();
            (first as Key)[1] = "changed";
            const expected = 1;
            const result = map.get(["a", "b"]);
            expect(result).toBe(expected);
        });

        test("stores undefined and Map values as values", () => {
            const value = new Map();
            const map = new TupleMap<Key, unknown>()
                .set(["a", "b"], undefined)
                .set(["a", "c"], value);
            const expected = [true, 2, value];
            const result = [
                map.has(["a", "b"]),
                [...map].length,
                map.get(["a", "c"]),
            ];
            expect(result).toEqual(expected);
        });

        test("rejects keys that are not non-empty arrays", () => {
            const map = new TupleMap<Key, number>();
            for (const method of ["get", "has", "delete", "set"] as const) {
                const call = (key: unknown): unknown =>
                    map[method](key as Key, 1);
                for (const bad of [null, undefined, "ab", 1, {}]) {
                    expect(() => call(bad)).toThrow(TypeError);
                }
                expect(() => call([])).toThrow(RangeError);
            }
            expect(() => map.prefixEntries("a" as never)).toThrow(TypeError);
            expect(() => new TupleMap([["ab" as never, 1]])).toThrow(TypeError);
            expect(map.size).toBe(0);
        });

        test("reads each key part exactly once per operation", () => {
            const map = new TupleMap<Key, number>().set(["a", "x"], 1);
            for (const operation of [
                (key: Key) => map.get(key),
                (key: Key) => map.has(key),
                (key: Key) => map.set(key, 2),
                (key: Key) => map.delete(key),
            ]) {
                for (const at of [0, 1] as const) {
                    let reads = 0;
                    operation(trapped(at, (read) => (reads = read)));
                    expect(reads).toBe(1);
                    map.set(["a", "x"], 1);
                }
            }
        });

        test("a throwing key getter changes nothing", () => {
            for (const at of [0, 1] as const) {
                const map = new TupleMap<Key, number>().set(["a", "x"], 1);
                const iterator = map.keys();
                const key = trapped(at, () => {
                    throw new Error("boom");
                });
                expect(() => map.set(key, 2)).toThrow("boom");
                expect(() => map.delete(key)).toThrow("boom");
                expect(map.toArray()).toEqual([[["a", "x"], 1]]);
                expect(map.size).toBe(1);
                expect(iterator.next().value).toEqual(["a", "x"]);
            }
        });

        test("a key getter that changes the map keeps it consistent", () => {
            for (const at of [0, 1] as const) {
                const map = new TupleMap<Key, number>().set(["a", "x"], 1);
                map.set(
                    trapped(at, () => void map.clear()),
                    2
                );
                const expected: unknown[] = [1, [[["a", "x"], 2]]];
                const result: unknown[] = [map.size, map.toArray()];
                expect(result).toEqual(expected);
            }
        });

        test("a key that shrinks cannot expose internal storage", () => {
            type Triple = [string, string, string];
            const map = new TupleMap<Triple, number>().set(["a", "a", "a"], 1);
            const key: Triple = ["a", "a", "a"];
            Object.defineProperty(key, 0, {
                get: (): string => {
                    (key as string[]).length = 1;
                    return "a";
                },
            });
            const result: unknown = map.get(key);
            expect(result instanceof Map).toBe(false);
        });

        test("reads never answer from storage a key getter removed", () => {
            for (const at of [0, 1] as const) {
                for (const read of [
                    (map: TupleMap<Key, number>, key: Key) => map.get(key),
                    (map: TupleMap<Key, number>, key: Key) => map.has(key),
                ]) {
                    const map = new TupleMap<Key, number>().set(["a", "x"], 1);
                    const result = read(
                        map,
                        trapped(at, () => void map.clear())
                    );
                    expect(result).toBeFalsy();
                    expect(map.size).toBe(0);
                }
            }
        });

        test("reads a prefix by index, not through its iterator", () => {
            const map = stock();
            const prefix: [string] = ["kb"];
            Object.defineProperty(prefix, Symbol.iterator, {
                value: () => {
                    throw new Error("iterator used");
                },
            });
            const expected = 2;
            const result = [...map.prefixEntries(prefix)].length;
            expect(result).toBe(expected);
        });

        test("rejects a prefix that lies about its length", () => {
            const prefix = new Proxy<[string]>(["kb"], {
                get: (target, property) =>
                    property === "length"
                        ? Infinity
                        : Reflect.get(target, property),
            });
            expect(() => stock().prefixEntries(prefix)).toThrow(RangeError);
        });

        test("rejects a proxy that lies about its length", () => {
            const map = new TupleMap<Key, number>();
            for (const length of [Infinity, NaN, 1.5, -1]) {
                const key = new Proxy<Key>(["a", "x"], {
                    get: (target, property) =>
                        property === "length"
                            ? length
                            : Reflect.get(target, property),
                });
                expect(() => map.get(key)).toThrow(RangeError);
                expect(() => map.set(key, 1)).toThrow(RangeError);
            }
            expect(map.size).toBe(0);
        });

        test("accepts optional key parts as prefixes", () => {
            const map = new TupleMap<[string, number?], boolean>()
                .set(["a"], false)
                .set(["a", 1], true);
            const expected = [[["a", 1], true]];
            const result = [...map.prefixEntries(["a", 1])];
            expect(result).toEqual(expected as [[string, number], boolean][]);
        });

        test("orders by key length, then by leading parts", () => {
            const map = new TupleMap<[string, ...string[]], number>()
                .set(["a"], 1)
                .set(["a", "x"], 2)
                .set(["b"], 3)
                .set(["b", "x"], 4)
                .set(["a", "y"], 5);
            const expected = [1, 3, 2, 5, 4];
            const result = [...map.values()];
            expect(result).toEqual(expected);
        });

        test("handles very long keys without overflowing", () => {
            const long = Array.from(
                { length: 20_000 },
                (_, i) => i
            ) as unknown as [number, ...number[]];
            const map = new TupleMap<[number, ...number[]], string>();
            map.set(long, "deep");
            expect(map.get(long)).toBe("deep");
            expect([...map][0]?.[0].length).toBe(20_000);
            expect(map.delete(long)).toBe(true);
            const expected = 0;
            const result = map.size;
            expect(result).toBe(expected);
        });

        test("fails fast on added or removed keys, not on new values", () => {
            const map = stock();
            for (const [key] of map) map.set(key, 0);
            const create = [
                () => map.keys(),
                () => map.values(),
                () => map.entries(),
                () => map.prefixEntries(["kb"]),
            ];
            create.forEach((open, i) => {
                const iterator = open();
                map.set(["new", String(i)], 1);
                expect(() => iterator.next()).toThrow(
                    "TupleMap was modified during iteration"
                );
            });
            expect(() => {
                for (const [key] of map) map.delete(key);
            }).toThrow("TupleMap was modified during iteration");
        });
    });

    describe("Stress Tests", () => {
        test("matches a Map of encoded keys through random operations", () => {
            const seed = resolveSeed(29);
            const rng = createRng(seed);
            const map = new TupleMap<[number, ...number[]], number>();
            const model = new Map<string, number>();
            const randomKey = (): [number, ...number[]] => [
                randInt(rng, 6),
                ...Array.from({ length: randInt(rng, 3) }, () =>
                    randInt(rng, 4)
                ),
            ];
            const encode = (entries: Iterable<[number[], number]>): string[] =>
                Array.from(entries, ([k, v]) => `${k.join(",")}=${v}`).sort();

            for (let step = 0; step < 6000; step++) {
                const context = formatStepContext(seed, step);
                const key = randomKey();
                const id = key.join(",");
                if (randInt(rng, 3) === 0) {
                    expect(map.delete(key), context).toBe(model.delete(id));
                } else {
                    map.set(key, step);
                    model.set(id, step);
                }
                expect(map.size, context).toBe(model.size);
                expect(map.get(key), context).toBe(model.get(id));
                if (step % 50 === 0) {
                    const prefix = key.slice(0, randInt(rng, key.length + 1));
                    const head = prefix.join(",");
                    const expected = [...model]
                        .filter(
                            ([k]) =>
                                head === "" ||
                                k === head ||
                                k.startsWith(`${head},`)
                        )
                        .map(([k, v]) => `${k}=${v}`)
                        .sort();
                    const result = encode(map.prefixEntries(prefix as never));
                    expect(result, context).toEqual(expected);
                }
            }
        });
    });
});
