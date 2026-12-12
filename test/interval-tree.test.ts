import { IntervalTree } from "../src/interval-tree.js";
import { createRng, randInt } from "./helpers/rng.js";

describe("IntervalTree", () => {
    describe("Basics", () => {
        test("closed intervals include shared endpoints, equal starts and singletons", () => {
            const tree = IntervalTree.from([
                [2, 3, "x"],
                [1, 2, "y"],
                [2, 2, "z"],
            ]);
            const iter = tree.atPoint(2);
            tree.set(2, 3, "new");
            expect([...iter]).toEqual([
                [1, 2, "y"],
                [2, 2, "z"],
                [2, 3, "new"],
            ]);
            expect(tree.get(2, 3)).toBe("new");
            expect(tree.get(1, 3)).toBeUndefined();
            expect(tree.size).toBe(3);
        });
    });
    describe("Edge Cases", () => {
        test("validates bounds eagerly and invalidates iterators on removal", () => {
            const tree = new IntervalTree<undefined>().set(-2, 0, undefined);
            expect(tree.toArray()).toEqual([[-2, 0, undefined]]);
            const iter = tree.overlaps(-3, 0);
            tree.delete(-2, 0);
            expect(() => iter.next()).toThrow("IntervalTree was modified");
            expect(() => tree.overlaps(3, 1)).toThrow(RangeError);
            expect(() => tree.set(0, Infinity, undefined)).toThrow(RangeError);
            expect(() => tree.atPoint("x" as never)).toThrow(TypeError);
            expect(tree.set(1, 1, undefined).clear().clear().isEmpty).toBe(
                true
            );
        });
    });
    describe("Stress Tests", () => {
        test("all overlap queries match a scan through rotations and deletions", () => {
            const rng = createRng(390),
                tree = new IntervalTree<number>(),
                ref = new Map<string, [number, number, number]>();
            for (let i = 0; i < 10000; i++) {
                const a = randInt(rng, 50),
                    b = a + randInt(rng, 10),
                    key = `${a}:${b}`;
                if (randInt(rng, 2)) {
                    tree.set(a, b, i);
                    ref.set(key, [a, b, i]);
                } else expect(tree.delete(a, b)).toBe(ref.delete(key));
                expect(tree.size).toBe(ref.size);
                if (i % 10 === 0) {
                    const expected = [...ref.values()]
                        .filter(([s, e]) => s <= b && e >= a)
                        .sort(([s, e], [u, v]) => s - u || e - v);
                    expect([...tree.overlaps(a, b)]).toEqual(expected);
                }
            }
            tree.clear();
            for (let i = 0; i < 10000; i++) tree.set(i, i, i);
            for (let i = 9999; i >= 0; i -= 2) tree.delete(i, i);
            expect([...tree.overlaps(9995, 9999)]).toEqual([
                [9996, 9996, 9996],
                [9998, 9998, 9998],
            ]);
        });
    });
});
