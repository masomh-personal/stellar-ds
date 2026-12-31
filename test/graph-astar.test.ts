import { Graph, aStar, shortestPath } from "../src/graph.js";
import { createRng, randInt } from "./helpers/rng.js";

type Point = readonly [x: number, y: number];
type Distance = (from: Point, to: Point) => number;

interface GridSpec {
    readonly width: number;
    readonly height: number;
    readonly cellSize: number;
    readonly offset: number;
    readonly diagonal: boolean;
    readonly isWall: (cell: number) => boolean;
}

const manhattan: Distance = (from, to) =>
    Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]);

const euclidean: Distance = (from, to) =>
    Math.hypot(from[0] - to[0], from[1] - to[1]);

const octile: Distance = (from, to) => {
    const dx = Math.abs(from[0] - to[0]);
    const dy = Math.abs(from[1] - to[1]);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
};

/** An open grid of cells numbered row by row, without its walls. */
function buildGrid(spec: GridSpec): {
    graph: Graph<number, number>;
    points: Point[];
} {
    const { width, height, cellSize, offset, diagonal, isWall } = spec;
    const points = Array.from({ length: width * height }, (_, cell): Point => [
        offset + (cell % width) * cellSize,
        offset + Math.floor(cell / width) * cellSize,
    ]);
    const graph = Graph.undirected<number>();
    // Each undirected link is added once, from its upper or left end.
    const steps = [
        [1, 0],
        [0, 1],
    ];
    if (diagonal) {
        steps.push([1, 1], [-1, 1]);
    }
    for (let cell = 0; cell < points.length; cell++) {
        if (isWall(cell)) {
            continue;
        }
        graph.addVertex(cell);
        const column = cell % width;
        const row = Math.floor(cell / width);
        for (const [dx, dy] of steps as [number, number][]) {
            const nextColumn = column + dx;
            const nextRow = row + dy;
            const next = nextRow * width + nextColumn;
            const isOutside =
                nextColumn < 0 || nextColumn >= width || nextRow >= height;
            if (isOutside || isWall(next)) {
                continue;
            }
            const isDiagonal = dx !== 0 && dy !== 0;
            const length = isDiagonal ? cellSize * Math.SQRT2 : cellSize;
            graph.addEdge(cell, next, length);
        }
    }
    return { graph, points };
}

/** Sum of the edge weights along `path`, or `NaN` if an edge is missing. */
function pathCost(graph: Graph<number, number>, path: number[]): number {
    let cost = 0;
    for (let i = 1; i < path.length; i++) {
        const weight = graph.getEdge(path[i - 1] as number, path[i] as number);
        cost += weight ?? NaN;
    }
    return cost;
}

/** `s -> a -> c -> g` costs 6, but the estimate at `a` reaches `c` late. */
function inconsistentGraph(): {
    graph: Graph<string, number>;
    heuristic: (vertex: string) => number;
} {
    const graph = Graph.directed<string>()
        .addEdge("s", "a", 1)
        .addEdge("s", "b", 1)
        .addEdge("a", "c", 1)
        .addEdge("b", "c", 3)
        .addEdge("c", "g", 4);
    const estimates = new Map([
        ["s", 0],
        ["a", 5],
        ["b", 0],
        ["c", 0],
        ["g", 0],
    ]);
    const heuristic = (vertex: string): number =>
        estimates.get(vertex) as number;
    return { graph, heuristic };
}

describe("aStar()", () => {
    describe("Basics", () => {
        const grids = [
            { name: "Manhattan, cell size 0.1", size: 0.1, diagonal: false },
            { name: "octile, diagonal edges", size: 1, diagonal: true },
            { name: "Euclidean, diagonal edges", size: 1, diagonal: true },
        ];
        const heuristics = [manhattan, octile, euclidean];
        for (const [index, { name, size, diagonal }] of grids.entries()) {
            test(`${name}: finds a shortest path despite rounding`, () => {
                const { graph, points } = buildGrid({
                    width: 8,
                    height: 8,
                    cellSize: size,
                    offset: 0,
                    diagonal,
                    isWall: () => false,
                });
                const estimate = heuristics[index] as Distance;
                const expected = shortestPath(graph, 0, 63)!.distance;
                const result = aStar(graph, 0, 63, (vertex, goal) =>
                    estimate(points[vertex]!, points[goal]!)
                )!;
                expect(result.distance).toBeCloseTo(expected, 9);
                expect(pathCost(graph, result.path)).toBeCloseTo(expected, 9);
            });
        }
    });

    describe("Edge Cases", () => {
        test("reopens an expanded vertex reached by a cheaper path", () => {
            const { graph, heuristic } = inconsistentGraph();
            const expected = { distance: 6, path: ["s", "a", "c", "g"] };
            const result = aStar(graph, "s", "g", heuristic);
            expect(result).toEqual(expected);
        });

        test("an overestimate returns a longer path with its own cost", () => {
            const graph = Graph.directed<string>()
                .addEdge("s", "a", 1)
                .addEdge("a", "g", 1)
                .addEdge("s", "g", 3);
            const expected = { distance: 3, path: ["s", "g"] };
            const result = aStar(graph, "s", "g", (v) => (v === "a" ? 9 : 0));
            expect(result).toEqual(expected);
        });

        test("estimates only reached vertices, once each", () => {
            const graph = Graph.directed<number>()
                .addEdge(0, 1)
                .addEdge(0, 2)
                .addEdge(1, 2)
                .addEdge(3, 4, -1);
            const expected = [2, 0, 1];
            const result: number[] = [];
            aStar(graph, 0, 2, (vertex) => {
                result.push(vertex);
                return 0;
            });
            expect(result).toEqual(expected);
        });

        test("ignores invalid weights the search never traverses", () => {
            const graph = Graph.directed<number>()
                .addEdge(0, 1)
                .addEdge(1, 2, -1);
            const expected = { distance: 1, path: [0, 1] };
            const result = aStar(graph, 0, 1, () => 0);
            expect(result).toEqual(expected);
        });

        test("a heuristic that changes the graph throws", () => {
            const graph = Graph.directed<string>()
                .addEdge("a", "b")
                .addEdge("b", "c");
            const heuristic = (vertex: string): number => {
                if (vertex === "b") {
                    graph.addVertex("z");
                }
                return 0;
            };
            expect(() => aStar(graph, "a", "c", heuristic)).toThrow(
                "Graph was modified during iteration"
            );
        });

        test("a change is caught when neighbors() is overridden", () => {
            class DelegatingGraph extends Graph<string> {
                override neighbors(
                    vertex: string
                ): IterableIterator<[string, number]> {
                    return super.neighbors(vertex);
                }
            }
            const graph = new DelegatingGraph().addEdge("a", "b");
            const heuristic = (): number => {
                graph.removeVertex("b");
                return 0;
            };
            expect(() => aStar(graph, "a", "b", heuristic)).toThrow(
                "Graph was modified during iteration"
            );
        });

        test("checks the goal estimate even if the goal is unreachable", () => {
            const graph = Graph.directed<string>()
                .addVertex("a")
                .addVertex("b");
            const heuristic = (): number => -1;
            expect(() => aStar(graph, "a", "b", heuristic)).toThrow(RangeError);
        });

        test("passes an undefined vertex to the heuristic once", () => {
            const graph = Graph.directed<number | undefined>()
                .addEdge(1, undefined, 1)
                .addEdge(undefined, 2, 1);
            const expected = { distance: 2, path: [1, undefined, 2] };
            const result = aStar(graph, 1, 2, () => 0);
            expect(result).toEqual(expected);
        });
    });

    describe("Stress Tests", () => {
        test("matches shortestPath() on seeded fractional grids with walls", () => {
            const rng = createRng(20261231);
            const cellSizes = [0.1, 0.3, 0.7, 1, 2.5];
            const heuristics = [
                { estimate: manhattan, diagonal: false },
                { estimate: euclidean, diagonal: false },
                { estimate: euclidean, diagonal: true },
                { estimate: octile, diagonal: true },
            ];
            for (let trial = 0; trial < 200; trial++) {
                const { estimate, diagonal } =
                    heuristics[trial % heuristics.length]!;
                const walls = new Set<number>();
                for (let i = 0; i < 20; i++) {
                    walls.add(randInt(rng, 100));
                }
                const { graph, points } = buildGrid({
                    width: 10,
                    height: 10,
                    cellSize: cellSizes[randInt(rng, cellSizes.length)]!,
                    offset: (randInt(rng, 2001) - 1000) / 7,
                    diagonal,
                    isWall: (cell) => walls.has(cell),
                });
                const cells = [...graph];
                const start = cells[randInt(rng, cells.length)]!;
                const goal = cells[randInt(rng, cells.length)]!;
                const expected = shortestPath(graph, start, goal);
                const result = aStar(graph, start, goal, (vertex, target) =>
                    estimate(points[vertex]!, points[target]!)
                );
                if (expected === undefined) {
                    expect(result).toBeUndefined();
                    continue;
                }
                expect(result!.distance).toBeCloseTo(expected.distance, 9);
                expect(pathCost(graph, result!.path)).toBeCloseTo(
                    expected.distance,
                    9
                );
            }
        });
    });
});
