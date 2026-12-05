import { Graph, bfs, dfs, dijkstra, topologicalSort } from "../src/graph.js";
import { bellmanFord } from "./helpers/models.js";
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
    describe("Stress Tests", () => {
        test("dijkstra matches Bellman-Ford across 30 seeded random directed and undirected weighted graphs", () => {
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

                const cyclic = hasDirectedCycle(g);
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
