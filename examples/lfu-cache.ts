import { LFUCache } from "stellar-ds/lfu-cache";

interface EdgeAsset {
    readonly path: string;
    readonly bytes: number;
}

const edgeCache = new LFUCache<string, EdgeAsset>(3);

function serve(path: string, bytes: number): "HIT" | "MISS" {
    const hit = edgeCache.get(path);
    if (hit) return "HIT";
    edgeCache.set(path, { path, bytes });
    return "MISS";
}

// Warm two hot assets with repeated traffic.
serve("/assets/app.js", 42_000);
serve("/assets/styles.css", 18_500);
serve("/assets/app.js", 42_000);
serve("/assets/app.js", 42_000);
serve("/assets/styles.css", 18_500);

// A crawler sweeps three one-off archive pages.
for (const coldPath of ["/archive/2019", "/archive/2020", "/archive/2021"]) {
    const status = serve(coldPath, 9_200);
    console.log(`GET ${coldPath} -> ${status}`);
}

console.log(`app.js still cached: ${edgeCache.has("/assets/app.js")}`);
console.log(`styles.css still cached: ${edgeCache.has("/assets/styles.css")}`);
console.log(`app.js frequency: ${edgeCache.frequency("/assets/app.js")}`);
console.log(
    `styles.css frequency: ${edgeCache.frequency("/assets/styles.css")}`
);
console.log(`Active cache keys: ${[...edgeCache.keys()].join(", ")}`);
