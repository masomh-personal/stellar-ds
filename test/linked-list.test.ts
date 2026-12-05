import { DoublyLinkedList, ListNode } from "../src/linked-list.js";

describe("DoublyLinkedList", () => {
    describe("Basics", () => {
        test("pushFront, pushBack, popFront, and popBack maintain links", () => {
            const list = new DoublyLinkedList<number>();
            const n2 = list.pushBack(2);
            const n1 = list.pushFront(1);
            const n3 = list.pushBack(3);

            const expectedOrder = [1, 2, 3];
            const arrayResult = list.toArray();
            const iterResult = [...list];
            expect(arrayResult).toEqual(expectedOrder);
            expect(iterResult).toEqual(expectedOrder);
            expect(list.head).toBe(n1);
            expect(list.tail).toBe(n3);
            expect(n2.prev).toBe(n1);
            expect(n2.next).toBe(n3);

            const expectedPopped = [1, 3];
            const poppedResult = [list.popFront(), list.popBack()];
            expect(poppedResult).toEqual(expectedPopped);
            expect(list.peekFront()).toBe(2);
            expect(list.peekBack()).toBe(2);
        });

        test("insertBefore and insertAfter splice in O(1)", () => {
            const list = new DoublyLinkedList<string>();
            const mid = list.pushBack("b");
            const first = list.insertBefore(mid, "a");
            const last = list.insertAfter(mid, "d");
            list.insertBefore(last, "c");

            const expected = ["a", "b", "c", "d"];
            const result = list.toArray();
            expect(result).toEqual(expected);
            expect(list.head).toBe(first);
            expect(list.tail).toBe(last);
        });

        test("moveToFront and moveToBack reorder without allocating", () => {
            const list = new DoublyLinkedList<string>();
            const a = list.pushBack("a");
            const b = list.pushBack("b");
            const c = list.pushBack("c");

            list.moveToFront(c);
            const expectedAfterFront = ["c", "a", "b"];
            const afterFrontResult = list.toArray();
            expect(afterFrontResult).toEqual(expectedAfterFront);
            expect(list.head).toBe(c);
            expect(list.tail).toBe(b);

            list.moveToBack(c);
            expect(list.toArray()).toEqual(["a", "b", "c"]);
            expect(list.head).toBe(a);
            expect(list.tail).toBe(c);

            list.moveToBack(a);
            const expectedAfterBack = ["b", "c", "a"];
            const afterBackResult = list.toArray();
            expect(afterBackResult).toEqual(expectedAfterBack);
            expect(list.head).toBe(b);
            expect(list.tail).toBe(a);
        });

        test("remove detaches middle, head, and tail nodes cleanly", () => {
            const list = new DoublyLinkedList<number>();
            const a = list.pushBack(1);
            const b = list.pushBack(2);
            const c = list.pushBack(3);

            const expectedRemoved = 2;
            const removedResult = list.remove(b);
            expect(removedResult).toBe(expectedRemoved);
            expect(b.prev).toBeUndefined();
            expect(b.next).toBeUndefined();
            expect(list.toArray()).toEqual([1, 3]);

            const expectedRemaining = [1, 3];
            const remainingResult = [list.remove(a), list.remove(c)];
            expect(remainingResult).toEqual(expectedRemaining);
            expect(list.isEmpty).toBe(true);
            expect(list.head).toBeUndefined();
            expect(list.tail).toBeUndefined();
        });

        test("from builds a list in iteration order", () => {
            const list = DoublyLinkedList.from([10, 20, 30]);

            const expected = [10, 20, 30];
            const result = list.toArray();
            expect(result).toEqual(expected);
        });
    });

    describe("Edge Cases", () => {
        test("empty list returns undefined for peeks and pops", () => {
            const list = new DoublyLinkedList<number>();

            const expected = [
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            ];
            const result = [
                list.head,
                list.tail,
                list.peekFront(),
                list.peekBack(),
                list.popFront(),
                list.popBack(),
            ];
            expect(result).toEqual(expected);
            expect(list.size).toBe(0);
            expect(list.isEmpty).toBe(true);
        });

        test("ListNode cannot be constructed directly at runtime", () => {
            expect(() =>
                Reflect.construct(
                    ListNode as unknown as new (...args: unknown[]) => unknown,
                    [1, new DoublyLinkedList<number>(), Symbol("fake")]
                )
            ).toThrow(TypeError);
        });

        test("rejects non-ListNode arguments with TypeError", () => {
            const list = new DoublyLinkedList<number>();
            expect(() =>
                list.remove({} as unknown as ListNode<number>)
            ).toThrow(TypeError);
            expect(() =>
                list.moveToFront(null as unknown as ListNode<number>)
            ).toThrow(/expects a ListNode instance/);
        });

        test("rejects detached nodes with RangeError", () => {
            const list = new DoublyLinkedList<number>();
            const node = list.pushBack(1);
            list.remove(node);

            expect(() => list.remove(node)).toThrow(RangeError);
            expect(() => list.moveToFront(node)).toThrow(/detached ListNode/);
            expect(() => list.insertAfter(node, 2)).toThrow(RangeError);
        });

        test("rejects foreign nodes from another list with RangeError", () => {
            const listA = new DoublyLinkedList<number>();
            const listB = new DoublyLinkedList<number>();
            const nodeInA = listA.pushBack(1);

            expect(() => listB.remove(nodeInA)).toThrow(RangeError);
            expect(() => listB.moveToBack(nodeInA)).toThrow(
                /belonging to a different DoublyLinkedList/
            );
            expect(() => listB.insertBefore(nodeInA, 2)).toThrow(RangeError);
        });

        test("clear detaches all existing node handles", () => {
            const list = new DoublyLinkedList<number>();
            const n1 = list.pushBack(1);
            const n2 = list.pushBack(2);
            list.clear();

            expect(list.isEmpty).toBe(true);
            expect(n1.next).toBeUndefined();
            expect(n2.prev).toBeUndefined();
            expect(() => list.remove(n1)).toThrow(RangeError);
        });

        test("moveToFront on head and moveToBack on tail are valid no-ops", () => {
            const list = new DoublyLinkedList<number>();
            const a = list.pushBack(1);
            const b = list.pushBack(2);
            list.moveToFront(a).moveToBack(b);

            const expected = [1, 2];
            const result = list.toArray();
            expect(result).toEqual(expected);
        });

        test("throws Error when modified during iteration (including current-node removal)", () => {
            const list = DoublyLinkedList.from([1, 2, 3]);
            expect(() => {
                for (const value of list) {
                    if (value === 1) {
                        list.pushBack(4);
                    }
                }
            }).toThrow("DoublyLinkedList was modified during iteration");

            // Removing the current node must throw instead of silently exiting early
            const list2 = new DoublyLinkedList<number>();
            const n1 = list2.pushBack(1);
            list2.pushBack(2);
            expect(() => {
                for (const value of list2) {
                    if (value === 1) {
                        list2.remove(n1);
                    }
                }
            }).toThrow("DoublyLinkedList was modified during iteration");
        });
    });

    describe("Stress Tests", () => {
        test("handles 10,000 push, moveToFront, and remove operations cleanly", () => {
            const list = new DoublyLinkedList<number>();
            const nodes: ListNode<number>[] = [];

            for (let i = 0; i < 10_000; i++) {
                nodes.push(list.pushBack(i));
            }
            expect(list.size).toBe(10_000);

            for (let i = 0; i < nodes.length; i += 10) {
                list.moveToFront(nodes[i] as ListNode<number>);
            }
            expect(list.size).toBe(10_000);

            for (let i = nodes.length - 1; i >= 0; i--) {
                const expected = i;
                const result = list.remove(nodes[i] as ListNode<number>);
                expect(result).toBe(expected);
            }
            expect(list.isEmpty).toBe(true);
        });
    });
});
