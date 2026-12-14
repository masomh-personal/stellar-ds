import { createRng, randInt } from "./helpers/rng.js";
import { IndexedBinaryHeap } from "../src/indexed-heap.js";

describe("IndexedBinaryHeap", () => {
    describe("Basics", () => {
        test("supports O(log n) set, reprioritization, delete, and pop", () => {
            const pq = IndexedBinaryHeap.min<string, number>();
            pq.set("render", 10).set("network", 5).set("analytics", 20);

            expect(pq.peek()).toEqual(["network", 5]);
            expect(pq.get("analytics")).toBe(20);

            // Decrease priority of analytics -> becomes root
            pq.set("analytics", 1);
            expect(pq.peek()).toEqual(["analytics", 1]);

            // Increase priority of analytics -> drops below network
            pq.set("analytics", 15);
            expect(pq.peek()).toEqual(["network", 5]);

            const deleted = pq.delete("render");
            expect(deleted).toBe(true);
            expect(pq.delete("missing")).toBe(false);

            const expected: [string, number][] = [
                ["network", 5],
                ["analytics", 15],
            ];
            const result = [...pq.drain()];
            expect(result).toEqual(expected);
        });

        test("max-heap factory orders highest priority first", () => {
            const pq = IndexedBinaryHeap.max<string, number>([
                ["low", 1],
                ["high", 10],
                ["mid", 5],
            ]);

            const expected: [string, number][] = [
                ["high", 10],
                ["mid", 5],
                ["low", 1],
            ];
            const result = pq.toSortedArray();
            expect(result).toEqual(expected);
            expect(pq.size).toBe(3);
        });

        test("from deduplicates keys keeping last value", () => {
            const pq = IndexedBinaryHeap.from<string, number>(
                [
                    ["a", 10],
                    ["b", 5],
                    ["a", 1],
                ],
                (x, y) => x - y
            );

            const expected: [string, number][] = [
                ["a", 1],
                ["b", 5],
            ];
            const result = [...pq.drain()];
            expect(result).toEqual(expected);
        });
    });

    describe("Edge Cases", () => {
        test("empty heap returns undefined and rejects non-function comparator", () => {
            expect(
                () =>
                    new IndexedBinaryHeap(
                        null as unknown as (a: number, b: number) => number
                    )
            ).toThrow(TypeError);

            const pq = IndexedBinaryHeap.min<string, number>();
            const expected = [undefined, undefined, undefined, false, false];
            const result = [
                pq.peek(),
                pq.pop(),
                pq.get("a"),
                pq.has("a"),
                pq.delete("a"),
            ];
            expect(result).toEqual(expected);
            expect(pq.isEmpty).toBe(true);

            // NaN total order and bigint priority support
            const nanPq = IndexedBinaryHeap.min([
                ["nan", Number.NaN],
                ["inf", Infinity],
                ["one", 1],
            ]);
            expect(nanPq.pop()).toEqual(["one", 1]);
            expect(nanPq.pop()).toEqual(["inf", Infinity]);
            const last = nanPq.pop();
            expect(last?.[0]).toBe("nan");
            expect(Number.isNaN(last?.[1])).toBe(true);

            const bigPq = IndexedBinaryHeap.max([
                ["a", 1n],
                ["b", 3n],
                ["c", 2n],
            ]);
            expect(bigPq.pop()).toEqual(["b", 3n]);

            // Custom comparator with static min() and max() factories
            const byScore = (
                a: { score: number },
                b: { score: number }
            ): number => a.score - b.score;
            const customMin = IndexedBinaryHeap.min<string, { score: number }>(
                byScore,
                [
                    ["low", { score: 1 }],
                    ["high", { score: 9 }],
                ]
            );
            expect(customMin.pop()).toEqual(["low", { score: 1 }]);

            const customMax = IndexedBinaryHeap.max<string, { score: number }>(
                byScore,
                [
                    ["low", { score: 1 }],
                    ["high", { score: 9 }],
                ]
            );
            expect(customMax.pop()).toEqual(["high", { score: 9 }]);
        });

        test("clear resets heap and allows reuse", () => {
            const pq = IndexedBinaryHeap.min<string, number>([
                ["a", 3],
                ["b", 1],
            ]);
            pq.clear();
            expect(pq.isEmpty).toBe(true);
            expect(pq.has("a")).toBe(false);

            pq.set("c", 2);
            const expected: [string, number] = ["c", 2];
            const result = pq.pop();
            expect(result).toEqual(expected);
        });

        test("handles arbitrary delete triggering both sift-up and sift-down, duplicate priorities, and custom objects", () => {
            // Craft heap where deleting a mid-tree node swaps with a smaller leaf (sift-up)
            const pq = IndexedBinaryHeap.min<string, number>([
                ["k0", 1],
                ["k1", 50],
                ["k2", 2],
                ["k3", 60],
                ["k4", 70],
                ["k5", 3],
                ["k6", 4],
            ]);
            // Delete k3 (60); last element k6 (4) replaces it and must sift UP above k1 (50)
            expect(pq.delete("k3")).toBe(true);
            expect([...pq.drain()].map(([, v]) => v)).toEqual([
                1, 2, 3, 4, 50, 70,
            ]);

            // Custom job priority with FIFO sequence tie-breaker
            interface Job {
                priority: number;
                seq: number;
            }
            const scheduler = new IndexedBinaryHeap<string, Job>((a, b) =>
                a.priority !== b.priority
                    ? a.priority - b.priority
                    : a.seq - b.seq
            );
            scheduler
                .set("j1", { priority: 2, seq: 1 })
                .set("j2", { priority: 2, seq: 2 })
                .set("j3", { priority: 1, seq: 3 });

            expect([...scheduler.drain()].map(([id]) => id)).toEqual([
                "j3",
                "j1",
                "j2",
            ]);
        });

        test("setting the same priority preserves active iterators", () => {
            const expected: [string, number][] = [["job", 1]];
            const heap = IndexedBinaryHeap.min<string, number>([["job", 1]]);
            const entries = heap[Symbol.iterator]();
            const drain = heap.drain();
            heap.set("job", 1);
            expect([...entries]).toEqual(expected);
            expect([...drain]).toEqual(expected);
        });

        test("throws on concurrent modification during iteration or drain", () => {
            const pq = IndexedBinaryHeap.min<string, number>([
                ["a", 1],
                ["b", 2],
                ["c", 3],
            ]);

            expect(() => {
                for (const [k] of pq) {
                    if (k === "a") {
                        pq.set("d", 4);
                    }
                }
            }).toThrow(/IndexedBinaryHeap was modified during iteration/);

            expect(() => {
                for (const [k] of pq.drain()) {
                    if (k === "a") {
                        pq.set("e", 0);
                    }
                }
            }).toThrow(/IndexedBinaryHeap was modified during drain/);
        });
    });

    describe("Stress Tests", () => {
        test("matches reference Map under 5,000 deterministic set/update/delete/pop ops", () => {
            const pq = IndexedBinaryHeap.min<number, number>();
            const ref = new Map<number, number>();

            const rng = createRng(77777);

            for (let step = 0; step < 5000; step++) {
                const op = randInt(rng, 4);
                const key = randInt(rng, 128);

                if (op === 0 || op === 1) {
                    const val = randInt(rng, 1000);
                    pq.set(key, val);
                    ref.set(key, val);
                } else if (op === 2) {
                    const expected = ref.delete(key);
                    const result = pq.delete(key);
                    expect(result).toBe(expected);
                } else if (ref.size > 0) {
                    const popped = pq.pop() as [number, number];
                    let minVal = Number.POSITIVE_INFINITY;
                    for (const v of ref.values()) {
                        if (v < minVal) {
                            minVal = v;
                        }
                    }
                    expect(popped[1]).toBe(minVal);
                    expect(ref.get(popped[0])).toBe(minVal);
                    ref.delete(popped[0]);
                }
            }

            const expectedValues = [...ref.values()].sort((a, b) => a - b);
            const resultValues = [...pq.drain()].map(([, v]) => v);
            expect(resultValues).toEqual(expectedValues);
        });
    });
});
