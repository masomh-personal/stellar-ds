import { BloomFilter } from "../src/bloom-filter.js";
import { Graph, dijkstra, type GraphOptions } from "../src/graph.js";
import { BinaryHeap } from "../src/heap.js";
import { IndexedBinaryHeap } from "../src/indexed-heap.js";
import { DoublyLinkedList, ListNode } from "../src/linked-list.js";
import { TreeMap } from "../src/tree-map.js";
import { TreeSet } from "../src/tree-set.js";

function assertType<T>(_value: T): void {
    // Compile-time type assertion helper.
}

describe("Type-Level Soundness & Inference", () => {
    describe("Basics", () => {
        test("enforces compile-time contracts and factory inference", () => {
            // GraphOptions works under exactOptionalPropertyTypes
            const opt: GraphOptions = { directed: undefined };
            const numGraph = new Graph<string, number>(opt);
            numGraph.addEdge("a", "b"); // weight optional when E = number
            numGraph.addEdge("a", "c", 5);
            // @ts-expect-error Only omission can request a default numeric weight.
            void (() => numGraph.addEdge("a", "b", undefined));
            dijkstra(numGraph, "a"); // getWeight optional when E = number

            // Explicit undefined preserved when E includes undefined
            const optWeightGraph = new Graph<string, number | undefined>();
            optWeightGraph.addEdge("a", "b", undefined);
            expect(optWeightGraph.hasEdge("a", "b")).toBe(true);
            expect(optWeightGraph.getEdge("a", "b")).toBe(undefined);

            // Non-numeric E requires weight in addEdge and getWeight in dijkstra
            const metaGraph = Graph.directed<string, { ms: number }>();
            metaGraph.addEdge("a", "b", { ms: 4 });
            // @ts-expect-error weight is required when E does not accept number
            void (() => metaGraph.addEdge("a", "b"));
            // @ts-expect-error getWeight is required when E is not number
            void (() => dijkstra(metaGraph, "a"));
            expect(
                dijkstra(metaGraph, "a", (e) => e.ms).get("b")?.distance
            ).toBe(4);

            // ListNode constructor is private at compile time
            const list = new DoublyLinkedList<number>();
            void (() => {
                // @ts-expect-error ListNode constructor is private
                return new ListNode<number>(1, list, Symbol("x"));
            });

            // BloomFilter is non-iterable and has no toArray at compile time
            const bloom = new BloomFilter(64, 3);
            void (() => {
                // @ts-expect-error BloomFilter is not iterable
                return [...bloom];
            });
            void (() => {
                // @ts-expect-error BloomFilter has no toArray method
                return bloom.toArray();
            });

            // Factory type inference without literal narrowing
            const hNum = BinaryHeap.min();
            assertType<BinaryHeap<number>>(hNum);
            const hNumLit = BinaryHeap.min([1, 2, 3]);
            assertType<BinaryHeap<number>>(hNumLit);
            hNumLit.push(999);

            const hStrLit = BinaryHeap.min(["a", "b"]);
            assertType<BinaryHeap<string>>(hStrLit);
            hStrLit.push("zzz");

            const hBigLit = BinaryHeap.min([1n, 2n]);
            assertType<BinaryHeap<bigint>>(hBigLit);
            hBigLit.push(999n);

            const tsBig = TreeSet.from([1n, 2n]);
            assertType<TreeSet<bigint>>(tsBig);
            tsBig.add(3n);

            const tmBig = TreeMap.from([[1n, "one"]]);
            assertType<TreeMap<bigint, string>>(tmBig);
            tmBig.set(2n, "two");

            const pqBig = IndexedBinaryHeap.min([["k", 1n]]);
            assertType<IndexedBinaryHeap<string, bigint>>(pqBig);
            pqBig.set("k2", 2n);

            expect(tsBig.size).toBe(3);
            expect(tmBig.size).toBe(2);
            expect(pqBig.size).toBe(2);
        });
    });
});
