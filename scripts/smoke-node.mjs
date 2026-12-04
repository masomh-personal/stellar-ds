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
} from "../dist/index.js";
import { defaultCompare, reverseCompare } from "../dist/compare.js";
import { Stack } from "../dist/stack.js";
import { Deque } from "../dist/deque.js";
import { Queue } from "../dist/queue.js";
import { DoublyLinkedList } from "../dist/linked-list.js";
import { BinaryHeap } from "../dist/heap.js";
import { LRUCache } from "../dist/lru-cache.js";
import { DisjointSet } from "../dist/disjoint-set.js";
import { RingBuffer } from "../dist/ring-buffer.js";
import { BitSet } from "../dist/bit-set.js";
import { TrieMap } from "../dist/trie.js";
import { IndexedBinaryHeap } from "../dist/indexed-heap.js";
import { Graph, dijkstra, topologicalSort } from "../dist/graph.js";
import { TreeMap } from "../dist/tree-map.js";
import { TreeSet } from "../dist/tree-set.js";
import { BloomFilter } from "../dist/bloom-filter.js";
import { FenwickTree } from "../dist/fenwick-tree.js";
import { SegmentTree } from "../dist/segment-tree.js";
import { LFUCache } from "../dist/lfu-cache.js";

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

// compare
assert.equal(defaultCompare(1, 2), -1);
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

// BinaryHeap
const heap = BinaryHeap.min([4, 1, 3, 2]);
assert.deepEqual([...heap.drain()], [1, 2, 3, 4]);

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

// DisjointSet
const ds = DisjointSet.from(["a", "b", "c"]);
assert.equal(ds.union("a", "b"), true);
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

// TrieMap
const trie = TrieMap.from([
    ["/api", "api"],
    ["/api/users", "users"],
]);
assert.deepEqual(trie.longestPrefixOf("/api/users/1"), ["/api/users", "users"]);

// IndexedBinaryHeap
const pq = IndexedBinaryHeap.min([
    ["a", 10],
    ["b", 5],
]);
pq.set("a", 1);
assert.deepEqual(pq.pop(), ["a", 1]);

// Graph
const graph = Graph.directed();
graph.addEdge("a", "b", 2).addEdge("b", "c", 3);
assert.deepEqual(topologicalSort(graph), ["a", "b", "c"]);
assert.equal(dijkstra(graph, "a").get("c")?.distance, 5);

// TreeMap & TreeSet
const treeMap = TreeMap.from([
    [20, "b"],
    [10, "a"],
    [30, "c"],
]);
assert.deepEqual(treeMap.floor(25), [20, "b"]);
const treeSet = TreeSet.from([3, 1, 2]);
assert.deepEqual(treeSet.toArray(), [1, 2, 3]);

// BloomFilter
const bloom = BloomFilter.optimal(100, 0.01);
bloom.add("stellar-ds");
assert.equal(bloom.has("stellar-ds"), true);

// FenwickTree
const ft = FenwickTree.from([1, 2, 3, 4]);
ft.add(1, 5);
assert.equal(ft.rangeSum(1, 3), 14);

// SegmentTree
const seg = SegmentTree.max([4, 9, 2, 7]);
assert.equal(seg.query(0, 3), 9);

// LFUCache
const lfu = new LFUCache(2);
lfu.set("hot", 1).set("cold", 2);
lfu.get("hot");
lfu.set("new", 3);
assert.equal(lfu.has("hot"), true);
assert.equal(lfu.has("cold"), false);

console.log("Node LTS ESM smoke test passed for all subpaths.");
