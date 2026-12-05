import { TrieMap } from "stellar-ds/trie";

interface RouteTarget {
    readonly service: string;
    readonly authRequired: boolean;
}

const router = TrieMap.from<RouteTarget>([
    ["/health", { service: "edge-health", authRequired: false }],
    ["/api/v1", { service: "legacy-monolith", authRequired: true }],
    ["/api/v2/users", { service: "identity-svc", authRequired: true }],
    [
        "/api/v2/users/public",
        { service: "public-profile-svc", authRequired: false },
    ],
    ["/api/v2/orders", { service: "checkout-svc", authRequired: true }],
]);

const incomingPaths = [
    "/api/v2/users/public/42",
    "/api/v2/users/42/settings",
    "/api/v1/billing/invoices",
    "/unknown/path",
];

console.log("Route matches:");
for (const path of incomingPaths) {
    const match = router.longestPrefixOf(path);
    if (match) {
        const [prefix, target] = match;
        console.log(`  ${path} -> ${target.service} (matched "${prefix}")`);
    } else {
        console.log(`  ${path} -> 404 Not Found`);
    }
}

console.log(
    `All /api/v2/ routes: ${[...router.prefixKeys("/api/v2/")].join(", ")}`
);
console.log(`Has /api/v3/ namespace: ${router.hasPrefix("/api/v3/")}`);
