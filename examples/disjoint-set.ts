import { DisjointSet } from "stellar-ds/disjoint-set";

const identities = new DisjointSet<string>();

// Pairs of identifiers observed together in authentication or checkout events.
const observedLinks: ReadonlyArray<readonly [string, string]> = [
    ["email:ada@example.com", "device:ios-9f1"],
    ["phone:+15550101", "device:ios-9f1"],
    ["email:ada.work@corp.com", "phone:+15550101"],
    ["email:lin@example.com", "device:web-4c2"],
    ["email:ada@example.com", "email:ada.work@corp.com"], // already connected
];

for (const [a, b] of observedLinks) {
    const merged = identities.union(a, b);
    console.log(`link(${a}, ${b}) -> ${merged ? "merged" : "already linked"}`);
}

console.log(
    `Same customer (personal & work email): ${identities.connected("email:ada@example.com", "email:ada.work@corp.com")}`
);
console.log(
    `Same customer (ada & lin): ${identities.connected("email:ada@example.com", "email:lin@example.com")}`
);
console.log(
    `Ada cluster size: ${identities.componentSize("email:ada@example.com")}`
);
console.log(`Distinct customer clusters: ${identities.componentCount}`);
for (const [index, members] of identities.components().entries()) {
    console.log(`Cluster ${index + 1}: ${members.join(", ")}`);
}
