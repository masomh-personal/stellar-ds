/**
 * Linear-interpolation quantile on a pre-sorted ascending numeric array.
 */
export function quantile(sorted, p) {
    if (sorted.length === 0) {
        return Number.NaN;
    }
    if (sorted.length === 1) {
        return sorted[0];
    }
    const pos = (sorted.length - 1) * p;
    const base = Math.floor(pos);
    const rest = pos - base;
    const lo = sorted[base];
    const hi = sorted[Math.min(base + 1, sorted.length - 1)];
    return lo + rest * (hi - lo);
}

function round(value, digits = 4) {
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
}

/**
 * Summarizes trial durations (ms) into batch duration, amortized per-op
 * latency (ns/op), and throughput (ops/s).
 */
export function summarizeSamples(samplesMs, opsPerTrial) {
    const sorted = [...samplesMs].sort((a, b) => a - b);
    const p25 = quantile(sorted, 0.25);
    const p50 = quantile(sorted, 0.5);
    const p75 = quantile(sorted, 0.75);
    const p95 = quantile(sorted, 0.95);
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const iqr = p75 - p25;
    const mean = sorted.reduce((acc, v) => acc + v, 0) / sorted.length;

    const toNs = (ms) => (ms * 1_000_000) / opsPerTrial;
    const toOpsPerSec = (ms) =>
        ms > 0 ? Math.round(opsPerTrial / (ms / 1000)) : 0;

    return {
        trials: sorted.length,
        opsPerTrial,
        batchMs: {
            p50: round(p50, 4),
            p95: round(p95, 4),
            min: round(min, 4),
            max: round(max, 4),
            iqr: round(iqr, 4),
            mean: round(mean, 4),
        },
        perOpNs: {
            p50: round(toNs(p50), 2),
            p95: round(toNs(p95), 2),
            min: round(toNs(min), 2),
            max: round(toNs(max), 2),
            iqr: round(toNs(iqr), 2),
        },
        opsPerSec: {
            p50: toOpsPerSec(p50),
            p95: toOpsPerSec(p95),
        },
    };
}
