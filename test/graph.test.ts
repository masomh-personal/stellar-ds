import { Graph, bfs, dfs, dijkstra, topologicalSort } from "../src/graph.js";

describe("Graph", () => {
    describe("Basics", () => {
        test("directed graph supports vertices, weighted edges, degrees, and removal", () => {
            const g = Graph.directed<string, number>();
            g.addEdge("a", "b", 4).addEdge("a", "c", 2).addEdge("b", "c", 5);

            expect(g.size).toBe(3);
            expect(g.edgeCount).toBe(3);
            expect(g.isDirected).toBe(true);
            expect(g.getEdge("a", "b")).toBe(4);
            expect(g.hasEdge("b", "a")).toBe(false);
            expect(g.outDegree("a")).toBe(2);
            expect(g.inDegree("c")).toBe(2);

            expect(g.removeEdge("a", "b")).toBe(true);
            expect(g.edgeCount).toBe(2);

            expect(g.removeVertex("c")).toBe(true);
            expect(g.size).toBe(2);
            expect(g.edgeCount).toBe(0);
        });

        test("undirected graph mirrors edges and yields each edge once", () => {
            const g = Graph.undirected<string, number>();
            g.addEdge("a", "b", 3).addEdge("b", "c", 7);

            expect(g.hasEdge("a", "b")).toBe(true);
            expect(g.hasEdge("b", "a")).toBe(true);
            expect(g.edgeCount).toBe(2);

            const expectedEdges = [
                { from: "a", to: "b", weight: 3 },
                { from: "b", to: "c", weight: 7 },
            ];
            const resultEdges = [...g.edges()];
            expect(resultEdges).toEqual(expectedEdges);

            expect(g.removeEdge("a", "b")).toBe(true);
            expect(g.hasEdge("b", "a")).toBe(false);
            expect(g.edgeCount).toBe(1);

            expect(g.removeVertex("b")).toBe(true);
            expect(g.edgeCount).toBe(0);
            expect([...g.neighbors("missing")]).toEqual([]);
        });

        test("bfs and dfs traverse reachable vertices in expected order", () => {
            const g = Graph.directed<string>();
            g.addEdge("a", "b")
                .addEdge("a", "c")
                .addEdge("b", "d")
                .addEdge("c", "e")
                .addEdge("d", "e");

            const expectedBfs = ["a", "b", "c", "d", "e"];
            const resultBfs = [...bfs(g, "a")];
            expect(resultBfs).toEqual(expectedBfs);

            const expectedDfs = ["a", "b", "d", "e", "c"];
            const resultDfs = [...dfs(g, "a")];
            expect(resultDfs).toEqual(expectedDfs);
        });

        test("topologicalSort orders a DAG and returns undefined on cycles", () => {
            const dag = Graph.directed<string>();
            dag.addEdge("parse", "typecheck")
                .addEdge("parse", "lint")
                .addEdge("typecheck", "bundle")
                .addEdge("lint", "bundle");

            const expected = ["parse", "typecheck", "lint", "bundle"];
            const result = topologicalSort(dag);
            expect(result).toEqual(expected);

            dag.addEdge("bundle", "parse");
            const cyclicResult = topologicalSort(dag);
            expect(cyclicResult).toBe(undefined);
        });

        test("dijkstra finds shortest paths with predecessors", () => {
            const g = Graph.directed<string, number>();
            g.addEdge("s", "a", 4)
                .addEdge("s", "b", 1)
                .addEdge("b", "a", 2)
                .addEdge("a", "t", 1)
                .addEdge("b", "t", 5);

            const paths = dijkstra(g, "s");

            const expected = [
                ["s", 0, undefined],
                ["b", 1, "s"],
                ["a", 3, "b"],
                ["t", 4, "a"],
            ];
            const result = ["s", "b", "a", "t"].map((v) => {
                const entry = paths.get(v);
                return [v, entry?.distance, entry?.previous];
            });
            expect(result).toEqual(expected);
        });
    });

    describe("Edge Cases", () => {
        test("empty graph and missing vertices return safe defaults", () => {
            const g = Graph.directed<string>();

            expect(g.isEmpty).toBe(true);
            expect(g.removeVertex("x")).toBe(false);
            expect(g.removeEdge("x", "y")).toBe(false);
            expect(g.getEdge("x", "y")).toBe(undefined);
            expect(g.inDegree("x")).toBe(0);
            expect(g.outDegree("x")).toBe(0);
            expect([...bfs(g, "x")]).toEqual([]);
            expect([...dfs(g, "x")]).toEqual([]);
            expect(dijkstra(g, "x").size).toBe(0);
        });

        test("topologicalSort rejects undirected graphs and dijkstra rejects negative weights (including edges to settled vertices)", () => {
            const undirected = Graph.undirected<string>();
            undirected.addEdge("a", "b", 1);
            expect(() => topologicalSort(undirected)).toThrow(RangeError);

            const neg = Graph.directed<string, number>();
            neg.addEdge("a", "b", -1);
            expect(() => dijkstra(neg, "a")).toThrow(RangeError);

            // Negative edge pointing back to already-settled source must still throw!
            const negCycle = Graph.directed<string, number>();
            negCycle.addEdge("a", "b", 1).addEdge("b", "a", -2);
            expect(() => dijkstra(negCycle, "a")).toThrow(RangeError);

            const nanGraph = Graph.directed<string, number>();
            nanGraph.addEdge("a", "b", Number.NaN);
            expect(() => dijkstra(nanGraph, "a")).toThrow(RangeError);

            const infGraph = Graph.directed<string, number>();
            infGraph.addEdge("a", "b", Number.POSITIVE_INFINITY);
            expect(() => dijkstra(infGraph, "a")).toThrow(RangeError);

            // TypeError boundary validation for options and algorithms
            expect(
                () => new Graph({ directed: "yes" as unknown as boolean })
            ).toThrow(TypeError);
            expect(() => new Graph(null as unknown as object)).toThrow(
                TypeError
            );
            expect(() => bfs({} as unknown as Graph<string>, "a")).toThrow(
                TypeError
            );
            expect(() => dfs({} as unknown as Graph<string>, "a")).toThrow(
                TypeError
            );
            expect(() =>
                topologicalSort({} as unknown as Graph<string>)
            ).toThrow(TypeError);
            expect(() => dijkstra({} as unknown as Graph<string>, "a")).toThrow(
                TypeError
            );
            const g = Graph.directed<string, number>().addEdge("a", "b", 1);
            expect(() =>
                dijkstra(g, "a", "not-fn" as unknown as (w: number) => number)
            ).toThrow(TypeError);
            const badWeight = Graph.directed<string, string>().addEdge(
                "a",
                "b",
                "ten"
            );
            expect(() =>
                dijkstra(badWeight, "a", (w) => w as unknown as number)
            ).toThrow(TypeError);
        });

        test("handles self-loops, edge weight overwrites, zero weights, disconnected components, and custom edge metadata", () => {
            // Self-loop cycle detection & edge count accuracy
            const dir = Graph.directed<string, number>();
            dir.addEdge("a", "a", 0).addEdge("a", "b", 10).addEdge("a", "b", 0);
            expect(dir.edgeCount).toBe(2);
            expect(dir.getEdge("a", "b")).toBe(0);
            expect(topologicalSort(dir)).toBe(undefined);
            expect(dijkstra(dir, "a").get("b")?.distance).toBe(0);

            // Disconnected component stays unreachable in Dijkstra & BFS
            dir.addVertex("isolated");
            expect(dijkstra(dir, "a").has("isolated")).toBe(false);
            expect([...bfs(dir, "a")]).toEqual(["a", "b"]);

            // Undirected self-loop + overwrite
            const undir = Graph.undirected<string, number>();
            undir
                .addEdge("x", "x", 1)
                .addEdge("x", "y", 5)
                .addEdge("y", "x", 2);
            expect(undir.edgeCount).toBe(2);
            expect(undir.getEdge("x", "y")).toBe(2);
            expect(undir.getEdge("y", "x")).toBe(2);
            expect(undir.removeVertex("x")).toBe(true);
            expect(undir.edgeCount).toBe(0);

            // Custom edge metadata with getWeight extractor + path reconstruction
            interface Route {
                latencyMs: number;
                region: string;
            }
            const net = Graph.directed<string, Route>();
            net.addEdge("edge", "gw", { latencyMs: 5, region: "us" })
                .addEdge("gw", "db", { latencyMs: 7, region: "us" })
                .addEdge("edge", "db", { latencyMs: 30, region: "eu" });

            const paths = dijkstra(net, "edge", (r) => r.latencyMs);
            const route: string[] = [];
            let cur: string | undefined = "db";
            while (cur !== undefined) {
                route.push(cur);
                cur = paths.get(cur)?.previous;
            }
            route.reverse();

            const expectedRoute = ["edge", "gw", "db"];
            expect(route).toEqual(expectedRoute);
            expect(paths.get("db")?.distance).toBe(12);
        });

        test("clear resets graph, allows edge-weight overwrites during iteration, and fails fast on structural mutations and traversals", () => {
            const g = Graph.directed<string>();
            g.addEdge("a", "b", 1).addEdge("b", "c", 2);

            // Overwriting existing edge weight is non-structural and allowed during iteration
            for (const e of g.edges()) {
                g.addEdge(e.from, e.to, e.weight * 10);
            }
            expect(g.getEdge("a", "b")).toBe(10);
            expect(g.getEdge("b", "c")).toBe(20);

            expect(() => {
                for (const v of g) {
                    if (v === "a") {
                        g.addVertex("z");
                    }
                }
            }).toThrow(/Graph was modified during iteration/);

            expect(() => {
                for (const [n] of g.neighbors("a")) {
                    if (n === "b") {
                        g.addEdge("a", "d");
                    }
                }
            }).toThrow(/Graph was modified during iteration/);

            expect(() => {
                for (const e of g.edges()) {
                    if (e.from === "a") {
                        g.removeEdge("b", "c");
                    }
                }
            }).toThrow(/Graph was modified during iteration/);

            // bfs and dfs fail fast when graph is mutated before or during traversal
            const gTrav = Graph.directed<string>()
                .addEdge("a", "b")
                .addEdge("b", "c");
            const bfsBefore = bfs(gTrav, "a");
            gTrav.addVertex("x");
            expect(() => bfsBefore.next()).toThrow(
                /Graph was modified during traversal/
            );

            const dfsBefore = dfs(gTrav, "a");
            gTrav.addVertex("y");
            expect(() => dfsBefore.next()).toThrow(
                /Graph was modified during traversal/
            );

            expect(() => {
                for (const v of bfs(gTrav, "a")) {
                    if (v === "a") {
                        gTrav.addEdge("b", "z");
                    }
                }
            }).toThrow(/Graph was modified during traversal/);

            expect(() => {
                for (const v of dfs(gTrav, "a")) {
                    if (v === "a") {
                        gTrav.removeVertex("b");
                    }
                }
            }).toThrow(/Graph was modified during traversal/);

            // Self-loop degree invariants in both directed and undirected modes
            const dirLoop = Graph.directed<string>().addEdge("s", "s", 1);
            expect(dirLoop.inDegree("s")).toBe(1);
            expect(dirLoop.outDegree("s")).toBe(1);
            expect(dirLoop.removeVertex("s")).toBe(true);
            expect(dirLoop.edgeCount).toBe(0);

            const undirLoop = Graph.undirected<string>().addEdge("s", "s", 1);
            expect(undirLoop.inDegree("s")).toBe(1);
            expect(undirLoop.outDegree("s")).toBe(1);
            expect(undirLoop.removeVertex("s")).toBe(true);
            expect(undirLoop.edgeCount).toBe(0);

            g.clear();
            expect(g.isEmpty).toBe(true);
            expect(g.edgeCount).toBe(0);
        });
    });

    describe("Stress Tests", () => {
        test("dijkstra computes exact shortest paths on a 500-node weighted grid", () => {
            const g = Graph.directed<number, number>();
            const n = 500;
            for (let i = 0; i < n - 1; i++) {
                g.addEdge(i, i + 1, 2);
                if (i + 2 < n) {
                    g.addEdge(i, i + 2, 3);
                }
            }

            const paths = dijkstra(g, 0);
            // Shortest path to 498 uses 249 jumps of size 2 (cost 3 each = 747).
            const expected = 249 * 3;
            const result = paths.get(498)?.distance;
            expect(result).toBe(expected);
        });
    });
});
