import { performance } from "node:perf_hooks";
import { BitSet } from "../dist/bit-set.js";
import { BloomFilter } from "../dist/bloom-filter.js";
import { DisjointSet } from "../dist/disjoint-set.js";
import { FenwickTree } from "../dist/fenwick-tree.js";
import {
    Graph,
    dijkstra,
    topologicalSort,
    aStar,
    connectedComponents,
    stronglyConnectedComponents,
    minimumSpanningTree,
    hasCycle,
} from "../dist/graph.js";
import { IndexedBinaryHeap } from "../dist/indexed-heap.js";
import { LFUCache } from "../dist/lfu-cache.js";
import { LRUCache } from "../dist/lru-cache.js";
import { RingBuffer } from "../dist/ring-buffer.js";
import { SegmentTree } from "../dist/segment-tree.js";
import { TreeMap } from "../dist/tree-map.js";
import { TrieMap } from "../dist/trie.js";
import {
    BiMap,
    MultiMap,
    MultiSet,
    OrderedMultiMap,
    IntervalTree,
    SortedArray,
    SkipList,
    RadixTree,
    CountMinSketch,
} from "../dist/index.js";

const RUNS = 5;

function measure(name, ops, fn, setup = false) {
    // Warmup
    const prepare = setup ? fn : () => fn;
    prepare()();
    let best = Number.POSITIVE_INFINITY;
    for (let i = 0; i < RUNS; i++) {
        const run = prepare();
        const start = performance.now();
        run();
        const elapsed = performance.now() - start;
        if (elapsed < best) {
            best = elapsed;
        }
    }
    const opsPerSec = Math.round(ops / (best / 1000));
    console.log(
        `  ${name.padEnd(36)} ${best.toFixed(2).padStart(8)} ms  (${opsPerSec.toLocaleString()} ops/s)`
    );
}

// 1. LRUCache & LFUCache (100k mixed set/get with 1,000 capacity)
console.log("\nCache Benchmarks (100,000 mixed set/get ops, capacity 1,000):");
for (const Cache of [LRUCache, LFUCache]) {
    measure(`${Cache.name} mixed`, 100_000, () => {
        const cache = new Cache(1000);
        let hits = 0;
        for (let i = 0; i < 25_000; i++) {
            cache.set(i, i);
            cache.set(-1, i);
            if (cache.get(i) !== undefined) hits++;
            if (cache.get(i + 1) !== undefined) hits++;
        }
        if (hits !== 25000 || cache.size !== 1000)
            throw new Error("Unexpected cache workload");
    });
}
for (const capacity of [128, 2048, 32768]) {
    measure(
        `LRU full inserts (cap ${capacity})`,
        32768,
        () => {
            const cache = new LRUCache(capacity);
            for (let i = 0; i < capacity; i++) cache.set(i, i);
            return () => {
                for (let i = capacity; i < capacity + 32768; i++)
                    cache.set(i, i);
                if (cache.peek(32768) !== 32768 || cache.has(32767))
                    throw new Error("Wrong eviction");
            };
        },
        true
    );
}

// 2. RingBuffer vs Array push+shift cap (100k overwriting pushes, window 512)
console.log("\nBounded Sliding Window (100,000 pushes, capacity 512):");
measure("RingBuffer (fixed O(1))", 100_000, () => {
    const rb = new RingBuffer(512);
    for (let i = 0; i < 100_000; i++) {
        rb.push(i);
    }
});
measure("Array push + shift cap", 100_000, () => {
    const arr = [];
    for (let i = 0; i < 100_000; i++) {
        if (arr.length === 512) {
            arr.shift();
        }
        arr.push(i);
    }
});

// 3. BitSet vs native Set<number> (100k set + intersection)
console.log("\nInteger Set Operations (10,000 elements + union/intersection):");
measure("BitSet (Uint32Array word ops)", 10_000, () => {
    const a = new BitSet(20_000);
    const b = new BitSet(20_000);
    for (let i = 0; i < 10_000; i++) {
        a.set(i * 2);
        b.set(i * 2 + (i & 1));
    }
    const inter = a.intersection(b);
    const uni = a.union(b);
    if (inter.size + uni.size < 0) {
        throw new Error("unreachable");
    }
});
measure("Native Set<number> (loop ops)", 10_000, () => {
    const a = new Set();
    const b = new Set();
    for (let i = 0; i < 10_000; i++) {
        a.add(i * 2);
        b.add(i * 2 + (i & 1));
    }
    const inter = new Set();
    for (const v of a) {
        if (b.has(v)) {
            inter.add(v);
        }
    }
    const uni = new Set(a);
    for (const v of b) {
        uni.add(v);
    }
    if (inter.size + uni.size < 0) {
        throw new Error("unreachable");
    }
});

// 4. FenwickTree & SegmentTree vs naive range loop (20k updates + 20k range queries on N=4096)
console.log(
    "\nRange Aggregates (N=4,096; 20,000 updates + 20,000 range queries):"
);
const initArr = Array.from({ length: 4096 }, (_, i) => i % 100);
let expectedTotal;
function checkSum(total) {
    expectedTotal ??= total;
    if (total !== expectedTotal)
        throw new Error(
            `Range sum mismatch: expected ${expectedTotal}, received ${total}`
        );
}
measure("FenwickTree (O(log n))", 40_000, () => {
    const ft = FenwickTree.from(initArr);
    let total = 0;
    for (let i = 0; i < 20_000; i++) {
        ft.set(i & 4095, i & 255);
        total += ft.rangeSum(i & 1023, 2048 + (i & 2047));
    }
    checkSum(total);
});
measure("SegmentTree.sum (O(log n))", 40_000, () => {
    const seg = SegmentTree.sum(initArr);
    let total = 0;
    for (let i = 0; i < 20_000; i++) {
        seg.set(i & 4095, i & 255);
        total += seg.query(i & 1023, 2048 + (i & 2047));
    }
    checkSum(total);
});
measure("Naive Array loop (O(n) query)", 40_000, () => {
    const arr = initArr.slice();
    let total = 0;
    for (let i = 0; i < 20_000; i++) {
        arr[i & 4095] = i & 255;
        const l = i & 1023;
        const r = 2048 + (i & 2047);
        for (let j = l; j <= r; j++) {
            total += arr[j];
        }
    }
    checkSum(total);
});

// 5. TreeMap (20k inserts + 20k floor queries)
console.log("\nSorted Map & Priority Queue (20,000 inserts + queries):");
measure("TreeMap (Red-Black O(log n))", 40_000, () => {
    const map = TreeMap.from([]);
    for (let i = 0; i < 20_000; i++) {
        map.set((i * 2654435761) >>> 0, i);
    }
    let hits = 0;
    for (let i = 0; i < 20_000; i++) {
        if (map.floor(i * 100_000) !== undefined) {
            hits++;
        }
    }
    if (hits < 0) {
        throw new Error("unreachable");
    }
});
measure("IndexedBinaryHeap (20k set+update+pop)", 60_000, () => {
    const pq = IndexedBinaryHeap.min();
    for (let i = 0; i < 20_000; i++) {
        pq.set(i, (i * 7919) % 20_000);
    }
    for (let i = 0; i < 20_000; i++) {
        pq.set(i, (i * 104729) % 20_000);
    }
    while (!pq.isEmpty) {
        pq.pop();
    }
});

// 6. TrieMap vs Array.filter(startsWith)
console.log("\nPrefix Search (5,000 routes, 5,000 prefix lookups):");
const routes = Array.from(
    { length: 5000 },
    (_, i) => `/api/v${i % 4}/service-${i % 50}/resource-${i}`
);
const trie = TrieMap.from(routes.map((r, i) => [r, i]));
measure("TrieMap.prefixKeys (O(m + k))", 5000, () => {
    let count = 0;
    for (let i = 0; i < 5000; i++) {
        const prefix = `/api/v${i % 4}/service-${i % 50}/`;
        for (const _ of trie.prefixKeys(prefix)) {
            count++;
        }
    }
    if (count < 0) {
        throw new Error("unreachable");
    }
});
measure("Array.filter(startsWith) (O(n))", 5000, () => {
    let count = 0;
    for (let i = 0; i < 5000; i++) {
        const prefix = `/api/v${i % 4}/service-${i % 50}/`;
        count += routes.filter((r) => r.startsWith(prefix)).length;
    }
    if (count < 0) {
        throw new Error("unreachable");
    }
});

// 7. DisjointSet, BloomFilter, and Graph
console.log("\nGraph, Connectivity & Probabilistic Filters:");
measure("DisjointSet (50k unions + 50k queries)", 100_000, () => {
    const ds = new DisjointSet();
    for (let i = 0; i < 50_000; i++) {
        ds.union(i, (i + 1) % 50_000);
    }
    let connected = 0;
    for (let i = 0; i < 50_000; i++) {
        if (ds.connected(0, i)) {
            connected++;
        }
    }
    if (connected !== 50_000) {
        throw new Error("unexpected");
    }
});
measure("BloomFilter (50k adds + 50k lookups)", 100_000, () => {
    const bf = BloomFilter.optimal(50_000, 0.01);
    for (let i = 0; i < 50_000; i++) {
        bf.add(`key:${i}`);
    }
    let found = 0;
    for (let i = 0; i < 50_000; i++) {
        if (bf.has(`key:${i}`)) {
            found++;
        }
    }
    if (found !== 50_000) {
        throw new Error("unexpected");
    }
});

const dag = Graph.directed();
for (let i = 0; i < 2000; i++) {
    if (i + 1 < 2000) {
        dag.addEdge(i, i + 1, 2);
    }
    if (i + 2 < 2000) {
        dag.addEdge(i, i + 2, 3);
    }
    if (i + 5 < 2000) {
        dag.addEdge(i, i + 5, 7);
    }
}
measure("Graph topologicalSort (2k V, 6k E)", 2000, () => {
    const order = topologicalSort(dag);
    if (!order || order.length !== 2000) {
        throw new Error("unexpected");
    }
});
measure("Graph dijkstra (2k V, 6k E)", 2000, () => {
    const paths = dijkstra(dag, 0);
    if (paths.size !== 2000) {
        throw new Error("unexpected");
    }
});

const network = Graph.undirected();
const dijkstraDistance = dijkstra(dag, 0).get(1999).distance;
for (const { from, to, weight } of dag.edges())
    network.addEdge(from, to, weight);
for (const [name, run] of [
    [
        "A*",
        () =>
            aStar(dag, 0, 1999, (v, goal) => goal - v)?.distance ===
            dijkstraDistance,
    ],
    ["Components", () => connectedComponents(network).length === 1],
    [
        "Strong components",
        () => stronglyConnectedComponents(dag).length === 2000,
    ],
    [
        "Minimum spanning tree",
        () => minimumSpanningTree(network)?.length === 1999,
    ],
    ["Cycle detection", () => !hasCycle(dag)],
]) {
    measure(name, 2000, () => {
        if (!run()) throw new Error(`Unexpected ${name} result`);
    });
}

console.log("\nIndex workloads (10,000 inserts and 10,000 lookups):");
const compare = (a, b) => a - b;
for (const [name, create, insert, lookup] of [
    [
        "BiMap",
        () => new BiMap(),
        (m, i) => m.set(i, -i),
        (m, i) => m.getKey(-i) === i,
    ],
    [
        "MultiMap",
        () => new MultiMap(),
        (m, i) => m.add(i % 100, i),
        (m, i) => m.has(i % 100, i),
    ],
    [
        "OrderedMultiMap",
        () => new OrderedMultiMap(compare),
        (m, i) => m.add(i % 100, i),
        (m, i) => m.has(i % 100, i),
    ],
    [
        "MultiSet",
        () => new MultiSet(),
        (m, i) => m.add(i % 100),
        (m, i) => m.count(i % 100) === 100,
    ],
    [
        "IntervalTree",
        () => new IntervalTree(),
        (m, i) => m.set(i, i + 4, i),
        (m, i) => !m.atPoint(i).next().done,
    ],
    [
        "SortedArray",
        () => new SortedArray(compare),
        (m, i) => m.add(i),
        (m, i) => m.has(i),
    ],
    [
        "SkipList",
        () => new SkipList(compare),
        (m, i) => m.add(i),
        (m, i) => m.has(i),
    ],
    [
        "RadixTree",
        () => new RadixTree(),
        (m, i) => m.set(`/api/${i}`, i),
        (m, i) => m.get(`/api/${i}`) === i,
    ],
    [
        "CountMinSketch",
        () => new CountMinSketch(4096, 4),
        (m, i) => m.add(String(i)),
        (m, i) => m.estimate(String(i)) >= 1,
    ],
]) {
    measure(name, 20000, () => {
        const m = create();
        for (let i = 0; i < 10000; i++) insert(m, i);
        for (let i = 0; i < 10000; i++)
            if (!lookup(m, i)) throw new Error(`Missing ${name} entry ${i}`);
    });
}
