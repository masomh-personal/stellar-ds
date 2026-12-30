// Builds the overview and full data pages from results/*.json, so no result is
// left out or retyped by hand. Usage: node report.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { CATEGORIES } from "./cases.mjs";
import { overview } from "./overview.mjs";

const read = (name) =>
    JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));

const runs = {
    Node: read("results/node.json"),
    Bun: read("results/bun.json"),
};
const bundle = read("results/bundle.json");
const notes = readFileSync(new URL("notes.md", import.meta.url), "utf8").trim();

const TITLES = {
    lru: "LRUCache",
    heap: "BinaryHeap",
    queue: "Queue",
    deque: "Deque",
    map: "TreeMap",
    spatial: "SpatialIndex",
    ranked: "RankedMap",
    tuple: "TupleMap",
};
// Differences smaller than this are reported as ties.
const TIE = 0.05;

const columns = (rows) => [
    ...new Set(rows.flatMap((row) => Object.keys(row.libraries))),
];

// The wrapper lets wide tables scroll instead of stretching the page.
function table(head, rows) {
    return [
        '<div class="stellar-table-scroll">',
        "",
        `| ${head.join(" | ")} |`,
        `| ${head.map(() => "---").join(" | ")} |`,
        ...rows.map((row) => `| ${row.join(" | ")} |`),
        "",
        "</div>",
    ].join("\n");
}

const label = (row) =>
    [
        row.size,
        `${row.keyType} ${CATEGORIES[row.category].keyLabel ?? "keys"}`,
        row.mode === "ttl" ? "with ttl" : "",
        row.workload ?? "",
    ]
        .filter(Boolean)
        .join(", ");

const kib = (bytes) => `${(bytes / 1024).toFixed(1)}`;

function verdictIndex(ratio) {
    if (ratio < 1 - TIE) return 0;
    return ratio > 1 + TIE ? 2 : 1;
}

/** Counts cases where stellar-ds is lower, within TIE, or higher. */
function score(tally, library, ours, theirs) {
    const entry = (tally[library] ??= [0, 0, 0]);
    entry[verdictIndex(ours / theirs)]++;
}

// Cache cases with a lifetime measure a different class, with its own size.
const COMPARED = [
    ["LRUCache", "lru", "none", "stellar-ds"],
    ["ExpiringLRUCache", "lru", "ttl", "stellar-ds ExpiringLRUCache"],
    ...["heap", "queue", "deque", "map", "spatial", "ranked", "tuple"].map(
        (category) => [TITLES[category], category, "none", "stellar-ds"]
    ),
];

function bundleVerdict(ours, theirs) {
    if (theirs === undefined) return "-";
    if (ours < theirs * (1 - TIE)) return "smaller";
    return ours > theirs * (1 + TIE) ? "larger" : "same";
}

function scoreboard() {
    const rows = [];
    for (const [title, category, mode, bundleKey] of COMPARED) {
        const matches = (row) => row.category === category && row.mode === mode;
        const time = {};
        const memory = {};
        for (const [runtime, run] of Object.entries(runs)) {
            const perRuntime = (time[runtime] = {});
            for (const row of run.results.filter(matches)) {
                const ours = row.libraries["stellar-ds"].p50;
                for (const [library, s] of Object.entries(row.libraries)) {
                    if (library !== "stellar-ds")
                        score(perRuntime, library, ours, s.p50);
                }
            }
            for (const row of run.memory.filter(matches)) {
                const ours = row.libraries["stellar-ds"];
                for (const [library, bytes] of Object.entries(row.libraries)) {
                    if (library !== "stellar-ds")
                        score(memory, library, ours, bytes);
                }
            }
        }
        // Rows come from the timings, which also list configurations such as
        // "lru-cache (exact clock)" that have no bundle size of their own.
        for (const library of columns(runs.Node.results.filter(matches))) {
            if (library === "stellar-ds") continue;
            rows.push([
                `${title} vs ${library}`,
                time.Node[library]?.join(" / ") ?? "-",
                time.Bun[library]?.join(" / ") ?? "-",
                memory[library]?.join(" / ") ?? "-",
                bundleVerdict(
                    bundle[category][bundleKey],
                    bundle[category][library]
                ),
            ]);
        }
    }
    return table(
        ["Comparison", "Time, Node", "Time, Bun", "Memory", "Bundle"],
        rows
    );
}

function timeTables(category) {
    return Object.entries(runs)
        .map(([runtime, run]) => {
            const rows = run.results.filter((r) => r.category === category);
            const names = columns(rows);
            return `### ${TITLES[category]} time on ${runtime}

${table(
    ["Case", ...names],
    rows.map((row) => [
        label(row),
        ...names.map((name) => {
            const s = row.libraries[name];
            if (!s) return "-";
            const best = Math.min(
                ...Object.values(row.libraries).map((v) => v.p50)
            );
            const text = `${s.p50} / ${s.p95}`;
            return s.p50 === best ? `**${text}**` : text;
        }),
    ])
)}`;
        })
        .join("\n\n");
}

function memoryTable(category) {
    const [node, bun] = [runs.Node, runs.Bun].map((run) =>
        run.memory.filter((r) => r.category === category)
    );
    const names = columns(node);
    return `### ${TITLES[category]} retained memory

KiB per structure, Node / Bun.

${table(
    ["Case", ...names],
    node.map((row, i) => [
        label(row),
        ...names.map((name) =>
            name in row.libraries
                ? `${kib(row.libraries[name])} / ${kib(bun[i].libraries[name])}`
                : "-"
        ),
    ])
)}`;
}

function hitRates() {
    const rows = runs.Node.results.filter(
        (r) =>
            r.category === "lru" &&
            r.workload === "mixed" &&
            r.keyType === "number"
    );
    const names = columns(rows);
    return table(
        ["Case", ...names],
        rows.map((row) => [
            label(row),
            ...names.map((name) => {
                const rate = row.libraries[name]?.hitRate;
                return rate === undefined ? "-" : `${(rate * 100).toFixed(1)}%`;
            }),
        ])
    );
}

const env = runs.Node.environment;
const versions = Object.entries(runs.Node.versions)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, version]) => [name, version]);

const page = `---
title: Full Benchmark Data
description: Measured time, retained memory and bundle size of stellar-ds against lru-cache, mnemonist, quick-lru, tiny-lru, heap-js, tinyqueue, denque, sorted-btree, rbush and hand-written native code, losses included.
---

{/* Generated by benchmarks/compare/report.mjs. Do not edit by hand. */}

For the short version, see [Why stellar-ds](/guides/comparisons/). This page publishes every case that was run, including the ones \`stellar-ds\` loses. Figures describe one machine and these workloads, so measure your own before choosing.

${notes}

## Reproduce

\`\`\`bash title="Terminal"
bun install && bun run build
cd benchmarks/compare
bun install --frozen-lockfile
node run.mjs
bun run.mjs
bun bundle.mjs
node report.mjs
\`\`\`

## Setup

- **Hardware:** ${env.cpu}, ${env.cpuCount} threads, ${Math.round(env.memoryBytes / 2 ** 30)} GiB, ${env.os}
- **Runtimes:** Node ${runs.Node.environment.runtimeVersion}, Bun ${runs.Bun.environment.runtimeVersion}
- **Method:** ${env.measurementMethod}. Every library is checked against a reference result before it is timed.
- **Memory:** the bytes freed when the structures are dropped, after one warm-up cycle, so late runtime cleanup is not counted.
- **Sizes:** small is 100 items, medium 10,000 and large 100,000.
- **Time:** median / p95 nanoseconds per operation. Bold marks the lowest median in a row.
- **Operations:** \`push-pop\` counts each push and each pop. \`replace-top\` counts a pop and a push as one. \`range\` counts each entry returned. \`top-10\` counts one read of ten entries starting at a random rank. For \`SpatialIndex\`, \`search\` and \`collides\` count one query, \`move-near\` and \`move-far\` count one item moved, and \`build\`, \`load\` and \`delete\` count one item.

${table(["Package", "Version"], versions)}

## Scoreboard

Each time and memory cell is **wins / ties / losses** for \`stellar-ds\` across all shared cases. A difference within ${TIE * 100}% is a tie.

${scoreboard()}

## Bundle size

Minified and gzipped bytes to import one structure.

${Object.entries(bundle)
    .map(
        ([category, sizes]) =>
            `### ${TITLES[category]} bytes\n\n${table(Object.keys(sizes), [Object.values(sizes)])}`
    )
    .join("\n\n")}

## Time

${Object.keys(TITLES).map(timeTables).join("\n\n")}

## Retained memory

${Object.keys(TITLES).map(memoryTable).join("\n\n")}

## Cache hit rates

Exact LRU caches evict the same keys, so their hit rates match. \`quick-lru\` is approximate and may hold up to twice its limit, which raises both its hit rate and its memory.

${hitRates()}
`;

const write = (slug, text) =>
    writeFileSync(
        new URL(
            `../../docs-site/src/content/docs/guides/${slug}.mdx`,
            import.meta.url
        ),
        text
    );
write("comparison-data", page);
write("comparisons", overview(runs.Node, bundle));
console.log("Wrote guides/comparisons.mdx and guides/comparison-data.mdx");
