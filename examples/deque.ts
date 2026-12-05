import { Deque } from "stellar-ds/deque";

interface LatencySample {
    readonly timestampMs: number;
    readonly latencyMs: number;
}

class SlidingMaxLatency {
    readonly #windowMs: number;
    // Stores samples in strictly decreasing latency order from front to back.
    readonly #candidates = new Deque<LatencySample>();

    constructor(windowMs: number) {
        this.#windowMs = windowMs;
    }

    record(sample: LatencySample): number {
        const cutoff = sample.timestampMs - this.#windowMs;

        // 1. Evict samples that fell outside the trailing time window.
        while (true) {
            const oldest = this.#candidates.peekFront();
            if (!oldest || oldest.timestampMs >= cutoff) break;
            this.#candidates.popFront();
        }

        // 2. Evict slower-or-equal samples from the back; they can never be max.
        while (true) {
            const newest = this.#candidates.peekBack();
            if (!newest || newest.latencyMs > sample.latencyMs) break;
            this.#candidates.popBack();
        }

        this.#candidates.pushBack(sample);
        return this.#candidates.peekFront()?.latencyMs ?? sample.latencyMs;
    }
}

const detector = new SlidingMaxLatency(5_000);
const stream: LatencySample[] = [
    { timestampMs: 1_000, latencyMs: 42 },
    { timestampMs: 2_000, latencyMs: 185 },
    { timestampMs: 3_500, latencyMs: 96 },
    { timestampMs: 5_000, latencyMs: 120 },
    { timestampMs: 7_200, latencyMs: 64 }, // 185ms at t=2000 expires here
    { timestampMs: 8_500, latencyMs: 58 },
];

for (const sample of stream) {
    const windowMax = detector.record(sample);
    const alert = windowMax > 150 ? " [ALERT]" : "";
    console.log(
        `t=${sample.timestampMs}ms sample=${sample.latencyMs}ms -> 5s max=${windowMax}ms${alert}`
    );
}
