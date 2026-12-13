import assert from "node:assert/strict";
import { Queue } from "../dist/queue.js";
import {
    collectEnvironment,
    parseBenchArgs,
    writeJsonArtifact,
} from "./lib/harness.mjs";

class ArrayHeadPointer {
    constructor() {
        this.items = [];
        this.head = 0;
    }

    get size() {
        return this.items.length - this.head;
    }

    enqueue(value) {
        this.items.push(value);
    }

    dequeue() {
        if (this.head >= this.items.length) {
            return undefined;
        }
        const value = this.items[this.head];
        this.items[this.head] = undefined;
        this.head++;
        if (this.head >= 1024 && this.head * 2 >= this.items.length) {
            this.items = this.items.slice(this.head);
            this.head = 0;
        }
        return value;
    }
}

function forceGc() {
    if (
        typeof globalThis.Bun !== "undefined" &&
        typeof globalThis.Bun.gc === "function"
    ) {
        globalThis.Bun.gc(true);
        globalThis.Bun.gc(true);
        return "Bun.gc(true)";
    }
    if (typeof globalThis.gc === "function") {
        globalThis.gc();
        globalThis.gc();
        return "globalThis.gc() (--expose-gc)";
    }
    return "unavailable (run Node with --expose-gc for exact retained heap)";
}

function sampleMemory() {
    const usage = process.memoryUsage();
    return {
        heapUsed: usage.heapUsed,
        rss: usage.rss,
    };
}

function makeFreshValue(payload, i) {
    if (payload === "smi") {
        return i;
    }
    return { id: i, label: `obj-${i}`, active: (i & 1) === 0 };
}

function measureProfile(impl, depth, payload) {
    forceGc();
    const baseline = sampleMemory();

    const q = impl.create();
    for (let i = 0; i < depth; i++) {
        impl.enqueue(q, makeFreshValue(payload, i));
    }
    assert.equal(impl.size(q), depth);

    forceGc();
    const atPeak = sampleMemory();

    let dequeued = 0;
    for (let i = 0; i < depth; i++) {
        const value = impl.dequeue(q);
        if (value !== undefined) {
            dequeued++;
        }
    }
    assert.equal(dequeued, depth);
    assert.equal(impl.size(q), 0);

    // Keep `q` alive across GC so we measure memory retained by the drained queue.
    forceGc();
    const afterDrain = sampleMemory();
    assert.equal(impl.size(q), 0);

    return {
        peakHeapDeltaBytes: Math.max(0, atPeak.heapUsed - baseline.heapUsed),
        retainedHeapDeltaBytes: Math.max(
            0,
            afterDrain.heapUsed - baseline.heapUsed
        ),
        peakRssDeltaBytes: Math.max(0, atPeak.rss - baseline.rss),
        retainedRssDeltaBytes: Math.max(0, afterDrain.rss - baseline.rss),
    };
}

function medianOf(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1
        ? sorted[mid]
        : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function formatKiB(bytes) {
    return `${(bytes / 1024).toFixed(1)} KiB`;
}

function main() {
    const opts = parseBenchArgs(process.argv.slice(2), {
        trials: 5,
        fullTrials: 7,
        seed: 20261212,
    });

    const gcMethod = forceGc();
    const depths = [1_000, 10_000, 100_000];
    const payloads = ["smi", "object-ref"];

    const implementations = [
        {
            id: "queue",
            label: "Queue (stellar-ds)",
            create: () => new Queue(),
            enqueue: (q, v) => q.enqueue(v),
            dequeue: (q) => q.dequeue(),
            size: (q) => q.size,
            skipReason: () => null,
        },
        {
            id: "array-head",
            label: "ArrayHeadPointer (native)",
            create: () => new ArrayHeadPointer(),
            enqueue: (q, v) => q.enqueue(v),
            dequeue: (q) => q.dequeue(),
            size: (q) => q.size,
            skipReason: () => null,
        },
        {
            id: "array-shift",
            label: "Array.push+shift (native)",
            create: () => [],
            enqueue: (q, v) => q.push(v),
            dequeue: (q) => q.shift(),
            size: (q) => q.length,
            skipReason: (depth) =>
                depth >= 100_000
                    ? "quadratic O(n) Array.shift skipped at depth >= 100,000"
                    : null,
        },
    ];

    const env = collectEnvironment({
        seed: opts.seed,
        command: `${process.argv[0]} ${process.argv.slice(1).join(" ")}`.trim(),
        measurementMethod: `process.memoryUsage().heapUsed & rss; gc=${gcMethod}; trials=${opts.trials}`,
    });

    const results = [];

    for (const payload of payloads) {
        for (const depth of depths) {
            const implResults = {};
            for (const impl of implementations) {
                const reason = impl.skipReason(depth);
                if (reason !== null) {
                    implResults[impl.id] = { status: "skipped", reason };
                    continue;
                }
                const samples = [];
                for (let t = 0; t < opts.trials; t++) {
                    samples.push(measureProfile(impl, depth, payload));
                }
                implResults[impl.id] = {
                    status: "ok",
                    trials: opts.trials,
                    peakHeapDeltaBytes: medianOf(
                        samples.map((s) => s.peakHeapDeltaBytes)
                    ),
                    retainedHeapDeltaBytes: medianOf(
                        samples.map((s) => s.retainedHeapDeltaBytes)
                    ),
                    peakRssDeltaBytes: medianOf(
                        samples.map((s) => s.peakRssDeltaBytes)
                    ),
                    retainedRssDeltaBytes: medianOf(
                        samples.map((s) => s.retainedRssDeltaBytes)
                    ),
                };
            }
            results.push({
                id: `d=${depth}/${payload}`,
                depth,
                payload,
                implementations: implResults,
            });
        }
    }

    console.log(
        `\nQueue Memory Profile (${env.runtime} ${env.runtimeVersion}, ${env.engine}, gc=${gcMethod}, trials=${opts.trials})`
    );
    console.log(
        "Values show median peak heap delta -> retained heap delta after full drain\n"
    );
    console.log(
        `${"case".padEnd(24)} ${"queue".padStart(26)} ${"array-head".padStart(26)} ${"array-shift".padStart(26)}`
    );
    console.log("-".repeat(105));

    const fmt = (entry) => {
        if (entry.status !== "ok") {
            return `[${entry.status}]`.padStart(26);
        }
        return `${formatKiB(entry.peakHeapDeltaBytes)} -> ${formatKiB(entry.retainedHeapDeltaBytes)}`.padStart(
            26
        );
    };

    for (const row of results) {
        console.log(
            `${row.id.padEnd(24)} ${fmt(row.implementations.queue)} ${fmt(row.implementations["array-head"])} ${fmt(row.implementations["array-shift"])}`
        );
    }

    if (opts.jsonPath !== null) {
        writeJsonArtifact(opts.jsonPath, {
            suite: "queue-memory",
            environment: env,
            gcMethod,
            implementations: implementations.map(({ id, label }) => ({
                id,
                label,
            })),
            results,
        });
        console.log(`\nWrote JSON artifact to ${opts.jsonPath}`);
    }
}

main();
