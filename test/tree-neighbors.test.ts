import { TreeMap } from "../src/tree-map.js";
import { TreeSet } from "../src/tree-set.js";
import {
    createRng,
    formatStepContext,
    randInt,
    resolveSeed,
} from "./helpers/rng.js";

describe("TreeMap and TreeSet neighbors", () => {
    describe("Basics", () => {
        test("lower and higher are strict", () => {
            const map = TreeMap.from([
                [10, "a"],
                [20, "b"],
                [30, "c"],
            ]);
            expect(map.lower(20)).toEqual([10, "a"]);
            expect(map.higher(20)).toEqual([30, "c"]);
            expect(map.lower(10)).toBeUndefined();
            expect(map.higher(30)).toBeUndefined();
            expect(map.lower(25)).toEqual([20, "b"]);
            const set = TreeSet.from([10, 20]);
            expect(set.lower(20)).toBe(10);
            expect(set.higher(10)).toBe(20);
            expect(set.higher(20)).toBeUndefined();
        });

        test("popMin and popMax remove the ends", () => {
            const set = TreeSet.from([2, 1, 3]);
            expect(set.popMin()).toBe(1);
            expect(set.popMax()).toBe(3);
            expect(set.toArray()).toEqual([2]);
        });
    });

    describe("Edge Cases", () => {
        test("empty pops return undefined and keep iterators valid", () => {
            const map = new TreeMap<number, number>((a, b) => a - b);
            const set = new TreeSet<number>((a, b) => a - b);
            const entries = map.entries();
            const items = set[Symbol.iterator]();
            expect(map.popMin()).toBeUndefined();
            expect(map.popMax()).toBeUndefined();
            expect(set.popMin()).toBeUndefined();
            expect(set.popMax()).toBeUndefined();
            expect(entries.next().done).toBe(true);
            expect(items.next().done).toBe(true);
        });

        test("pops invalidate iterators", () => {
            const map = TreeMap.from([[1, 1]]);
            const set = TreeSet.from([1]);
            const entries = map.entries();
            const items = set[Symbol.iterator]();
            map.popMin();
            set.popMax();
            expect(() => entries.next()).toThrow("TreeMap was modified");
            expect(() => items.next()).toThrow("TreeSet was modified");
        });
    });

    describe("Stress Tests", () => {
        test("matches a sorted array", () => {
            const seed = resolveSeed(2204);
            const rng = createRng(seed);
            const map = new TreeMap<number, number>((a, b) => a - b);
            const set = new TreeSet<number>((a, b) => a - b);
            let model: number[] = [];
            for (let step = 0; step < 10_000; step++) {
                const context = formatStepContext(seed, step);
                const key = randInt(rng, 200);
                const op = randInt(rng, 8);
                if (op < 4) {
                    map.set(key, key);
                    set.add(key);
                    if (!model.includes(key)) {
                        model.push(key);
                        model.sort((a, b) => a - b);
                    }
                } else if (op === 4) {
                    const expected = model.shift();
                    expect(map.popMin()?.[0], context).toBe(expected);
                    expect(set.popMin(), context).toBe(expected);
                } else if (op === 5) {
                    const expected = model.pop();
                    expect(map.popMax()?.[0], context).toBe(expected);
                    expect(set.popMax(), context).toBe(expected);
                } else if (op === 6) {
                    map.delete(key);
                    set.delete(key);
                    model = model.filter((item) => item !== key);
                }
                const below = model.filter((item) => item < key).at(-1);
                const above = model.find((item) => item > key);
                expect(map.lower(key)?.[0], context).toBe(below);
                expect(map.higher(key)?.[0], context).toBe(above);
                expect(set.lower(key), context).toBe(below);
                expect(set.higher(key), context).toBe(above);
                expect(map.size, context).toBe(model.length);
            }
        });
    });
});
