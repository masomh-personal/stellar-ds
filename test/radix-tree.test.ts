import { RadixTree } from "../src/radix-tree.js";
import { createRng, randInt } from "./helpers/rng.js";

describe("RadixTree", () => {
    describe("Basics", () => {
        test("splits and merges edges when keys are prefixes of each other", () => {
            const tree = RadixTree.from([
                ["cart", 1],
                ["car", 2],
                ["cat", 3],
            ]);
            expect([...tree.prefixEntries("c")]).toEqual([
                ["car", 2],
                ["cart", 1],
                ["cat", 3],
            ]);
            tree.delete("car");
            tree.delete("cat");
            expect(tree.toArray()).toEqual([["cart", 1]]);
            expect(tree.longestPrefixOf("car")).toBeUndefined();
            expect(tree.get("car")).toBeUndefined();
            expect(tree.get("cart")).toBe(1);
        });
    });
    describe("Edge Cases", () => {
        test("supports empty keys, undefined values, long keys and UTF-16 prefixes", () => {
            const tree = new RadixTree<undefined>()
                .set("", undefined)
                .set("😀", undefined);
            const key = "x".repeat(50000);
            tree.set(key, undefined);
            expect(tree.has(key)).toBe(true);
            expect(tree.longestPrefixOf("y")).toEqual(["", undefined]);
            expect([...tree.prefixEntries("😀".slice(0, 1))]).toEqual([
                ["😀", undefined],
            ]);
            const it = tree.prefixEntries("");
            tree.set("", undefined);
            it.next();
            tree.clear();
            expect(() => it.next()).toThrow("RadixTree was modified");
            expect(() => tree.prefixEntries(null as never)).toThrow(TypeError);
            expect(tree.clear().isEmpty).toBe(true);
        });
    });
    describe("Stress Tests", () => {
        test("prefix searches match exact string filtering over shared branches", () => {
            const rng = createRng(93),
                tree = new RadixTree<number>(),
                ref = new Map<string, number>();
            for (let i = 0; i < 5000; i++) {
                const k = String(randInt(rng, 500))
                    .padStart(3, "0")
                    .slice(0, 1 + randInt(rng, 3));
                if (randInt(rng, 2)) {
                    tree.set(k, i);
                    ref.set(k, i);
                } else expect(tree.delete(k)).toBe(ref.delete(k));
                expect(tree.size).toBe(ref.size);
                if (i % 10 === 0) {
                    const expected = [...ref]
                        .filter(([s]) => k.startsWith(s))
                        .sort(([a], [b]) => b.length - a.length)[0];
                    expect(tree.longestPrefixOf(k)).toEqual(expected);
                    expect(new Map(tree.prefixEntries(k))).toEqual(
                        new Map([...ref].filter(([s]) => s.startsWith(k)))
                    );
                }
            }
        });
    });
});
