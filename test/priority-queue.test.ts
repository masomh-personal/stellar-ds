import { PriorityQueue } from "../src/priority-queue.js";
import { createRng, randInt } from "./helpers/rng.js";

describe("PriorityQueue", () => {
    describe("Basics", () => {
        test("equal priorities leave first in, first out in min and max", () => {
            const expected = ["a", "b", "c", "d", "e"];
            const byNothing = (): number => 0;
            const min = PriorityQueue.min<string>(byNothing, expected);
            const max = PriorityQueue.max<string>(byNothing, expected);
            const result = [min.toArray(), max.toArray()];
            expect(result).toEqual([expected, expected]);
        });

        test("default factories order values and peek does not remove", () => {
            const expected = [1, 3, 1];
            const min = PriorityQueue.min([2, 3, 1]);
            const max = PriorityQueue.max([2, 3, 1]);
            const result = [min.peek(), max.peek(), min.dequeue()];
            expect(result).toEqual(expected);
        });

        test("iteration does not consume the queue", () => {
            const expected = [1, 2, 3];
            const queue = PriorityQueue.from([3, 1, 2], (a, b) => a - b);
            const result = [...queue];
            expect(result).toEqual(expected);
            expect(queue.size).toBe(3);
        });
    });

    describe("Edge Cases", () => {
        test("invalid comparators name PriorityQueue", () => {
            const bad = 1 as unknown as () => number;
            expect(() => new PriorityQueue(bad)).toThrow(/PriorityQueue/);
            expect(() => PriorityQueue.from([1], bad)).toThrow(TypeError);
        });

        test("min and max reject invalid comparators by name", () => {
            const message = /PriorityQueue requires a comparator function/;
            for (const factory of [PriorityQueue.min, PriorityQueue.max]) {
                const create = factory as (...args: unknown[]) => unknown;
                for (const bad of [null, undefined, 5, {}, [3]]) {
                    expect(() => create(bad, [1, 2])).toThrow(message);
                }
                for (const bad of [null, 5, {}]) {
                    expect(() => create(bad)).toThrow(message);
                }
            }
        });

        test("empty reads and stored undefined", () => {
            const expected = [undefined, undefined, 1, undefined, 0];
            const queue = new PriorityQueue<number | undefined>(() => 0);
            const empty = queue.dequeue();
            queue.enqueue(undefined);
            const size = queue.size;
            const result = [
                empty,
                queue.peek(),
                size,
                queue.dequeue(),
                queue.size,
            ];
            expect(result).toEqual(expected);
        });
    });

    describe("Stress Tests", () => {
        test("matches a stably sorted array", () => {
            const rng = createRng(2101);
            const queue = new PriorityQueue<{ rank: number }>(
                (a, b) => a.rank - b.rank
            );
            const model: { rank: number }[] = [];
            for (let step = 0; step < 5000; step++) {
                if (randInt(rng, 3) < 2) {
                    const item = { rank: randInt(rng, 16) };
                    queue.enqueue(item);
                    model.push(item);
                    model.sort((a, b) => a.rank - b.rank);
                } else {
                    const expected = model.shift();
                    const result = queue.dequeue();
                    expect(result).toBe(expected as { rank: number });
                }
            }
            const expected = model;
            const result = queue.toArray();
            expect(result).toEqual(expected);
        });
    });
});
