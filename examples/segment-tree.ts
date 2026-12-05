import { SegmentTree, type SegmentCombine } from "stellar-ds/segment-tree";

interface MinuteMetrics {
    readonly peakMs: number;
    readonly errors: number;
}

const mergeMetrics: SegmentCombine<MinuteMetrics> = (a, b) => ({
    peakMs: Math.max(a.peakMs, b.peakMs),
    errors: a.errors + b.errors,
});

const identity: MinuteMetrics = { peakMs: Number.NEGATIVE_INFINITY, errors: 0 };

// 6 one-minute telemetry buckets (minutes 0..5).
const windowTree = new SegmentTree<MinuteMetrics>(
    [
        { peakMs: 42, errors: 0 },
        { peakMs: 68, errors: 1 },
        { peakMs: 195, errors: 4 },
        { peakMs: 84, errors: 0 },
        { peakMs: 112, errors: 2 },
        { peakMs: 55, errors: 0 },
    ],
    mergeMetrics,
    identity
);

const fmt = (m: MinuteMetrics | undefined): string =>
    m ? `peak=${m.peakMs}ms, errors=${m.errors}` : "none";

console.log(`Initial window [0..5]: ${fmt(windowTree.query(0, 5))}`);
console.log(`Sub-window [3..5]: ${fmt(windowTree.query(3, 5))}`);

// Late-arriving telemetry updates minute 4 with a new spike.
windowTree.set(4, { peakMs: 240, errors: 5 });

console.log(`Updated sub-window [3..5]: ${fmt(windowTree.query(3, 5))}`);
console.log(`Updated full window [0..5]: ${fmt(windowTree.query(0, 5))}`);
console.log(`Minute 4 leaf: ${fmt(windowTree.at(4))}`);
