import { IndexedBinaryHeap } from "./indexed-heap.js";
import { Queue } from "./queue.js";
import { Stack } from "./stack.js";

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
 * Walk `previous` backward until `undefined` to reconstruct the path.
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

let getGraphVersion!: <V, E>(graph: Graph<V, E>) => number;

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
 * Supports O(1) amortized vertex/edge insertion and lookup, O(deg(v))
 * neighbor queries, and composes with standalone tree-shakeable algorithms
 * ({@link bfs}, {@link dfs}, {@link topologicalSort}, {@link dijkstra}).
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
        ...args: number extends E ? [weight?: E] : [weight: E]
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
     * Time complexity: O(1).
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

    while (!queue.isEmpty) {
        const current = queue.dequeue() as V;
        yield current;
        if (getGraphVersion(graph) !== expectedVersion) {
            throw new Error("Graph was modified during traversal");
        }
        for (const [neighbor] of graph.neighbors(current)) {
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
    const visited = new Set<V>();
    const stack = new Stack<V>([start]);

    while (!stack.isEmpty) {
        const current = stack.pop() as V;
        if (visited.has(current)) {
            continue;
        }
        visited.add(current);
        yield current;
        if (getGraphVersion(graph) !== expectedVersion) {
            throw new Error("Graph was modified during traversal");
        }

        const neighbors: V[] = [];
        for (const [neighbor] of graph.neighbors(current)) {
            if (!visited.has(neighbor)) {
                neighbors.push(neighbor);
            }
        }
        for (let i = neighbors.length - 1; i >= 0; i--) {
            stack.push(neighbors[i] as V);
        }
    }
}

/**
 * Iterative depth-first search starting from `start` using an explicit
 * {@link Stack} so deep graphs never overflow the call stack.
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

    const inDegrees = new Map<V, number>();
    for (const vertex of graph.vertices()) {
        inDegrees.set(vertex, 0);
    }
    for (const vertex of inDegrees.keys()) {
        for (const [neighbor] of graph.neighbors(vertex)) {
            inDegrees.set(neighbor, (inDegrees.get(neighbor) as number) + 1);
        }
    }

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
        for (const [neighbor] of graph.neighbors(current)) {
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
 * Computes single-source shortest paths from `start` using Dijkstra's
 * algorithm backed by {@link IndexedBinaryHeap}. All traversed weights must be
 * finite non-negative numbers.
 *
 * Time complexity: O((V + E) log V).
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

    const result = new Map<V, ShortestPathEntry<V>>();
    if (!graph.hasVertex(start)) {
        return result;
    }

    const dist = new Map<V, number>([[start, 0]]);
    const prev = new Map<V, V | undefined>([[start, undefined]]);
    const pq = IndexedBinaryHeap.min<V, number>([[start, 0]]);

    while (!pq.isEmpty) {
        const [current, currentDist] = pq.pop() as [V, number];
        result.set(current, {
            distance: currentDist,
            previous: prev.get(current),
        });

        for (const [neighbor, rawWeight] of graph.neighbors(current)) {
            const weight =
                getWeight !== undefined
                    ? getWeight(rawWeight)
                    : (rawWeight as unknown as number);
            if (typeof weight !== "number") {
                throw new TypeError(
                    `dijkstra() edge weight must be a number, received ${typeof weight}`
                );
            }
            if (!Number.isFinite(weight) || weight < 0) {
                throw new RangeError(
                    `dijkstra() requires finite non-negative edge weights, received ${String(weight)}`
                );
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
