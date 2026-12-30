import assert from "node:assert/strict";
import { Deque } from "../dist/deque.js";
import { Queue } from "../dist/queue.js";
import {
    collectEnvironment,
    parseBenchArgs,
    runRotatedSuite,
    writeJsonArtifact,
} from "./lib/harness.mjs";
import { createRng, randInt } from "./lib/rng.mjs";

/**
 * Fair native baseline: JS array with moving head index, cleared removed slots
 * so object references are not leaked, and periodic compaction.
 */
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

const OBJECT_POOL_SIZE = 256;
const OBJECT_POOL = Array.from({ length: OBJECT_POOL_SIZE }, (_, i) => ({
    id: i,
    tag: `item-${i}`,
}));

function makeValue(payload, index) {
    if (payload === "smi") {
        return index;
    }
    return OBJECT_POOL[index & (OBJECT_POOL_SIZE - 1)];
}

function valueId(payload, value) {
    if (value === undefined) {
        return -1;
    }
    return payload === "smi" ? value : value.id;
}

function buildSustainedTrace(depth, steps, seed) {
    const rng = createRng(seed);
    const trace = new Uint8Array(steps);
    const lo = Math.max(0, Math.floor(depth * 0.75));
    const hi = Math.max(depth + 1, Math.ceil(depth * 1.25));
    let live = depth;

    for (let i = 0; i < steps; i++) {
        let op;
        if (live <= lo) {
            op = 1;
        } else if (live >= hi) {
            op = 0;
        } else {
            op = randInt(rng, 2);
        }
        trace[i] = op;
        live += op === 1 ? 1 : -1;
    }
    return trace;
}

function burstRoundsFor(depth, targetOps) {
    if (depth >= 1_000_000) return 2;
    if (depth >= 100_000) return 4;
    return Math.max(2, Math.floor(targetOps / (2 * depth)));
}

function buildCases({ depths, payloads, seed, full }) {
    const targetOps = full ? 100_000 : 40_000;
    const steadySteps = full ? 50_000 : 20_000;
    const cases = [];

    for (const payload of payloads) {
        for (const depth of depths) {
            // 1. fill-drain: enqueue D then dequeue D (repeated for small D)
            const fillRounds = Math.max(1, Math.floor(targetOps / (2 * depth)));
            cases.push({
                id: `fill-drain/d=${depth}/${payload}`,
                mix: "fill-drain",
                depth,
                payload,
                rounds: fillRounds,
                opsPerTrial: fillRounds * 2 * depth,
            });

            // 2. alternating: prefill D, then run M enqueue+dequeue pairs
            const pairs =
                depth >= 1_000_000
                    ? Math.min(steadySteps, 25_000)
                    : steadySteps;
            cases.push({
                id: `alternating/d=${depth}/${payload}`,
                mix: "alternating",
                depth,
                payload,
                pairs,
                opsPerTrial: pairs * 2,
            });

            // 3. sustained-depth: prefill D, then M seeded random ops around D
            const sustainedSteps =
                depth >= 1_000_000
                    ? Math.min(steadySteps, 25_000)
                    : steadySteps;
            cases.push({
                id: `sustained-depth/d=${depth}/${payload}`,
                mix: "sustained-depth",
                depth,
                payload,
                trace: buildSustainedTrace(
                    depth,
                    sustainedSteps,
                    seed ^ (depth * 31) ^ (payload === "smi" ? 1 : 2)
                ),
                opsPerTrial: sustainedSteps,
            });

            // 4. burst-idle: repeated bursts of D enqueues + full drain + 4 empty reads
            const emptyReadsPerBurst = 4;
            const burstRounds = burstRoundsFor(depth, targetOps);
            cases.push({
                id: `burst-idle/d=${depth}/${payload}`,
                mix: "burst-idle",
                depth,
                payload,
                rounds: burstRounds,
                emptyReadsPerBurst,
                opsPerTrial: burstRounds * (2 * depth + emptyReadsPerBurst),
            });
        }
    }

    return cases;
}

function makeImplementation({
    id,
    label,
    create,
    enqueue,
    dequeue,
    size,
    skipReason,
}) {
    function setup(benchCase) {
        if (
            benchCase.mix !== "alternating" &&
            benchCase.mix !== "sustained-depth"
        ) {
            return null;
        }
        const q = create();
        const { depth, payload } = benchCase;
        for (let i = 0; i < depth; i++) {
            enqueue(q, makeValue(payload, i));
        }
        return q;
    }

    function run(benchCase, prepared) {
        const { mix, depth, payload } = benchCase;
        let sink = 0;

        if (mix === "fill-drain") {
            const { rounds } = benchCase;
            for (let r = 0; r < rounds; r++) {
                const q = create();
                for (let i = 0; i < depth; i++) {
                    enqueue(q, makeValue(payload, i));
                }
                for (let i = 0; i < depth; i++) {
                    const v = dequeue(q);
                    if (v !== undefined) {
                        sink++;
                    }
                }
            }
            return sink;
        }

        if (mix === "alternating") {
            const q = prepared;
            const { pairs } = benchCase;
            for (let i = 0; i < pairs; i++) {
                enqueue(q, makeValue(payload, depth + i));
                const v = dequeue(q);
                if (v !== undefined) {
                    sink++;
                }
            }
            return sink;
        }

        if (mix === "sustained-depth") {
            const q = prepared;
            const { trace } = benchCase;
            let seq = depth;
            for (let i = 0; i < trace.length; i++) {
                if (trace[i] === 1) {
                    enqueue(q, makeValue(payload, seq++));
                } else {
                    const v = dequeue(q);
                    if (v !== undefined) {
                        sink++;
                    }
                }
            }
            return sink;
        }

        // burst-idle
        const q = create();
        const { rounds, emptyReadsPerBurst } = benchCase;
        for (let r = 0; r < rounds; r++) {
            for (let i = 0; i < depth; i++) {
                enqueue(q, makeValue(payload, r * depth + i));
            }
            for (let i = 0; i < depth; i++) {
                const v = dequeue(q);
                if (v !== undefined) {
                    sink++;
                }
            }
            for (let e = 0; e < emptyReadsPerBurst; e++) {
                if (dequeue(q) === undefined) {
                    sink++;
                }
            }
        }
        return sink;
    }

    function verify(benchCase) {
        const { mix, depth, payload } = benchCase;
        let checksum = 2166136261;
        let emptyReads = 0;
        const hashValue = (v) => {
            if (v === undefined) {
                emptyReads++;
                return;
            }
            const idVal = valueId(payload, v);
            checksum = Math.imul(checksum ^ (idVal + 1), 16777619) >>> 0;
        };

        let q;
        if (mix === "fill-drain") {
            q = create();
            for (let i = 0; i < depth; i++) {
                enqueue(q, makeValue(payload, i));
            }
            for (let i = 0; i < depth; i++) {
                hashValue(dequeue(q));
            }
            hashValue(dequeue(q));
        } else if (mix === "alternating") {
            q = setup(benchCase);
            const { pairs } = benchCase;
            for (let i = 0; i < pairs; i++) {
                enqueue(q, makeValue(payload, depth + i));
                hashValue(dequeue(q));
            }
        } else if (mix === "sustained-depth") {
            q = setup(benchCase);
            const { trace } = benchCase;
            let seq = depth;
            for (let i = 0; i < trace.length; i++) {
                if (trace[i] === 1) {
                    enqueue(q, makeValue(payload, seq++));
                } else {
                    hashValue(dequeue(q));
                }
            }
        } else {
            q = create();
            const { rounds, emptyReadsPerBurst } = benchCase;
            const checkRounds = Math.min(rounds, 3);
            for (let r = 0; r < checkRounds; r++) {
                for (let i = 0; i < depth; i++) {
                    enqueue(q, makeValue(payload, r * depth + i));
                }
                for (let i = 0; i < depth; i++) {
                    hashValue(dequeue(q));
                }
                for (let e = 0; e < emptyReadsPerBurst; e++) {
                    hashValue(dequeue(q));
                }
            }
        }

        return {
            checksum,
            emptyReads,
            finalSize: size(q),
        };
    }

    return { id, label, setup, run, verify, skipReason };
}

function buildImplementations(includeDeque) {
    const impls = [
        makeImplementation({
            id: "queue",
            label: "Queue (stellar-ds)",
            create: () => new Queue(),
            enqueue: (q, v) => q.enqueue(v),
            dequeue: (q) => q.dequeue(),
            size: (q) => q.size,
        }),
    ];

    if (includeDeque) {
        impls.push(
            makeImplementation({
                id: "deque",
                label: "Deque (stellar-ds)",
                create: () => new Deque(),
                enqueue: (q, v) => q.pushBack(v),
                dequeue: (q) => q.popFront(),
                size: (q) => q.size,
            })
        );
    }

    impls.push(
        makeImplementation({
            id: "array-head",
            label: "ArrayHeadPointer (native)",
            create: () => new ArrayHeadPointer(),
            enqueue: (q, v) => q.enqueue(v),
            dequeue: (q) => q.dequeue(),
            size: (q) => q.size,
        }),
        makeImplementation({
            id: "array-shift",
            label: "Array.push+shift (native)",
            create: () => [],
            enqueue: (q, v) => q.push(v),
            dequeue: (q) => q.shift(),
            size: (q) => q.length,
            skipReason: (benchCase) => {
                if (benchCase.depth >= 100_000) {
                    return "quadratic O(n) Array.shift skipped at depth >= 100,000";
                }
                return null;
            },
        })
    );

    return impls;
}

function formatCell(entry) {
    if (!entry) {
        return "n/a".padStart(20);
    }
    if (entry.status !== "ok") {
        return `[${entry.status}]`.padStart(20);
    }
    const p50 = entry.perOpNs.p50.toFixed(1);
    const p95 = entry.perOpNs.p95.toFixed(1);
    return `${p50} / ${p95} ns`.padStart(20);
}

function main() {
    const opts = parseBenchArgs(process.argv.slice(2), {
        trials: 5,
        warmup: 2,
        fullTrials: 30,
        fullWarmup: 5,
        seed: 20261212,
        timeoutMs: 1500,
    });

    const depths = opts.full
        ? [10, 100, 1_000, 10_000, 100_000, 1_000_000]
        : [10, 100, 1_000, 10_000, 100_000];
    const payloads = opts.full ? ["smi", "object-ref"] : ["smi"];

    const env = collectEnvironment({
        seed: opts.seed,
        command: `${process.argv[0]} ${process.argv.slice(1).join(" ")}`.trim(),
        measurementMethod: `performance.now() rotated trials (warmup=${opts.warmup}, trials=${opts.trials}, timeoutMs=${opts.timeoutMs})`,
    });

    const implementations = buildImplementations(opts.includeDeque);
    const cases = buildCases({
        depths,
        payloads,
        seed: opts.seed,
        full: opts.full,
    });

    const results = runRotatedSuite({
        cases,
        implementations,
        trials: opts.trials,
        warmup: opts.warmup,
        timeoutMs: opts.timeoutMs,
        verifyCase: (benchCase, activeImpls) => {
            let baseline = null;
            for (const impl of activeImpls) {
                const actual = impl.verify(benchCase);
                if (baseline === null) {
                    baseline = actual;
                } else {
                    assert.deepEqual(
                        actual,
                        baseline,
                        `Verification mismatch on ${benchCase.id} for ${impl.id}`
                    );
                }
            }
        },
    });

    console.log(
        `\nQueue vs. Native Array Benchmarks (${env.runtime} ${env.runtimeVersion}, ${env.engine}, seed=${env.seed}, trials=${opts.trials})`
    );
    console.log(
        "Values show amortized per-op latency: p50 / p95 ns/op (lower is better)\n"
    );

    const colHeaders = implementations
        .map((impl) => impl.id.padStart(20))
        .join(" ");
    console.log(`${"case".padEnd(36)} ${colHeaders}`);
    console.log("-".repeat(36 + implementations.length * 21));

    for (const row of results) {
        const cols = implementations
            .map((impl) => formatCell(row.implementations[impl.id]))
            .join(" ");
        console.log(`${row.id.padEnd(36)} ${cols}`);
    }

    if (opts.jsonPath !== null) {
        writeJsonArtifact(opts.jsonPath, {
            suite: "queue-vs-array",
            mode: opts.full ? "full" : "quick",
            environment: env,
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
