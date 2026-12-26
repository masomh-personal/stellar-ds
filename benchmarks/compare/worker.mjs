// One library, one case, one process. Usage: worker.mjs <time|memory> <spec JSON>
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";
import { loadLibrary, SIZES, workload } from "./cases.mjs";

const [mode, json] = process.argv.slice(2);
const spec = JSON.parse(json);
const adapter = await loadLibrary(spec.category, spec.library);
const task = workload(adapter, spec);
const { heapStats } = process.versions.bun ? await import("bun:jsc") : {};
const collect = process.versions.bun ? () => Bun.gc(true) : globalThis.gc;

function readHeap() {
    if (process.versions.bun) return heapStats().heapSize;
    const usage = process.memoryUsage();
    return usage.heapUsed + usage.arrayBuffers;
}

/** The heap size once collection and any deferred cleanup have settled. */
async function heapBytes() {
    for (let i = 0; i < 5; i++) {
        collect();
        await sleep(10);
    }
    collect();
    return readHeap();
}

/**
 * Bytes per copy, measured as what dropping the copies frees. Measuring growth
 * instead came out negative on Bun, which frees some one-time allocations late.
 */
async function retainedBytes() {
    // Several copies keep small structures well above measurement noise.
    const copies = Math.max(1, Math.ceil(100_000 / SIZES[spec.size]));
    let held = new Array(copies);
    for (let i = 0; i < copies; i++) held[i] = task.retain();
    const full = await heapBytes();
    assert.equal(held.length, copies);
    held = null;
    return (full - (await heapBytes())) / copies;
}

if (mode === "memory") {
    // The first cycle only warms up, so late cleanup stays out of the figure.
    await retainedBytes();
    const bytes = await retainedBytes();
    // Also keeps the test data alive, so it is never counted as freed.
    assert.ok(task.retain && bytes > 0, `${spec.library} read ${bytes} bytes`);
    console.log(JSON.stringify({ bytes }));
} else {
    // Correctness first: nothing is timed until the result matches.
    let hitRate;
    if (adapter.approximate) {
        hitRate = task.verify();
    } else {
        assert.equal(
            task.run(task.setup()),
            task.expected(),
            `${spec.library} failed the correctness check`
        );
        hitRate = task.hitRate?.();
        // A checksum can hide wrong answers, so some cases also compare every
        // result in full. Not timed.
        task.check?.();
    }

    let checksum = 0;
    const samples = [];
    for (let t = -spec.warmup; t < spec.trials; t++) {
        const state = task.setup();
        const start = performance.now();
        checksum += task.run(state);
        const elapsed = performance.now() - start;
        if (t >= 0) samples.push(elapsed);
    }
    assert.ok(Number.isFinite(checksum));
    console.log(JSON.stringify({ ops: task.ops, samples, hitRate }));
}
