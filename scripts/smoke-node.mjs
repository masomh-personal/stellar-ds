import * as root from "stellar-ds";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

import {
    BinaryHeap as RootBinaryHeap,
    BitSet as RootBitSet,
    BloomFilter as RootBloomFilter,
    Deque as RootDeque,
    DisjointSet as RootDisjointSet,
    DoublyLinkedList as RootDoublyLinkedList,
    FenwickTree as RootFenwickTree,
    Graph as RootGraph,
    IndexedBinaryHeap as RootIndexedBinaryHeap,
    LFUCache as RootLFUCache,
    LRUCache as RootLRUCache,
    Queue as RootQueue,
    RingBuffer as RootRingBuffer,
    SegmentTree as RootSegmentTree,
    Stack as RootStack,
    TreeMap as RootTreeMap,
    TreeSet as RootTreeSet,
    TrieMap as RootTrieMap,
    defaultCompare as rootDefaultCompare,
} from "stellar-ds";
import { defaultCompare, reverseCompare } from "stellar-ds/compare";
import { Stack } from "stellar-ds/stack";
import { Deque } from "stellar-ds/deque";
import { Queue } from "stellar-ds/queue";
import { DoublyLinkedList } from "stellar-ds/linked-list";
import { BinaryHeap } from "stellar-ds/heap";
import { LRUCache } from "stellar-ds/lru-cache";
import { DisjointSet } from "stellar-ds/disjoint-set";
import { RingBuffer } from "stellar-ds/ring-buffer";
import { BitSet } from "stellar-ds/bit-set";
import { TrieMap } from "stellar-ds/trie";
import { IndexedBinaryHeap } from "stellar-ds/indexed-heap";
import { Graph, bfs, dfs, dijkstra, topologicalSort } from "stellar-ds/graph";
import { TreeMap } from "stellar-ds/tree-map";
import { TreeSet } from "stellar-ds/tree-set";
import { BloomFilter } from "stellar-ds/bloom-filter";
import { FenwickTree } from "stellar-ds/fenwick-tree";
import { SegmentTree } from "stellar-ds/segment-tree";
import { LFUCache } from "stellar-ds/lfu-cache";
import { MultiSet } from "stellar-ds/multi-set";
import { PriorityQueue } from "stellar-ds/priority-queue";
import { TrieSet } from "stellar-ds/trie-set";
import { SinglyLinkedList } from "stellar-ds/singly-linked-list";
import { ExpiringLRUCache } from "stellar-ds/expiring-lru-cache";
import { IntervalMultiMap } from "stellar-ds/interval-multi-map";
import { TupleMap } from "stellar-ds/tuple-map";
import { RankedMap } from "stellar-ds/ranked-map";
import { SpatialIndex } from "stellar-ds/spatial-index";
import { findCycle, shortestPath, topologicalLayers } from "stellar-ds/graph";

// Resolve every public package entry through its exports map.
const pkg = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8")
);
const require = createRequire(import.meta.url);
for (const subpath of Object.keys(pkg.exports)) {
    const mod = await import(pkg.name + subpath.slice(1));
    assert.deepEqual(
        Object.keys(require(pkg.name + subpath.slice(1))).sort(),
        Object.keys(mod).sort(),
        `require() mismatch: ${subpath}`
    );
    for (const [name, value] of Object.entries(mod))
        assert.equal(root[name], value, `Missing root export: ${name}`);
}

// Verify root barrel re-exports match subpath exports by reference.
assert.equal(RootStack, Stack);
assert.equal(RootDeque, Deque);
assert.equal(RootQueue, Queue);
assert.equal(RootDoublyLinkedList, DoublyLinkedList);
assert.equal(RootBinaryHeap, BinaryHeap);
assert.equal(RootLRUCache, LRUCache);
assert.equal(RootDisjointSet, DisjointSet);
assert.equal(RootRingBuffer, RingBuffer);
assert.equal(RootBitSet, BitSet);
assert.equal(RootTrieMap, TrieMap);
assert.equal(RootIndexedBinaryHeap, IndexedBinaryHeap);
assert.equal(RootGraph, Graph);
assert.equal(RootTreeMap, TreeMap);
assert.equal(RootTreeSet, TreeSet);
assert.equal(RootBloomFilter, BloomFilter);
assert.equal(RootFenwickTree, FenwickTree);
assert.equal(RootSegmentTree, SegmentTree);
assert.equal(RootLFUCache, LFUCache);
assert.equal(rootDefaultCompare, defaultCompare);

// compare (including bigint and NaN total order)
assert.equal(defaultCompare(1, 2), -1);
assert.equal(defaultCompare(1n, 2n), -1);
assert.equal(defaultCompare(Number.POSITIVE_INFINITY, Number.NaN), -1);
assert.equal(defaultCompare(Number.NaN, Number.NaN), 0);
assert.equal(reverseCompare(defaultCompare)(1, 2), 1);

// Stack
const stack = Stack.from([1, 2, 3]);
assert.equal(stack.pop(), 3);
assert.deepEqual(stack.toArray(), [2, 1]);

// Deque
const deque = Deque.from([2, 3]);
deque.pushFront(1).pushBack(4);
assert.equal(deque.at(-1), 4);
assert.deepEqual([...deque], [1, 2, 3, 4]);

// Queue
const queue = Queue.from(["first", "second"]);
queue.enqueue("third");
assert.equal(queue.dequeue(), "first");
assert.deepEqual(queue.toArray(), ["second", "third"]);

// DoublyLinkedList
const list = new DoublyLinkedList();
const a = list.pushBack("a");
const b = list.pushBack("b");
list.moveToFront(b);
assert.deepEqual(list.toArray(), ["b", "a"]);
assert.equal(list.remove(a), "a");
assert.equal(list.size, 1);

// BinaryHeap (number and bigint)
const heap = BinaryHeap.min([4, 1, 3, 2]);
assert.deepEqual([...heap.drain()], [1, 2, 3, 4]);
assert.deepEqual([...BinaryHeap.min([3n, 1n, 2n]).drain()], [1n, 2n, 3n]);

// LRUCache
const cache = new LRUCache(2);
cache.set("a", 1).set("b", 2);
assert.equal(cache.get("a"), 1);
cache.set("c", 3);
assert.equal(cache.has("b"), false);
assert.deepEqual(cache.toArray(), [
    ["a", 1],
    ["c", 3],
]);

// DisjointSet (non-structural union allowed during iteration)
const ds = DisjointSet.from(["a", "b", "c"]);
for (const item of ds) {
    if (item === "a") {
        ds.union("a", "b");
    }
}
assert.equal(ds.connected("a", "b"), true);
assert.equal(ds.componentCount, 2);

// RingBuffer
const rb = RingBuffer.from([1, 2, 3, 4], 3);
assert.deepEqual(rb.toArray(), [2, 3, 4]);
assert.equal(rb.popFront(), 2);

// BitSet
const bitsA = BitSet.from([0, 31, 32]);
const bitsB = BitSet.from([31, 64]);
assert.deepEqual(bitsA.intersection(bitsB).toArray(), [31]);

// TrieMap (value updates allowed during iteration)
const trie = TrieMap.from([
    ["/api", "api"],
    ["/api/users", "users"],
]);
for (const [k, v] of trie) {
    trie.set(k, v.toUpperCase());
}
assert.deepEqual(trie.longestPrefixOf("/api/users/1"), ["/api/users", "USERS"]);

// IndexedBinaryHeap
const pq = IndexedBinaryHeap.min([
    ["a", 10],
    ["b", 5],
]);
pq.set("a", 1);
assert.deepEqual(pq.pop(), ["a", 1]);

// Graph (including negative-cycle check and fail-fast bfs/dfs)
const graph = Graph.directed();
graph.addEdge("a", "b", 2).addEdge("b", "c", 3);
assert.deepEqual(topologicalSort(graph), ["a", "b", "c"]);
assert.equal(dijkstra(graph, "a").get("c")?.distance, 5);
assert.deepEqual([...bfs(graph, "a")], ["a", "b", "c"]);
assert.deepEqual([...dfs(graph, "a")], ["a", "b", "c"]);
const negCycle = Graph.directed().addEdge("a", "b", 1).addEdge("b", "a", -2);
assert.throws(() => dijkstra(negCycle, "a"), RangeError);

// TreeMap & TreeSet (value update during iteration + NaN ordering)
const treeMap = TreeMap.from([
    [20, "b"],
    [10, "a"],
    [30, "c"],
]);
for (const [k, v] of treeMap) {
    treeMap.set(k, v.toUpperCase());
}
assert.deepEqual(treeMap.floor(25), [20, "B"]);
const treeSet = TreeSet.from([Number.NaN, 3, 1, 2, Number.NaN]);
assert.equal(treeSet.size, 4);
assert.equal(Number.isNaN(treeSet.max()), true);

// BloomFilter (non-iterable, no toArray)
const bloom = BloomFilter.optimal(100, 0.01);
bloom.add("stellar-ds");
assert.equal(bloom.has("stellar-ds"), true);
assert.equal(Symbol.iterator in bloom, false);
assert.equal("toArray" in bloom, false);

// FenwickTree (precision on set + live iteration)
const ft = FenwickTree.from([1, 2, 3, 4]);
ft.add(1, 5);
assert.equal(ft.rangeSum(1, 3), 14);
ft.set(0, 1e17);
ft.set(0, 1);
assert.equal(ft.at(0), 1);

// SegmentTree
const seg = SegmentTree.max([4, 9, 2, 7]);
assert.equal(seg.query(0, 3), 9);

// LFUCache (O(1) frequency list + value update during iteration)
const lfu = new LFUCache(2);
lfu.set("hot", 1).set("cold", 2);
for (const [k, v] of lfu) {
    lfu.set(k, v + 10);
}
lfu.get("hot");
lfu.set("new", 3);
assert.equal(lfu.has("hot"), true);
assert.equal(lfu.has("cold"), false);

// PriorityQueue, TrieSet, SinglyLinkedList and MultiSet rankings
assert.deepEqual(PriorityQueue.min([2, 1, 3]).toArray(), [1, 2, 3]);
assert.equal(TrieSet.from(["/api"]).longestPrefixOf("/api/v1"), "/api");
assert.deepEqual(SinglyLinkedList.from([1, 2]).reverse().toArray(), [2, 1]);
assert.deepEqual(MultiSet.from(["a", "b", "b"]).mostCommon(1), [["b", 2]]);

// 2.2.0: expiry, booking overlaps, graph helpers and ordered neighbors
let clock = 0;
const expiring = new ExpiringLRUCache(2, { ttl: 10, now: () => clock });
assert.equal(
    expiring.getOrInsertComputed("a", () => 1),
    1
);
clock = 10;
assert.equal(expiring.get("a"), undefined);
const bookings = new IntervalMultiMap({ bounds: "[)" }).add(9, 10, "Ada");
assert.equal(bookings.hasOverlap(10, 11), false);
const chain = Graph.directed().addEdge("a", "b");
assert.deepEqual(topologicalLayers(chain), [["a"], ["b"]]);
assert.equal(findCycle(chain), undefined);
assert.deepEqual(shortestPath(chain, "a", "b"), {
    distance: 1,
    path: ["a", "b"],
});
assert.equal(TreeSet.from([1, 2]).popMin(), 1);

// 2.3.0: compound keys, ranks and area search
const stock = new TupleMap().set(["kb", "eu"], 4).set(["kb", "us"], 9);
assert.equal(stock.get(["kb", "us"]), 9);
assert.equal([...stock.prefixEntries(["kb"])].length, 2);
const scores = new RankedMap((x, y) => y - x).set("ada", 1).set("grace", 2);
assert.deepEqual(scores.at(0), ["grace", 2]);
assert.equal(scores.rankOf("ada"), 1);
const drivers = new SpatialIndex().set("ada", {
    minX: 1,
    minY: 1,
    maxX: 1,
    maxY: 1,
});
assert.deepEqual(drivers.search({ minX: 0, minY: 0, maxX: 2, maxY: 2 }), [
    "ada",
]);

console.log("Node LTS ESM smoke test passed for all subpaths.");
