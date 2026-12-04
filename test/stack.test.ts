import { Stack } from "../src/stack.js";

describe("Stack", () => {
    describe("Basics", () => {
        test("push, peek, and pop follow LIFO order", () => {
            const stack = new Stack<number>();
            stack.push(1).push(2).push(3);

            const expectedPeek = 3;
            const peekResult = stack.peek();
            expect(peekResult).toBe(expectedPeek);

            const expectedPopped = [3, 2, 1];
            const poppedResult = [stack.pop(), stack.pop(), stack.pop()];
            expect(poppedResult).toEqual(expectedPopped);
            expect(stack.isEmpty).toBe(true);
        });

        test("from and constructor initialize with last iterable element on top", () => {
            const stack = Stack.from(["a", "b", "c"]);

            const expected = ["c", "b", "a"];
            const arrayResult = stack.toArray();
            const iterResult = [...stack];
            expect(arrayResult).toEqual(expected);
            expect(iterResult).toEqual(expected);
        });

        test("clear resets stack and allows reuse", () => {
            const stack = Stack.from([10, 20, 30]);
            stack.clear().push(99);

            const expected = 99;
            const result = stack.peek();
            expect(result).toBe(expected);
            expect(stack.size).toBe(1);
        });
    });

    describe("Edge Cases", () => {
        test("empty stack returns undefined on peek and pop", () => {
            const stack = new Stack<string>();

            const expected = [undefined, undefined];
            const result = [stack.peek(), stack.pop()];
            expect(result).toEqual(expected);
            expect(stack.size).toBe(0);
            expect(stack.isEmpty).toBe(true);
        });

        test("supports storing undefined as an explicit element", () => {
            const stack = new Stack<number | undefined>();
            stack.push(1).push(undefined).push(2);

            const expected = [2, undefined, 1];
            const result = [stack.pop(), stack.pop(), stack.pop()];
            expect(result).toEqual(expected);
            expect(stack.isEmpty).toBe(true);
        });

        test("toArray returns a fresh copy that does not mutate stack", () => {
            const stack = Stack.from([1, 2, 3]);
            const copy = stack.toArray();
            copy.push(999);

            const expected = [3, 2, 1];
            const result = stack.toArray();
            expect(result).toEqual(expected);
            expect(stack.size).toBe(3);
        });

        test("throws Error when modified during iteration", () => {
            const stack = Stack.from([1, 2, 3]);
            expect(() => {
                for (const item of stack) {
                    if (item === 3) {
                        stack.push(4);
                    }
                }
            }).toThrow("Stack was modified during iteration");
        });

        test("clear on empty stack does not invalidate an active iterator", () => {
            const stack = new Stack<number>();
            const iter = stack[Symbol.iterator]();
            stack.clear();

            const expected = { value: undefined, done: true as const };
            const result = iter.next();
            expect(result).toEqual(expected);
        });
    });

    describe("Stress Tests", () => {
        test("handles 20,000 push/pop cycles accurately", () => {
            const stack = new Stack<number>();
            const count = 20_000;
            for (let i = 0; i < count; i++) {
                stack.push(i);
            }

            expect(stack.size).toBe(count);
            for (let i = count - 1; i >= 0; i--) {
                const expected = i;
                const result = stack.pop();
                expect(result).toBe(expected);
            }
            expect(stack.isEmpty).toBe(true);
        });
    });
});
