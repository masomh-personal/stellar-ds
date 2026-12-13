import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import { dirname } from "node:path";
import { performance } from "node:perf_hooks";
import { summarizeSamples } from "./stats.mjs";

function getGitCommit() {
    try {
        return execFileSync("git", ["rev-parse", "--short", "HEAD"], {
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
        }).trim();
    } catch {
        return "unknown";
    }
}

/**
 * Collects reproducible environment metadata for benchmark JSON artifacts.
 */
export function collectEnvironment({ seed, command, measurementMethod }) {
    const isBun = typeof globalThis.Bun !== "undefined";
    const cpus = os.cpus();
    return {
        commit: getGitCommit(),
        command,
        seed,
        runtime: isBun ? "bun" : "node",
        runtimeVersion: isBun ? globalThis.Bun.version : process.version,
        engine: isBun ? "JavaScriptCore" : "V8",
        engineVersion: isBun
            ? globalThis.Bun.version
            : (process.versions.v8 ?? "unknown"),
        os: `${os.platform()} ${os.release()} (${os.arch()})`,
        cpu: cpus[0]?.model?.trim() ?? "unknown",
        cpuCount: cpus.length,
        memoryBytes: os.totalmem(),
        measurementMethod,
        timestamp: new Date().toISOString(),
    };
}

/**
 * Parses shared CLI flags for benchmark scripts.
 */
export function parseBenchArgs(argv, defaults = {}) {
    const opts = {
        full: false,
        quick: false,
        trials: defaults.trials ?? 7,
        warmup: defaults.warmup ?? 3,
        seed: defaults.seed ?? 20261212,
        timeoutMs: defaults.timeoutMs ?? 1500,
        jsonPath: null,
        includeDeque: false,
    };

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "--full") {
            opts.full = true;
            opts.trials = defaults.fullTrials ?? 30;
            opts.warmup = defaults.fullWarmup ?? 5;
        } else if (arg === "--quick") {
            opts.quick = true;
            opts.trials = defaults.quickTrials ?? 5;
            opts.warmup = defaults.quickWarmup ?? 2;
        } else if (arg === "--trials" && i + 1 < argv.length) {
            opts.trials = Number.parseInt(argv[++i], 10);
        } else if (arg === "--warmup" && i + 1 < argv.length) {
            opts.warmup = Number.parseInt(argv[++i], 10);
        } else if (arg === "--seed" && i + 1 < argv.length) {
            opts.seed = Number.parseInt(argv[++i], 10);
        } else if (arg === "--timeout" && i + 1 < argv.length) {
            opts.timeoutMs = Number.parseInt(argv[++i], 10);
        } else if (arg === "--json" && i + 1 < argv.length) {
            opts.jsonPath = argv[++i];
        } else if (arg === "--include-deque") {
            opts.includeDeque = true;
        }
    }

    return opts;
}

/**
 * Runs pre-timing correctness verification, warmups, and rotated timing trials.
 * Rotates implementation order per trial to cancel thermal/JIT ordering bias.
 */
export function runRotatedSuite({
    cases,
    implementations,
    trials,
    warmup,
    timeoutMs,
    verifyCase,
}) {
    const results = [];

    for (const benchCase of cases) {
        const caseResults = {};
        const active = [];

        for (const impl of implementations) {
            const skipReason = impl.skipReason?.(benchCase) ?? null;
            if (skipReason !== null) {
                caseResults[impl.id] = {
                    status: "skipped",
                    reason: skipReason,
                };
                continue;
            }
            active.push(impl);
        }

        // Pre-timing correctness gate on every active implementation.
        verifyCase(benchCase, active);

        const samples = new Map();
        const elapsedByImpl = new Map();
        const runnable = [];

        for (const impl of active) {
            samples.set(impl.id, []);
            elapsedByImpl.set(impl.id, 0);
            let timedOut = false;

            for (let w = 0; w < warmup; w++) {
                const state = impl.setup ? impl.setup(benchCase) : undefined;
                const start = performance.now();
                impl.run(benchCase, state);
                const dt = performance.now() - start;
                if (dt > timeoutMs) {
                    caseResults[impl.id] = {
                        status: "timed_out",
                        reason: `warmup exceeded ${timeoutMs} ms (${dt.toFixed(1)} ms)`,
                    };
                    timedOut = true;
                    break;
                }
            }

            if (!timedOut) {
                runnable.push(impl);
            }
        }

        const totalBudgetMs = Math.max(timeoutMs * 4, timeoutMs * 2);

        for (let t = 0; t < trials; t++) {
            if (runnable.length === 0) {
                break;
            }
            const shift = t % runnable.length;
            const toRemove = new Set();

            for (let k = 0; k < runnable.length; k++) {
                const impl = runnable[(k + shift) % runnable.length];
                const state = impl.setup ? impl.setup(benchCase) : undefined;
                const start = performance.now();
                impl.run(benchCase, state);
                const dt = performance.now() - start;

                const total = elapsedByImpl.get(impl.id) + dt;
                elapsedByImpl.set(impl.id, total);

                if (dt > timeoutMs || total > totalBudgetMs) {
                    caseResults[impl.id] = {
                        status: "timed_out",
                        reason: `trial ${t + 1} exceeded budget (trial=${dt.toFixed(1)} ms, total=${total.toFixed(1)} ms)`,
                    };
                    toRemove.add(impl.id);
                } else {
                    samples.get(impl.id).push(dt);
                }
            }

            if (toRemove.size > 0) {
                for (let i = runnable.length - 1; i >= 0; i--) {
                    if (toRemove.has(runnable[i].id)) {
                        runnable.splice(i, 1);
                    }
                }
            }
        }

        for (const impl of runnable) {
            caseResults[impl.id] = {
                status: "ok",
                ...summarizeSamples(
                    samples.get(impl.id),
                    benchCase.opsPerTrial
                ),
            };
        }

        results.push({
            id: benchCase.id,
            mix: benchCase.mix,
            depth: benchCase.depth,
            payload: benchCase.payload,
            opsPerTrial: benchCase.opsPerTrial,
            implementations: caseResults,
        });
    }

    return results;
}

/**
 * Writes a JSON artifact to disk, creating parent directories if needed.
 */
export function writeJsonArtifact(filePath, payload) {
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}
