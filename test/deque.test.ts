import { createRng, randInt } from "./helpers/rng.js";
import { Deque } from "../src/deque.js";

describe("Deque", () => {
    describe("Basics", () => {
        test("supports O(1) push and pop at both ends", () => {
            const deque = new Deque<number>();
            deque.pushBack(2).pushBack(3).pushFront(1).pushFront(0);

            const expectedOrder = [0, 1, 2, 3];
            const arrayResult = deque.toArray();
            const iterResult = [...deque];
            expect(arrayResult).toEqual(expectedOrder);
            expect(iterResult).toEqual(expectedOrder);

            const expectedEnds = [0, 3];
            const poppedEnds = [deque.popFront(), deque.popBack()];
            expect(poppedEnds).toEqual(expectedEnds);
            expect(deque.toArray()).toEqual([1, 2]);
        });

        test("from builds a deque in iteration order", () => {
            const deque = Deque.from(["a", "b", "c"]);

            const expected = ["a", "c"];
            const result = [deque.peekFront(), deque.peekBack()];
            expect(result).toEqual(expected);
            expect(deque.size).toBe(3);
        });

        test("at supports positive and negative indices", () => {
            const deque = Deque.from([10, 20, 30, 40]);

            const expected = [10, 30, 40, 10, undefined, undefined, undefined];
            const result = [
                deque.at(0),
                deque.at(2),
                deque.at(-1),
                deque.at(-4),
                deque.at(4),
                deque.at(-5),
                deque.at(1.5),
            ];
            expect(result).toEqual(expected);
        });
    });

    describe("Edge Cases", () => {
        test("at() is undefined at and beyond size and capacity", () => {
            const deque = Deque.from([1, 2, 3]);
            const expected = [undefined, undefined, undefined, undefined];
            const result = [
                deque.at(3),
                deque.at(16),
                deque.at(19),
                deque.at(-4),
            ];
            expect(result).toEqual(expected);
        });

        test("at(capacity) on a full deque does not wrap to the front", () => {
            const items = Array.from({ length: 16 }, (_, i) => i);
            const deque = Deque.from(items);
            const result = deque.at(16);
            expect(result).toBeUndefined();
        });

        test("empty deque returns undefined on reads and pops", () => {
            const deque = new Deque<number>();

            const expected = [
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            ];
            const result = [
                deque.peekFront(),
                deque.peekBack(),
                deque.popFront(),
                deque.popBack(),
                deque.at(0),
            ];
            expect(result).toEqual(expected);
            expect(deque.size).toBe(0);
            expect(deque.isEmpty).toBe(true);
        });

        test("validates initialCapacity with TypeError and RangeError split", () => {
            expect(() => new Deque("16" as unknown as number)).toThrow(
                TypeError
            );
            expect(() => new Deque(-1)).toThrow(RangeError);
            expect(() => new Deque(1.5)).toThrow(RangeError);
            expect(() => new Deque(Number.NaN)).toThrow(RangeError);
            expect(() => new Deque(Number.POSITIVE_INFINITY)).toThrow(
                RangeError
            );
            expect(() => new Deque(2 ** 30 + 1)).toThrow(
                /Deque initialCapacity must be a non-negative integer/
            );
            expect(new Deque(0).isEmpty).toBe(true);
            expect(new Deque(50).isEmpty).toBe(true);
        });

        test("handles grow/shrink hysteresis across 16/32/64 boundaries with pushFront wraparound", () => {
            const deque = new Deque<number>(16);
            // Grow past 16 -> 32 -> 64 -> 128 via alternating front/back pushes
            for (let i = 0; i < 70; i++) {
                if (i % 2 === 0) {
                    deque.pushFront(i);
                } else {
                    deque.pushBack(i);
                }
            }
            const snapshot = deque.toArray();
            expect(snapshot.length).toBe(70);
            // Drain down past 32 -> 16 -> 8 (triggering multiple hysteresis shrinks)
            for (let i = 0; i < 65; i++) {
                expect(deque.popFront()).toBe(snapshot[i]);
            }
            expect(deque.toArray()).toEqual(snapshot.slice(65));
            // Grow back again via pushFront to confirm ring integrity after shrinks
            for (let i = 0; i < 35; i++) {
                deque.pushFront(1000 + i);
            }
            expect(deque.size).toBe(40);
            expect(deque.peekFront()).toBe(1034);
            expect(deque.peekBack()).toBe(snapshot[69]);
        });

        test("wraps around ring buffer boundaries and preserves order across resize", () => {
            const deque = new Deque<number>(16);
            for (let i = 0; i < 12; i++) {
                deque.pushBack(i);
            }
            for (let i = 0; i < 8; i++) {
                const expected = i;
                const result = deque.popFront();
                expect(result).toBe(expected);
            }
            for (let i = 12; i < 42; i++) {
                deque.pushBack(i);
            }

            const expected = Array.from({ length: 34 }, (_, idx) => idx + 8);
            const result = deque.toArray();
            expect(result).toEqual(expected);
        });

        test("handles pushFront wrap-around and hysteresis shrinking cleanly", () => {
            const deque = new Deque<number>();
            for (let i = 0; i < 100; i++) {
                deque.pushFront(i);
            }
            for (let i = 99; i >= 5; i--) {
                const expected = i;
                const result = deque.popFront();
                expect(result).toBe(expected);
            }

            const expected = [4, 3, 2, 1, 0];
            const result = deque.toArray();
            expect(result).toEqual(expected);
        });

        test("supports undefined as an explicit stored value", () => {
            const deque = new Deque<number | undefined>();
            deque.pushBack(undefined).pushFront(1).pushBack(2);

            const expected = [1, undefined, 2];
            const result = [
                deque.popFront(),
                deque.popFront(),
                deque.popFront(),
            ];
            expect(result).toEqual(expected);
        });

        test("clear resets deque and allows reuse", () => {
            const deque = Deque.from([1, 2, 3, 4]);
            deque.clear().pushFront(9);

            const expected = [9, 9];
            const result = [deque.peekFront(), deque.peekBack()];
            expect(result).toEqual(expected);
            expect(deque.size).toBe(1);
        });

        test("throws Error when modified during iteration", () => {
            const deque = Deque.from([1, 2, 3]);
            expect(() => {
                for (const value of deque) {
                    if (value === 1) {
                        deque.popBack();
                    }
                }
            }).toThrow("Deque was modified during iteration");
        });
    });

    describe("Stress Tests", () => {
        test("matches reference array across 10,000 deterministic mixed operations", () => {
            const deque = new Deque<number>();
            const reference: number[] = [];

            const rng = createRng(987654321);

            for (let i = 0; i < 10_000; i++) {
                const op = randInt(rng, 4);
                if (op === 0) {
                    deque.pushBack(i);
                    reference.push(i);
                } else if (op === 1) {
                    deque.pushFront(i);
                    reference.unshift(i);
                } else if (op === 2) {
                    const expected = reference.shift();
                    const result = deque.popFront();
                    expect(result).toBe(expected);
                } else {
                    const expected = reference.pop();
                    const result = deque.popBack();
                    expect(result).toBe(expected);
                }
            }

            const expected = reference;
            const result = deque.toArray();
            expect(result).toEqual(expected);
        });
    });
});
