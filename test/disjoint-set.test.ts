import { DisjointSet } from "../src/disjoint-set.js";

describe("DisjointSet", () => {
    describe("Basics", () => {
        test("tracks singleton sets, unions, connectivity, and component sizes", () => {
            const ds = DisjointSet.from(["a", "b", "c", "d"]);

            expect(ds.size).toBe(4);
            expect(ds.componentCount).toBe(4);
            expect(ds.connected("a", "b")).toBe(false);

            const firstMerge = ds.union("a", "b");
            const secondMerge = ds.union("b", "c");
            const redundantMerge = ds.union("a", "c");

            const expectedMerges = [true, true, false];
            const resultMerges = [firstMerge, secondMerge, redundantMerge];
            expect(resultMerges).toEqual(expectedMerges);

            expect(ds.connected("a", "c")).toBe(true);
            expect(ds.connected("a", "d")).toBe(false);
            expect(ds.find("a")).toBe(ds.find("c"));
            expect(ds.componentCount).toBe(2);
            expect(ds.componentSize("a")).toBe(3);
            expect(ds.componentSize("d")).toBe(1);
        });

        test("components groups elements by connected component", () => {
            const ds = new DisjointSet<number>([1, 2, 3, 4, 5]);
            ds.union(1, 3);
            ds.union(2, 4);
            ds.union(3, 5);

            const expected = [
                [1, 3, 5],
                [2, 4],
            ];
            const result = ds.components();
            expect(result).toEqual(expected);
        });

        test("union auto-adds elements not yet in the disjoint set", () => {
            const ds = new DisjointSet<string>();
            const merged = ds.union("x", "y");

            expect(merged).toBe(true);
            expect(ds.size).toBe(2);
            expect(ds.componentCount).toBe(1);
            expect(ds.connected("x", "y")).toBe(true);

            const selfMerge = ds.union("z", "z");
            expect(selfMerge).toBe(false);
            expect(ds.has("z")).toBe(true);
            expect(ds.componentCount).toBe(2);
        });

        test("ignores duplicate items in constructor and add", () => {
            const ds = DisjointSet.from([1, 2, 1, 3, 2]);
            ds.add(1).add(4);

            const expected = [1, 2, 3, 4];
            const result = ds.toArray();
            expect(result).toEqual(expected);
            expect(ds.size).toBe(4);
            expect(ds.componentCount).toBe(4);
        });
    });

    describe("Edge Cases", () => {
        test("empty disjoint set returns safe defaults on queries", () => {
            const ds = new DisjointSet<string>();

            const expected = [undefined, false, false, 0, []];
            const result = [
                ds.find("a"),
                ds.has("a"),
                ds.connected("a", "b"),
                ds.componentSize("a"),
                ds.components(),
            ];
            expect(result).toEqual(expected);
            expect(ds.size).toBe(0);
            expect(ds.isEmpty).toBe(true);
            expect(ds.componentCount).toBe(0);
        });

        test("supports undefined as an explicit stored element", () => {
            const ds = new DisjointSet<string | undefined>();
            ds.add(undefined).add("a");
            ds.union(undefined, "a");

            const expectedConnected = true;
            const connectedResult = ds.connected(undefined, "a");
            expect(connectedResult).toBe(expectedConnected);
            expect(ds.has(undefined)).toBe(true);
            expect(ds.componentSize(undefined)).toBe(2);
            expect(ds.toArray()).toEqual([undefined, "a"]);
        });

        test("clear resets state and supports reuse", () => {
            const ds = DisjointSet.from([1, 2, 3]);
            ds.union(1, 2);
            ds.clear();

            expect(ds.isEmpty).toBe(true);
            expect(ds.size).toBe(0);
            expect(ds.componentCount).toBe(0);
            expect(ds.has(1)).toBe(false);

            ds.union(10, 20);
            const expected = [10, 20];
            const result = [...ds];
            expect(result).toEqual(expected);
            expect(ds.componentCount).toBe(1);
        });

        test("toArray returns a fresh copy that does not mutate the set", () => {
            const ds = DisjointSet.from([1, 2]);
            const copy = ds.toArray();
            copy.push(99);

            const expected = [1, 2];
            const result = ds.toArray();
            expect(result).toEqual(expected);
        });

        test("allows union of existing elements during iteration, but throws on structural additions", () => {
            const ds = DisjointSet.from([1, 2, 3]);

            const seen: number[] = [];
            for (const item of ds) {
                seen.push(item);
                if (item === 1) {
                    ds.union(1, 2);
                }
            }
            const expected = [1, 2, 3];
            expect(seen).toEqual(expected);
            expect(ds.connected(1, 2)).toBe(true);

            expect(() => {
                for (const item of ds) {
                    if (item === 1) {
                        ds.add(4);
                    }
                }
            }).toThrow(/DisjointSet was modified during iteration/);

            expect(() => {
                for (const item of ds) {
                    if (item === 1) {
                        ds.union(1, 99);
                    }
                }
            }).toThrow(/DisjointSet was modified during iteration/);
        });
    });

    describe("Stress Tests", () => {
        test("handles 10,000-node chain and random unions without stack overflow", () => {
            const n = 10_000;
            const ds = new DisjointSet<number>();
            for (let i = 0; i < n; i++) {
                ds.add(i);
            }
            for (let i = 1; i < n; i++) {
                ds.union(i - 1, i);
            }

            const expectedComponents = 1;
            const resultComponents = ds.componentCount;
            expect(resultComponents).toBe(expectedComponents);
            expect(ds.componentSize(0)).toBe(n);
            expect(ds.connected(0, n - 1)).toBe(true);
        });

        test("matches BFS connectivity on deterministic random graph", () => {
            const n = 200;
            const ds = new DisjointSet<number>();
            const adj: number[][] = Array.from({ length: n }, () => []);
            for (let i = 0; i < n; i++) {
                ds.add(i);
            }

            let seed = 424242;
            const nextRand = (): number => {
                seed = (seed * 1664525 + 1013904223) >>> 0;
                return seed;
            };

            for (let e = 0; e < 250; e++) {
                const u = nextRand() % n;
                const v = nextRand() % n;
                ds.union(u, v);
                adj[u]?.push(v);
                adj[v]?.push(u);
            }

            // Compute ground-truth component IDs via BFS.
            const compId = new Int32Array(n).fill(-1);
            let compCount = 0;
            for (let start = 0; start < n; start++) {
                if (compId[start] !== -1) {
                    continue;
                }
                const queue = [start];
                compId[start] = compCount;
                for (let head = 0; head < queue.length; head++) {
                    const curr = queue[head] as number;
                    for (const next of adj[curr] ?? []) {
                        if (compId[next] === -1) {
                            compId[next] = compCount;
                            queue.push(next);
                        }
                    }
                }
                compCount++;
            }

            expect(ds.componentCount).toBe(compCount);
            for (let q = 0; q < 500; q++) {
                const u = nextRand() % n;
                const v = nextRand() % n;
                const expected = compId[u] === compId[v];
                const result = ds.connected(u, v);
                expect(result).toBe(expected);
            }
        });
    });
});
