import { createRng, randInt } from "./helpers/rng.js";
import { BinaryHeap } from "../src/heap.js";

interface ScheduledJob {
    id: string;
    priority: number;
}

describe("BinaryHeap", () => {
    describe("Basics", () => {
        test("min-heap pops numbers in ascending order", () => {
            const heap = BinaryHeap.min();
            heap.push(5).push(1).push(4).push(2).push(3);

            const expected = [1, 2, 3, 4, 5];
            const result = [...heap.drain()];
            expect(result).toEqual(expected);
        });

        test("max-heap pops numbers in descending order", () => {
            const heap = BinaryHeap.max();
            heap.push(5).push(1).push(4).push(2).push(3);

            const expected = [5, 4, 3, 2, 1];
            const result = [...heap.drain()];
            expect(result).toEqual(expected);
        });

        test("min-heap and max-heap support strings out of the box", () => {
            const minStrings = BinaryHeap.min([
                "delta",
                "alpha",
                "charlie",
                "bravo",
            ]);
            const expectedMin = ["alpha", "bravo", "charlie", "delta"];
            const minResult = [...minStrings.drain()];
            expect(minResult).toEqual(expectedMin);

            const maxStrings = BinaryHeap.max([
                "delta",
                "alpha",
                "charlie",
                "bravo",
            ]);
            const expectedMax = ["delta", "charlie", "bravo", "alpha"];
            const maxResult = [...maxStrings.drain()];
            expect(maxResult).toEqual(expectedMax);
        });

        test("peek returns root without removing it", () => {
            const heap = BinaryHeap.min([10, 3, 7]);

            const expected = 3;
            const result = heap.peek();
            expect(result).toBe(expected);
            expect(heap.size).toBe(3);
        });

        test("supports custom object comparators for priority queues", () => {
            const byPriority = (a: ScheduledJob, b: ScheduledJob): number =>
                a.priority - b.priority;
            const jobs: ScheduledJob[] = [
                { id: "email", priority: 3 },
                { id: "billing", priority: 1 },
                { id: "analytics", priority: 2 },
            ];

            const minQueue = BinaryHeap.min(byPriority, jobs);
            const expectedMin = ["billing", "analytics", "email"];
            const minResult = [...minQueue.drain()].map((job) => job.id);
            expect(minResult).toEqual(expectedMin);

            const maxQueue = BinaryHeap.max(byPriority, jobs);
            const expectedMax = ["email", "analytics", "billing"];
            const maxResult = [...maxQueue.drain()].map((job) => job.id);
            expect(maxResult).toEqual(expectedMax);
        });

        test("from builds a valid heap via Floyd bottom-up heapify", () => {
            const ascending = (a: number, b: number): number => {
                if (a < b) return -1;
                return a > b ? 1 : 0;
            };
            const heap = BinaryHeap.from([9, 2, 7, 1, 5, 3], ascending);

            const expected = [1, 2, 3, 5, 7, 9];
            const result = heap.toSortedArray();
            expect(result).toEqual(expected);
            expect(heap.size).toBe(6);
        });

        test("replace swaps the root and restores heap order in one pass", () => {
            const heap = BinaryHeap.min([2, 5, 8]);

            const expectedRemoved = 2;
            const removedResult = heap.replace(6);
            expect(removedResult).toBe(expectedRemoved);

            const expectedOrder = [5, 6, 8];
            const orderResult = heap.toSortedArray();
            expect(orderResult).toEqual(expectedOrder);
        });

        test("toSortedArray does not mutate the heap", () => {
            const heap = BinaryHeap.max([4, 1, 9, 2]);

            const expected = [9, 4, 2, 1];
            const result = heap.toSortedArray();
            expect(result).toEqual(expected);
            expect(heap.size).toBe(4);
            expect(heap.peek()).toBe(9);
        });

        test("Symbol.iterator yields internal heap order without mutating", () => {
            const heap = BinaryHeap.min([5, 2, 8, 1]);

            const expected = heap.toArray();
            const result = [...heap];
            expect(result).toEqual(expected);
            expect(heap.size).toBe(4);
        });
    });

    describe("Edge Cases", () => {
        test("sorted snapshots honor undefined priority without consuming entries", () => {
            const heap = new BinaryHeap<number | undefined>(
                (a, b) => (a ?? 0) - (b ?? 0),
                [1, undefined, 2, undefined]
            );
            const expected = [undefined, undefined, 1, 2];
            const result = heap.toSortedArray();
            expect(result).toEqual(expected);
            expect([...heap.drain()]).toEqual(expected);
        });
        test("constructor validates comparator and throws descriptive TypeError", () => {
            expect(
                () =>
                    new BinaryHeap<number>(
                        "bad" as unknown as (a: number, b: number) => number
                    )
            ).toThrow(TypeError);
            expect(
                () =>
                    new BinaryHeap<number>(
                        null as unknown as (a: number, b: number) => number
                    )
            ).toThrow(/BinaryHeap requires a comparator function/);
        });

        test("empty heap reports size 0, isEmpty true, and undefined for peek/pop", () => {
            const heap = BinaryHeap.min();

            const expected = [undefined, undefined];
            const result = [heap.peek(), heap.pop()];
            expect(result).toEqual(expected);
            expect(heap.size).toBe(0);
            expect(heap.isEmpty).toBe(true);
        });

        test("single element push and pop leaves heap empty", () => {
            const heap = BinaryHeap.min([42]);

            const expected = 42;
            const result = heap.pop();
            expect(result).toBe(expected);
            expect(heap.isEmpty).toBe(true);
            expect(heap.peek()).toBeUndefined();
        });

        test("replace on an empty heap inserts value and returns undefined", () => {
            const heap = BinaryHeap.min();

            const expected = undefined;
            const result = heap.replace(99);
            expect(result).toBe(expected);
            expect(heap.size).toBe(1);
            expect(heap.peek()).toBe(99);
        });

        test("handles duplicate, negative, Infinity, NaN, and bigint values cleanly", () => {
            const heap = BinaryHeap.min([
                0,
                -5,
                Infinity,
                Number.NaN,
                -Infinity,
                -5,
                0,
                Infinity,
            ]);

            const result = [...heap.drain()];
            expect(result.slice(0, 7)).toEqual([
                -Infinity,
                -5,
                -5,
                0,
                0,
                Infinity,
                Infinity,
            ]);
            expect(Number.isNaN(result[7])).toBe(true);

            const bigHeap = BinaryHeap.min([3n, 1n, 2n]);
            expect([...bigHeap.drain()]).toEqual([1n, 2n, 3n]);
        });

        test("supports undefined as an explicit element with a custom comparator", () => {
            const compareNullable = (
                a: number | undefined,
                b: number | undefined
            ): number => {
                if (a === b) {
                    return 0;
                }
                if (a === undefined) {
                    return -1;
                }
                if (b === undefined) {
                    return 1;
                }
                return a < b ? -1 : 1;
            };
            const heap = new BinaryHeap<number | undefined>(compareNullable, [
                2,
                undefined,
                1,
            ]);

            const expected = [undefined, 1, 2];
            const result = [...heap.drain()];
            expect(result).toEqual(expected);
        });

        test("clear resets size and allows reuse", () => {
            const heap = BinaryHeap.max([1, 2, 3]);
            heap.clear().push(10).push(20);

            const expected = [20, 10];
            const result = [...heap.drain()];
            expect(result).toEqual(expected);
        });

        test("constructor and toArray do not mutate caller arrays", () => {
            const source = [5, 1, 4, 2];
            const expectedSource = [...source];
            const heap = BinaryHeap.min(source);

            heap.pop();
            const copy = heap.toArray();
            copy.push(999);

            const resultSource = source;
            expect(resultSource).toEqual(expectedSource);
            expect(heap.size).toBe(3);
        });

        test("throws Error when modified during iteration or drain", () => {
            const heap = BinaryHeap.min([1, 2, 3]);
            expect(() => {
                for (const _ of heap) {
                    heap.push(0);
                }
            }).toThrow("BinaryHeap was modified during iteration");

            const heap2 = BinaryHeap.min([1, 2, 3]);
            expect(() => {
                for (const _ of heap2.drain()) {
                    heap2.push(0);
                }
            }).toThrow("BinaryHeap was modified during drain()");
        });
    });

    describe("Stress Tests", () => {
        test("maintains exact priority order across 10,000 deterministic values", () => {
            const count = 10_000;
            const values: number[] = [];

            const rng = createRng(123456789);
            for (let i = 0; i < count; i++) {
                values.push(randInt(rng, 20_000) - 10_000);
            }

            const minHeap = BinaryHeap.min(values);
            const expectedMin = [...values].sort((a, b) => a - b);
            const resultMin = [...minHeap.drain()];
            expect(resultMin).toEqual(expectedMin);

            const maxHeap = BinaryHeap.max(values);
            const expectedMax = [...values].sort((a, b) => b - a);
            const resultMax = [...maxHeap.drain()];
            expect(resultMax).toEqual(expectedMax);
        });
    });
});
