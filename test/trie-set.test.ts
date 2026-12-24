import { TrieSet } from "../src/trie-set.js";
import { createRng, randInt } from "./helpers/rng.js";

describe("TrieSet", () => {
    describe("Basics", () => {
        test("membership and prefix queries", () => {
            const expected = [true, true, ["car", "cart"], "car", false];
            const set = TrieSet.from(["car", "cart", "dog", "car"]);
            const result = [
                set.has("car"),
                set.hasPrefix("ca"),
                [...set.prefixValues("ca")],
                set.longestPrefixOf("cars"),
                set.has("ca"),
            ];
            expect(result).toEqual(expected);
            expect(set.size).toBe(3);
        });
    });

    describe("Edge Cases", () => {
        test("the empty string is a member", () => {
            const expected = [true, "", true, false, 0];
            const set = new TrieSet([""]);
            const result = [
                set.has(""),
                set.longestPrefixOf("abc"),
                set.delete(""),
                set.delete(""),
                set.size,
            ];
            expect(result).toEqual(expected);
            expect(set.longestPrefixOf("abc")).toBeUndefined();
        });

        test("non-strings name the TrieSet method", () => {
            const bad = 1 as unknown as string;
            const set = new TrieSet();
            expect(() => set.add(bad)).toThrow(/TrieSet\.add\(\)/);
            expect(() => set.has(bad)).toThrow(/TrieSet\.has\(\)/);
            expect(() => set.delete(bad)).toThrow(/TrieSet\.delete\(\)/);
            expect(() => set.hasPrefix(bad)).toThrow(/TrieSet\.hasPrefix\(\)/);
            expect(() => set.prefixValues(bad)).toThrow(
                /TrieSet\.prefixValues\(\)/
            );
            expect(() => set.longestPrefixOf(bad)).toThrow(
                /TrieSet\.longestPrefixOf\(\)/
            );
        });
    });

    describe("Stress Tests", () => {
        test("matches a native Set", () => {
            const rng = createRng(2102);
            const set = new TrieSet();
            const model = new Set<string>();
            for (let step = 0; step < 5000; step++) {
                const key = randInt(rng, 200).toString(3);
                if (randInt(rng, 3) < 2) {
                    set.add(key);
                    model.add(key);
                } else {
                    expect(set.delete(key)).toBe(model.delete(key));
                }
                if (step % 100 === 0) {
                    const prefix = key.slice(0, 2);
                    const expected = [...model]
                        .filter((item) => item.startsWith(prefix))
                        .sort();
                    const result = [...set.prefixValues(prefix)].sort();
                    expect(result).toEqual(expected);
                }
            }
            const expected = [...model].sort();
            const result = set.toArray().sort();
            expect(result).toEqual(expected);
        });
    });
});
