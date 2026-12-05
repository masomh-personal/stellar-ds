import { LFUCache } from "../src/lfu-cache.js";

describe("LFUCache", () => {
    describe("Basics", () => {
        test("evicts least-frequently-used entry and breaks ties by LRU", () => {
            const cache = new LFUCache<string, number>(2);
            cache.set("hot", 1).set("cold", 2);

            expect(cache.get("hot")).toBe(1);
            expect(cache.frequency("hot")).toBe(2);
            expect(cache.frequency("cold")).toBe(1);

            // "cold" has frequency 1 vs "hot" frequency 2 -> evict "cold"
            cache.set("scan", 3);
            expect(cache.has("hot")).toBe(true);
            expect(cache.has("cold")).toBe(false);
            expect(cache.has("scan")).toBe(true);

            // Access "scan" so both "hot" and "scan" have frequency 2 ("hot" is older)
            cache.get("scan");
            cache.set("new", 4);
            expect(cache.has("hot")).toBe(false);
            expect(cache.has("scan")).toBe(true);
            expect(cache.has("new")).toBe(true);
        });

        test("from, peek, delete, and evict behave consistently", () => {
            const cache = LFUCache.from(
                [
                    ["a", 1],
                    ["b", 2],
                    ["c", 3],
                ],
                3
            );

            expect(cache.peek("a")).toBe(1);
            expect(cache.frequency("a")).toBe(1);

            cache.get("a"); // freq 2
            const evicted = cache.evict();
            expect(evicted).toEqual(["b", 2]);

            expect(cache.delete("c")).toBe(true);
            expect(cache.delete("missing")).toBe(false);
            expect(cache.toArray()).toEqual([["a", 1]]);
        });
    });

    describe("Edge Cases", () => {
        test("empty cache returns safe defaults and validates capacity", () => {
            expect(() => new LFUCache(0)).toThrow(RangeError);
            expect(() => new LFUCache(-1)).toThrow(RangeError);
            expect(() => new LFUCache(1.5)).toThrow(RangeError);
            expect(() => new LFUCache("2" as unknown as number)).toThrow(
                TypeError
            );

            const cache = new LFUCache<string, number>(2);
            const expected = [undefined, undefined, 0, undefined, false];
            const result = [
                cache.get("a"),
                cache.peek("a"),
                cache.frequency("a"),
                cache.evict(),
                cache.delete("a"),
            ];
            expect(result).toEqual(expected);
            expect(cache.isEmpty).toBe(true);
            expect(cache.isFull).toBe(false);
            expect(cache.capacity).toBe(2);
        });

        test("supports undefined as an explicit cached value", () => {
            const cache = new LFUCache<string, number | undefined>(2);
            cache.set("u", undefined).set("x", 1);
            cache.get("u"); // promote "u" to freq 2
            cache.set("y", 2); // should evict "x", not "u"

            expect(cache.has("u")).toBe(true);
            expect(cache.peek("u")).toBe(undefined);
            expect(cache.has("x")).toBe(false);
        });

        test("handles capacity 1, non-contiguous minFreq recomputation after delete, and value update promotion", () => {
            const cap1 = new LFUCache<string, number>(1);
            cap1.set("a", 1).set("a", 2);
            expect(cap1.frequency("a")).toBe(2);
            cap1.set("b", 3);
            expect(cap1.has("a")).toBe(false);
            expect(cap1.get("b")).toBe(3);

            // Create non-contiguous frequency buckets (freq 1 and freq 4), then delete the freq-1 key
            const cache = new LFUCache<string, number>(3);
            cache.set("low", 1).set("high", 2).set("mid", 3);
            cache.get("high");
            cache.get("high");
            cache.get("high"); // freq 4
            cache.get("mid"); // freq 2
            // Delete the only freq-1 entry -> minFreq must recompute to 2 ("mid")
            expect(cache.delete("low")).toBe(true);
            cache.set("fresh", 4);
            expect(cache.evict()).toEqual(["fresh", 4]);
            expect(cache.evict()).toEqual(["mid", 3]);
            expect(cache.evict()).toEqual(["high", 2]);
        });

        test("clear resets cache, allows value/get updates during iteration, and throws on structural changes", () => {
            const cache = LFUCache.from(
                [
                    ["a", 1],
                    ["b", 2],
                ],
                2
            );

            // Value replacement and get() do not change key set or insertion order
            for (const [k, v] of cache) {
                cache.get(k);
                cache.set(k, v * 10);
            }
            expect(cache.toArray()).toEqual([
                ["a", 10],
                ["b", 20],
            ]);
            expect([...cache.keys()]).toEqual(["a", "b"]);
            expect([...cache.values()]).toEqual([10, 20]);

            expect(() => {
                for (const [k] of cache) {
                    if (k === "a") {
                        cache.set("c", 3);
                    }
                }
            }).toThrow(/LFUCache was modified during iteration/);

            cache.clear();
            expect(cache.isEmpty).toBe(true);
            cache.set("z", 9);
            expect(cache.toArray()).toEqual([["z", 9]]);
        });

        test("maintains O(1) bucket eviction and LRU tie-breaking across large distinct frequency gaps", () => {
            const count = 200;
            const cache = new LFUCache<number, number>(count);
            for (let i = 0; i < count; i++) {
                cache.set(i, i);
                for (let f = 0; f < i; f++) {
                    cache.get(i);
                }
            }
            // Key i has frequency i + 1. Delete every even key from lowest upward.
            for (let i = 0; i < count; i += 2) {
                expect(cache.delete(i)).toBe(true);
            }
            // Remaining odd keys must evict strictly in ascending frequency order.
            const evictedKeys: number[] = [];
            while (!cache.isEmpty) {
                const pair = cache.evict();
                evictedKeys.push((pair as [number, number])[0]);
            }
            const expectedKeys = Array.from(
                { length: count / 2 },
                (_, idx) => idx * 2 + 1
            );
            expect(evictedKeys).toEqual(expectedKeys);
        });
    });

    describe("Stress Tests", () => {
        test("matches reference LFU model under 3,000 deterministic mixed ops", () => {
            const capacity = 24;
            const cache = new LFUCache<number, number>(capacity);
            const ref = new Map<
                number,
                { value: number; freq: number; tick: number }
            >();
            let tick = 0;

            let seed = 654321;
            const nextRand = (): number => {
                seed = (seed * 1664525 + 1013904223) >>> 0;
                return seed;
            };

            for (let step = 0; step < 3000; step++) {
                const op = nextRand() % 4;
                const key = nextRand() % 48;

                if (op === 0 || op === 1) {
                    cache.set(key, step);
                    const existing = ref.get(key);
                    if (existing !== undefined) {
                        existing.value = step;
                        existing.freq++;
                        existing.tick = ++tick;
                    } else {
                        if (ref.size >= capacity) {
                            let victimKey = -1;
                            let minFreq = Number.POSITIVE_INFINITY;
                            let minTick = Number.POSITIVE_INFINITY;
                            for (const [k, meta] of ref.entries()) {
                                if (
                                    meta.freq < minFreq ||
                                    (meta.freq === minFreq &&
                                        meta.tick < minTick)
                                ) {
                                    minFreq = meta.freq;
                                    minTick = meta.tick;
                                    victimKey = k;
                                }
                            }
                            ref.delete(victimKey);
                        }
                        ref.set(key, { value: step, freq: 1, tick: ++tick });
                    }
                } else if (op === 2) {
                    const actual = cache.get(key);
                    const existing = ref.get(key);
                    const expected = existing?.value;
                    if (existing !== undefined) {
                        existing.freq++;
                        existing.tick = ++tick;
                    }
                    expect(actual).toBe(expected);
                } else {
                    const actual = cache.delete(key);
                    const expected = ref.delete(key);
                    expect(actual).toBe(expected);
                }
            }

            expect(cache.size).toBe(ref.size);
            for (const [k, meta] of ref.entries()) {
                expect(cache.peek(k)).toBe(meta.value);
                expect(cache.frequency(k)).toBe(meta.freq);
            }
        });
    });
});
