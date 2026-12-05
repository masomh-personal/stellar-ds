import { BitSet } from "../src/bit-set.js";
import { BloomFilter } from "../src/bloom-filter.js";
import { defaultCompare, reverseCompare } from "../src/compare.js";
import { Deque } from "../src/deque.js";
import { FenwickTree } from "../src/fenwick-tree.js";
import { Graph, bfs, dfs, dijkstra, topologicalSort } from "../src/graph.js";
import { BinaryHeap } from "../src/heap.js";
import { IndexedBinaryHeap } from "../src/indexed-heap.js";
import { LFUCache } from "../src/lfu-cache.js";
import { DoublyLinkedList, type ListNode } from "../src/linked-list.js";
import { LRUCache } from "../src/lru-cache.js";
import { Queue } from "../src/queue.js";
import { RingBuffer } from "../src/ring-buffer.js";
import { SegmentTree } from "../src/segment-tree.js";
import { TreeMap } from "../src/tree-map.js";
import { TreeSet } from "../src/tree-set.js";
import { TrieMap } from "../src/trie.js";

const BAD_NUMBERS: readonly unknown[] = ["10", null, {}, true, Symbol("n")];
const BAD_FUNCTIONS: readonly unknown[] = [
    null,
    undefined,
    "fn",
    42,
    {},
    [],
    true,
];
const BAD_STRINGS: readonly unknown[] = [null, undefined, 123, {}, [], true];

describe("Comprehensive Boundary & Error Matrix", () => {
    describe("Edge Cases", () => {
        test("compare: strict weak ordering axioms across all special values and invalid comparator rejection", () => {
            const samples = [
                Number.NEGATIVE_INFINITY,
                -1e100,
                -1,
                -0,
                0,
                1,
                1e100,
                Number.POSITIVE_INFINITY,
                Number.NaN,
            ];
            for (const a of samples) {
                // Reflexivity
                expect(defaultCompare(a, a)).toBe(0);
                for (const b of samples) {
                    // Antisymmetry
                    const ab = defaultCompare(a, b);
                    const ba = defaultCompare(b, a);
                    expect(ab).toBe(ba === 0 ? 0 : -ba);
                    // Transitivity
                    for (const c of samples) {
                        const bc = defaultCompare(b, c);
                        const ac = defaultCompare(a, c);
                        if (ab <= 0 && bc <= 0) {
                            expect(ac).toBeLessThanOrEqual(0);
                        }
                        if (ab < 0 && bc <= 0) {
                            expect(ac).toBeLessThan(0);
                        }
                    }
                }
            }

            for (const bad of BAD_FUNCTIONS) {
                expect(() =>
                    reverseCompare(bad as (a: number, b: number) => number)
                ).toThrow(TypeError);
            }
        });

        test("capacity and length constructors reject all wrong types with TypeError and invalid numbers with RangeError", () => {
            const invalidNonNeg = [
                -1,
                -100,
                1.5,
                Number.NaN,
                Number.POSITIVE_INFINITY,
                Number.NEGATIVE_INFINITY,
                2 ** 30 + 1,
            ];
            const invalidPos = [0, ...invalidNonNeg];

            for (const bad of BAD_NUMBERS) {
                expect(() => new Deque(bad as number)).toThrow(TypeError);
                expect(() => new Queue(bad as number)).toThrow(TypeError);
                expect(() => new BitSet(bad as number)).toThrow(TypeError);
                expect(() => new FenwickTree(bad as number)).toThrow(TypeError);
                expect(() => new RingBuffer(bad as number)).toThrow(TypeError);
                expect(() => new LRUCache(bad as number)).toThrow(TypeError);
                expect(() => new LFUCache(bad as number)).toThrow(TypeError);
                expect(() => new BloomFilter(bad as number, 3)).toThrow(
                    TypeError
                );
                expect(() => new BloomFilter(64, bad as number)).toThrow(
                    TypeError
                );
                expect(() => BloomFilter.optimal(bad as number, 0.01)).toThrow(
                    TypeError
                );
                expect(() => BloomFilter.optimal(100, bad as number)).toThrow(
                    TypeError
                );
            }

            // Explicit undefined for required positive capacities must also throw TypeError
            expect(
                () => new RingBuffer(undefined as unknown as number)
            ).toThrow(TypeError);
            expect(() => new LRUCache(undefined as unknown as number)).toThrow(
                TypeError
            );
            expect(() => new LFUCache(undefined as unknown as number)).toThrow(
                TypeError
            );
            expect(
                () => new FenwickTree(undefined as unknown as number)
            ).toThrow(TypeError);

            for (const bad of invalidNonNeg) {
                expect(() => new Deque(bad)).toThrow(RangeError);
                expect(() => new Queue(bad)).toThrow(RangeError);
                expect(() => new BitSet(bad)).toThrow(RangeError);
                expect(() => new FenwickTree(bad)).toThrow(RangeError);
            }

            for (const bad of invalidPos) {
                expect(() => new RingBuffer(bad)).toThrow(RangeError);
                expect(() => new LRUCache(bad)).toThrow(RangeError);
                expect(() => new LFUCache(bad)).toThrow(RangeError);
                expect(() => new BloomFilter(bad, 3)).toThrow(RangeError);
                expect(() => new BloomFilter(64, bad)).toThrow(RangeError);
                expect(() => BloomFilter.optimal(bad, 0.01)).toThrow(
                    RangeError
                );
            }

            for (const badFpr of [
                -1,
                0,
                1,
                1.001,
                Number.NaN,
                Number.POSITIVE_INFINITY,
                Number.NEGATIVE_INFINITY,
            ]) {
                expect(() => BloomFilter.optimal(100, badFpr)).toThrow(
                    RangeError
                );
            }
        });

        test("ordered structures and SegmentTree reject every non-function comparator/combine with TypeError", () => {
            for (const bad of BAD_FUNCTIONS) {
                const cmp = bad as (a: number, b: number) => number;
                expect(() => new BinaryHeap(cmp)).toThrow(TypeError);
                expect(() => BinaryHeap.from([1], cmp)).toThrow(TypeError);
                expect(() => new IndexedBinaryHeap(cmp)).toThrow(TypeError);
                expect(() => IndexedBinaryHeap.from([["a", 1]], cmp)).toThrow(
                    TypeError
                );
                expect(() => new TreeMap(cmp)).toThrow(TypeError);
                expect(() => new TreeSet(cmp)).toThrow(TypeError);
                expect(() => new SegmentTree([1], cmp, 0)).toThrow(TypeError);
                if (bad !== undefined) {
                    expect(() => TreeMap.from([[1, "a"]], cmp)).toThrow(
                        TypeError
                    );
                    expect(() => TreeSet.from([1], cmp)).toThrow(TypeError);
                }
            }
        });

        test("DoublyLinkedList validates all 5 node-handle methods against non-nodes, detached nodes, and foreign nodes", () => {
            const listA = new DoublyLinkedList<number>();
            const listB = new DoublyLinkedList<number>();
            const liveB = listB.pushBack(1);
            const detached = listA.pushBack(2);
            listA.remove(detached);

            const invalidHandles: readonly unknown[] = [
                null,
                undefined,
                42,
                "node",
                {},
                [],
            ];
            for (const h of invalidHandles) {
                const bad = h as ListNode<number>;
                expect(() => listA.insertBefore(bad, 0)).toThrow(TypeError);
                expect(() => listA.insertAfter(bad, 0)).toThrow(TypeError);
                expect(() => listA.remove(bad)).toThrow(TypeError);
                expect(() => listA.moveToFront(bad)).toThrow(TypeError);
                expect(() => listA.moveToBack(bad)).toThrow(TypeError);
            }

            // Detached node throws RangeError across all 5 methods
            expect(() => listA.insertBefore(detached, 0)).toThrow(RangeError);
            expect(() => listA.insertAfter(detached, 0)).toThrow(RangeError);
            expect(() => listA.remove(detached)).toThrow(RangeError);
            expect(() => listA.moveToFront(detached)).toThrow(RangeError);
            expect(() => listA.moveToBack(detached)).toThrow(RangeError);

            // Foreign node throws RangeError across all 5 methods
            expect(() => listA.insertBefore(liveB, 0)).toThrow(RangeError);
            expect(() => listA.insertAfter(liveB, 0)).toThrow(RangeError);
            expect(() => listA.remove(liveB)).toThrow(RangeError);
            expect(() => listA.moveToFront(liveB)).toThrow(RangeError);
            expect(() => listA.moveToBack(liveB)).toThrow(RangeError);

            // Idempotent moveToFront(head) and moveToBack(tail) do not break active iterators
            const single = new DoublyLinkedList<number>();
            const head = single.pushBack(1);
            const tail = single.pushBack(2);
            const visited: number[] = [];
            for (const v of single) {
                visited.push(v);
                single.moveToFront(head);
                single.moveToBack(tail);
            }
            expect(visited).toEqual([1, 2]);
        });

        test("TrieMap and BloomFilter reject every non-string argument eagerly with TypeError", () => {
            const trie = TrieMap.from([["ok", 1]]);
            const bloom = new BloomFilter(64, 3);

            for (const bad of BAD_STRINGS) {
                const s = bad as string;
                expect(() => trie.set(s, 1)).toThrow(TypeError);
                expect(() => trie.get(s)).toThrow(TypeError);
                expect(() => trie.has(s)).toThrow(TypeError);
                expect(() => trie.hasPrefix(s)).toThrow(TypeError);
                expect(() => trie.delete(s)).toThrow(TypeError);
                expect(() => trie.longestPrefixOf(s)).toThrow(TypeError);
                expect(() => trie.prefixEntries(s)).toThrow(TypeError);
                expect(() => trie.prefixKeys(s)).toThrow(TypeError);
                expect(() => bloom.add(s)).toThrow(TypeError);
                expect(() => bloom.has(s)).toThrow(TypeError);
            }
        });

        test("FenwickTree, SegmentTree, and BitSet reject invalid indices and non-finite inputs consistently", () => {
            const ft = FenwickTree.from([1, 2, 3]);
            const seg = SegmentTree.sum([1, 2, 3]);
            const bs = new BitSet();

            for (const bad of BAD_NUMBERS) {
                const n = bad as number;
                expect(() => ft.add(n, 1)).toThrow(TypeError);
                expect(() => ft.add(0, n)).toThrow(TypeError);
                expect(() => ft.set(n, 1)).toThrow(TypeError);
                expect(() => ft.set(0, n)).toThrow(TypeError);
                expect(() => ft.prefixSum(n)).toThrow(TypeError);
                expect(() => ft.rangeSum(n, 2)).toThrow(TypeError);
                expect(() => ft.rangeSum(0, n)).toThrow(TypeError);

                expect(() => seg.set(n, 1)).toThrow(TypeError);
                expect(() => seg.query(n, 2)).toThrow(TypeError);
                expect(() => seg.query(0, n)).toThrow(TypeError);

                expect(() => bs.set(n)).toThrow(TypeError);
                expect(() => bs.unset(n)).toThrow(TypeError);
                expect(() => bs.toggle(n)).toThrow(TypeError);
                expect(bs.has(n)).toBe(false);
            }

            // Out-of-bounds, negative, float, NaN, Infinity indices
            for (const badIdx of [
                -1,
                3,
                1.5,
                Number.NaN,
                Number.POSITIVE_INFINITY,
                Number.NEGATIVE_INFINITY,
            ]) {
                expect(() => ft.add(badIdx, 1)).toThrow(RangeError);
                expect(() => ft.set(badIdx, 1)).toThrow(RangeError);
                expect(() => ft.prefixSum(badIdx)).toThrow(RangeError);
                expect(() => ft.rangeSum(badIdx, 2)).toThrow(RangeError);
                expect(() => ft.rangeSum(0, badIdx)).toThrow(RangeError);

                expect(() => seg.set(badIdx, 1)).toThrow(RangeError);
                expect(() => seg.query(badIdx, 2)).toThrow(RangeError);
                expect(() => seg.query(0, badIdx)).toThrow(RangeError);

                expect(ft.at(badIdx)).toBe(undefined);
                expect(seg.at(badIdx)).toBe(undefined);
            }

            // Empty structure index errors must mention empty structure, never "[0, -1]"
            const emptyFt = new FenwickTree(0);
            const emptySeg = SegmentTree.sum([]);
            expect(() => emptyFt.add(0, 1)).toThrow(/empty structure/);
            expect(() => emptyFt.set(0, 1)).toThrow(/empty structure/);
            expect(() => emptyFt.prefixSum(0)).toThrow(/empty structure/);
            expect(() => emptyFt.rangeSum(0, 0)).toThrow(/empty structure/);
            expect(() => emptySeg.set(0, 1)).toThrow(/empty structure/);
            expect(() => emptySeg.query(0, 0)).toThrow(/empty structure/);
        });

        test("Graph and its algorithms reject invalid options, non-Graph instances, and bad weights", () => {
            for (const badOpt of [null, "directed", 123, true]) {
                expect(() => new Graph(badOpt as unknown as object)).toThrow(
                    TypeError
                );
            }
            for (const badDirected of ["true", 1, 0, null, {}]) {
                expect(
                    () =>
                        new Graph({
                            directed: badDirected as unknown as boolean,
                        })
                ).toThrow(TypeError);
            }

            for (const badGraph of [null, undefined, {}, [], "graph", 42]) {
                const g = badGraph as Graph<string>;
                expect(() => bfs(g, "a")).toThrow(TypeError);
                expect(() => dfs(g, "a")).toThrow(TypeError);
                expect(() => topologicalSort(g)).toThrow(TypeError);
                expect(() => dijkstra(g, "a")).toThrow(TypeError);
            }

            // Negative edge on a 3-node diamond pointing at an already-settled intermediate node
            const gNeg = Graph.directed<string, number>()
                .addEdge("s", "a", 1)
                .addEdge("s", "b", 10)
                .addEdge("b", "a", -5);
            expect(() => dijkstra(gNeg, "s")).toThrow(RangeError);

            // Non-finite weights via custom extractor
            const gObj = Graph.directed<string, { w: number }>().addEdge(
                "s",
                "a",
                { w: Number.NEGATIVE_INFINITY }
            );
            expect(() => dijkstra(gObj, "s", (e) => e.w)).toThrow(RangeError);
        });
    });
});
