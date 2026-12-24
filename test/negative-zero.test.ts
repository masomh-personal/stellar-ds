import { BiMap } from "../src/bi-map.js";
import { DisjointSet } from "../src/disjoint-set.js";
import { FenwickTree } from "../src/fenwick-tree.js";
import { Graph, aStar, dijkstra } from "../src/graph.js";
import { IndexedBinaryHeap } from "../src/indexed-heap.js";
import { LFUCache } from "../src/lfu-cache.js";

describe("Negative zero keys", () => {
    describe("Basics", () => {
        test("LFUCache returns +0 from every key reader", () => {
            const expected = [0, 0, 0, 0];
            const cache = new LFUCache<number, string>(2).set(-0, "a");
            const result = [
                cache.toArray()[0]?.[0],
                [...cache][0]?.[0],
                [...cache.keys()][0],
                cache.evict()?.[0],
            ];
            expect(result).toEqual(expected);
        });

        test("IndexedBinaryHeap returns +0 from every key reader", () => {
            const expected = [0, 0, 0, 0, 0];
            const heap = IndexedBinaryHeap.min<number, number>([[-0, 1]]);
            const other = IndexedBinaryHeap.min<number, number>().set(-0, 1);
            const result = [
                heap.peek()?.[0],
                heap.toArray()[0]?.[0],
                [...heap][0]?.[0],
                heap.pop()?.[0],
                other.toSortedArray()[0]?.[0],
            ];
            expect(result).toEqual(expected);
        });

        test("DisjointSet returns +0 from every element reader", () => {
            const expected = [0, 0, 0, 0];
            const set = DisjointSet.from([-0]);
            const result = [
                set.find(-0),
                set.toArray()[0],
                [...set][0],
                set.components()[0]?.[0],
            ];
            expect(result).toEqual(expected);
        });

        test("BiMap normalizes keys and values", () => {
            const expected = [0, 0, 0, 0];
            const forward = new BiMap<number, number>().set(-0, -0);
            const result = [
                forward.getKey(0),
                forward.get(0),
                [...forward][0]?.[0],
                forward.toArray()[0]?.[1],
            ];
            expect(result).toEqual(expected);
        });
    });
});

describe("FenwickTree.add() overflow", () => {
    describe("Edge Cases", () => {
        test("names add() and leaves state unchanged", () => {
            const expected = [Number.MAX_VALUE];
            const tree = FenwickTree.from([Number.MAX_VALUE]);
            expect(() => tree.add(0, Number.MAX_VALUE)).toThrow(
                /FenwickTree\.add\(\) value must be a finite number/
            );
            expect(() => tree.add(0, Number.MAX_VALUE)).toThrow(RangeError);
            const result = tree.toArray();
            expect(result).toEqual(expected);
        });
    });
});

describe("Graph search from -0", () => {
    describe("Edge Cases", () => {
        test("aStar and dijkstra keep the caller's start value", () => {
            const expected = [-0, -0, -0];
            const graph = Graph.directed<number>().addEdge(0, 1, 1);
            const result = [
                aStar(graph, -0, 1, () => 0)?.path[0],
                aStar(graph, -0, -0, () => 0)?.path[0],
                dijkstra(graph, -0).get(1)?.previous,
            ];
            expect(result).toEqual(expected);
        });
    });
});
