import {
    Graph,
    bfs,
    dfs,
    dijkstra,
    topologicalSort,
    hasCycle,
    connectedComponents,
    stronglyConnectedComponents,
} from "../src/graph.js";
import { bellmanFord } from "./helpers/models.js";
import { aStar, minimumSpanningTree } from "../src/graph.js";
import { createRng, randInt } from "./helpers/rng.js";

function hasDirectedCycle(graph: Graph<number, number>): boolean {
    // 0 = unvisited, 1 = visiting, 2 = done
    const color = new Map<number, number>();
    for (const v of graph.vertices()) {
        color.set(v, 0);
    }

    for (const start of graph.vertices()) {
        if (color.get(start) !== 0) {
            continue;
        }
        const stack: [number, boolean][] = [[start, false]];
        while (stack.length > 0) {
            const [node, exiting] = stack.pop() as [number, boolean];
            if (exiting) {
                color.set(node, 2);
                continue;
            }
            if (color.get(node) !== 0) {
                continue;
            }
            color.set(node, 1);
            stack.push([node, true]);
            for (const [neighbor] of graph.neighbors(node)) {
                const state = color.get(neighbor);
                if (state === 1) {
                    return true;
                }
                if (state === 0) {
                    stack.push([neighbor, false]);
                }
            }
        }
    }
    return false;
}

describe("Graph Algorithm Properties", () => {
    describe("Basics", () => {
        test("A* decreases priorities and reconstructs paths through undefined", () => {
            const g = Graph.directed<number | undefined>()
                .addEdge(1, 3, 8)
                .addEdge(1, undefined, 1)
                .addEdge(undefined, 3, 1);
            const result = aStar(g, 1, 3, (v) => (v === 3 ? 0 : 1));
            expect(result).toEqual({ distance: 2, path: [1, undefined, 3] });
            expect(aStar(g, 3, 1, () => 0)).toBeUndefined();
            expect(aStar(g, 1, 9, () => 0)).toBeUndefined();
            expect(aStar(g.addVertex(NaN), NaN, NaN, () => 0)?.path).toEqual([
                NaN,
            ]);
        });
        test("Kruskal ignores loops and cycles and rejects disconnected inputs", () => {
            const g = Graph.undirected<number>()
                .addEdge(1, 2, 4)
                .addEdge(2, 3, -1)
                .addEdge(1, 3, 1)
                .addEdge(3, 3, -10);
            expect(minimumSpanningTree(g)?.map((e) => e.weight)).toEqual([
                -1, 1,
            ]);
            expect(minimumSpanningTree(g.addVertex(4))).toBeUndefined();
            expect(minimumSpanningTree(g.clear())).toEqual([]);
        });
        test("components include isolates and detect cycles in either orientation", () => {
            const graph = Graph.undirected<number>().addEdge(2, 1).addVertex(3);
            expect(connectedComponents(graph)).toEqual([[2, 1], [3]]);
            expect(hasCycle(graph)).toBe(false);
            expect(hasCycle(graph.addEdge(1, 3).addEdge(2, 3))).toBe(true);
            const dag = Graph.directed<number>()
                .addEdge(0, 1)
                .addEdge(0, 2)
                .addEdge(1, 2)
                .addEdge(2, 1)
                .addEdge(2, 3);
            expect(stronglyConnectedComponents(dag)).toEqual([
                [0],
                [1, 2],
                [3],
            ]);
            expect([...dfs(dag, 0)]).toEqual([0, 1, 2, 3]);
        });
    });
    describe("Edge Cases", () => {
        test("validates weights, orientation and heuristic consistency before early exit", () => {
            const g = Graph.directed<number>().addEdge(1, 2, 1);
            expect(() => minimumSpanningTree(g)).toThrow(RangeError);
            expect(() =>
                minimumSpanningTree(
                    Graph.undirected<number>().addEdge(1, 2, NaN)
                )
            ).toThrow(RangeError);
            expect(() => aStar(g, 1, 2, null as never)).toThrow(TypeError);
            for (const estimate of [NaN, -1, 2])
                expect(() =>
                    aStar(g, 1, 2, (v) => (v === 1 ? estimate : 0))
                ).toThrow(RangeError);
            expect(() => aStar(g, 1, 2, () => 1)).toThrow(RangeError);
            expect(() => aStar(g.addEdge(2, 3, -1), 1, 2, () => 0)).toThrow(
                RangeError
            );
            expect(() =>
                aStar(
                    g.addEdge(2, 3, 1e308).addEdge(3, 4, 1e308),
                    1,
                    4,
                    () => 0
                )
            ).toThrow(RangeError);
        });
        test("rejects invalid orientations and supports undefined vertices and infinite distances", () => {
            expect(() => connectedComponents(new Graph())).toThrow(RangeError);
            expect(() =>
                stronglyConnectedComponents(Graph.undirected())
            ).toThrow(RangeError);
            for (const fn of [
                connectedComponents,
                stronglyConnectedComponents,
                hasCycle,
            ])
                expect(() => fn(null as never)).toThrow(TypeError);
            const graph = Graph.directed<string | undefined>()
                .addEdge("a", undefined, 1e308)
                .addEdge(undefined, "b", 1e308);
            const paths = dijkstra(graph, "a");
            expect(paths.get("b")).toEqual({
                distance: Infinity,
                previous: undefined,
            });
            expect(paths.get(paths.get("b")!.previous)?.previous).toBe("a");
            expect(stronglyConnectedComponents(graph)).toEqual([
                ["a"],
                [undefined],
                ["b"],
            ]);
            expect(hasCycle(Graph.undirected<number>().addEdge(0, 0))).toBe(
                true
            );
        });
    });
    describe("Stress Tests", () => {
        test("Kruskal agrees with a minimum crossing-edge scan on seeded graphs", () => {
            const rng = createRng(12345);
            for (let trial = 0; trial < 100; trial++) {
                const graph = Graph.undirected<number>();
                for (let i = 1; i < 12; i++)
                    graph.addEdge(i - 1, i, randInt(rng, 20) - 10);
                for (let i = 0; i < 30; i++)
                    graph.addEdge(
                        randInt(rng, 12),
                        randInt(rng, 12),
                        randInt(rng, 20) - 10
                    );
                const reached = new Set([0]);
                let expected = 0;
                while (reached.size < graph.size) {
                    let best = Infinity,
                        next = -1;
                    for (const u of reached) {
                        for (const [v, w] of graph.neighbors(u)) {
                            if (!reached.has(v) && w < best) {
                                best = w;
                                next = v;
                            }
                        }
                    }
                    expect(next).not.toBe(-1);
                    reached.add(next);
                    expected += best;
                }
                const result = minimumSpanningTree(graph)!;
                expect(result.length).toBe(graph.size - 1);
                expect(result.reduce((sum, edge) => sum + edge.weight, 0)).toBe(
                    expected
                );
            }
        });
        test("Dijkstra and zero-heuristic A* match Bellman-Ford across 30 seeded random directed and undirected weighted graphs", () => {
            const rng = createRng(20261205);

            for (let trial = 0; trial < 30; trial++) {
                const directed = trial % 2 === 0;
                const g = new Graph<number, number>({ directed });
                const n = 25;
                const vertices = Array.from({ length: n }, (_, i) => i);
                for (const v of vertices) {
                    g.addVertex(v);
                }

                const edgeCount = 60 + randInt(rng, 40);
                for (let e = 0; e < edgeCount; e++) {
                    const u = randInt(rng, n);
                    const v = randInt(rng, n);
                    const w = randInt(rng, 50);
                    g.addEdge(u, v, w);
                }

                // Collect canonical directed edge list for Bellman-Ford
                const bfEdges: { from: number; to: number; weight: number }[] =
                    [];
                for (const u of vertices) {
                    for (const [v, weight] of g.neighbors(u)) {
                        bfEdges.push({ from: u, to: v, weight });
                    }
                }

                const start = randInt(rng, n);
                const expected = bellmanFord(vertices, bfEdges, start);
                const result = dijkstra(g, start);

                expect(result.size).toBe(expected.size);
                for (const [v, expectedDist] of expected.entries()) {
                    const entry = result.get(v);
                    expect(entry?.distance).toBe(expectedDist);
                    expect(aStar(g, start, v, () => 0)?.distance).toBe(
                        expectedDist
                    );
                }
            }
        });

        test("topologicalSort respects every edge and returns undefined iff a cycle exists across 50 random graphs", () => {
            const rng = createRng(20261206);

            for (let trial = 0; trial < 50; trial++) {
                const g = Graph.directed<number, number>();
                const n = 20;
                for (let v = 0; v < n; v++) {
                    g.addVertex(v);
                }

                const forceDag = trial < 25;
                const edgeCount = 30 + randInt(rng, 30);
                for (let e = 0; e < edgeCount; e++) {
                    const u = randInt(rng, n);
                    const v = randInt(rng, n);
                    if (forceDag) {
                        if (u < v) {
                            g.addEdge(u, v, 1);
                        }
                    } else {
                        g.addEdge(u, v, 1);
                    }
                }

                if (!forceDag) g.addEdge(0, 1).addEdge(1, 0);
                const cyclic = hasDirectedCycle(g);
                expect(cyclic).toBe(!forceDag);
                expect(hasCycle(g)).toBe(cyclic);
                const components = stronglyConnectedComponents(g);
                const reach = Array.from(g, (v) => new Set(bfs(g, v)));
                expect(components.flat().length).toBe(n);
                for (const v of g) {
                    const expected = new Set(
                        [...reach[v]!].filter((w) => reach[w]!.has(v))
                    );
                    expect(
                        new Set(components.find((group) => group.includes(v)))
                    ).toEqual(expected);
                }
                const order = topologicalSort(g);

                if (cyclic) {
                    expect(order).toBe(undefined);
                } else {
                    expect(order).toBeDefined();
                    const pos = new Map<number, number>();
                    for (let i = 0; i < (order as number[]).length; i++) {
                        pos.set((order as number[])[i] as number, i);
                    }
                    expect(pos.size).toBe(n);
                    for (const edge of g.edges()) {
                        expect(pos.get(edge.from) as number).toBeLessThan(
                            pos.get(edge.to) as number
                        );
                    }
                }
            }
        });

        test("bfs yields monotonically non-decreasing hop distances and dfs matches reachable set", () => {
            const rng = createRng(20261207);

            for (let trial = 0; trial < 30; trial++) {
                const directed = trial % 2 === 0;
                const g = new Graph<number, number>({ directed });
                const n = 30;
                for (let v = 0; v < n; v++) {
                    g.addVertex(v);
                }
                for (let e = 0; e < 50; e++) {
                    g.addEdge(randInt(rng, n), randInt(rng, n), 1);
                }

                const start = randInt(rng, n);
                // Unit-weight Dijkstra gives exact shortest hop count
                const hops = dijkstra(g, start);

                const bfsOrder = [...bfs(g, start)];
                const dfsOrder = [...dfs(g, start)];

                // Exact same reachable set with no duplicates
                expect(new Set(bfsOrder).size).toBe(bfsOrder.length);
                expect(new Set(dfsOrder).size).toBe(dfsOrder.length);
                expect(bfsOrder.length).toBe(hops.size);
                expect(dfsOrder.length).toBe(hops.size);

                // BFS order has non-decreasing hop distance from start
                let prevDist = 0;
                for (const v of bfsOrder) {
                    const d = hops.get(v)?.distance as number;
                    expect(d).toBeGreaterThanOrEqual(prevDist);
                    prevDist = d;
                }

                // DFS visits the exact same reachable vertices
                const bfsSet = new Set(bfsOrder);
                for (const v of dfsOrder) {
                    expect(bfsSet.has(v)).toBe(true);
                }
            }
        });
    });
});
