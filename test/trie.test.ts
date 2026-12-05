import { TrieMap } from "../src/trie.js";

describe("TrieMap", () => {
    describe("Basics", () => {
        test("supports set, get, has, delete, and prefix queries", () => {
            const trie = TrieMap.from([
                ["git commit", "Record changes"],
                ["git checkout", "Switch branches"],
                ["git status", "Show status"],
                ["grep", "Search text"],
            ]);

            expect(trie.size).toBe(4);
            expect(trie.get("git commit")).toBe("Record changes");
            expect(trie.has("git status")).toBe(true);
            expect(trie.has("git")).toBe(false);
            expect(trie.hasPrefix("git c")).toBe(true);
            expect(trie.hasPrefix("svn")).toBe(false);

            const expectedPrefixKeys = ["git commit", "git checkout"];
            const resultPrefixKeys = [...trie.prefixKeys("git c")];
            expect(resultPrefixKeys).toEqual(expectedPrefixKeys);

            const deleted = trie.delete("git checkout");
            expect(deleted).toBe(true);
            expect(trie.delete("git checkout")).toBe(false);
            expect(trie.hasPrefix("git ch")).toBe(false);
            expect(trie.size).toBe(3);
        });

        test("longestPrefixOf finds the deepest matching route prefix", () => {
            const routes = TrieMap.from([
                ["/", "root"],
                ["/api", "api"],
                ["/api/v1/users", "users-v1"],
            ]);

            const expected1: [string, string] = ["/api/v1/users", "users-v1"];
            const result1 = routes.longestPrefixOf("/api/v1/users/42");
            expect(result1).toEqual(expected1);

            const expected2: [string, string] = ["/api", "api"];
            const result2 = routes.longestPrefixOf("/api/v2/posts");
            expect(result2).toEqual(expected2);

            const expected3 = undefined;
            const result3 = routes.longestPrefixOf("relative/path");
            expect(result3).toBe(expected3);
        });

        test("supports empty string key and updates existing values", () => {
            const trie = new TrieMap<number>();
            trie.set("", 1).set("a", 2).set("", 10);

            const expected: [string, number][] = [
                ["", 10],
                ["a", 2],
            ];
            const result = trie.toArray();
            expect(result).toEqual(expected);
            expect(trie.longestPrefixOf("xyz")).toEqual(["", 10]);
        });
    });

    describe("Edge Cases", () => {
        test("empty trie returns safe defaults", () => {
            const trie = new TrieMap<number>();

            const expected = [undefined, false, false, false, undefined, []];
            const result = [
                trie.get("a"),
                trie.has("a"),
                trie.hasPrefix(""),
                trie.delete("a"),
                trie.longestPrefixOf("abc"),
                [...trie.prefixEntries("a")],
            ];
            expect(result).toEqual(expected);
            expect(trie.size).toBe(0);
            expect(trie.isEmpty).toBe(true);
        });

        test("rejects non-string keys with TypeError", () => {
            const trie = new TrieMap<number>();
            expect(() => trie.set(123 as unknown as string, 1)).toThrow(
                TypeError
            );
            expect(() => trie.get(null as unknown as string)).toThrow(
                TypeError
            );
            expect(() => trie.has(undefined as unknown as string)).toThrow(
                TypeError
            );
            expect(() => trie.delete({} as unknown as string)).toThrow(
                TypeError
            );
            expect(() => trie.hasPrefix(42 as unknown as string)).toThrow(
                TypeError
            );
            expect(() => trie.longestPrefixOf(0 as unknown as string)).toThrow(
                TypeError
            );
            // Eager argument validation (must throw before .next() is called)
            expect(() => trie.prefixEntries(123 as unknown as string)).toThrow(
                /TrieMap\.prefixEntries\(\)/
            );
            expect(() => trie.prefixKeys(null as unknown as string)).toThrow(
                /TrieMap\.prefixKeys\(\)/
            );
        });

        test("supports undefined as an explicit stored value", () => {
            const trie = new TrieMap<number | undefined>();
            trie.set("key", undefined);

            const expectedHas = true;
            const resultHas = trie.has("key");
            expect(resultHas).toBe(expectedHas);
            expect(trie.get("key")).toBe(undefined);
            expect(trie.longestPrefixOf("keyword")).toEqual(["key", undefined]);
            expect(trie.size).toBe(1);
        });

        test("handles unicode keys, overlapping prefix deletions, and 5,000-char deep keys", () => {
            const trie = TrieMap.from([
                ["a", 1],
                ["ab", 2],
                ["abc", 3],
                ["abcd", 4],
                ["café", 5],
                ["🚀/launch", 6],
            ]);

            expect(trie.delete("ab")).toBe(true);
            expect(trie.has("a")).toBe(true);
            expect(trie.has("abc")).toBe(true);
            expect(trie.delete("abcd")).toBe(true);
            expect(trie.hasPrefix("abcd")).toBe(false);
            expect(trie.hasPrefix("abc")).toBe(true);
            expect(trie.get("café")).toBe(5);
            expect(trie.longestPrefixOf("🚀/launch/prod")).toEqual([
                "🚀/launch",
                6,
            ]);

            // Deep 5,000-character key must not overflow call stack
            const deepKey = "x".repeat(5000);
            trie.set(deepKey, 999);
            expect(trie.get(deepKey)).toBe(999);
            expect(
                trie.toArray().some(([k, v]) => k === deepKey && v === 999)
            ).toBe(true);
            expect(trie.delete(deepKey)).toBe(true);
            expect(trie.hasPrefix("xxxx")).toBe(false);
        });

        test("clear resets trie and supports reuse", () => {
            const trie = TrieMap.from([
                ["alpha", 1],
                ["beta", 2],
            ]);
            trie.clear();
            expect(trie.isEmpty).toBe(true);
            expect(trie.hasPrefix("a")).toBe(false);

            trie.set("gamma", 3);
            const expected: [string, number][] = [["gamma", 3]];
            const result = [...trie];
            expect(result).toEqual(expected);
        });

        test("allows value updates during iteration, exposes direct keys/values, and throws on structural changes", () => {
            const trie = TrieMap.from([
                ["a", 1],
                ["ab", 2],
                ["abc", 3],
            ]);

            for (const [key, val] of trie) {
                trie.set(key, val * 10);
            }
            expect([...trie.keys()]).toEqual(["a", "ab", "abc"]);
            expect([...trie.values()]).toEqual([10, 20, 30]);

            expect(() => {
                for (const [key] of trie) {
                    if (key === "a") {
                        trie.set("z", 9);
                    }
                }
            }).toThrow(/TrieMap was modified during iteration/);

            expect(() => {
                for (const key of trie.prefixKeys("a")) {
                    if (key === "a") {
                        trie.delete("abc");
                    }
                }
            }).toThrow(/TrieMap was modified during iteration/);
        });
    });

    describe("Stress Tests", () => {
        test("matches native Map under 5,000 deterministic string operations", () => {
            const trie = new TrieMap<number>();
            const ref = new Map<string, number>();
            const alphabet = "abcd";

            let seed = 10101;
            const nextRand = (): number => {
                seed = (seed * 1664525 + 1013904223) >>> 0;
                return seed;
            };
            const makeKey = (): string => {
                const len = (nextRand() % 5) + 1;
                let s = "";
                for (let i = 0; i < len; i++) {
                    s += alphabet[nextRand() % alphabet.length];
                }
                return s;
            };

            for (let step = 0; step < 5000; step++) {
                const op = nextRand() % 3;
                const key = makeKey();
                if (op === 0 || op === 1) {
                    trie.set(key, step);
                    ref.set(key, step);
                } else {
                    const expected = ref.delete(key);
                    const result = trie.delete(key);
                    expect(result).toBe(expected);
                }
            }

            expect(trie.size).toBe(ref.size);
            for (const [k, v] of ref.entries()) {
                expect(trie.get(k)).toBe(v);
            }
            const prefixMatches = [...trie.prefixKeys("ab")].sort();
            const expectedPrefix = [...ref.keys()]
                .filter((k) => k.startsWith("ab"))
                .sort();
            expect(prefixMatches).toEqual(expectedPrefix);
        });
    });
});
