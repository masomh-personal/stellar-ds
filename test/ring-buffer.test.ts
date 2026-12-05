import { RingBuffer } from "../src/ring-buffer.js";

describe("RingBuffer", () => {
    describe("Basics", () => {
        test("retains up to capacity elements and overwrites oldest when full", () => {
            const rb = new RingBuffer<number>(3);
            rb.push(1).push(2).push(3).push(4).push(5);

            const expected = [3, 4, 5];
            const arrayResult = rb.toArray();
            const iterResult = [...rb];
            expect(arrayResult).toEqual(expected);
            expect(iterResult).toEqual(expected);
            expect(rb.size).toBe(3);
            expect(rb.capacity).toBe(3);
            expect(rb.isFull).toBe(true);
            expect(rb.peekFront()).toBe(3);
            expect(rb.peekBack()).toBe(5);
        });

        test("from keeps the most recent capacity elements", () => {
            const rb = RingBuffer.from(["a", "b", "c", "d", "e"], 3);

            const expected = ["c", "d", "e"];
            const result = rb.toArray();
            expect(result).toEqual(expected);
        });

        test("supports popFront, popBack, and positive/negative at indexing", () => {
            const rb = RingBuffer.from([10, 20, 30, 40], 4);

            const expectedAt = [
                10,
                30,
                40,
                10,
                undefined,
                undefined,
                undefined,
            ];
            const atResult = [
                rb.at(0),
                rb.at(2),
                rb.at(-1),
                rb.at(-4),
                rb.at(4),
                rb.at(-5),
                rb.at(1.5),
            ];
            expect(atResult).toEqual(expectedAt);

            const expectedPops = [10, 40];
            const popResult = [rb.popFront(), rb.popBack()];
            expect(popResult).toEqual(expectedPops);
            expect(rb.toArray()).toEqual([20, 30]);
            expect(rb.isFull).toBe(false);
        });
    });

    describe("Edge Cases", () => {
        test("empty ring buffer returns undefined on reads and pops", () => {
            const rb = new RingBuffer<number>(4);

            const expected = [
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            ];
            const result = [
                rb.peekFront(),
                rb.peekBack(),
                rb.popFront(),
                rb.popBack(),
                rb.at(0),
            ];
            expect(result).toEqual(expected);
            expect(rb.size).toBe(0);
            expect(rb.isEmpty).toBe(true);
            expect(rb.isFull).toBe(false);
        });

        test("validates capacity with TypeError and RangeError split", () => {
            expect(() => new RingBuffer("3" as unknown as number)).toThrow(
                TypeError
            );
            expect(() => new RingBuffer(0)).toThrow(RangeError);
            expect(() => new RingBuffer(-3)).toThrow(RangeError);
            expect(() => new RingBuffer(2.5)).toThrow(RangeError);
            expect(() => new RingBuffer(Number.NaN)).toThrow(RangeError);
            expect(() => new RingBuffer(Number.POSITIVE_INFINITY)).toThrow(
                RangeError
            );
            expect(() => new RingBuffer(2 ** 30 + 1)).toThrow(
                /RingBuffer capacity must be a positive integer/
            );
        });

        test("supports capacity of 1 and popBack after overwrite cleanly", () => {
            const rb = new RingBuffer<string>(1);
            rb.push("first").push("second");

            const expected = ["second"];
            const result = rb.toArray();
            expect(result).toEqual(expected);
            expect(rb.popBack()).toBe("second");
            expect(rb.isEmpty).toBe(true);

            // Multi-element overwrite followed by popBack wraparound
            const rb3 = new RingBuffer<number>(3);
            rb3.push(1).push(2).push(3).push(4).push(5); // head wrapped to index 2 -> [3, 4, 5]
            expect(rb3.popBack()).toBe(5);
            expect(rb3.popBack()).toBe(4);
            expect(rb3.popBack()).toBe(3);
            expect(rb3.popBack()).toBe(undefined);
        });

        test("supports undefined as an explicit stored value", () => {
            const rb = new RingBuffer<number | undefined>(3);
            rb.push(undefined).push(1).push(undefined);

            const expected = [undefined, 1, undefined];
            const result = rb.toArray();
            expect(result).toEqual(expected);
            expect(rb.size).toBe(3);
            expect(rb.popFront()).toBe(undefined);
            expect(rb.size).toBe(2);
        });

        test("clear resets elements while preserving capacity", () => {
            const rb = RingBuffer.from([1, 2, 3], 3);
            rb.clear();

            expect(rb.isEmpty).toBe(true);
            expect(rb.size).toBe(0);
            expect(rb.capacity).toBe(3);

            rb.push(9).push(10);
            const expected = [9, 10];
            const result = rb.toArray();
            expect(result).toEqual(expected);
        });

        test("toArray returns a fresh copy that does not mutate the buffer", () => {
            const rb = RingBuffer.from([1, 2], 3);
            const copy = rb.toArray();
            copy.push(99);

            const expected = [1, 2];
            const result = rb.toArray();
            expect(result).toEqual(expected);
        });

        test("throws on concurrent modification during iteration", () => {
            const rb = RingBuffer.from([1, 2, 3], 3);

            expect(() => {
                for (const item of rb) {
                    if (item === 2) {
                        rb.push(4);
                    }
                }
            }).toThrow(/RingBuffer was modified during iteration/);
        });
    });

    describe("Stress Tests", () => {
        test("matches reference bounded array under 10,000 deterministic mixed ops", () => {
            const capacity = 17; // non-power-of-2 capacity
            const rb = new RingBuffer<number>(capacity);
            const ref: number[] = [];

            let seed = 987654321;
            const nextRand = (): number => {
                seed = (seed * 1664525 + 1013904223) >>> 0;
                return seed;
            };

            for (let step = 0; step < 10_000; step++) {
                const op = nextRand() % 5;
                if (op < 3) {
                    rb.push(step);
                    if (ref.length === capacity) {
                        ref.shift();
                    }
                    ref.push(step);
                } else if (op === 3) {
                    const expected = ref.shift();
                    const result = rb.popFront();
                    expect(result).toBe(expected);
                } else {
                    const expected = ref.pop();
                    const result = rb.popBack();
                    expect(result).toBe(expected);
                }

                if (step % 250 === 0) {
                    expect(rb.toArray()).toEqual(ref);
                    expect(rb.size).toBe(ref.length);
                    expect(rb.peekFront()).toBe(ref[0]);
                    expect(rb.peekBack()).toBe(ref[ref.length - 1]);
                }
            }

            const expected = ref;
            const result = rb.toArray();
            expect(result).toEqual(expected);
        });
    });
});
