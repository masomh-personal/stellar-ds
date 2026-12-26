// Minified gzip size of importing each structure. Run with Bun.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const ENTRIES = {
    lru: {
        "stellar-ds": 'export { LRUCache } from "../../../dist/lru-cache.js";',
        "stellar-ds ExpiringLRUCache":
            'export { ExpiringLRUCache } from "../../../dist/expiring-lru-cache.js";',
        "lru-cache": 'export { LRUCache } from "lru-cache";',
        "mnemonist LRUMap": 'module.exports = require("mnemonist/lru-map");',
        "mnemonist LRUCache":
            'module.exports = require("mnemonist/lru-cache");',
        "quick-lru": 'export { default } from "quick-lru";',
        "tiny-lru": 'export { LRU } from "tiny-lru";',
    },
    heap: {
        "stellar-ds": 'export { BinaryHeap } from "../../../dist/heap.js";',
        "heap-js": 'export { Heap } from "heap-js";',
        mnemonist: 'module.exports = require("mnemonist/heap");',
        tinyqueue: 'export { default } from "tinyqueue";',
    },
    queue: {
        "stellar-ds": 'export { Queue } from "../../../dist/queue.js";',
        denque: 'export { default } from "denque";',
        mnemonist: 'module.exports = require("mnemonist/queue");',
    },
    deque: {
        "stellar-ds": 'export { Deque } from "../../../dist/deque.js";',
        denque: 'export { default } from "denque";',
        "mnemonist FixedDeque":
            'module.exports = require("mnemonist/fixed-deque");',
    },
    map: {
        "stellar-ds": 'export { TreeMap } from "../../../dist/tree-map.js";',
        "sorted-btree": 'export { default } from "sorted-btree";',
    },
    spatial: {
        "stellar-ds":
            'export { SpatialIndex } from "../../../dist/spatial-index.js";',
        rbush: 'export { default } from "rbush";',
    },
    // Compared with hand-written code, so there is no other package to size.
    ranked: {
        "stellar-ds":
            'export { RankedMap } from "../../../dist/ranked-map.js";',
    },
    tuple: {
        "stellar-ds": 'export { TupleMap } from "../../../dist/tuple-map.js";',
    },
};

// A fresh directory, so cleanup can only remove what this run created.
const dir = mkdtempSync(fileURLToPath(new URL(".tmp-", import.meta.url)));
const sizes = {};
try {
    for (const [category, libraries] of Object.entries(ENTRIES)) {
        sizes[category] = {};
        for (const [library, source] of Object.entries(libraries)) {
            const entry = join(dir, "entry.js");
            writeFileSync(entry, source);
            const { outputs } = await Bun.build({
                entrypoints: [entry],
                target: "browser",
                minify: true,
            });
            sizes[category][library] = gzipSync(
                await outputs[0].arrayBuffer(),
                { level: 9 }
            ).length;
        }
    }
} finally {
    rmSync(dir, { recursive: true, force: true });
}
mkdirSync(new URL("results/", import.meta.url), { recursive: true });
writeFileSync(
    new URL("results/bundle.json", import.meta.url),
    `${JSON.stringify(sizes, null, 2)}\n`
);
console.log(sizes);
