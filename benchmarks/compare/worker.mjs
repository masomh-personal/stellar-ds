// One library, one case, one process. Usage: worker.mjs <time|memory> <spec JSON>
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { loadLibrary, SIZES, workload } from "./cases.mjs";

const [mode, json] = process.argv.slice(2);
const spec = JSON.parse(json);
const adapter = await loadLibrary(spec.category, spec.library);
const task = workload(adapter, spec);

async function heapBytes() {
    if (process.versions.bun) {
        const { heapStats } = await import("bun:jsc");
        Bun.gc(true);
        Bun.gc(true);
        return heapStats().heapSize;
    }
    globalThis.gc();
    globalThis.gc();
    const usage = process.memoryUsage();
    return usage.heapUsed + usage.arrayBuffers;
}

if (mode === "memory") {
    // Several copies keep small structures well above measurement noise.
    const copies = Math.max(1, Math.ceil(100_000 / SIZES[spec.size]));
    const held = new Array(copies);
    // One extra copy, alive throughout, keeps one-time allocations out of the
    // difference. A discarded copy could be collected mid-measurement.
    const warm = task.retain();
    const before = await heapBytes();
    for (let i = 0; i < copies; i++) held[i] = task.retain();
    const after = await heapBytes();
    assert.ok(warm);
    assert.equal(held.length, copies);
    console.log(JSON.stringify({ bytes: (after - before) / copies }));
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
