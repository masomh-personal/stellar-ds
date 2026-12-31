import { BiMap } from "../src/bi-map.js";
import { BitSet } from "../src/bit-set.js";
import { defaultCompare } from "../src/compare.js";
import { Deque } from "../src/deque.js";
import { DisjointSet } from "../src/disjoint-set.js";
import { ExpiringLRUCache } from "../src/expiring-lru-cache.js";
import { Graph } from "../src/graph.js";
import { BinaryHeap } from "../src/heap.js";
import { IndexedBinaryHeap } from "../src/indexed-heap.js";
import { IntervalMultiMap } from "../src/interval-multi-map.js";
import { IntervalTree } from "../src/interval-tree.js";
import { LFUCache } from "../src/lfu-cache.js";
import { DoublyLinkedList } from "../src/linked-list.js";
import { LRUCache } from "../src/lru-cache.js";
import { MultiMap } from "../src/multi-map.js";
import { MultiSet } from "../src/multi-set.js";
import { OrderedMultiMap } from "../src/ordered-multi-map.js";
import { PriorityQueue } from "../src/priority-queue.js";
import { Queue } from "../src/queue.js";
import { RadixTree } from "../src/radix-tree.js";
import { RankedMap } from "../src/ranked-map.js";
import { RingBuffer } from "../src/ring-buffer.js";
import { SinglyLinkedList } from "../src/singly-linked-list.js";
import { SkipList } from "../src/skip-list.js";
import { SortedArray } from "../src/sorted-array.js";
import { SpatialIndex } from "../src/spatial-index.js";
import { Stack } from "../src/stack.js";
import { TreeMap } from "../src/tree-map.js";
import { TreeSet } from "../src/tree-set.js";
import { TrieSet } from "../src/trie-set.js";
import { TrieMap } from "../src/trie.js";
import { TupleMap } from "../src/tuple-map.js";

interface Sized extends Iterable<unknown> {
    readonly size: number;
}

type Mutation = readonly [
    method: string,
    sizeChange: number,
    run: () => { structure: Sized; mutate: () => unknown },
];

/** One mutating method, run on a fresh structure from `create`. */
function mutation<S extends Sized>(
    method: string,
    sizeChange: number,
    create: () => S,
    mutate: (structure: S) => unknown
): Mutation {
    const run = (): { structure: Sized; mutate: () => unknown } => {
        const structure = create();
        return { structure, mutate: () => mutate(structure) };
    };
    return [method, sizeChange, run];
}

const pairs: [string, number][] = [
    ["a", 1],
    ["b", 2],
    ["c", 3],
];
const numberPairs: [number, string][] = [
    [1, "a"],
    [1, "b"],
    [2, "c"],
];
const intervals: [number, number, string][] = [
    [1, 5, "a"],
    [1, 5, "b"],
    [4, 8, "c"],
];
const box = { minX: 0, minY: 0, maxX: 1, maxY: 1 };

const stack = () => Stack.from([1, 2, 3]);
const deque = () => Deque.from([1, 2, 3]);
const queue = () => Queue.from([1, 2, 3]);
const ring = () => RingBuffer.from([1, 2, 3], 4);
const doubly = () => DoublyLinkedList.from([1, 2, 3]);
const singly = () => SinglyLinkedList.from([1, 2, 3]);
const heap = () => BinaryHeap.min([1, 2, 3]);
const indexed = () => IndexedBinaryHeap.min(pairs);
const priority = () => PriorityQueue.min([1, 2, 3]);
const lru = () => LRUCache.from(pairs, 4);
const expiring = () => ExpiringLRUCache.from(pairs, 4);
const stale = () => {
    let time = 0;
    const cache = new ExpiringLRUCache<string, number>(4, {
        now: () => time,
    });
    cache.set("a", 1, { ttl: 10 }).set("b", 2);
    time = 20;
    return cache;
};
const lfu = () => LFUCache.from(pairs, 4);
const sets = () => DisjointSet.from([1, 2, 3]);
const bits = () => BitSet.from([1, 2, 3]);
const trieMap = () => TrieMap.from(pairs);
const trieSet = () => TrieSet.from(["a", "b", "c"]);
const radix = () => RadixTree.from(pairs);
const graph = () => Graph.directed<number>().addEdge(1, 2).addVertex(3);
const treeMap = () => TreeMap.from(pairs);
const treeSet = () => TreeSet.from([1, 2, 3]);
const sorted = () => SortedArray.from([1, 2, 3], defaultCompare);
const skip = () => SkipList.from([1, 2, 3], defaultCompare);
const biMap = () => BiMap.from(pairs);
const multiMap = () => MultiMap.from(numberPairs);
const ordered = () => OrderedMultiMap.from(numberPairs, defaultCompare);
const multiSet = () => MultiSet.from([1, 1, 2]);
const intervalTree = () => IntervalTree.from(intervals);
const intervalMap = () => IntervalMultiMap.from(intervals);
const tupleMap = () =>
    TupleMap.from<[string], number>([
        [["a"], 1],
        [["b"], 2],
    ]);
const ranked = () => RankedMap.from(pairs);
const spatial = () =>
    SpatialIndex.from([
        ["a", box],
        ["b", box],
    ]);

const MUTATIONS: readonly Mutation[] = [
    mutation("Stack.push", 1, stack, (s) => s.push(4)),
    mutation("Stack.pop", -1, stack, (s) => s.pop()),
    mutation("Stack.clear", -3, stack, (s) => s.clear()),
    mutation("Deque.pushFront", 1, deque, (s) => s.pushFront(0)),
    mutation("Deque.pushBack", 1, deque, (s) => s.pushBack(4)),
    mutation("Deque.popFront", -1, deque, (s) => s.popFront()),
    mutation("Deque.popBack", -1, deque, (s) => s.popBack()),
    mutation("Deque.clear", -3, deque, (s) => s.clear()),
    mutation("Queue.enqueue", 1, queue, (s) => s.enqueue(4)),
    mutation("Queue.dequeue", -1, queue, (s) => s.dequeue()),
    mutation("Queue.clear", -3, queue, (s) => s.clear()),
    mutation("RingBuffer.push", 1, ring, (s) => s.push(4)),
    mutation("RingBuffer.popFront", -1, ring, (s) => s.popFront()),
    mutation("RingBuffer.popBack", -1, ring, (s) => s.popBack()),
    mutation("RingBuffer.clear", -3, ring, (s) => s.clear()),
    mutation("DoublyLinkedList.pushFront", 1, doubly, (s) => s.pushFront(0)),
    mutation("DoublyLinkedList.pushBack", 1, doubly, (s) => s.pushBack(4)),
    mutation("DoublyLinkedList.popFront", -1, doubly, (s) => s.popFront()),
    mutation("DoublyLinkedList.popBack", -1, doubly, (s) => s.popBack()),
    mutation("DoublyLinkedList.insertBefore", 1, doubly, (s) =>
        s.insertBefore(s.tail!, 9)
    ),
    mutation("DoublyLinkedList.insertAfter", 1, doubly, (s) =>
        s.insertAfter(s.head!, 9)
    ),
    mutation("DoublyLinkedList.remove", -1, doubly, (s) => s.remove(s.head!)),
    mutation("DoublyLinkedList.moveToFront", 0, doubly, (s) =>
        s.moveToFront(s.tail!)
    ),
    mutation("DoublyLinkedList.moveToBack", 0, doubly, (s) =>
        s.moveToBack(s.head!)
    ),
    mutation("DoublyLinkedList.clear", -3, doubly, (s) => s.clear()),
    mutation("SinglyLinkedList.pushFront", 1, singly, (s) => s.pushFront(0)),
    mutation("SinglyLinkedList.pushBack", 1, singly, (s) => s.pushBack(4)),
    mutation("SinglyLinkedList.popFront", -1, singly, (s) => s.popFront()),
    mutation("SinglyLinkedList.reverse", 0, singly, (s) => s.reverse()),
    mutation("SinglyLinkedList.clear", -3, singly, (s) => s.clear()),
    mutation("BinaryHeap.push", 1, heap, (s) => s.push(4)),
    mutation("BinaryHeap.pop", -1, heap, (s) => s.pop()),
    mutation("BinaryHeap.replace", 0, heap, (s) => s.replace(4)),
    mutation("BinaryHeap.drain", -1, heap, (s) => s.drain().next()),
    mutation("BinaryHeap.clear", -3, heap, (s) => s.clear()),
    mutation("IndexedBinaryHeap.set", 1, indexed, (s) => s.set("z", 0)),
    mutation("IndexedBinaryHeap.set (reprioritize)", 0, indexed, (s) =>
        s.set("a", 9)
    ),
    mutation("IndexedBinaryHeap.pop", -1, indexed, (s) => s.pop()),
    mutation("IndexedBinaryHeap.delete", -1, indexed, (s) => s.delete("b")),
    mutation("IndexedBinaryHeap.drain", -1, indexed, (s) => s.drain().next()),
    mutation("IndexedBinaryHeap.clear", -3, indexed, (s) => s.clear()),
    mutation("PriorityQueue.enqueue", 1, priority, (s) => s.enqueue(4)),
    mutation("PriorityQueue.dequeue", -1, priority, (s) => s.dequeue()),
    mutation("PriorityQueue.clear", -3, priority, (s) => s.clear()),
    mutation("LRUCache.set", 1, lru, (s) => s.set("z", 9)),
    mutation("LRUCache.set (promote)", 0, lru, (s) => s.set("a", 9)),
    mutation("LRUCache.get (promote)", 0, lru, (s) => s.get("a")),
    mutation("LRUCache.delete", -1, lru, (s) => s.delete("b")),
    mutation("LRUCache.evict", -1, lru, (s) => s.evict()),
    mutation("LRUCache.clear", -3, lru, (s) => s.clear()),
    mutation("ExpiringLRUCache.set", 1, expiring, (s) => s.set("z", 9)),
    mutation("ExpiringLRUCache.get (promote)", 0, expiring, (s) => s.get("a")),
    mutation("ExpiringLRUCache.getOrInsertComputed", 1, expiring, (s) =>
        s.getOrInsertComputed("z", () => 9)
    ),
    mutation("ExpiringLRUCache.delete", -1, expiring, (s) => s.delete("b")),
    mutation("ExpiringLRUCache.evict", -1, expiring, (s) => s.evict()),
    mutation("ExpiringLRUCache.purgeExpired", -1, stale, (s) =>
        s.purgeExpired()
    ),
    mutation("ExpiringLRUCache.clear", -3, expiring, (s) => s.clear()),
    mutation("LFUCache.set", 1, lfu, (s) => s.set("z", 9)),
    mutation("LFUCache.delete", -1, lfu, (s) => s.delete("b")),
    mutation("LFUCache.evict", -1, lfu, (s) => s.evict()),
    mutation("LFUCache.clear", -3, lfu, (s) => s.clear()),
    mutation("DisjointSet.add", 1, sets, (s) => s.add(4)),
    mutation("DisjointSet.clear", -3, sets, (s) => s.clear()),
    mutation("BitSet.set", 1, bits, (s) => s.set(9)),
    mutation("BitSet.unset", -1, bits, (s) => s.unset(2)),
    mutation("BitSet.toggle", -1, bits, (s) => s.toggle(2)),
    mutation("BitSet.clear", -3, bits, (s) => s.clear()),
    mutation("TrieMap.set", 1, trieMap, (s) => s.set("z", 9)),
    mutation("TrieMap.delete", -1, trieMap, (s) => s.delete("b")),
    mutation("TrieMap.clear", -3, trieMap, (s) => s.clear()),
    mutation("TrieSet.add", 1, trieSet, (s) => s.add("z")),
    mutation("TrieSet.delete", -1, trieSet, (s) => s.delete("b")),
    mutation("TrieSet.clear", -3, trieSet, (s) => s.clear()),
    mutation("RadixTree.set", 1, radix, (s) => s.set("z", 9)),
    mutation("RadixTree.delete", -1, radix, (s) => s.delete("b")),
    mutation("RadixTree.clear", -3, radix, (s) => s.clear()),
    mutation("Graph.addVertex", 1, graph, (s) => s.addVertex(4)),
    mutation("Graph.addEdge", 0, graph, (s) => s.addEdge(2, 3)),
    mutation("Graph.removeEdge", 0, graph, (s) => s.removeEdge(1, 2)),
    mutation("Graph.removeVertex", -1, graph, (s) => s.removeVertex(2)),
    mutation("Graph.clear", -3, graph, (s) => s.clear()),
    mutation("TreeMap.set", 1, treeMap, (s) => s.set("z", 9)),
    mutation("TreeMap.delete", -1, treeMap, (s) => s.delete("b")),
    mutation("TreeMap.popMin", -1, treeMap, (s) => s.popMin()),
    mutation("TreeMap.popMax", -1, treeMap, (s) => s.popMax()),
    mutation("TreeMap.clear", -3, treeMap, (s) => s.clear()),
    mutation("TreeSet.add", 1, treeSet, (s) => s.add(4)),
    mutation("TreeSet.delete", -1, treeSet, (s) => s.delete(2)),
    mutation("TreeSet.popMin", -1, treeSet, (s) => s.popMin()),
    mutation("TreeSet.popMax", -1, treeSet, (s) => s.popMax()),
    mutation("TreeSet.clear", -3, treeSet, (s) => s.clear()),
    mutation("SortedArray.add", 1, sorted, (s) => s.add(4)),
    mutation("SortedArray.delete", -1, sorted, (s) => s.delete(2)),
    mutation("SortedArray.clear", -3, sorted, (s) => s.clear()),
    mutation("SkipList.add", 1, skip, (s) => s.add(4)),
    mutation("SkipList.delete", -1, skip, (s) => s.delete(2)),
    mutation("SkipList.clear", -3, skip, (s) => s.clear()),
    mutation("BiMap.set", 1, biMap, (s) => s.set("z", 9)),
    mutation("BiMap.delete", -1, biMap, (s) => s.delete("b")),
    mutation("BiMap.deleteValue", -1, biMap, (s) => s.deleteValue(2)),
    mutation("BiMap.clear", -3, biMap, (s) => s.clear()),
    mutation("MultiMap.add", 1, multiMap, (s) => s.add(3, "d")),
    mutation("MultiMap.delete", -1, multiMap, (s) => s.delete(1, "a")),
    mutation("MultiMap.deleteKey", -2, multiMap, (s) => s.deleteKey(1)),
    mutation("MultiMap.clear", -3, multiMap, (s) => s.clear()),
    mutation("OrderedMultiMap.add", 1, ordered, (s) => s.add(3, "d")),
    mutation("OrderedMultiMap.delete", -1, ordered, (s) => s.delete(1, "a")),
    mutation("OrderedMultiMap.deleteKey", -2, ordered, (s) => s.deleteKey(1)),
    mutation("OrderedMultiMap.clear", -3, ordered, (s) => s.clear()),
    mutation("MultiSet.add", 1, multiSet, (s) => s.add(3)),
    mutation("MultiSet.delete", -1, multiSet, (s) => s.delete(1)),
    mutation("MultiSet.deleteAll", -2, multiSet, (s) => s.deleteAll(1)),
    mutation("MultiSet.clear", -3, multiSet, (s) => s.clear()),
    mutation("IntervalTree.set", 1, intervalTree, (s) => s.set(9, 10, "z")),
    mutation("IntervalTree.delete", -1, intervalTree, (s) => s.delete(1, 5)),
    mutation("IntervalTree.clear", -2, intervalTree, (s) => s.clear()),
    mutation("IntervalMultiMap.add", 1, intervalMap, (s) => s.add(9, 10, "z")),
    mutation("IntervalMultiMap.delete", -1, intervalMap, (s) =>
        s.delete(1, 5, "a")
    ),
    mutation("IntervalMultiMap.deleteInterval", -2, intervalMap, (s) =>
        s.deleteInterval(1, 5)
    ),
    mutation("IntervalMultiMap.clear", -3, intervalMap, (s) => s.clear()),
    mutation("TupleMap.set", 1, tupleMap, (s) => s.set(["z"], 9)),
    mutation("TupleMap.delete", -1, tupleMap, (s) => s.delete(["a"])),
    mutation("TupleMap.clear", -2, tupleMap, (s) => s.clear()),
    mutation("RankedMap.set", 1, ranked, (s) => s.set("z", 9)),
    mutation("RankedMap.delete", -1, ranked, (s) => s.delete("b")),
    mutation("RankedMap.clear", -3, ranked, (s) => s.clear()),
    mutation("SpatialIndex.set", 1, spatial, (s) => s.set("z", box)),
    mutation("SpatialIndex.delete", -1, spatial, (s) => s.delete("a")),
    mutation("SpatialIndex.clear", -2, spatial, (s) => s.clear()),
];

describe("Mutation Contract", () => {
    describe("Edge Cases", () => {
        for (const [method, sizeChange, run] of MUTATIONS) {
            test(`${method}: changes size and stops an active iterator`, () => {
                const { structure, mutate } = run();
                const iterator = structure[Symbol.iterator]();
                iterator.next();
                const expected = structure.size + sizeChange;
                mutate();
                const result = structure.size;
                expect(result).toBe(expected);
                expect(() => iterator.next()).toThrow("was modified during");
            });

            // Wrapping iterators only see this through their own version.
            test(`${method}: stops an iterator that has not started`, () => {
                const { structure, mutate } = run();
                const iterator = structure[Symbol.iterator]();
                mutate();
                expect(() => iterator.next()).toThrow("was modified during");
            });
        }

        // Kept out of the table: an empty iterator cannot be advanced first.
        test("BinaryHeap.replace on an empty heap stops an iterator", () => {
            const heap = BinaryHeap.min();
            const iterator = heap[Symbol.iterator]();
            heap.replace(1);
            expect(() => iterator.next()).toThrow("was modified during");
        });
    });
});
