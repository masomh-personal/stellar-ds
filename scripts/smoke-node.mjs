import assert from "node:assert/strict";

import {
    BinaryHeap as RootBinaryHeap,
    BitSet as RootBitSet,
    Deque as RootDeque,
    DisjointSet as RootDisjointSet,
    DoublyLinkedList as RootDoublyLinkedList,
    LRUCache as RootLRUCache,
    Queue as RootQueue,
    RingBuffer as RootRingBuffer,
    Stack as RootStack,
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

console.log("Node LTS ESM smoke test passed for all subpaths.");
