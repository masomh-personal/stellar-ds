// Runs every case in separate processes on the runtime that launched it.
// Usage: node run.mjs [--quick] [--only lru,heap] [--memory-only]  |  bun run.mjs ...
// --memory-only remeasures memory and keeps the recorded timings.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { collectEnvironment, writeJsonArtifact } from "../lib/harness.mjs";
import { summarizeSamples } from "../lib/stats.mjs";
import {
    CATEGORIES,
    libraryNames,
    loadLibrary,
    SEED,
    SIZES,
    supports,
} from "./cases.mjs";

const args = process.argv.slice(2);
const quick = args.includes("--quick");
const memoryOnly = args.includes("--memory-only");
const only = args[args.indexOf("--only") + 1];
const categories = args.includes("--only")
    ? only.split(",")
    : Object.keys(CATEGORIES);
const ROUNDS = quick ? 1 : 3;
const TRIALS = quick ? 3 : 10;
const WARMUP = quick ? 1 : 5;
const runtime = process.versions.bun ? "bun" : "node";
const worker = fileURLToPath(new URL("worker.mjs", import.meta.url));

function spawn(mode, spec) {
    const flags = runtime === "node" ? ["--expose-gc"] : [];
    const out = execFileSync(
        process.execPath,
        [...flags, worker, mode, JSON.stringify(spec)],
        { encoding: "utf8", timeout: 300_000 }
    );
    return JSON.parse(out.trim().split("\n").at(-1));
}

function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[sorted.length >> 1];
}

const results = [];
const memory = [];

for (const category of categories) {
    const { keys, workloads, modes } = CATEGORIES[category];
    const adapters = new Map();
    for (const name of libraryNames(category)) {
        adapters.set(name, await loadLibrary(category, name));
    }

    for (const size of Object.keys(SIZES)) {
        for (const keyType of keys) {
            for (const mode of modes) {
                const names = [...adapters.keys()].filter((name) =>
                    supports(adapters.get(name), { keyType, mode })
                );
                const base = { category, size, keyType, mode };

                for (const name of memoryOnly ? [] : workloads) {
                    const spec = {
                        ...base,
                        workload: name,
                        trials: TRIALS,
                        warmup: WARMUP,
                    };
                    const runs = new Map(names.map((id) => [id, []]));
                    for (let round = 0; round < ROUNDS; round++) {
                        for (let i = 0; i < names.length; i++) {
                            const library = names[(i + round) % names.length];
                            runs.get(library).push(
                                spawn("time", { ...spec, library })
                            );
                        }
                    }
                    const libraries = {};
                    for (const [id, list] of runs) {
                        const stats = summarizeSamples(
                            list.flatMap((r) => r.samples),
                            list[0].ops
                        );
                        libraries[id] = {
                            p50: stats.perOpNs.p50,
                            p95: stats.perOpNs.p95,
                            hitRate: list[0].hitRate,
                        };
                    }
                    results.push({ ...base, workload: name, libraries });
                    console.log(
                        Object.values({ ...base, name }).join(" "),
                        Object.entries(libraries)
                            .map(([id, s]) => `| ${id} ${s.p50}`)
                            .join(" ")
                    );
                }

                // One memory figure per structure shape, median of 3 runs.
                const workloadName =
                    category === "lru" ? "mixed" : workloads[0];
                const libraries = {};
                for (const library of names) {
                    const spec = { ...base, workload: workloadName, library };
                    libraries[library] = Math.round(
                        median(
                            Array.from(
                                { length: quick ? 1 : 3 },
                                () => spawn("memory", spec).bytes
                            )
                        )
                    );
                }
                memory.push({ ...base, libraries });
            }
        }
    }
}

const versions = JSON.parse(
    readFileSync(new URL("package.json", import.meta.url), "utf8")
).dependencies;
versions["stellar-ds"] = JSON.parse(
    readFileSync(new URL("../../package.json", import.meta.url), "utf8")
).version;

const file = new URL(
    `results/${runtime}${quick ? "-quick" : ""}.json`,
    import.meta.url
);
const artifact = {
    environment: collectEnvironment({
        seed: SEED,
        command:
            `${runtime} benchmarks/compare/run.mjs ${args.join(" ")}`.trim(),
        measurementMethod: `${ROUNDS} rounds x ${TRIALS} trials after ${WARMUP} warmups, one process per library and case, rotated order, setup excluded`,
    }),
    versions,
    results,
    memory,
};
writeJsonArtifact(
    fileURLToPath(file),
    memoryOnly
        ? { ...JSON.parse(readFileSync(file, "utf8")), memory }
        : artifact
);
console.log(`Wrote ${fileURLToPath(file)}`);
