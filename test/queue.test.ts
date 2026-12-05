import { Queue } from "../src/queue.js";

describe("Queue", () => {
    describe("Basics", () => {
        test("enqueue, peek, and dequeue follow FIFO order", () => {
            const queue = new Queue<string>();
            queue.enqueue("a").enqueue("b").enqueue("c");

            const expectedPeek = "a";
            const peekResult = queue.peek();
            expect(peekResult).toBe(expectedPeek);

            const expectedDequeued = ["a", "b", "c"];
            const dequeuedResult = [
                queue.dequeue(),
                queue.dequeue(),
                queue.dequeue(),
            ];
            expect(dequeuedResult).toEqual(expectedDequeued);
            expect(queue.isEmpty).toBe(true);
        });

        test("from builds a queue in FIFO order", () => {
            const queue = Queue.from([1, 2, 3]);

            const expected = [1, 2, 3];
            const arrayResult = queue.toArray();
            const iterResult = [...queue];
            expect(arrayResult).toEqual(expected);
            expect(iterResult).toEqual(expected);
        });

        test("clear empties the queue and allows reuse", () => {
            const queue = Queue.from([1, 2, 3]);
            queue.clear().enqueue(42);

            const expected = 42;
            const result = queue.peek();
            expect(result).toBe(expected);
            expect(queue.size).toBe(1);
        });
    });

    describe("Edge Cases", () => {
        test("empty queue returns undefined on peek and dequeue", () => {
            const queue = new Queue<number>();

            const expected = [undefined, undefined];
            const result = [queue.peek(), queue.dequeue()];
            expect(result).toEqual(expected);
            expect(queue.size).toBe(0);
            expect(queue.isEmpty).toBe(true);
        });

        test("validates initialCapacity with Queue-specific TypeError and RangeError", () => {
            expect(() => new Queue("8" as unknown as number)).toThrow(
                TypeError
            );
            expect(() => new Queue(-5)).toThrow(
                /Queue initialCapacity must be a non-negative integer/
            );
            expect(() => new Queue(2.2)).toThrow(RangeError);
            expect(new Queue(32).isEmpty).toBe(true);
        });

        test("supports undefined as an explicit queued element", () => {
            const queue = new Queue<string | undefined>();
            queue.enqueue(undefined).enqueue("ok");

            const expected = [undefined, "ok"];
            const result = [queue.dequeue(), queue.dequeue()];
            expect(result).toEqual(expected);
        });

        test("throws Error when modified during iteration", () => {
            const queue = Queue.from([1, 2, 3]);
            expect(() => {
                for (const value of queue) {
                    if (value === 1) {
                        queue.enqueue(4);
                    }
                }
            }).toThrow("Queue was modified during iteration");
        });
    });

    describe("Stress Tests", () => {
        test("preserves exact FIFO order across 25,000 enqueues and dequeues", () => {
            const queue = new Queue<number>();
            const count = 25_000;
            for (let i = 0; i < count; i++) {
                queue.enqueue(i);
            }
            for (let i = 0; i < count; i++) {
                const expected = i;
                const result = queue.dequeue();
                expect(result).toBe(expected);
            }
            expect(queue.isEmpty).toBe(true);
        });
    });
});
