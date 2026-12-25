import {
    ExpiringLRUCache,
    type LRUEvictionReason,
} from "../src/expiring-lru-cache.js";
import {
    createRng,
    formatStepContext,
    randInt,
    resolveSeed,
} from "./helpers/rng.js";

type Event = [string, number, LRUEvictionReason];

interface Item {
    key: string;
    value: number;
    deadline: number;
}

/** Array-backed reference, oldest first. Weight of an item is its value. */
class Model {
    items: Item[] = [];
    events: Event[] = [];
    readonly capacity: number;
    readonly maxWeight: number;
    readonly ttl: number;
    readonly now: () => number;

    constructor(
        capacity: number,
        maxWeight: number,
        ttl: number,
        now: () => number
    ) {
        this.capacity = capacity;
        this.maxWeight = maxWeight;
        this.ttl = ttl;
        this.now = now;
    }

    expired(item: Item): boolean {
        return this.now() >= item.deadline;
    }

    live(): [string, number][] {
        return this.items
            .filter((item) => !this.expired(item))
            .map((item) => [item.key, item.value]);
    }

    find(key: string): Item | undefined {
        return this.items.find((item) => item.key === key);
    }

    remove(item: Item, reason: LRUEvictionReason): void {
        this.items.splice(this.items.indexOf(item), 1);
        this.events.push([
            item.key,
            item.value,
            this.expired(item) ? "expiry" : reason,
        ]);
    }

    set(key: string, value: number, ttl = this.ttl): void {
        const old = this.find(key);
        const reason = old && this.expired(old) ? "expiry" : "replace";
        const replaced = old !== undefined && old.value !== value;
        if (old) {
            this.items.splice(this.items.indexOf(old), 1);
        }
        if (value > this.maxWeight) {
            if (replaced) {
                this.events.push([key, old.value, reason]);
            }
            this.events.push([key, value, "weight"]);
            return;
        }
        if (replaced) {
            this.events.push([key, old.value, reason]);
        }
        if (!old && this.items.length === this.capacity) {
            this.remove(this.items[0]!, "capacity");
        }
        let total = this.items.reduce((sum, item) => sum + item.value, 0);
        while (total > this.maxWeight - value) {
            total -= this.items[0]!.value;
            this.remove(this.items[0]!, "weight");
        }
        this.items.push({ key, value, deadline: this.now() + ttl });
    }

    get(key: string): number | undefined {
        const item = this.find(key);
        if (!item) {
            return undefined;
        }
        if (this.expired(item)) {
            this.remove(item, "expiry");
            return undefined;
        }
        this.items.splice(this.items.indexOf(item), 1);
        this.items.push(item);
        return item.value;
    }

    delete(key: string): boolean {
        const item = this.find(key);
        if (!item) {
            return false;
        }
        const expired = this.expired(item);
        this.remove(item, "delete");
        return !expired;
    }

    evict(): [string, number] | undefined {
        while (this.items.length > 0) {
            const item = this.items[0]!;
            const expired = this.expired(item);
            this.remove(item, "delete");
            if (!expired) {
                return [item.key, item.value];
            }
        }
        return undefined;
    }

    purge(): number {
        const dead = this.items.filter((item) => this.expired(item));
        for (const item of dead) {
            this.remove(item, "expiry");
        }
        return dead.length;
    }

    clear(): void {
        while (this.items.length > 0) {
            this.remove(this.items[0]!, "delete");
        }
    }
}

function clock(): { now: () => number; advance: (ms: number) => void } {
    let time = 0;
    return {
        now: () => time,
        advance: (ms) => {
            time += ms;
        },
    };
}

function recorder(): { events: Event[]; onEvict: (...event: Event) => void } {
    const events: Event[] = [];
    return { events, onEvict: (...event) => events.push(event) };
}

describe("ExpiringLRUCache options", () => {
    describe("Basics", () => {
        test("expires entries lazily with an injected clock", () => {
            const time = clock();
            const cache = new ExpiringLRUCache<string, number>(3, {
                ttl: 10,
                now: time.now,
            });
            cache.set("a", 1).set("b", 2, { ttl: 20 });
            time.advance(9);
            expect(cache.peek("a")).toBe(1);
            time.advance(1);
            expect(cache.has("a")).toBe(false);
            expect(cache.peek("a")).toBeUndefined();
            expect(cache.size).toBe(2);
            expect(cache.toArray()).toEqual([["b", 2]]);
            expect([...cache.keys()]).toEqual(["b"]);
            expect([...cache.values()]).toEqual([2]);
            expect(cache.get("a")).toBeUndefined();
            expect(cache.size).toBe(1);
        });

        test("set restarts the lifetime and per-entry ttl works without options", () => {
            const time = clock();
            const cache = new ExpiringLRUCache<string, number>(3, {
                ttl: 10,
                now: time.now,
            }).set("a", 1);
            time.advance(9);
            cache.set("a", 1);
            time.advance(9);
            expect(cache.get("a")).toBe(1);

            const plain = new ExpiringLRUCache<string, number>(2);
            const realNow = Date.now;
            let now = 1000;
            Date.now = () => now;
            try {
                const late = new ExpiringLRUCache<string, number>(2, {
                    onEvict: () => {},
                });
                late.set("a", 1, { ttl: 5 });
                now += 5;
                expect(late.get("a")).toBeUndefined();
            } finally {
                Date.now = realNow;
            }
            plain.set("a", 1, { ttl: Infinity });
            expect(plain.get("a")).toBe(1);
        });

        test("limits by total weight and reports each reason", () => {
            const log = recorder();
            const cache = new ExpiringLRUCache<string, number>(3, {
                maxWeight: 10,
                weigh: (value) => value,
                onEvict: log.onEvict,
            });
            cache.set("a", 4).set("b", 4).set("c", 4);
            expect(log.events).toEqual([["a", 4, "weight"]]);
            log.events.length = 0;

            cache.set("b", 11);
            expect(log.events).toEqual([
                ["b", 4, "replace"],
                ["b", 11, "weight"],
            ]);
            expect(cache.toArray()).toEqual([["c", 4]]);
            log.events.length = 0;

            cache.set("c", 4).set("c", 5).delete("c");
            cache.set("d", 1).set("e", 1).set("f", 1).set("g", 1);
            cache.evict();
            cache.clear();
            expect(log.events).toEqual([
                ["c", 4, "replace"],
                ["c", 5, "delete"],
                ["d", 1, "capacity"],
                ["e", 1, "delete"],
                ["f", 1, "delete"],
                ["g", 1, "delete"],
            ]);
        });

        test("getOrInsertComputed calls back only for missing or expired keys", () => {
            const time = clock();
            const cache = new ExpiringLRUCache<number, number | undefined>(2, {
                ttl: 5,
                now: time.now,
            });
            const calls: number[] = [];
            const compute = (key: number): number => {
                calls.push(key);
                return calls.length;
            };
            expect(cache.getOrInsertComputed(-0, compute)).toBe(1);
            expect(cache.getOrInsertComputed(0, compute)).toBe(1);
            expect(Object.is(calls[0], 0)).toBe(true);
            time.advance(5);
            expect(cache.getOrInsertComputed(0, compute)).toBe(2);
            cache.set(7, undefined);
            expect(cache.getOrInsertComputed(7, compute)).toBeUndefined();
            expect(calls.length).toBe(2);
        });
    });

    describe("Edge Cases", () => {
        test("a getOrInsertComputed hit promotes an older entry", () => {
            const cache = new ExpiringLRUCache<string, number>(2)
                .set("a", 1)
                .set("b", 2);
            const keys = cache.keys();
            expect(cache.getOrInsertComputed("a", () => 0)).toBe(1);
            expect(() => keys.next()).toThrow("ExpiringLRUCache was modified");
            expect([...cache.keys()]).toEqual(["b", "a"]);
        });

        test("validates options, ttl, weights and callbacks", () => {
            const make = (options: unknown) => () =>
                new ExpiringLRUCache<string, number>(1, options as never);
            expect(make(null)).toThrow(TypeError);
            expect(make({ ttl: 0 })).toThrow(RangeError);
            expect(make({ ttl: Number.NaN })).toThrow(RangeError);
            expect(make({ ttl: "1" })).toThrow(TypeError);
            expect(make({ now: 1 })).toThrow(TypeError);
            expect(make({ onEvict: 1 })).toThrow(TypeError);
            expect(make({ maxWeight: 5 })).toThrow(TypeError);
            expect(make({ weigh: () => 1 })).toThrow(TypeError);
            expect(make({ maxWeight: 0, weigh: () => 1 })).toThrow(RangeError);

            const cache = new ExpiringLRUCache<string, number>(2, {
                maxWeight: 5,
                weigh: (value) => value,
            }).set("a", 1);
            expect(() => cache.set("a", -1)).toThrow(RangeError);
            expect(() => cache.set("a", 1, { ttl: -1 })).toThrow(RangeError);
            expect(() => cache.set("a", 1, null as never)).toThrow(TypeError);
            expect(() => cache.getOrInsertComputed("a", 1 as never)).toThrow(
                TypeError
            );
            expect(cache.toArray()).toEqual([["a", 1]]);
        });

        test("a throwing callback stores nothing", () => {
            const cache = new ExpiringLRUCache<string, number>(2).set("a", 1);
            const fail = (): never => {
                throw new Error("boom");
            };
            expect(() => cache.getOrInsertComputed("b", fail)).toThrow("boom");
            expect(cache.toArray()).toEqual([["a", 1]]);
        });

        test("the callback result wins when the callback sets the key", () => {
            const log = recorder();
            const cache = new ExpiringLRUCache<string, number>(2, {
                onEvict: log.onEvict,
            });
            const result = cache.getOrInsertComputed("a", () => {
                cache.set("a", 1);
                return 2;
            });
            expect(result).toBe(2);
            expect(cache.peek("a")).toBe(2);
            expect(log.events).toEqual([["a", 1, "replace"]]);
        });

        test("a throwing onEvict leaves the cache consistent and runs the rest", () => {
            const seen: string[] = [];
            const cache = new ExpiringLRUCache<string, number>(3, {
                onEvict: (key) => {
                    seen.push(key);
                    throw new Error(key);
                },
            });
            cache.set("a", 1).set("b", 2);
            expect(() => cache.clear()).toThrow("a");
            expect(seen).toEqual(["a", "b"]);
            expect(cache.size).toBe(0);
        });

        test("onEvict may use the cache", () => {
            const cache: ExpiringLRUCache<string, number> =
                new ExpiringLRUCache(1, {
                    onEvict: (key, value, reason) => {
                        if (reason === "capacity" && key === "a") {
                            cache.delete("b");
                            cache.set("kept", value);
                        }
                    },
                });
            cache.set("a", 1).set("b", 2);
            expect(cache.toArray()).toEqual([["kept", 1]]);
        });

        test("removing an expired entry invalidates iterators, time alone does not", () => {
            const time = clock();
            const cache = new ExpiringLRUCache<string, number>(3, {
                now: time.now,
            });
            cache.set("a", 1, { ttl: 5 }).set("b", 2).set("c", 3);
            const values = cache.values();
            expect(values.next().value).toBe(1);
            time.advance(5);
            expect(values.next().value).toBe(2);
            cache.get("a");
            expect(() => values.next()).toThrow(
                "ExpiringLRUCache was modified"
            );
        });

        test("reviving an expired newest entry invalidates iterators", () => {
            const time = clock();
            const cache = new ExpiringLRUCache<string, number>(3, {
                now: time.now,
            });
            cache.set("a", 1).set("b", 2, { ttl: 5 });
            time.advance(5);
            const keys = cache.keys();
            cache.set("b", 2);
            expect(() => keys.next()).toThrow("ExpiringLRUCache was modified");
        });

        test("purgeExpired returns the count and is a no-op without ttl", () => {
            const time = clock();
            const cache = new ExpiringLRUCache<string, number>(3, {
                ttl: 1,
                now: time.now,
            })
                .set("a", 1)
                .set("b", 2);
            time.advance(1);
            expect(cache.isEmpty).toBe(false);
            expect(cache.evict()).toBeUndefined();
            expect(cache.size).toBe(0);
            cache.set("c", 3);
            time.advance(1);
            expect(cache.purgeExpired()).toBe(1);
            expect(new ExpiringLRUCache(1).set(1, 1).purgeExpired()).toBe(0);
        });
    });

    describe("Stress Tests", () => {
        test("matches an array model across expiry, weight and capacity", () => {
            const seed = resolveSeed(2201);
            const rng = createRng(seed);
            const time = clock();
            const log = recorder();
            const cache = new ExpiringLRUCache<string, number>(6, {
                ttl: 20,
                maxWeight: 25,
                weigh: (value) => value,
                now: time.now,
                onEvict: log.onEvict,
            });
            const model = new Model(6, 25, 20, time.now);

            for (let step = 0; step < 20_000; step++) {
                const context = formatStepContext(seed, step);
                const key = `k${randInt(rng, 10)}`;
                const op = randInt(rng, 20);
                if (op < 7) {
                    // A few values exceed maxWeight.
                    const value = randInt(rng, 28);
                    const ttl = randInt(rng, 3)
                        ? undefined
                        : 1 + randInt(rng, 9);
                    cache.set(key, value, { ttl });
                    model.set(key, value, ttl);
                } else if (op < 11) {
                    expect(cache.get(key), context).toBe(model.get(key));
                } else if (op < 13) {
                    const item = model.find(key);
                    const expected =
                        item && !model.expired(item) ? item.value : undefined;
                    expect(cache.peek(key), context).toBe(expected);
                    expect(cache.has(key), context).toBe(
                        expected !== undefined
                    );
                } else if (op === 13) {
                    expect(cache.delete(key), context).toBe(model.delete(key));
                } else if (op === 14) {
                    expect(cache.evict(), context).toEqual(model.evict());
                } else if (op === 15) {
                    expect(cache.purgeExpired(), context).toBe(model.purge());
                } else if (op === 16 && randInt(rng, 10) === 0) {
                    cache.clear();
                    model.clear();
                } else {
                    time.advance(randInt(rng, 6));
                }
                expect(cache.toArray(), context).toEqual(model.live());
                expect(cache.size, context).toBe(model.items.length);
                expect(log.events, context).toEqual(model.events);
                log.events.length = 0;
                model.events.length = 0;
            }
        });
    });

    describe("Without a lifetime", () => {
        test("reports capacity and membership", () => {
            const expected = [2, true, false];
            const cache = new ExpiringLRUCache<string, number>(2).set("a", 1);
            const result = [cache.capacity, cache.has("a"), cache.has("b")];
            expect(result).toEqual(expected);
        });
    });

    describe("Faulty clocks and options", () => {
        /** A clock that throws once `calls` readings have succeeded. */
        function fragileClock(): {
            now: () => number;
            time: number;
            calls: number;
        } {
            const clock = {
                time: 0,
                calls: Infinity,
                now: (): number => {
                    if (clock.calls-- === 0) {
                        throw new Error("clock failed");
                    }
                    return clock.time;
                },
            };
            return clock;
        }

        test("set() never leaves the cache over its weight limit", () => {
            const clock = fragileClock();
            const cache = new ExpiringLRUCache<string, number>(3, {
                ttl: 100,
                maxWeight: 5,
                weigh: (value) => value,
                onEvict: () => {},
                now: clock.now,
            });
            cache.set("a", 4);
            const expected: [string, number][] = [["b", 4]];
            clock.calls = 1; // One reading is all set() may take.
            cache.set("b", 4);
            clock.calls = Infinity;
            const result = cache.toArray();
            expect(result).toEqual(expected);
        });

        test("a clock that throws leaves the cache unchanged", () => {
            const clock = fragileClock();
            const cache = new ExpiringLRUCache<string, number>(2, {
                ttl: 100,
                now: clock.now,
            });
            cache.set("a", 1).set("b", 2);
            const expected: [string, number][] = [
                ["a", 1],
                ["b", 2],
            ];
            for (const operation of [
                () => cache.get("a"),
                () => cache.set("c", 3),
                () => cache.delete("a"),
                () => cache.evict(),
                () => cache.purgeExpired(),
            ]) {
                clock.calls = 0;
                expect(operation).toThrow("clock failed");
            }
            clock.calls = Infinity;
            const result = cache.toArray();
            expect(result).toEqual(expected);
        });

        test("evict() reports every entry it removes", () => {
            const clock = fragileClock();
            const notified: string[] = [];
            const cache = new ExpiringLRUCache<string, number>(3, {
                ttl: 10,
                now: clock.now,
                onEvict: (key) => notified.push(key),
            });
            cache.set("a", 1).set("b", 2);
            const expected = ["a", "b"];
            clock.time = 20;
            clock.calls = 1;
            cache.evict();
            const result = notified;
            expect(result).toEqual(expected);
        });

        test("a clock that modifies the cache is rejected", () => {
            let meddle = false;
            const cache: ExpiringLRUCache<string, number> =
                new ExpiringLRUCache<string, number>(1, {
                    ttl: 100,
                    now: () => {
                        if (meddle) {
                            meddle = false;
                            cache.set("b", 2);
                        }
                        return 0;
                    },
                });
            cache.set("a", 1);
            meddle = true;
            expect(() => cache.get("a")).toThrow(
                "ExpiringLRUCache now() must not modify the cache"
            );
            const expected: [string, number][] = [["b", 2]];
            const result = cache.toArray();
            expect(result).toEqual(expected);
        });

        test("a clock that replaces the newest value is rejected", () => {
            let meddle = false;
            let time = 0;
            const cache: ExpiringLRUCache<string, number> =
                new ExpiringLRUCache<string, number>(1, {
                    ttl: 10,
                    now: () => {
                        if (meddle) {
                            meddle = false;
                            cache.set("a", 2, { ttl: Infinity });
                        }
                        return time;
                    },
                });
            cache.set("a", 1);
            time = 20;
            meddle = true;
            expect(() => cache.get("a")).toThrow(
                "ExpiringLRUCache now() must not modify the cache"
            );
            const expected = 2;
            const result = cache.peek("a");
            expect(result).toBe(expected);
        });

        test("evict() on an empty cache does not read the clock", () => {
            const cache = new ExpiringLRUCache<string, number>(1, {
                ttl: 10,
                now: () => {
                    throw new Error("clock failed");
                },
            });
            const expected = undefined;
            const result = cache.evict();
            expect(result).toBe(expected);
        });

        test("a non-finite or non-number clock reading throws", () => {
            for (const [reading, error] of [
                [NaN, RangeError],
                [Infinity, RangeError],
                ["1" as unknown as number, TypeError],
            ] as const) {
                const cache = new ExpiringLRUCache<string, number>(1, {
                    ttl: 10,
                    now: () => reading,
                });
                expect(() => cache.set("a", 1)).toThrow(error);
                const expected = 0;
                const result = cache.size;
                expect(result).toBe(expected);
            }
        });

        test("non-object options throw", () => {
            for (const options of [123, "ttl", true, null, () => {}]) {
                expect(
                    () => new ExpiringLRUCache(1, options as unknown as object)
                ).toThrow("ExpiringLRUCache options must be an object");
            }
        });
    });
});
