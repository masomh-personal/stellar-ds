import assert from "node:assert/strict";

import {
    BinaryHeap as RootBinaryHeap,
    Deque as RootDeque,
    DoublyLinkedList as RootDoublyLinkedList,
    Queue as RootQueue,
    Stack as RootStack,
    defaultCompare as rootDefaultCompare,
} from "../dist/index.js";
import { defaultCompare, reverseCompare } from "../dist/compare.js";
import { Stack } from "../dist/stack.js";
import { Deque } from "../dist/deque.js";
import { Queue } from "../dist/queue.js";
import { DoublyLinkedList } from "../dist/linked-list.js";
import { BinaryHeap } from "../dist/heap.js";

// Verify root barrel re-exports match subpath exports by reference.
assert.equal(RootStack, Stack);
assert.equal(RootDeque, Deque);
assert.equal(RootQueue, Queue);
assert.equal(RootDoublyLinkedList, DoublyLinkedList);
assert.equal(RootBinaryHeap, BinaryHeap);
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

console.log("Node LTS ESM smoke test passed for all subpaths.");
