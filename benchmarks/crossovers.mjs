import assert from "node:assert/strict";
import {
    BinaryHeap,
    IndexedBinaryHeap,
    IntervalTree,
    LFUCache,
    LRUCache,
    RadixTree,
    RingBuffer,
    TrieMap,
} from "../dist/index.js";
import {
    collectEnvironment,
    parseBenchArgs,
    runRotatedSuite,
    writeJsonArtifact,
} from "./lib/harness.mjs";
import { createRng, randInt } from "./lib/rng.mjs";

const options = parseBenchArgs(process.argv.slice(2));
const results = [];
const sizes = options.quick ? [8, 512] : [8, 32, 128, 512, 2048, 8192];
let checksum = 0;

// Compare each result before timing. Keep the timed loop free of output arrays.
function implementation(id, create) {
    return {
        id,
        setup: create,
        run({ trace }, step) {
            let sum = 0;
            for (const input of trace) sum += step(input);
            checksum += sum;
        },
    };
}

function compare(mix, depth, trace, ...implementations) {
    const [result] = runRotatedSuite({
        ...options,
        cases: [
            {
                id: `${mix}-${depth}`,
                mix,
                depth,
                trace,
                opsPerTrial: trace.length,
            },
        ],
        implementations,
        verifyCase(benchCase, active) {
            const [expected, ...others] = active.map((impl) =>
                trace.map(impl.setup(benchCase))
            );
            for (const actual of others) assert.deepEqual(actual, expected);
        },
    });
    results.push(result);
    console.log(
        result.id,
        ...Object.entries(result.implementations).map(
            ([id, stats]) => `${id}:${stats.perOpNs?.p50 ?? stats.status}`
        )
    );
}

for (const n of sizes) {
    const rng = createRng(options.seed + n);
    const ids = Array.from({ length: n }, (_, i) => i);
    const trace = Array.from({ length: 4096 }, () => randInt(rng, n));
    const entries = ids.map((i) => [i, i]);
    compare(
        "replace-min",
        n,
        trace.map((delay, i) => n + i + delay),
        implementation("array", () => {
            const values = [...ids];
            return (value) => {
                let min = 0;
                for (let i = 1; i < n; i++)
                    if (values[i] < values[min]) min = i;
                const previous = values[min];
                values[min] = value;
                return previous;
            };
        }),
        implementation("heap", () => {
            const heap = BinaryHeap.min(ids);
            return (value) => heap.replace(value);
        })
    );
    const updates = trace.map((key) => [key, randInt(rng, n)]);
    compare(
        "update-min",
        n,
        updates,
        implementation("array", () => {
            const values = [...ids];
            return ([key, value]) => {
                values[key] = value;
                let min = values[0];
                for (let i = 1; i < n; i++) min = Math.min(min, values[i]);
                return min;
            };
        }),
        implementation("indexed", () => {
            const heap = IndexedBinaryHeap.min(entries);
            return ([key, value]) => heap.set(key, value).peek()[1];
        })
    );
    const routes = ids.map((i) => [`/team/${i}/`, i]);
    compare(
        "prefix",
        n,
        trace.slice(0, 1024).map((i) => `/team/${i}/jobs`),
        implementation("scan", () => (text) => {
            let best;
            for (const route of routes) {
                if (
                    text.startsWith(route[0]) &&
                    (!best || route[0].length > best[0].length)
                )
                    best = route;
            }
            return best[1];
        }),
        ...[TrieMap, RadixTree].map((Type) =>
            implementation(Type.name, () => {
                const tree = Type.from(routes);
                return (text) => tree.longestPrefixOf(text)[1];
            })
        )
    );
    const intervals = ids.map((i) => [i, i + 3, i]);
    compare(
        "point",
        n,
        trace,
        implementation("scan", () => (point) => {
            let sum = 0;
            for (const [start, end, value] of intervals)
                if (start <= point && point <= end) sum += value;
            return sum;
        }),
        implementation("interval", () => {
            const tree = IntervalTree.from(intervals);
            return (point) => {
                let sum = 0;
                for (const [, , value] of tree.atPoint(point)) sum += value;
                return sum;
            };
        })
    );
    compare(
        "hit",
        n,
        trace,
        implementation("map", () => {
            const map = new Map(entries);
            return (key) => map.get(key);
        }),
        ...[LRUCache, LFUCache].map((Type) =>
            implementation(Type.name, () => {
                const cache = Type.from(entries, n);
                return (key) => cache.get(key);
            })
        )
    );
    compare(
        "window",
        n,
        trace,
        implementation("array", () => {
            const window = [...ids];
            return (value) => {
                window.shift();
                window.push(value);
                return window[0];
            };
        }),
        implementation("ring", () => {
            const ring = RingBuffer.from(ids, n);
            return (value) => ring.push(value).peekFront();
        })
    );
}

assert.ok(Number.isFinite(checksum));
if (options.jsonPath)
    writeJsonArtifact(options.jsonPath, {
        environment: collectEnvironment({
            seed: options.seed,
            command: process.argv.join(" "),
            measurementMethod:
                "Rotated trials, setup excluded, nanoseconds per trace item",
        }),
        options,
        results,
        checksum,
    });
