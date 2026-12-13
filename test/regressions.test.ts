import { defaultCompare } from "../src/compare.js";
import { Deque } from "../src/deque.js";
import { BinaryHeap } from "../src/heap.js";
import { IntervalTree } from "../src/interval-tree.js";
import { LFUCache } from "../src/lfu-cache.js";
import { Queue } from "../src/queue.js";
import { RadixTree } from "../src/radix-tree.js";
import { SortedArray } from "../src/sorted-array.js";

/**
 * Minimized regression fixtures for subtle edge cases and past defects.
 * Every minimized counterexample from differential/invariant fuzzing belongs here.
 */
describe("Regression Fixtures", () => {
    describe("Edge Cases", () => {
        test("LFUCache deleting the sole minFreq entry across a large frequency gap updates minFreq in O(1)", () => {
            const cache = new LFUCache<string, number>(3);
            cache.set("hotA", 1);
            cache.set("hotB", 2);
            cache.set("cold", 3);

            // Create a wide frequency gap: hotA=11, hotB=6, cold=1
            for (let i = 0; i < 10; i++) cache.get("hotA");
            for (let i = 0; i < 5; i++) cache.get("hotB");

            // Delete the sole entry in minFreq=1 bucket; next minFreq must jump to 6 (hotB)
            expect(cache.delete("cold")).toBe(true);
            cache.set("mid", 4);
            cache.get("mid"); // freq=2
            cache.get("mid"); // freq=3
            cache.get("mid"); // freq=4
            cache.get("mid"); // freq=5
            cache.get("mid"); // freq=6
            cache.get("mid"); // freq=7

            // Inserting a 4th key must evict hotB (freq=6), not hotA (11) or mid (7)
            cache.set("newKey", 5);

            const expected = {
                hotA: true,
                hotB: false,
                mid: true,
                newKey: true,
            };
            const result = {
                hotA: cache.has("hotA"),
                hotB: cache.has("hotB"),
                mid: cache.has("mid"),
                newKey: cache.has("newKey"),
            };
            expect(result).toEqual(expected);
        });

        test("RadixTree split-and-merge corner cases preserve empty key, sibling compression, and longestPrefixOf", () => {
            const tree = new RadixTree<string>();
            tree.set("", "root");
            tree.set("romane", "1");
            tree.set("romanus", "2");
            tree.set("romulus", "3");
            tree.set("rubens", "4");

            // Delete keys that force upward path re-compression across multiple levels
            expect(tree.delete("romanus")).toBe(true);
            expect(tree.delete("romulus")).toBe(true);
            expect(tree.delete("rubens")).toBe(true);

            const expectedEntries: [string, string][] = [
                ["", "root"],
                ["romane", "1"],
            ];
            const resultEntries = tree.toArray();
            expect(resultEntries).toEqual(expectedEntries);
            expect(tree.longestPrefixOf("roman")).toEqual(["", "root"]);
            expect(tree.longestPrefixOf("romane/extra")).toEqual([
                "romane",
                "1",
            ]);
        });

        test("BinaryHeap and SortedArray handle comparator ties while preserving object identity and stability", () => {
            interface Item {
                key: number;
                tag: string;
            }
            const a: Item = { key: 1, tag: "first" };
            const b: Item = { key: 1, tag: "second" };
            const c: Item = { key: 1, tag: "third" };

            const sorted = SortedArray.from([a, b, c], (x, y) => x.key - y.key);
            const expectedOrder = [a, b, c];
            const resultOrder = sorted.toArray();
            expect(resultOrder).toEqual(expectedOrder);

            const heap = new BinaryHeap<Item>((x, y) => x.key - y.key);
            heap.push(a).push(b).push(c);
            const drained = [...heap.drain()];
            expect(drained).toHaveLength(3);
            expect(new Set(drained)).toEqual(new Set([a, b, c]));
        });

        test("IntervalTree maintains accurate subtree max after deleting the widest interval at root", () => {
            const tree = IntervalTree.from<string>([
                [10, 100, "wide"],
                [5, 20, "left"],
                [15, 25, "right"],
                [1, 8, "far-left"],
                [12, 18, "mid"],
            ]);

            expect(tree.delete(10, 100)).toBe(true);

            const expectedAt50: [number, number, string][] = [];
            const resultAt50 = [...tree.atPoint(50)];
            expect(resultAt50).toEqual(expectedAt50);

            const expectedAt16: [number, number, string][] = [
                [5, 20, "left"],
                [12, 18, "mid"],
                [15, 25, "right"],
            ];
            const resultAt16 = [...tree.atPoint(16)];
            expect(resultAt16).toEqual(expectedAt16);
        });

        test("Deque and Queue handle wraparound growth, shrinkage, and post-drain reuse without losing elements", () => {
            const queue = new Queue<number | undefined>();
            for (let round = 0; round < 3; round++) {
                const expected: (number | undefined)[] = [];
                for (let i = 0; i < 64; i++) {
                    const value = i % 5 === 0 ? undefined : round * 100 + i;
                    queue.enqueue(value);
                    expected.push(value);
                }
                const result: (number | undefined)[] = [];
                while (!queue.isEmpty) {
                    result.push(queue.dequeue());
                }
                expect(result).toEqual(expected);
                expect(queue.dequeue()).toBeUndefined();
            }

            const deque = new Deque<number>();
            for (let i = 0; i < 20; i++) deque.pushBack(i);
            for (let i = 0; i < 10; i++) deque.popFront();
            for (let i = 20; i < 40; i++) deque.pushBack(i);
            const expectedDeque = Array.from({ length: 30 }, (_, i) => i + 10);
            const resultDeque = deque.toArray();
            expect(resultDeque).toEqual(expectedDeque);
        });

        test("defaultCompare treats NaN consistently as equal to NaN and greater than finite/Infinity numbers", () => {
            const expected = [
                Number.NEGATIVE_INFINITY,
                -1,
                0,
                1,
                Number.POSITIVE_INFINITY,
                Number.NaN,
                Number.NaN,
            ];
            const result = [
                Number.NaN,
                1,
                Number.NEGATIVE_INFINITY,
                0,
                Number.POSITIVE_INFINITY,
                Number.NaN,
                -1,
            ].sort(defaultCompare);

            expect(result.length).toBe(expected.length);
            for (let i = 0; i < expected.length; i++) {
                expect(Object.is(result[i], expected[i])).toBe(true);
            }
        });
    });
});
