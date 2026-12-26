import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

// Per-file gzipped byte budgets (unminified tsc ESM emit).
const BUDGETS = [
    { file: "dist/compare.js", maxGzipBytes: 1024 },
    { file: "dist/stack.js", maxGzipBytes: 2048 },
    { file: "dist/deque.js", maxGzipBytes: 3072 },
    { file: "dist/queue.js", maxGzipBytes: 2048 },
    { file: "dist/linked-list.js", maxGzipBytes: 3072 },
    { file: "dist/heap.js", maxGzipBytes: 3072 },
    { file: "dist/lru-cache.js", maxGzipBytes: 3072 },
    { file: "dist/expiring-lru-cache.js", maxGzipBytes: 5120 },
    { file: "dist/disjoint-set.js", maxGzipBytes: 3072 },
    { file: "dist/ring-buffer.js", maxGzipBytes: 3072 },
    { file: "dist/bit-set.js", maxGzipBytes: 3584 },
    { file: "dist/trie.js", maxGzipBytes: 3584 },
    { file: "dist/indexed-heap.js", maxGzipBytes: 3584 },
    { file: "dist/graph.js", maxGzipBytes: 8192 },
    { file: "dist/tree-map.js", maxGzipBytes: 4608 },
    { file: "dist/tree-set.js", maxGzipBytes: 2560 },
    { file: "dist/bloom-filter.js", maxGzipBytes: 3072 },
    { file: "dist/fenwick-tree.js", maxGzipBytes: 3072 },
    { file: "dist/segment-tree.js", maxGzipBytes: 3072 },
    { file: "dist/lfu-cache.js", maxGzipBytes: 3584 },
    { file: "dist/bi-map.js", maxGzipBytes: 2048 },
    { file: "dist/multi-map.js", maxGzipBytes: 2048 },
    { file: "dist/multi-set.js", maxGzipBytes: 2048 },
    { file: "dist/ordered-multi-map.js", maxGzipBytes: 2048 },
    { file: "dist/interval-tree.js", maxGzipBytes: 3072 },
    { file: "dist/interval-multi-map.js", maxGzipBytes: 3072 },
    { file: "dist/internal/interval-index.js", maxGzipBytes: 3072 },
    { file: "dist/internal/slot-order.js", maxGzipBytes: 1024 },
    { file: "dist/sorted-array.js", maxGzipBytes: 2048 },
    { file: "dist/skip-list.js", maxGzipBytes: 3072 },
    { file: "dist/radix-tree.js", maxGzipBytes: 3072 },
    { file: "dist/count-min-sketch.js", maxGzipBytes: 2048 },
    { file: "dist/priority-queue.js", maxGzipBytes: 2048 },
    { file: "dist/trie-set.js", maxGzipBytes: 2048 },
    { file: "dist/singly-linked-list.js", maxGzipBytes: 2048 },
    { file: "dist/tuple-map.js", maxGzipBytes: 3072 },
    { file: "dist/ranked-map.js", maxGzipBytes: 4608 },
    { file: "dist/spatial-index.js", maxGzipBytes: 5632 },
    { file: "dist/index.js", maxGzipBytes: 1024 },
];

let failed = false;

console.log("Entry module sizes (imports excluded) (unminified ESM):");
for (const { file, maxGzipBytes } of BUDGETS) {
    const content = readFileSync(resolve(file));
    const rawBytes = content.byteLength;
    const gzipBytes = gzipSync(content, { level: 9 }).byteLength;
    const ok = gzipBytes <= maxGzipBytes;
    const status = ok ? "OK" : "OVER";

    console.log(
        `  [${status}] ${file.padEnd(22)} raw: ${String(rawBytes).padStart(5)} B | gzip: ${String(gzipBytes).padStart(4)} B / ${maxGzipBytes} B`
    );

    if (!ok) {
        failed = true;
    }
}

if (failed) {
    console.error(
        "One or more entry files exceeded their gzipped size budget."
    );
    process.exit(1);
}
