import {
    Graph,
    dijkstra,
    findCycle,
    hasCycle,
    shortestPath,
    topologicalLayers,
    topologicalSort,
} from "../src/graph.js";
import {
    createRng,
    formatStepContext,
    randInt,
    resolveSeed,
} from "./helpers/rng.js";

/** Bellman-Ford, the simple reference for distances. */
function distances(graph: Graph<number>, start: number): Map<number, number> {
    const result = new Map([[start, 0]]);
    for (let round = 0; round < graph.size; round++) {
        for (const from of graph) {
            const base = result.get(from);
            if (base === undefined) {
                continue;
            }
            for (const [to, weight] of graph.neighbors(from)) {
                if (base + weight < (result.get(to) ?? Infinity)) {
                    result.set(to, base + weight);
                }
            }
        }
    }
    return result;
}

function randomGraph(
    rng: () => number,
    graph: Graph<number>,
    vertices: number,
    edges: number
): Graph<number> {
    for (let i = 0; i < vertices; i++) {
        graph.addVertex(i);
    }
    for (let i = 0; i < edges; i++) {
        graph.addEdge(
            randInt(rng, vertices),
            randInt(rng, vertices),
            randInt(rng, 10)
        );
    }
    return graph;
}

describe("Graph helpers", () => {
    describe("Basics", () => {
        test("findCycle returns the cycle in edge order", () => {
            const graph = Graph.directed<string>()
                .addEdge("start", "a")
                .addEdge("a", "b")
                .addEdge("b", "c")
                .addEdge("c", "a");
            expect(findCycle(graph)).toEqual(["a", "b", "c"]);
        });

        test("topologicalLayers batches independent vertices", () => {
            const graph = Graph.directed<string>()
                .addEdge("a", "b")
                .addEdge("a", "c")
                .addEdge("b", "d")
                .addEdge("c", "d")
                .addVertex("e");
            expect(topologicalLayers(graph)).toEqual([
                ["a", "e"],
                ["b", "c"],
                ["d"],
            ]);
        });

        test("shortestPath returns distance and path, with custom weights", () => {
            const graph = Graph.directed<string, { ms: number }>()
                .addEdge("a", "b", { ms: 2 })
                .addEdge("b", "c", { ms: 2 })
                .addEdge("a", "c", { ms: 9 });
            expect(shortestPath(graph, "a", "c", (w) => w.ms)).toEqual({
                distance: 4,
                path: ["a", "b", "c"],
            });
            expect(shortestPath(graph, "a", "a", (w) => w.ms)).toEqual({
                distance: 0,
                path: ["a"],
            });
        });
    });

    describe("Edge Cases", () => {
        test("handles self-loops, two-cycles and undirected parent edges", () => {
            expect(findCycle(Graph.directed<number>().addEdge(1, 1))).toEqual([
                1,
            ]);
            expect(findCycle(Graph.undirected<number>().addEdge(1, 1))).toEqual(
                [1]
            );
            expect(
                findCycle(Graph.directed<number>().addEdge(1, 2).addEdge(2, 1))
            ).toEqual([1, 2]);
            expect(
                findCycle(Graph.undirected<number>().addEdge(1, 2))
            ).toBeUndefined();
            expect(
                findCycle(
                    Graph.undirected<number>()
                        .addEdge(Number.NaN, 2)
                        .addEdge(2, 3)
                )
            ).toBeUndefined();
        });

        test("returns empty or undefined results for empty, cyclic and unreachable input", () => {
            expect(findCycle(Graph.directed<number>())).toBeUndefined();
            expect(topologicalLayers(Graph.directed<number>())).toEqual([]);
            expect(
                topologicalLayers(Graph.directed<number>().addEdge(1, 1))
            ).toBeUndefined();
            const graph = Graph.directed<number | undefined>()
                .addEdge(undefined, 1)
                .addVertex(2);
            expect(shortestPath(graph, undefined, 1)).toEqual({
                distance: 1,
                path: [undefined, 1],
            });
            expect(shortestPath(graph, undefined, 2)).toBeUndefined();
            expect(shortestPath(graph, 3, 1)).toBeUndefined();
            expect(shortestPath(graph, 1, 3)).toBeUndefined();
        });

        test("shortestPath stops at the goal", () => {
            const graph = Graph.directed<string>()
                .addEdge("a", "b", 1)
                .addEdge("b", "c", -1);
            const expected = { distance: 1, path: ["a", "b"] };
            const result = shortestPath(graph, "a", "b");
            expect(result).toEqual(expected);
        });

        test("validates arguments and traversed weights", () => {
            expect(() => findCycle({} as never)).toThrow(TypeError);
            expect(() => topologicalLayers(Graph.undirected())).toThrow(
                RangeError
            );
            expect(() => shortestPath({} as never, 1, 2)).toThrow(TypeError);
            const graph = Graph.directed<number>().addEdge(1, 2, -1);
            expect(() => shortestPath(graph, 1, 2)).toThrow(
                "shortestPath() requires finite non-negative edge weights"
            );
            expect(() => shortestPath(graph, 1, 2, 1 as never)).toThrow(
                TypeError
            );
        });
    });

    describe("Stress Tests", () => {
        test("agrees with reference answers on random graphs", () => {
            const seed = resolveSeed(2203);
            const rng = createRng(seed);
            for (let step = 0; step < 1500; step++) {
                const context = formatStepContext(seed, step);
                const directed = randInt(rng, 2) === 0;
                const size = 1 + randInt(rng, 9);
                const graph = randomGraph(
                    rng,
                    directed ? Graph.directed() : Graph.undirected(),
                    size,
                    randInt(rng, 14)
                );

                const cycle = findCycle(graph);
                expect(cycle !== undefined, context).toBe(hasCycle(graph));
                if (cycle) {
                    expect(new Set(cycle).size, context).toBe(cycle.length);
                    for (const [i, from] of cycle.entries()) {
                        const to = cycle[(i + 1) % cycle.length]!;
                        expect(graph.hasEdge(from, to), context).toBe(true);
                    }
                    if (!directed) {
                        expect(cycle.length, context).not.toBe(2);
                    }
                }

                if (directed) {
                    const layers = topologicalLayers(graph);
                    expect(layers?.flat(), context).toEqual(
                        topologicalSort(graph)
                    );
                    const layerOf = new Map<number, number>();
                    for (const [i, layer] of (layers ?? []).entries()) {
                        for (const vertex of layer) {
                            layerOf.set(vertex, i);
                        }
                    }
                    // Each vertex sits one layer below its deepest dependency.
                    for (const [vertex, at] of layerOf) {
                        const parents = [...graph.edges()]
                            .filter((edge) => edge.to === vertex)
                            .map((edge) => layerOf.get(edge.from)! + 1);
                        expect(at, context).toBe(Math.max(0, ...parents));
                    }
                }

                const start = randInt(rng, size);
                const goal = randInt(rng, size);
                const found = shortestPath(graph, start, goal);
                expect(found?.distance, context).toBe(
                    distances(graph, start).get(goal)
                );
                expect(found?.distance, context).toBe(
                    dijkstra(graph, start).get(goal)?.distance
                );
                if (found) {
                    expect(found.path[0], context).toBe(start);
                    expect(found.path.at(-1), context).toBe(goal);
                    let total = 0;
                    for (let i = 1; i < found.path.length; i++) {
                        total += graph.getEdge(
                            found.path[i - 1]!,
                            found.path[i]!
                        )!;
                    }
                    expect(total, context).toBe(found.distance);
                }
            }
        });
    });
});
