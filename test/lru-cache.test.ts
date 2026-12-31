import { createRng, randInt } from "./helpers/rng.js";
import { LRUCache } from "../src/lru-cache.js";

describe("LRUCache", () => {
    describe("Basics", () => {
        test("evicts least-recently-used entry when capacity is exceeded", () => {
            const cache = new LRUCache<string, number>(2);
            cache.set("a", 1).set("b", 2);

            const hit = cache.get("a");
            expect(hit).toBe(1);

            cache.set("c", 3);

            const expectedEntries: [string, number][] = [
                ["a", 1],
                ["c", 3],
            ];
            const resultEntries = cache.toArray();
            expect(resultEntries).toEqual(expectedEntries);
            expect(cache.has("b")).toBe(false);
            expect(cache.size).toBe(2);
            expect(cache.capacity).toBe(2);
            expect(cache.isFull).toBe(true);
        });

        test("from builds a cache and retains most recent entries up to capacity", () => {
            const cache = LRUCache.from(
                [
                    ["a", 1],
                    ["b", 2],
                    ["c", 3],
                    ["d", 4],
                ],
                2
            );

            const expected: [string, number][] = [
                ["c", 3],
                ["d", 4],
            ];
            const result = [...cache];
            expect(result).toEqual(expected);
        });

        test("updating an existing key promotes it without evicting", () => {
            const cache = new LRUCache<string, number>(2);
            cache.set("a", 1).set("b", 2).set("a", 10);

            const expected: [string, number][] = [
                ["b", 2],
                ["a", 10],
            ];
            const result = cache.toArray();
            expect(result).toEqual(expected);
        });

        test("reading or updating the newest entry preserves iteration", () => {
            const cache = new LRUCache<string, number>(2);
            cache.set("a", 1).set("b", 2);
            const values = cache.values();
            expect(values.next().value).toBe(1);
            cache.get("b");
            cache.set("b", 3);
            expect([...values]).toEqual([3]);
        });

        test("peek and has do not change recency order", () => {
            const cache = new LRUCache<string, number>(2);
            cache.set("a", 1).set("b", 2);

            const expectedPeek = 1;
            const peekResult = cache.peek("a");
            expect(peekResult).toBe(expectedPeek);
            expect(cache.has("a")).toBe(true);

            cache.set("c", 3);

            const expectedKeys = ["b", "c"];
            const resultKeys = [...cache.keys()];
            expect(resultKeys).toEqual(expectedKeys);
        });

        test("delete, evict, keys, values, and entries behave consistently", () => {
            const cache = LRUCache.from(
                [
                    ["a", 1],
                    ["b", 2],
                    ["c", 3],
                ],
                3
            );

            const expectedEvicted: [string, number] = ["a", 1];
            const evicted = cache.evict();
            expect(evicted).toEqual(expectedEvicted);

            const expectedDeleted = true;
            const deleted = cache.delete("b");
            expect(deleted).toBe(expectedDeleted);
            expect(cache.delete("missing")).toBe(false);

            const expectedValues = [3];
            const resultValues = [...cache.values()];
            expect(resultValues).toEqual(expectedValues);

            const expectedEntries: [string, number][] = [["c", 3]];
            const resultEntries = [...cache.entries()];
            expect(resultEntries).toEqual(expectedEntries);
        });
    });

    describe("Edge Cases", () => {
        test("a slot freed by delete is reused in recency order", () => {
            const cache = new LRUCache<string, number>(3)
                .set("a", 1)
                .set("b", 2)
                .set("c", 3);
            cache.delete("b");
            cache.set("d", 4);
            const expected: [string, number][] = [
                ["a", 1],
                ["c", 3],
                ["d", 4],
            ];
            const result = cache.toArray();
            expect(result).toEqual(expected);
            expect([...cache]).toEqual(expected);
        });

        test("a slot freed by evict is reused without touching the tuple", () => {
            const cache = new LRUCache<string, number>(2)
                .set("a", 1)
                .set("b", 2);
            const evicted = cache.evict();
            cache.set("c", 3).set("d", 4);
            const expected: [string, number][] = [
                ["c", 3],
                ["d", 4],
            ];
            const result = cache.toArray();
            expect(result).toEqual(expected);
            expect(evicted).toEqual(["a", 1]);
        });

        test("clear() on an empty cache keeps its iterators valid", () => {
            const cache = new LRUCache<string, number>(2).set("a", 1);
            cache.evict();
            const iterator = cache.keys();
            cache.clear();
            const expected: IteratorResult<string> = {
                done: true,
                value: undefined,
            };
            const result = iterator.next();
            expect(result).toEqual(expected);
        });

        test("entry snapshots never expose internal list nodes or mutable tuples", () => {
            const cache = new LRUCache<number, string>(2)
                .set(-0, "zero")
                .set(1, "one");
            const result = cache.toArray();
            expect(result[0]![0]).toBe(0);
            result[0]![0] = 3;
            result[0]![1] = "changed";
            expect(cache.evict()).toEqual([0, "zero"]);
            expect(cache.has(0)).toBe(false);
        });
        test("empty cache returns undefined on get, peek, and evict", () => {
            const cache = new LRUCache<string, number>(3);

            const expected = [undefined, undefined, undefined, false];
            const result = [
                cache.get("a"),
                cache.peek("a"),
                cache.evict(),
                cache.delete("a"),
            ];
            expect(result).toEqual(expected);
            expect(cache.size).toBe(0);
            expect(cache.isEmpty).toBe(true);
            expect(cache.isFull).toBe(false);
        });

        test("validates capacity with TypeError and RangeError split", () => {
            expect(() => new LRUCache("2" as unknown as number)).toThrow(
                TypeError
            );
            expect(() => new LRUCache(0)).toThrow(RangeError);
            expect(() => new LRUCache(-5)).toThrow(RangeError);
            expect(() => new LRUCache(1.5)).toThrow(RangeError);
            expect(() => new LRUCache(Number.NaN)).toThrow(RangeError);
            expect(() => new LRUCache(Number.POSITIVE_INFINITY)).toThrow(
                RangeError
            );
            expect(() => new LRUCache(2 ** 30 + 1)).toThrow(
                /LRUCache capacity must be a positive integer/
            );
        });

        test("supports capacity of 1 cleanly", () => {
            const cache = new LRUCache<string, number>(1);
            cache.set("a", 1).set("b", 2);

            const expected: [string, number][] = [["b", 2]];
            const result = cache.toArray();
            expect(result).toEqual(expected);
            expect(cache.get("b")).toBe(2);
            expect(cache.get("a")).toBe(undefined);
        });

        test("supports undefined as an explicit cached value", () => {
            const cache = new LRUCache<string, number | undefined>(2);
            cache.set("u", undefined).set("x", 1);

            const expectedHas = true;
            const hasResult = cache.has("u");
            expect(hasResult).toBe(expectedHas);

            // Accessing "u" must promote it even though its value is undefined.
            const getResult = cache.get("u");
            expect(getResult).toBe(undefined);

            cache.set("y", 2);

            const expected: [string, number | undefined][] = [
                ["u", undefined],
                ["y", 2],
            ];
            const result = cache.toArray();
            expect(result).toEqual(expected);
        });

        test("clear resets entries and supports reuse", () => {
            const cache = LRUCache.from(
                [
                    ["a", 1],
                    ["b", 2],
                ],
                2
            );
            cache.clear();
            expect(cache.isEmpty).toBe(true);
            expect(cache.size).toBe(0);

            cache.set("c", 3);
            const expected: [string, number][] = [["c", 3]];
            const result = cache.toArray();
            expect(result).toEqual(expected);
        });

        test("toArray returns a fresh copy that does not mutate the cache", () => {
            const cache = LRUCache.from([["a", 1]], 2);
            const copy = cache.toArray();
            copy.push(["z", 99]);

            const expected: [string, number][] = [["a", 1]];
            const result = cache.toArray();
            expect(result).toEqual(expected);
        });

        test("throws on concurrent modification during iteration", () => {
            const cache = LRUCache.from(
                [
                    ["a", 1],
                    ["b", 2],
                    ["c", 3],
                ],
                3
            );

            expect(() => {
                for (const [key] of cache) {
                    if (key === "a") {
                        cache.set("d", 4);
                    }
                }
            }).toThrow(/LRUCache was modified during iteration/);

            expect(() => {
                for (const key of cache.keys()) {
                    if (key === "b") {
                        cache.get("b");
                    }
                }
            }).toThrow(/LRUCache was modified during iteration/);
        });
    });

    describe("Stress Tests", () => {
        test("matches reference array-backed LRU model under deterministic mixed ops", () => {
            const capacity = 32;
            const cache = new LRUCache<number, number>(capacity);
            const reference: [number, number][] = [];
            const rng = createRng(1337);

            for (let step = 0; step < 5000; step++) {
                const op = randInt(rng, 4);
                const key = randInt(rng, 64);

                if (op === 0 || op === 1) {
                    const value = step;
                    cache.set(key, value);
                    const idx = reference.findIndex(([k]) => k === key);
                    if (idx !== -1) {
                        reference.splice(idx, 1);
                    } else if (reference.length >= capacity) {
                        reference.shift();
                    }
                    reference.push([key, value]);
                } else if (op === 2) {
                    const actual = cache.get(key);
                    const idx = reference.findIndex(([k]) => k === key);
                    let expected: number | undefined;
                    if (idx !== -1) {
                        const [entry] = reference.splice(idx, 1);
                        if (entry !== undefined) {
                            expected = entry[1];
                            reference.push(entry);
                        }
                    }
                    expect(actual).toBe(expected);
                } else {
                    const actual = cache.delete(key);
                    const idx = reference.findIndex(([k]) => k === key);
                    const expected = idx !== -1;
                    if (idx !== -1) {
                        reference.splice(idx, 1);
                    }
                    expect(actual).toBe(expected);
                }
            }

            const expected = reference;
            const result = cache.toArray();
            expect(result).toEqual(expected);
            expect(cache.size).toBe(expected.length);
        });
    });
});
