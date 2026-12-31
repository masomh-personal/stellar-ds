import { IndexedBinaryHeap } from "./indexed-heap.js";
import { DisjointSet } from "./disjoint-set.js";
import { Queue } from "./queue.js";
import { assertFiniteNumber } from "./internal/validation.js";

/**
 * Options for constructing a {@link Graph}.
 *
 * Directed graphs store each `(u -> v)` edge once; undirected graphs store
 * symmetric entries so neighbor lookups are O(1) from either endpoint.
 *
 * @example
 * ```ts
 * import { Graph } from "stellar-ds/graph";
 * import type { GraphOptions } from "stellar-ds/graph";
 *
 * const opts: GraphOptions = { directed: false };
 * const g = new Graph<string, number>(opts).addEdge("NYC", "BOS", 215);
 * g.getEdge("BOS", "NYC"); // 215
 * ```
 */
export interface GraphOptions {
    /** Whether edges are directed (`true` by default). */
    readonly directed?: boolean | undefined;
}

/**
 * Weighted edge yielded by {@link Graph.edges} (once per undirected link).
 *
 * @typeParam V - Vertex identifier type.
 * @typeParam E - Edge weight or metadata type.
 *
 * @example
 * ```ts
 * import { Graph } from "stellar-ds/graph";
 * import type { GraphEdge } from "stellar-ds/graph";
 *
 * const g = Graph.directed<string, number>().addEdge("api", "db", 8);
 * const edges: GraphEdge<string, number>[] = [...g.edges()];
 * // [{ from: "api", to: "db", weight: 8 }]
 * ```
 */
export interface GraphEdge<V, E> {
    /** Source vertex. */
    readonly from: V;
    /** Destination vertex. */
    readonly to: V;
    /** Edge weight or metadata. */
    readonly weight: E;
}

/**
 * Shortest-path entry returned for each reachable vertex by {@link dijkstra}.
 * Walk `previous` backward until reaching the source vertex. `undefined`
 * can itself be a vertex, so it is not a reliable stopping condition.
 *
 * @typeParam V - Vertex identifier type.
 *
 * @example
 * ```ts
 * import { Graph, dijkstra } from "stellar-ds/graph";
 *
 * const g = Graph.directed<string, number>()
 *     .addEdge("edge", "api", 12)
 *     .addEdge("api", "db", 8);
 * const paths = dijkstra(g, "edge");
 * paths.get("db"); // { distance: 20, previous: "api" }
 * ```
 */
export interface ShortestPathEntry<V> {
    /** Total shortest distance from the source (`0` for the source). */
    readonly distance: number;
    /** Predecessor vertex on the shortest path, or `undefined` at the source. */
    readonly previous: V | undefined;
}

/**
 * One A* arrival. Immutable, so a distance always matches its chain of parents
 * even after an earlier vertex is reached more cheaply.
 */
interface PathStep<V> {
    readonly vertex: V;
    readonly distance: number;
    readonly parent: PathStep<V> | undefined;
}

let getGraphVersion!: <V, E>(graph: Graph<V, E>) => number;
let getAdjacency!: <V, E>(
    graph: Graph<V, E>
) => ReadonlyMap<V, ReadonlyMap<V, E>> | undefined;

/** The stored map when safe to read directly, otherwise `neighbors()`. */
function neighborEntries<V, E>(
    graph: Graph<V, E>,
    adjacency: ReadonlyMap<V, ReadonlyMap<V, E>> | undefined,
    vertex: V
): Iterable<readonly [V, E]> {
    return adjacency?.get(vertex) ?? graph.neighbors(vertex);
}

function assertGraph(graph: unknown, fnName: string): void {
    if (!(graph instanceof Graph)) {
        throw new TypeError(
            `${fnName}() expects a Graph instance, received ${typeof graph}`
        );
    }
}

/**
 * Directed or undirected weighted graph backed by adjacency maps.
 *
 * Uses O(V + E) storage. Supports expected amortized O(1) vertex/edge insertion and lookup, O(deg(v))
 * neighbor queries, and composes with standalone tree-shakeable algorithms
 * including {@link bfs}, {@link dfs}, {@link topologicalSort}, {@link dijkstra},
 * {@link aStar}, {@link minimumSpanningTree}, {@link connectedComponents},
 * {@link stronglyConnectedComponents} and {@link hasCycle}.
 *
 * @typeParam V - Vertex identifier type.
 * @typeParam E - Edge weight/metadata type (defaults to `number`).
 *
 * @example
 * ```ts
 * import { Graph, topologicalSort } from "stellar-ds/graph";
 *
 * // Build-step dependency DAG
 * const build = Graph.directed<string>();
 * build.addEdge("parse", "typecheck").addEdge("typecheck", "bundle");
 * build.addEdge("parse", "lint").addEdge("lint", "bundle");
 * topologicalSort(build); // ["parse", "typecheck", "lint", "bundle"]
 * ```
 */
export class Graph<V, E = number> {
    readonly #adj: Map<V, Map<V, E>> = new Map<V, Map<V, E>>();
    readonly #directed: boolean;
    #edgeCount = 0;
    #version = 0;

    static {
        getGraphVersion = <U, W>(graph: Graph<U, W>): number => graph.#version;
        const { neighbors, vertices } = Graph.prototype;
        const iterate = Graph.prototype[Symbol.iterator];
        // Direct access is only equivalent when no public iterator is replaced.
        getAdjacency = <U, W>(
            graph: Graph<U, W>
        ): Map<U, Map<U, W>> | undefined =>
            graph.neighbors === neighbors &&
            graph.vertices === vertices &&
            graph[Symbol.iterator] === iterate
                ? graph.#adj
                : undefined;
    }

    /**
     * Creates a new empty `Graph`.
     *
     * Time complexity: O(1).
     *
     * @param options - Optional graph configuration (`{ directed: true }` by default).
     * @throws {TypeError} If `options` is not an object or `options.directed` is defined and not a boolean.
     */
    constructor(options?: GraphOptions) {
        if (options !== undefined) {
            if (typeof options !== "object" || options === null) {
                throw new TypeError(
                    `Graph options must be an object, received ${options === null ? "null" : typeof options}`
                );
            }
            if (
                options.directed !== undefined &&
                typeof options.directed !== "boolean"
            ) {
                throw new TypeError(
                    `Graph options.directed must be a boolean, received ${typeof options.directed}`
                );
            }
        }
        this.#directed = options?.directed ?? true;
    }

    /**
     * Creates a new empty directed graph.
     *
     * Time complexity: O(1).
     */
    static directed<V, E = number>(): Graph<V, E> {
        return new Graph<V, E>({ directed: true });
    }

    /**
     * Creates a new empty undirected graph.
     *
     * Time complexity: O(1).
     */
    static undirected<V, E = number>(): Graph<V, E> {
        return new Graph<V, E>({ directed: false });
    }

    /**
     * Number of vertices in the graph.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#adj.size;
    }

    /**
     * Number of edges in the graph.
     *
     * Time complexity: O(1).
     */
    get edgeCount(): number {
        return this.#edgeCount;
    }

    /**
     * Whether the graph contains no vertices.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#adj.size === 0;
    }

    /**
     * Whether this graph is directed (`true`) or undirected (`false`).
     *
     * Time complexity: O(1).
     */
    get isDirected(): boolean {
        return this.#directed;
    }

    /**
     * Adds vertex `v` if not already present.
     *
     * Time complexity: O(1).
     *
     * @param vertex - Vertex to add.
     * @returns `this` for method chaining.
     */
    addVertex(vertex: V): this {
        if (!this.#adj.has(vertex)) {
            this.#adj.set(vertex, new Map<V, E>());
            this.#version++;
        }
        return this;
    }

    /**
     * Returns whether `vertex` exists in the graph.
     *
     * Time complexity: O(1).
     *
     * @param vertex - Vertex to check.
     * @returns `true` if present, `false` otherwise.
     */
    hasVertex(vertex: V): boolean {
        return this.#adj.has(vertex);
    }

    /**
     * Removes `vertex` and all incident edges.
     *
     * Time complexity: O(V) for directed graphs, O(deg(v)) for undirected graphs.
     *
     * @param vertex - Vertex to remove.
     * @returns `true` if `vertex` existed and was removed, `false` otherwise.
     */
    removeVertex(vertex: V): boolean {
        const outgoing = this.#adj.get(vertex);
        if (outgoing === undefined) {
            return false;
        }

        if (this.#directed) {
            this.#edgeCount -= outgoing.size;
            this.#adj.delete(vertex);
            for (const neighbors of this.#adj.values()) {
                if (neighbors.delete(vertex)) {
                    this.#edgeCount--;
                }
            }
        } else {
            for (const neighbor of outgoing.keys()) {
                if (neighbor !== vertex) {
                    this.#adj.get(neighbor)?.delete(vertex);
                }
                this.#edgeCount--;
            }
            this.#adj.delete(vertex);
        }

        this.#version++;
        return true;
    }

    /**
     * Adds or updates an edge from `from` to `to`.
     *
     * When `E` accepts `number`, `weight` is optional and defaults to `1`. For
     * non-numeric edge data types, `weight` is required.
     *
     * Automatically adds `from` and `to` vertices if not yet present. For
     * undirected graphs, updates both directions. Overwriting the weight of an
     * existing edge does not structurally mutate the graph or invalidate active
     * iterators.
     *
     * Time complexity: O(1).
     *
     * @param from - Source vertex.
     * @param to - Target vertex.
     * @param args - Edge weight/data (optional when `number` is assignable to `E`, defaults to `1`).
     * @returns `this` for method chaining.
     */
    addEdge(
        from: V,
        to: V,
        ...args: number extends E ? [] | [weight: E] : [weight: E]
    ): this {
        const weight = args.length === 0 ? (1 as E) : (args[0] as E);
        this.addVertex(from);
        this.addVertex(to);

        const fromMap = this.#adj.get(from) as Map<V, E>;
        const existed = fromMap.has(to);
        fromMap.set(to, weight);

        if (!this.#directed && from !== to) {
            const toMap = this.#adj.get(to) as Map<V, E>;
            toMap.set(from, weight);
        }

        if (!existed) {
            this.#edgeCount++;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns whether an edge exists from `from` to `to`.
     *
     * Time complexity: O(1).
     *
     * @param from - Source vertex.
     * @param to - Target vertex.
     * @returns `true` if the edge exists, `false` otherwise.
     */
    hasEdge(from: V, to: V): boolean {
        return this.#adj.get(from)?.has(to) ?? false;
    }

    /**
     * Returns the weight/data of the edge from `from` to `to`, or `undefined`
     * if no such edge exists.
     *
     * Time complexity: O(1).
     *
     * @param from - Source vertex.
     * @param to - Target vertex.
     * @returns Edge weight/data, or `undefined` if absent.
     */
    getEdge(from: V, to: V): E | undefined {
        return this.#adj.get(from)?.get(to);
    }

    /**
     * Removes the edge from `from` to `to` (and its reverse in undirected graphs).
     *
     * Time complexity: O(1).
     *
     * @param from - Source vertex.
     * @param to - Target vertex.
     * @returns `true` if the edge existed and was removed, `false` otherwise.
     */
    removeEdge(from: V, to: V): boolean {
        const fromMap = this.#adj.get(from);
        if (fromMap === undefined || !fromMap.delete(to)) {
            return false;
        }
        if (!this.#directed && from !== to) {
            this.#adj.get(to)?.delete(from);
        }
        this.#edgeCount--;
        this.#version++;
        return true;
    }

    /**
     * Returns the out-degree (number of outgoing edges) of `vertex`,
     * or `0` if `vertex` is not in the graph.
     *
     * Time complexity: O(1).
     *
     * @param vertex - Vertex to inspect.
     * @returns Number of outgoing edges.
     */
    outDegree(vertex: V): number {
        return this.#adj.get(vertex)?.size ?? 0;
    }

    /**
     * Returns the in-degree (number of incoming edges) of `vertex`,
     * or `0` if `vertex` is not in the graph.
     *
     * Time complexity: O(V) for directed graphs, O(1) for undirected graphs.
     *
     * @param vertex - Vertex to inspect.
     * @returns Number of incoming edges.
     */
    inDegree(vertex: V): number {
        if (!this.#adj.has(vertex)) {
            return 0;
        }
        if (!this.#directed) {
            return (this.#adj.get(vertex) as Map<V, E>).size;
        }
        let count = 0;
        for (const neighbors of this.#adj.values()) {
            if (neighbors.has(vertex)) {
                count++;
            }
        }
        return count;
    }

    /**
     * Iterates over `[neighbor, weight]` pairs adjacent to `vertex`.
     * Yields nothing if `vertex` is not in the graph.
     *
     * Time complexity: O(deg(v)).
     *
     * @param vertex - Source vertex.
     * @throws {Error} If the graph is structurally modified during iteration.
     */
    neighbors(vertex: V): IterableIterator<[V, E]> {
        return this.#iterateNeighbors(vertex, this.#version);
    }

    /**
     * Iterates over all vertices in insertion order.
     *
     * Time complexity: O(V).
     *
     * @throws {Error} If the graph is structurally modified during iteration.
     */
    vertices(): IterableIterator<V> {
        return this.#iterateVertices(this.#version);
    }

    /**
     * Iterates over all edges in the graph.
     * For undirected graphs, each undirected edge is yielded once.
     *
     * Time complexity: O(V + E).
     *
     * @throws {Error} If the graph is structurally modified during iteration.
     */
    edges(): IterableIterator<GraphEdge<V, E>> {
        return this.#iterateEdges(this.#version);
    }

    /**
     * Removes all vertices and edges from the graph.
     *
     * Time complexity: O(n) or better, depending on Map.clear().
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        if (this.#adj.size > 0) {
            this.#adj.clear();
            this.#edgeCount = 0;
            this.#version++;
        }
        return this;
    }

    /**
     * Returns a shallow array copy of all vertices in insertion order.
     *
     * Time complexity: O(V).
     *
     * @returns Array of vertices.
     */
    toArray(): V[] {
        return Array.from(this.#adj.keys());
    }

    /**
     * Iterates over all vertices in insertion order.
     *
     * Time complexity: O(V).
     *
     * @throws {Error} If the graph is structurally modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<V> {
        return this.vertices();
    }

    *#iterateNeighbors(
        vertex: V,
        expectedVersion: number
    ): IterableIterator<[V, E]> {
        if (this.#version !== expectedVersion) {
            throw new Error("Graph was modified during iteration");
        }
        const map = this.#adj.get(vertex);
        if (map === undefined) {
            return;
        }
        for (const entry of map.entries()) {
            yield entry;
            if (this.#version !== expectedVersion) {
                throw new Error("Graph was modified during iteration");
            }
        }
    }

    *#iterateVertices(expectedVersion: number): IterableIterator<V> {
        if (this.#version !== expectedVersion) {
            throw new Error("Graph was modified during iteration");
        }
        for (const vertex of this.#adj.keys()) {
            yield vertex;
            if (this.#version !== expectedVersion) {
                throw new Error("Graph was modified during iteration");
            }
        }
    }

    *#iterateEdges(expectedVersion: number): IterableIterator<GraphEdge<V, E>> {
        if (this.#version !== expectedVersion) {
            throw new Error("Graph was modified during iteration");
        }
        const seen = this.#directed ? undefined : new Set<V>();
        for (const [from, map] of this.#adj.entries()) {
            for (const [to, weight] of map.entries()) {
                if (seen !== undefined && seen.has(to)) {
                    continue;
                }
                yield { from, to, weight };
                if (this.#version !== expectedVersion) {
                    throw new Error("Graph was modified during iteration");
                }
            }
            seen?.add(from);
        }
    }
}

function* bfsIterate<V, E>(
    graph: Graph<V, E>,
    start: V,
    expectedVersion: number
): IterableIterator<V> {
    if (getGraphVersion(graph) !== expectedVersion) {
        throw new Error("Graph was modified during traversal");
    }
    if (!graph.hasVertex(start)) {
        return;
    }
    const visited = new Set<V>([start]);
    const queue = new Queue<V>();
    queue.enqueue(start);
    const adjacency = getAdjacency(graph);

    while (!queue.isEmpty) {
        const current = queue.dequeue() as V;
        yield current;
        if (getGraphVersion(graph) !== expectedVersion) {
            throw new Error("Graph was modified during traversal");
        }
        for (const [neighbor] of neighborEntries(graph, adjacency, current)) {
            if (!visited.has(neighbor)) {
                visited.add(neighbor);
                queue.enqueue(neighbor);
            }
        }
    }
}

/**
 * Breadth-first search starting from `start`, yielding reachable vertices in
 * level-by-level order. Backed by {@link Queue} as a lazy generator for early
 * exit and unweighted shortest-hop discovery.
 *
 * Time complexity: O(V + E).
 *
 * @typeParam V - Vertex type.
 * @typeParam E - Edge weight type.
 * @param graph - Graph to traverse.
 * @param start - Starting vertex (yields nothing if absent).
 * @returns Iterator yielding visited vertices in BFS order.
 * @throws {TypeError} If `graph` is not a `Graph` instance.
 * @throws {Error} If `graph` is structurally modified during traversal.
 *
 * @example
 * ```ts
 * import { Graph, bfs } from "stellar-ds/graph";
 *
 * const g = Graph.directed<string>()
 *     .addEdge("a", "b")
 *     .addEdge("a", "c")
 *     .addEdge("b", "d");
 * [...bfs(g, "a")]; // ["a", "b", "c", "d"]
 * ```
 */
export function bfs<V, E>(graph: Graph<V, E>, start: V): IterableIterator<V> {
    assertGraph(graph, "bfs");
    return bfsIterate(graph, start, getGraphVersion(graph));
}

function* dfsIterate<V, E>(
    graph: Graph<V, E>,
    start: V,
    expectedVersion: number
): IterableIterator<V> {
    if (getGraphVersion(graph) !== expectedVersion) {
        throw new Error("Graph was modified during traversal");
    }
    if (!graph.hasVertex(start)) {
        return;
    }
    const visited = new Set<V>([start]);
    const stack = [graph.neighbors(start)];
    yield start;
    while (stack.length > 0) {
        if (getGraphVersion(graph) !== expectedVersion) {
            throw new Error("Graph was modified during traversal");
        }
        const next = (stack.at(-1) as IterableIterator<[V, E]>).next();
        if (next.done) {
            stack.pop();
            continue;
        }
        const [neighbor] = next.value;
        if (visited.has(neighbor)) {
            continue;
        }
        visited.add(neighbor);
        stack.push(graph.neighbors(neighbor));
        yield neighbor;
    }
}

/**
 * Iterative depth-first search starting from `start` using an explicit
 * stack of neighbor iterators so each vertex occupies at most one frame.
 *
 * Time complexity: O(V + E).
 *
 * @typeParam V - Vertex type.
 * @typeParam E - Edge weight type.
 * @param graph - Graph to traverse.
 * @param start - Starting vertex (yields nothing if absent).
 * @returns Iterator yielding visited vertices in DFS order.
 * @throws {TypeError} If `graph` is not a `Graph` instance.
 * @throws {Error} If `graph` is structurally modified during traversal.
 *
 * @example
 * ```ts
 * import { Graph, dfs } from "stellar-ds/graph";
 *
 * const g = Graph.directed<string>()
 *     .addEdge("a", "b")
 *     .addEdge("a", "c")
 *     .addEdge("b", "d");
 * [...dfs(g, "a")]; // ["a", "b", "d", "c"]
 * ```
 */
export function dfs<V, E>(graph: Graph<V, E>, start: V): IterableIterator<V> {
    assertGraph(graph, "dfs");
    return dfsIterate(graph, start, getGraphVersion(graph));
}

function countInDegrees<V, E>(
    graph: Graph<V, E>,
    adjacency: ReadonlyMap<V, ReadonlyMap<V, E>> | undefined
): Map<V, number> {
    const inDegrees = new Map<V, number>();
    for (const vertex of adjacency?.keys() ?? graph.vertices()) {
        inDegrees.set(vertex, 0);
    }
    for (const vertex of inDegrees.keys()) {
        for (const [neighbor] of neighborEntries(graph, adjacency, vertex)) {
            inDegrees.set(neighbor, (inDegrees.get(neighbor) as number) + 1);
        }
    }
    return inDegrees;
}

/**
 * Computes a topological ordering of a directed acyclic graph (DAG) using
 * Kahn's algorithm, or returns `undefined` if a cycle is detected.
 *
 * Time complexity: O(V + E).
 *
 * @typeParam V - Vertex type.
 * @typeParam E - Edge weight type.
 * @param graph - Directed graph to sort.
 * @returns Vertices in topological order, or `undefined` if cyclic.
 * @throws {TypeError} If `graph` is not a `Graph` instance.
 * @throws {RangeError} If `graph` is undirected.
 *
 * @example
 * ```ts
 * import { Graph, topologicalSort } from "stellar-ds/graph";
 *
 * const dag = Graph.directed<string>()
 *     .addEdge("parse", "typecheck")
 *     .addEdge("typecheck", "bundle");
 * topologicalSort(dag); // ["parse", "typecheck", "bundle"]
 * ```
 */
export function topologicalSort<V, E>(graph: Graph<V, E>): V[] | undefined {
    assertGraph(graph, "topologicalSort");
    if (!graph.isDirected) {
        throw new RangeError(
            "topologicalSort() requires a directed Graph, received an undirected Graph"
        );
    }

    const adjacency = getAdjacency(graph);
    const inDegrees = countInDegrees(graph, adjacency);

    const ready = new Queue<V>();
    for (const [vertex, deg] of inDegrees.entries()) {
        if (deg === 0) {
            ready.enqueue(vertex);
        }
    }

    const order: V[] = [];
    while (!ready.isEmpty) {
        const current = ready.dequeue() as V;
        order.push(current);
        for (const [neighbor] of neighborEntries(graph, adjacency, current)) {
            const nextDeg = (inDegrees.get(neighbor) as number) - 1;
            inDegrees.set(neighbor, nextDeg);
            if (nextDeg === 0) {
                ready.enqueue(neighbor);
            }
        }
    }

    return order.length === graph.size ? order : undefined;
}

/**
 * Groups a directed acyclic graph into layers that can run in parallel: each
 * vertex depends only on vertices in earlier layers. Flattened, the layers
 * equal {@link topologicalSort}.
 *
 * Time complexity: O(V + E).
 *
 * @typeParam V - Vertex type.
 * @typeParam E - Edge weight type.
 * @param graph - Directed graph.
 * @returns Layers in dependency order, or `undefined` if cyclic.
 * @throws {TypeError} If `graph` is not a `Graph` instance.
 * @throws {RangeError} If `graph` is undirected.
 *
 * @example
 * ```ts
 * import { Graph, topologicalLayers } from "stellar-ds/graph";
 *
 * const build = Graph.directed<string>()
 *     .addEdge("parse", "lint")
 *     .addEdge("parse", "typecheck")
 *     .addEdge("lint", "bundle");
 * topologicalLayers(build); // [["parse"], ["lint", "typecheck"], ["bundle"]]
 * ```
 */
export function topologicalLayers<V, E>(graph: Graph<V, E>): V[][] | undefined {
    assertGraph(graph, "topologicalLayers");
    if (!graph.isDirected) {
        throw new RangeError(
            "topologicalLayers() requires a directed Graph, received an undirected Graph"
        );
    }
    const adjacency = getAdjacency(graph);
    const inDegrees = countInDegrees(graph, adjacency);
    let layer: V[] = [];
    for (const [vertex, degree] of inDegrees) {
        if (degree === 0) {
            layer.push(vertex);
        }
    }

    const layers: V[][] = [];
    let placed = 0;
    while (layer.length > 0) {
        layers.push(layer);
        placed += layer.length;
        const next: V[] = [];
        for (const current of layer) {
            for (const [neighbor] of neighborEntries(
                graph,
                adjacency,
                current
            )) {
                const degree = (inDegrees.get(neighbor) as number) - 1;
                inDegrees.set(neighbor, degree);
                if (degree === 0) {
                    next.push(neighbor);
                }
            }
        }
        layer = next;
    }
    return placed === graph.size ? layers : undefined;
}

/**
 * Returns the vertices of one cycle in edge order, for error messages such as
 * "a -> b -> c -> a". It is the first cycle found, not necessarily the
 * shortest.
 *
 * Time complexity: O(V + E). Auxiliary space: O(V).
 *
 * @typeParam V - Vertex type.
 * @typeParam E - Edge weight type.
 * @param graph - Graph of either orientation.
 * @returns Each vertex of the cycle once, or `undefined` if acyclic. A
 * self-loop returns one vertex.
 * @throws {TypeError} If `graph` is not a `Graph` instance.
 *
 * @example
 * ```ts
 * import { Graph, findCycle } from "stellar-ds/graph";
 *
 * const imports = Graph.directed<string>()
 *     .addEdge("app", "db")
 *     .addEdge("db", "log")
 *     .addEdge("log", "app");
 * findCycle(imports); // ["app", "db", "log"]
 * ```
 */
export function findCycle<V, E>(graph: Graph<V, E>): V[] | undefined {
    assertGraph(graph, "findCycle");
    const directed = graph.isDirected;
    const done = new Set<V>();
    const path: V[] = [];
    // Position of each vertex on the current path.
    const depths = new Map<V, number>();
    const frames: IterableIterator<[V, E]>[] = [];
    const enter = (vertex: V): void => {
        depths.set(vertex, path.length);
        path.push(vertex);
        frames.push(graph.neighbors(vertex));
    };

    for (const root of graph) {
        if (done.has(root)) {
            continue;
        }
        enter(root);
        while (frames.length > 0) {
            const next = (frames.at(-1) as IterableIterator<[V, E]>).next();
            if (next.done) {
                const vertex = path.pop() as V;
                depths.delete(vertex);
                done.add(vertex);
                frames.pop();
                continue;
            }
            const [neighbor] = next.value;
            const depth = depths.get(neighbor);
            if (depth === undefined) {
                if (!done.has(neighbor)) {
                    enter(neighbor);
                }
            } else if (directed || depth !== path.length - 2) {
                // An undirected edge back to the parent is the edge just used.
                return path.slice(depth);
            }
        }
    }
    return undefined;
}

/**
 * Groups undirected vertices in breadth-first order.
 * Time complexity: O(V + E). Auxiliary space: O(V).
 *
 * @param graph - Undirected graph, including any isolated vertices.
 * @returns Components in first vertex insertion order.
 * @throws {TypeError} For a non-graph argument.
 * @throws {RangeError} For a directed graph.
 * @example
 * ```ts
 * import { Graph, connectedComponents } from "stellar-ds/graph";
 * connectedComponents(Graph.undirected<number>().addEdge(1,2).addVertex(3)); // [[1,2],[3]]
 * ```
 */
export function connectedComponents<V, E>(graph: Graph<V, E>): V[][] {
    assertGraph(graph, "connectedComponents");
    if (graph.isDirected) {
        throw new RangeError(
            "connectedComponents() requires an undirected Graph, received a directed Graph"
        );
    }
    const seen = new Set<V>();
    const groups: V[][] = [];
    for (const vertex of graph) {
        if (seen.has(vertex)) {
            continue;
        }
        const group = Array.from(bfs(graph, vertex));
        for (const item of group) {
            seen.add(item);
        }
        groups.push(group);
    }
    return groups;
}

/**
 * Finds mutually reachable groups by iterative Kosaraju traversal.
 * Time complexity: O(V + E). Auxiliary space: O(V + E).
 *
 * @param graph - Directed graph.
 * @returns Strong components in topological order of their condensation.
 * @throws {TypeError} For a non-graph argument.
 * @throws {RangeError} For an undirected graph.
 * @example
 * ```ts
 * import { Graph, stronglyConnectedComponents } from "stellar-ds/graph";
 * stronglyConnectedComponents(Graph.directed<number>().addEdge(1,2).addEdge(2,1)); // [[1,2]]
 * ```
 */
export function stronglyConnectedComponents<V, E>(graph: Graph<V, E>): V[][] {
    assertGraph(graph, "stronglyConnectedComponents");
    if (!graph.isDirected) {
        throw new RangeError(
            "stronglyConnectedComponents() requires a directed Graph, received an undirected Graph"
        );
    }
    const reverse = new Map<V, V[]>();
    for (const vertex of graph) {
        reverse.set(vertex, []);
    }
    const finish: V[] = [];
    const seen = new Set<V>();
    for (const root of graph) {
        if (seen.has(root)) {
            continue;
        }
        seen.add(root);
        const frames = [{ vertex: root, edges: graph.neighbors(root) }];
        while (frames.length) {
            const frame = frames.at(-1) as (typeof frames)[number];
            const next = frame.edges.next();
            if (next.done) {
                finish.push(frame.vertex);
                frames.pop();
                continue;
            }
            const [to] = next.value;
            (reverse.get(to) as V[]).push(frame.vertex);
            if (!seen.has(to)) {
                seen.add(to);
                frames.push({ vertex: to, edges: graph.neighbors(to) });
            }
        }
    }
    seen.clear();
    const groups: V[][] = [];
    for (const vertex of finish.reverse()) {
        if (seen.has(vertex)) {
            continue;
        }
        const group = [vertex];
        seen.add(vertex);
        for (const current of group) {
            for (const from of reverse.get(current) as V[]) {
                if (seen.has(from)) {
                    continue;
                }
                seen.add(from);
                group.push(from);
            }
        }
        groups.push(group);
    }
    return groups;
}

/**
 * Checks for cycles, including self-loops.
 * Time complexity: O(V + E) directed, O(V + E α(V)) amortized undirected. Auxiliary space: O(V).
 *
 * @param graph - Graph of either orientation.
 * @returns Whether any component contains a cycle.
 * @throws {TypeError} For a non-graph argument.
 * @example
 * ```ts
 * import { Graph, hasCycle } from "stellar-ds/graph";
 * hasCycle(Graph.directed<number>().addEdge(1,1)); // true
 * ```
 */
export function hasCycle<V, E>(graph: Graph<V, E>): boolean {
    assertGraph(graph, "hasCycle");
    if (graph.isDirected) {
        return topologicalSort(graph) === undefined;
    }
    const components = new DisjointSet<V>();
    for (const { from, to } of graph.edges()) {
        if (!components.union(from, to)) {
            return true;
        }
    }
    return false;
}

/**
 * Finds a minimum spanning tree by Kruskal's algorithm. Negative weights are
 * allowed.
 * Time complexity: O(V + E log(E + 1)). Auxiliary space: O(V + E).
 *
 * @param graph - Undirected graph with finite numeric weights.
 * @returns Selected edges in ascending weight order, or undefined if disconnected.
 * Empty and singleton graphs return an empty array.
 * @throws {TypeError} For a non-graph or non-numeric weight.
 * @throws {RangeError} For directed graphs or nonfinite weights.
 * @example
 * ```ts
 * import { Graph, minimumSpanningTree } from "stellar-ds/graph";
 * const g = Graph.undirected<number>().addEdge(1,2,3).addEdge(2,3,1);
 * minimumSpanningTree(g)?.map(edge => edge.weight); // [1,3]
 * ```
 */
export function minimumSpanningTree<V>(
    graph: Graph<V, number>
): GraphEdge<V, number>[] | undefined {
    assertGraph(graph, "minimumSpanningTree");
    if (graph.isDirected) {
        throw new RangeError(
            "minimumSpanningTree() requires an undirected Graph, received a directed Graph"
        );
    }
    const edges = [...graph.edges()];
    for (const edge of edges) {
        assertFiniteNumber(edge.weight, "minimumSpanningTree() weight");
    }
    edges.sort((a, b) => a.weight - b.weight);
    const sets = new DisjointSet<V>();
    const tree: GraphEdge<V, number>[] = [];
    for (const edge of edges) {
        if (sets.union(edge.from, edge.to)) {
            tree.push(edge);
        }
    }
    return tree.length + 1 >= graph.size ? tree : undefined;
}

/**
 * Searches for a shortest path using A*, stopping as soon as the goal is
 * reached. Each estimate is computed once. The goal's is checked before the
 * search, so an invalid one throws even if the goal is unreachable. The others
 * are computed when their vertex is first reached, and only traversed weights
 * are validated.
 *
 * The result is a shortest path when the heuristic is admissible: no estimate
 * exceeds the real remaining cost. An overestimate can return a longer path
 * instead of throwing. A vertex reached again by a cheaper path is reopened.
 *
 * Floating-point rounding can change which path wins when costs are close.
 * For exact comparisons, keep weights, estimates and sums within safe integers.
 *
 * Time complexity: O((V + E) log V) time and O(V) auxiliary space for
 * consistent, constant-cost estimates (h(u) never exceeds weight + h(v)). An
 * inconsistent heuristic can take exponential time in the worst case, and
 * auxiliary space can reach O(V^2) because each arrival keeps its path records.
 *
 * @param graph - Graph with finite nonnegative numeric weights.
 * @param start - Source vertex.
 * @param goal - Destination vertex.
 * @param heuristic - Pure, finite nonnegative estimate, zero at the goal.
 * @returns Distance and inclusive path, or undefined for absent or unreachable endpoints.
 * @throws {TypeError} For invalid graph, callback or numeric types.
 * @throws {RangeError} For an invalid traversed weight or computed estimate, or an overflowing priority.
 * @throws {Error} If the heuristic structurally modifies the graph.
 * @example
 * ```ts
 * import { Graph, aStar } from "stellar-ds/graph";
 * const g = Graph.directed<number>().addEdge(0,1).addEdge(1,2);
 * aStar(g,0,2,(v,goal)=>Math.abs(goal-v))?.path; // [0,1,2]
 * ```
 */
export function aStar<V>(
    graph: Graph<V, number>,
    start: V,
    goal: V,
    heuristic: (vertex: V, goal: V) => number
): { distance: number; path: V[] } | undefined {
    assertGraph(graph, "aStar");
    if (typeof heuristic !== "function") {
        throw new TypeError(
            `aStar() expects a heuristic function, received ${typeof heuristic}`
        );
    }
    if (!graph.hasVertex(start) || !graph.hasVertex(goal)) {
        return undefined;
    }
    const adjacency = getAdjacency(graph);
    const estimates = new Map<V, number>();
    const estimateOf = (vertex: V): number => {
        const cached = estimates.get(vertex);
        if (cached !== undefined) {
            return cached;
        }
        const version = getGraphVersion(graph);
        const estimate = heuristic(vertex, goal);
        if (getGraphVersion(graph) !== version) {
            throw new Error("Graph was modified during iteration");
        }
        assertFiniteNumber(estimate, "aStar() estimate");
        if (estimate < 0) {
            throw new RangeError(
                `aStar() requires nonnegative estimates, received ${estimate}`
            );
        }
        estimates.set(vertex, estimate);
        return estimate;
    };
    const goalEstimate = estimateOf(goal);
    if (goalEstimate !== 0) {
        throw new RangeError(
            `aStar() requires zero estimate at goal, received ${goalEstimate}`
        );
    }
    const startEstimate = estimateOf(start);
    const startStep: PathStep<V> = {
        vertex: start,
        distance: 0,
        parent: undefined,
    };
    const steps = new Map<V, PathStep<V>>([[start, startStep]]);
    const queue = IndexedBinaryHeap.min<V, number>([[start, startEstimate]]);
    while (!queue.isEmpty) {
        const [popped] = queue.pop() as [V, number];
        // The step keeps the caller's start value: the queue stores -0 as +0.
        const step = steps.get(popped) as PathStep<V>;
        const current = step.vertex;
        if (current === goal || Object.is(current, goal)) {
            return { distance: step.distance, path: tracePath(step) };
        }
        for (const [neighbor, weight] of neighborEntries(
            graph,
            adjacency,
            current
        )) {
            assertFiniteNumber(weight, "aStar() weight");
            if (weight < 0) {
                throw new RangeError(
                    `aStar() requires nonnegative weights, received ${weight}`
                );
            }
            const distance = step.distance + weight;
            const best = steps.get(neighbor);
            if (best !== undefined && best.distance <= distance) {
                continue;
            }
            const priority = distance + estimateOf(neighbor);
            assertFiniteNumber(priority, "aStar() priority");
            steps.set(neighbor, {
                vertex: neighbor,
                distance,
                parent: step,
            });
            // Queues the vertex again if it was already expanded.
            queue.set(neighbor, priority);
        }
    }
    return undefined;
}

/** The vertices from the first step to `last`. */
function tracePath<V>(last: PathStep<V>): V[] {
    const path: V[] = [];
    let step: PathStep<V> | undefined = last;
    while (step !== undefined) {
        path.push(step.vertex);
        step = step.parent;
    }
    return path.reverse();
}

/**
 * Computes single-source shortest paths from `start` using Dijkstra's
 * algorithm backed by {@link IndexedBinaryHeap}. All traversed weights must be
 * finite non-negative numbers.
 *
 * Time complexity: O((V + E) log V). Auxiliary space: O(V).
 * Distances use JavaScript numbers. An overflowing shortest distance is
 * `Infinity`; an unreachable vertex has no entry.
 *
 * @typeParam V - Vertex type.
 * @typeParam E - Edge weight type.
 * @param graph - Graph to search.
 * @param start - Source vertex.
 * @param getWeight - Numeric weight extractor (optional for `Graph<V, number>`, required for custom edge types).
 * @returns Map of reachable vertices to their shortest distance and predecessor.
 * @throws {TypeError} If `graph` is not a `Graph` instance, `getWeight` is defined and not a function, or an edge weight is not a number.
 * @throws {RangeError} If any traversed edge weight is negative or non-finite.
 *
 * @example
 * ```ts
 * import { Graph, dijkstra } from "stellar-ds/graph";
 *
 * const g = Graph.directed<string, { ms: number }>()
 *     .addEdge("edge", "api", { ms: 12 })
 *     .addEdge("api", "db", { ms: 8 })
 *     .addEdge("edge", "db", { ms: 35 });
 * dijkstra(g, "edge", (w) => w.ms).get("db"); // { distance: 20, previous: "api" }
 * ```
 */
export function dijkstra<V>(
    graph: Graph<V, number>,
    start: V,
    getWeight?: (edgeWeight: number) => number
): Map<V, ShortestPathEntry<V>>;
export function dijkstra<V, E>(
    graph: Graph<V, E>,
    start: V,
    getWeight: (edgeWeight: E) => number
): Map<V, ShortestPathEntry<V>>;
export function dijkstra<V, E>(
    graph: Graph<V, E>,
    start: V,
    getWeight?: (edgeWeight: E) => number
): Map<V, ShortestPathEntry<V>> {
    assertGraph(graph, "dijkstra");
    if (getWeight !== undefined && typeof getWeight !== "function") {
        throw new TypeError(
            `dijkstra() getWeight must be a function, received ${typeof getWeight}`
        );
    }

    return search(graph, start, getWeight, "dijkstra");
}

/**
 * Finds the shortest path between two vertices with Dijkstra's algorithm,
 * stopping as soon as the goal is reached. Weights follow the same rules as
 * {@link dijkstra}, and only traversed edges are validated.
 *
 * Time complexity: O((V + E) log V). Auxiliary space: O(V).
 *
 * @typeParam V - Vertex type.
 * @typeParam E - Edge weight type.
 * @param graph - Graph to search.
 * @param start - Source vertex.
 * @param goal - Destination vertex.
 * @param getWeight - Numeric weight extractor, required for custom edge types.
 * @returns Distance and inclusive path, or `undefined` for absent or unreachable endpoints.
 * @throws {TypeError} For an invalid graph, callback or weight type.
 * @throws {RangeError} If a traversed weight is negative or non-finite.
 *
 * @example
 * ```ts
 * import { Graph, shortestPath } from "stellar-ds/graph";
 *
 * const roads = Graph.directed<string>()
 *     .addEdge("a", "b", 2)
 *     .addEdge("b", "c", 2)
 *     .addEdge("a", "c", 9);
 * shortestPath(roads, "a", "c"); // { distance: 4, path: ["a", "b", "c"] }
 * ```
 */
export function shortestPath<V>(
    graph: Graph<V, number>,
    start: V,
    goal: V,
    getWeight?: (edgeWeight: number) => number
): { distance: number; path: V[] } | undefined;
export function shortestPath<V, E>(
    graph: Graph<V, E>,
    start: V,
    goal: V,
    getWeight: (edgeWeight: E) => number
): { distance: number; path: V[] } | undefined;
export function shortestPath<V, E>(
    graph: Graph<V, E>,
    start: V,
    goal: V,
    getWeight?: (edgeWeight: E) => number
): { distance: number; path: V[] } | undefined {
    assertGraph(graph, "shortestPath");
    if (getWeight !== undefined && typeof getWeight !== "function") {
        throw new TypeError(
            `shortestPath() getWeight must be a function, received ${typeof getWeight}`
        );
    }
    if (!graph.hasVertex(goal)) {
        return undefined;
    }
    const found = search(graph, start, getWeight, "shortestPath", {
        vertex: goal,
    });
    let entry = found.get(goal);
    if (!entry) {
        return undefined;
    }
    const distance = entry.distance;
    const path = [goal];
    // `undefined` can be a vertex, so stop at the start, not at a missing link.
    const isStart = (vertex: V): boolean =>
        vertex === start || Object.is(vertex, start);
    let cursor = goal;
    while (!isStart(cursor)) {
        cursor = entry.previous as V;
        path.push(cursor);
        entry = found.get(cursor) as ShortestPathEntry<V>;
    }
    return { distance, path: path.reverse() };
}

/** Dijkstra from `start`, optionally stopping once `goal` is settled. */
function search<V, E>(
    graph: Graph<V, E>,
    start: V,
    getWeight: ((edgeWeight: E) => number) | undefined,
    name: string,
    goal?: { readonly vertex: V }
): Map<V, ShortestPathEntry<V>> {
    const result = new Map<V, ShortestPathEntry<V>>();
    if (!graph.hasVertex(start)) {
        return result;
    }

    const adjacency = getAdjacency(graph);
    const version = getGraphVersion(graph);
    const dist = new Map<V, number>([[start, 0]]);
    const prev = new Map<V, V | undefined>([[start, undefined]]);
    const pq = IndexedBinaryHeap.min<V, number>([[start, 0]]);

    while (!pq.isEmpty) {
        const [popped, currentDist] = pq.pop() as [V, number];
        // The queue stores -0 as +0, so restore the caller's start value.
        const current = popped === start ? start : popped;
        result.set(current, {
            distance: currentDist,
            previous: prev.get(current),
        });
        // Object.is covers a NaN vertex, `===` covers -0.
        if (
            goal !== undefined &&
            (goal.vertex === popped || Object.is(goal.vertex, popped))
        ) {
            break;
        }

        for (const [neighbor, rawWeight] of neighborEntries(
            graph,
            adjacency,
            current
        )) {
            const weight =
                getWeight !== undefined
                    ? getWeight(rawWeight)
                    : (rawWeight as unknown as number);
            if (typeof weight !== "number") {
                throw new TypeError(
                    `${name}() edge weight must be a number, received ${typeof weight}`
                );
            }
            if (!Number.isFinite(weight) || weight < 0) {
                throw new RangeError(
                    `${name}() requires finite non-negative edge weights, received ${String(weight)}`
                );
            }
            // getWeight may change the structure. neighbors() checks this itself.
            if (adjacency && getGraphVersion(graph) !== version) {
                throw new Error("Graph was modified during iteration");
            }
            if (result.has(neighbor)) {
                continue;
            }
            const candidate = currentDist + weight;
            const best = dist.get(neighbor);
            if (best === undefined || candidate < best) {
                dist.set(neighbor, candidate);
                prev.set(neighbor, current);
                pq.set(neighbor, candidate);
            }
        }
    }

    return result;
}
