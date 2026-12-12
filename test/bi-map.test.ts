import { BiMap } from "../src/bi-map.js";
import { createRng, randInt } from "./helpers/rng.js";

describe("BiMap", () => {
    describe("Basics", () => {
        test("replaces in place and keeps reverse index synchronized", () => {
            const map = BiMap.from([
                [1, "a"],
                [2, "b"],
            ]);
            const it = map[Symbol.iterator]();
            map.set(1, "c");
            expect([...it]).toEqual([
                [1, "c"],
                [2, "b"],
            ]);
            expect(map.hasValue("a")).toBe(false);
            expect(map.deleteValue("c")).toBe(true);
            expect(map.delete(1)).toBe(false);
            expect(map.clear().isEmpty).toBe(true);
            expect(map.clear().set(1, "a").getKey("a")).toBe(1);
        });
    });
    describe("Edge Cases", () => {
        test("duplicate values fail atomically, including undefined and NaN", () => {
            const map = new BiMap<number | undefined, string | undefined>()
                .set(undefined, "x")
                .set(NaN, undefined);
            const it = map[Symbol.iterator]();
            expect(() => map.set(undefined, undefined)).toThrow(RangeError);
            map.set(NaN, undefined);
            expect(it.next().value).toEqual([undefined, "x"]);
            expect(map.get(undefined)).toBe("x");
            expect(map.hasValue(undefined)).toBe(true);
            map.deleteValue("x");
            expect(() => it.next()).toThrow("BiMap was modified");
        });
    });
    describe("Stress Tests", () => {
        test("matches inverse scans after mixed operations", () => {
            const rng = createRng(18),
                map = new BiMap<number, number>(),
                ref = new Map<number, number>();
            for (let i = 0; i < 5000; i++) {
                const key = randInt(rng, 50),
                    value = randInt(rng, 80);
                const owner = [...ref].find(([, v]) => v === value)?.[0];
                expect(map.getKey(value)).toBe(owner);
                if (randInt(rng, 4) === 0)
                    expect(map.delete(key)).toBe(ref.delete(key));
                else if (owner === undefined || owner === key) {
                    map.set(key, value);
                    ref.set(key, value);
                }
                if (i % 50 === 0) expect(map.toArray()).toEqual([...ref]);
            }
        });
    });
});
