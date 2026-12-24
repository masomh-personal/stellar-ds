import { SinglyLinkedList } from "../src/singly-linked-list.js";
import { createRng, randInt } from "./helpers/rng.js";

describe("SinglyLinkedList", () => {
    describe("Basics", () => {
        test("pushes, peeks, pops and reverses", () => {
            const expected = [3, 1, 3, [2, 1]];
            const list = SinglyLinkedList.from([2, 3]).pushFront(1).reverse();
            const result = [
                list.peekFront(),
                list.peekBack(),
                list.popFront(),
                list.toArray(),
            ];
            expect(result).toEqual(expected);
            expect(list.pushBack(0).peekBack()).toBe(0);
        });
    });

    describe("Edge Cases", () => {
        test("empty reads and draining to reuse", () => {
            const expected = [undefined, undefined, undefined, 1, 2];
            const list = new SinglyLinkedList<number>();
            const empty = [list.popFront(), list.peekFront(), list.peekBack()];
            list.pushBack(1).popFront();
            list.pushBack(1).pushBack(2);
            const result = [...empty, list.peekFront(), list.peekBack()];
            expect(result).toEqual(expected);
        });

        test("reverse of fewer than two values keeps iterators valid", () => {
            const expected = [1];
            const list = SinglyLinkedList.from([1]);
            const iterator = list[Symbol.iterator]();
            list.reverse();
            const result = [...iterator];
            expect(result).toEqual(expected);
        });

        test("reverse of two values invalidates iterators", () => {
            const list = SinglyLinkedList.from([1, 2]);
            const iterator = list[Symbol.iterator]();
            list.reverse();
            expect(() => iterator.next()).toThrow(
                /SinglyLinkedList was modified during iteration/
            );
        });
    });

    describe("Stress Tests", () => {
        test("matches a native array", () => {
            const rng = createRng(2103);
            const list = new SinglyLinkedList<number>();
            const model: number[] = [];
            for (let step = 0; step < 5000; step++) {
                const operation = randInt(rng, 8);
                if (operation < 2) {
                    list.pushBack(step);
                    model.push(step);
                } else if (operation < 4) {
                    list.pushFront(step);
                    model.unshift(step);
                } else if (operation < 7) {
                    expect(list.popFront()).toBe(model.shift() as number);
                } else {
                    list.reverse();
                    model.reverse();
                }
                expect(list.peekBack()).toBe(model.at(-1) as number);
            }
            const expected = model;
            const result = list.toArray();
            expect(result).toEqual(expected);
        });
    });
});
