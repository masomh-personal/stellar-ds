import { Graph, bfs, dfs, dijkstra, topologicalSort } from "stellar-ds/graph";

interface ServiceLink {
    readonly latencyMs: number;
    readonly protocol: "grpc" | "http";
}

// Edge direction: upstream caller -> downstream dependency.
const mesh = Graph.directed<string, ServiceLink>()
    .addEdge("gateway", "auth", { latencyMs: 4, protocol: "grpc" })
    .addEdge("gateway", "orders", { latencyMs: 6, protocol: "grpc" })
    .addEdge("auth", "users-db", { latencyMs: 12, protocol: "grpc" })
    .addEdge("orders", "inventory", { latencyMs: 5, protocol: "grpc" })
    .addEdge("orders", "ledger-db", { latencyMs: 28, protocol: "http" })
    .addEdge("inventory", "ledger-db", { latencyMs: 7, protocol: "grpc" });

// Edges point to dependencies, so deploy in reverse topological order.
const deployment = topologicalSort(mesh)?.reverse();

// 2. Downstream blast radius from "orders" in level-by-level and depth-first order.
const bfsReach = [...bfs(mesh, "orders")];
const dfsReach = [...dfs(mesh, "orders")];

// 3. Lowest-latency path from "gateway" to "ledger-db" using custom edge weights.
const paths = dijkstra(mesh, "gateway", (link) => link.latencyMs);
const target = paths.get("ledger-db");

const route: string[] = [];
if (target) {
    let cursor = "ledger-db";
    while (cursor !== "gateway") {
        route.push(cursor);
        cursor = paths.get(cursor)!.previous!;
    }
    route.push("gateway");
    route.reverse();
}

console.log(
    `Deployment order: ${deployment?.join(" -> ") ?? "cycle detected"}`
);
console.log(`BFS from orders: ${bfsReach.join(", ")}`);
console.log(`DFS from orders: ${dfsReach.join(", ")}`);
console.log(
    `Fastest path to ledger-db: ${route.join(" -> ")} (${target?.distance}ms)`
);
