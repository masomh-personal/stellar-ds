import { BiMap } from "../src/bi-map.js";
import { BitSet } from "../src/bit-set.js";
import { defaultCompare } from "../src/compare.js";
import { Deque } from "../src/deque.js";
import { DisjointSet } from "../src/disjoint-set.js";
import { FenwickTree } from "../src/fenwick-tree.js";
import { Graph } from "../src/graph.js";
import { BinaryHeap } from "../src/heap.js";
import { IndexedBinaryHeap } from "../src/indexed-heap.js";
import { IntervalTree } from "../src/interval-tree.js";
import { IntervalMultiMap } from "../src/interval-multi-map.js";
import { RankedMap } from "../src/ranked-map.js";
import { SpatialIndex } from "../src/spatial-index.js";
import { TupleMap } from "../src/tuple-map.js";
import { LFUCache } from "../src/lfu-cache.js";
import { DoublyLinkedList } from "../src/linked-list.js";
import { LRUCache } from "../src/lru-cache.js";
import { ExpiringLRUCache } from "../src/expiring-lru-cache.js";
import { MultiMap } from "../src/multi-map.js";
import { MultiSet } from "../src/multi-set.js";
import { OrderedMultiMap } from "../src/ordered-multi-map.js";
import { PriorityQueue } from "../src/priority-queue.js";
import { SinglyLinkedList } from "../src/singly-linked-list.js";
import { TrieSet } from "../src/trie-set.js";
import { Queue } from "../src/queue.js";
import { RadixTree } from "../src/radix-tree.js";
import { RingBuffer } from "../src/ring-buffer.js";
import { SegmentTree } from "../src/segment-tree.js";
import { SkipList } from "../src/skip-list.js";
import { SortedArray } from "../src/sorted-array.js";
import { Stack } from "../src/stack.js";
import { TreeMap } from "../src/tree-map.js";
import { TreeSet } from "../src/tree-set.js";
import { TrieMap } from "../src/trie.js";

interface IterableStructure {
    readonly size: number;
    readonly isEmpty: boolean;
    clear(): unknown;
    toArray(): unknown[];
    [Symbol.iterator](): IterableIterator<unknown>;
}

interface ExtraIteratorSpec<S> {
    readonly label: string;
    readonly create: (s: S) => IterableIterator<unknown>;
    readonly expectedError: RegExp;
}

interface StructureDescriptor<S extends IterableStructure> {
    readonly name: string;
    readonly createEmpty: () => S;
    readonly createSample: () => S;
    readonly insert: (s: S) => void;
    readonly removeCurrent: (s: S, firstItem: unknown) => void;
    readonly valueUpdate?: (s: S) => void;
    readonly failFast: boolean;
    readonly fixedLength?: boolean;
    readonly extraIterators?: readonly ExtraIteratorSpec<S>[];
}

function makeDescriptor<S extends IterableStructure>(
    d: StructureDescriptor<S>
): StructureDescriptor<IterableStructure> {
    return d as unknown as StructureDescriptor<IterableStructure>;
}

const STRUCTURES: readonly StructureDescriptor<IterableStructure>[] = [
    makeDescriptor({
        name: "Stack",
        createEmpty: () => new Stack<number>(),
        createSample: () => Stack.from([1, 2, 3]),
        insert: (s) => {
            s.push(99);
        },
        removeCurrent: (s) => {
            s.pop();
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "Deque",
        createEmpty: () => new Deque<number>(),
        createSample: () => Deque.from([1, 2, 3]),
        insert: (s) => {
            s.pushBack(99);
        },
        removeCurrent: (s) => {
            s.popFront();
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "Queue",
        createEmpty: () => new Queue<number>(),
        createSample: () => Queue.from([1, 2, 3]),
        insert: (s) => {
            s.enqueue(99);
        },
        removeCurrent: (s) => {
            s.dequeue();
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "DoublyLinkedList",
        createEmpty: () => new DoublyLinkedList<number>(),
        createSample: () => DoublyLinkedList.from([1, 2, 3]),
        insert: (s) => {
            s.pushBack(99);
        },
        removeCurrent: (s) => {
            if (s.head !== undefined) {
                s.remove(s.head);
            }
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "BinaryHeap",
        createEmpty: () => BinaryHeap.min(),
        createSample: () => BinaryHeap.min([3, 1, 2]),
        insert: (s) => {
            s.push(99);
        },
        removeCurrent: (s) => {
            s.pop();
        },
        failFast: true,
        extraIterators: [
            {
                label: "drain()",
                create: (s) => s.drain(),
                expectedError: /BinaryHeap was modified during drain\(\)/,
            },
        ],
    }),
    makeDescriptor({
        name: "IndexedBinaryHeap",
        createEmpty: () => IndexedBinaryHeap.min<string, number>(),
        createSample: () =>
            IndexedBinaryHeap.min([
                ["a", 1],
                ["b", 2],
                ["c", 3],
            ]),
        insert: (s) => {
            s.set("z", 99);
        },
        removeCurrent: (s, first) => {
            const [k] = first as [string, number];
            s.delete(k);
        },
        failFast: true,
        extraIterators: [
            {
                label: "drain()",
                create: (s) => s.drain(),
                expectedError:
                    /IndexedBinaryHeap was modified during drain\(\)/,
            },
        ],
    }),
    makeDescriptor({
        name: "LRUCache",
        createEmpty: () => new LRUCache<string, number>(4),
        createSample: () =>
            LRUCache.from(
                [
                    ["a", 1],
                    ["b", 2],
                    ["c", 3],
                ],
                4
            ),
        insert: (s) => {
            s.set("z", 99);
        },
        removeCurrent: (s, first) => {
            const [k] = first as [string, number];
            s.delete(k);
        },
        failFast: true,
        extraIterators: [
            {
                label: "keys()",
                create: (s) => s.keys(),
                expectedError: /LRUCache was modified during iteration/,
            },
            {
                label: "values()",
                create: (s) => s.values(),
                expectedError: /LRUCache was modified during iteration/,
            },
            {
                label: "entries()",
                create: (s) => s.entries(),
                expectedError: /LRUCache was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "ExpiringLRUCache",
        createEmpty: () => new ExpiringLRUCache<string, number>(4),
        createSample: () =>
            ExpiringLRUCache.from(
                [
                    ["a", 1],
                    ["b", 2],
                    ["c", 3],
                ],
                4
            ),
        insert: (s) => {
            s.set("z", 99);
        },
        removeCurrent: (s, first) => {
            const [k] = first as [string, number];
            s.delete(k);
        },
        failFast: true,
        extraIterators: [
            {
                label: "keys()",
                create: (s) => s.keys(),
                expectedError: /ExpiringLRUCache was modified during iteration/,
            },
            {
                label: "values()",
                create: (s) => s.values(),
                expectedError: /ExpiringLRUCache was modified during iteration/,
            },
            {
                label: "entries()",
                create: (s) => s.entries(),
                expectedError: /ExpiringLRUCache was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "LFUCache",
        createEmpty: () => new LFUCache<string, number>(4),
        createSample: () =>
            LFUCache.from(
                [
                    ["a", 1],
                    ["b", 2],
                    ["c", 3],
                ],
                4
            ),
        insert: (s) => {
            s.set("z", 99);
        },
        removeCurrent: (s, first) => {
            const [k] = first as [string, number];
            s.delete(k);
        },
        valueUpdate: (s) => {
            s.get("a");
            s.set("a", 100);
        },
        failFast: true,
        extraIterators: [
            {
                label: "keys()",
                create: (s) => s.keys(),
                expectedError: /LFUCache was modified during iteration/,
            },
            {
                label: "values()",
                create: (s) => s.values(),
                expectedError: /LFUCache was modified during iteration/,
            },
            {
                label: "entries()",
                create: (s) => s.entries(),
                expectedError: /LFUCache was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "DisjointSet",
        createEmpty: () => new DisjointSet<number>(),
        createSample: () => DisjointSet.from([1, 2, 3]),
        insert: (s) => {
            s.add(99);
        },
        removeCurrent: (s) => {
            s.clear();
        },
        valueUpdate: (s) => {
            s.union(1, 2);
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "RingBuffer",
        createEmpty: () => new RingBuffer<number>(4),
        createSample: () => RingBuffer.from([1, 2, 3], 4),
        insert: (s) => {
            s.push(99);
        },
        removeCurrent: (s) => {
            s.popFront();
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "BitSet",
        createEmpty: () => new BitSet(),
        createSample: () => BitSet.from([1, 32, 65]),
        insert: (s) => {
            s.set(99);
        },
        removeCurrent: (s, first) => {
            s.unset(first as number);
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "TrieMap",
        createEmpty: () => new TrieMap<number>(),
        createSample: () =>
            TrieMap.from([
                ["a", 1],
                ["ab", 2],
                ["abc", 3],
            ]),
        insert: (s) => {
            s.set("zzz", 99);
        },
        removeCurrent: (s, first) => {
            const [k] = first as [string, number];
            s.delete(k);
        },
        valueUpdate: (s) => {
            s.set("a", 100);
        },
        failFast: true,
        extraIterators: [
            {
                label: "keys()",
                create: (s) => s.keys(),
                expectedError: /TrieMap was modified during iteration/,
            },
            {
                label: "values()",
                create: (s) => s.values(),
                expectedError: /TrieMap was modified during iteration/,
            },
            {
                label: "prefixEntries()",
                create: (s) => s.prefixEntries("a"),
                expectedError: /TrieMap was modified during iteration/,
            },
            {
                label: "prefixKeys()",
                create: (s) => s.prefixKeys("a"),
                expectedError: /TrieMap was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "Graph",
        createEmpty: () => Graph.directed<string, number>(),
        createSample: () =>
            Graph.directed<string, number>()
                .addEdge("a", "b", 1)
                .addEdge("a", "c", 2)
                .addEdge("b", "c", 3),
        insert: (s) => {
            s.addVertex("z");
        },
        removeCurrent: (s, first) => {
            s.removeVertex(first as string);
        },
        valueUpdate: (s) => {
            s.addEdge("a", "b", 99);
        },
        failFast: true,
        extraIterators: [
            {
                label: "vertices()",
                create: (s) => s.vertices(),
                expectedError: /Graph was modified during iteration/,
            },
            {
                label: "edges()",
                create: (s) => s.edges(),
                expectedError: /Graph was modified during iteration/,
            },
            {
                label: "neighbors()",
                create: (s) => s.neighbors("a"),
                expectedError: /Graph was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "TreeMap",
        createEmpty: () => TreeMap.from<number, string>([]),
        createSample: () =>
            TreeMap.from([
                [1, "a"],
                [2, "b"],
                [3, "c"],
            ]),
        insert: (s) => {
            s.set(99, "z");
        },
        removeCurrent: (s, first) => {
            const [k] = first as [number, string];
            s.delete(k);
        },
        valueUpdate: (s) => {
            s.set(1, "A");
        },
        failFast: true,
        extraIterators: [
            {
                label: "keys()",
                create: (s) => s.keys(),
                expectedError: /TreeMap was modified during iteration/,
            },
            {
                label: "values()",
                create: (s) => s.values(),
                expectedError: /TreeMap was modified during iteration/,
            },
            {
                label: "range()",
                create: (s) => s.range(1, 3),
                expectedError: /TreeMap was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "TreeSet",
        createEmpty: () => TreeSet.from<number>([]),
        createSample: () => TreeSet.from([1, 2, 3]),
        insert: (s) => {
            s.add(99);
        },
        removeCurrent: (s, first) => {
            s.delete(first as number);
        },
        failFast: true,
        extraIterators: [
            {
                label: "range()",
                create: (s) => s.range(1, 3),
                expectedError: /TreeSet was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "FenwickTree",
        createEmpty: () => new FenwickTree(0),
        createSample: () => FenwickTree.from([1, 2, 3]),
        insert: (s) => {
            s.add(0, 1);
        },
        removeCurrent: (s) => {
            s.set(0, 0);
        },
        valueUpdate: (s) => {
            s.add(0, 10);
        },
        failFast: false,
        fixedLength: true,
    }),
    makeDescriptor({
        name: "SegmentTree",
        createEmpty: () => SegmentTree.sum([]),
        createSample: () => SegmentTree.sum([1, 2, 3]),
        insert: (s) => {
            s.set(0, 10);
        },
        removeCurrent: (s) => {
            s.set(0, 0);
        },
        valueUpdate: (s) => {
            s.set(0, 10);
        },
        failFast: false,
        fixedLength: true,
    }),
    makeDescriptor({
        name: "BiMap",
        createEmpty: () => new BiMap<string, number>(),
        createSample: () =>
            BiMap.from([
                ["a", 1],
                ["b", 2],
                ["c", 3],
            ]),
        insert: (s) => {
            s.set("z", 99);
        },
        removeCurrent: (s, first) => {
            const [k] = first as [string, number];
            s.delete(k);
        },
        valueUpdate: (s) => {
            s.set("a", 100);
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "MultiMap",
        createEmpty: () => new MultiMap<string, number>(),
        createSample: () =>
            MultiMap.from([
                ["a", 1],
                ["a", 2],
                ["b", 3],
            ]),
        insert: (s) => {
            s.add("z", 99);
        },
        removeCurrent: (s, first) => {
            const [k, v] = first as [string, number];
            s.delete(k, v);
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "MultiSet",
        createEmpty: () => new MultiSet<number>(),
        createSample: () => MultiSet.from([1, 1, 2]),
        insert: (s) => {
            s.add(99);
        },
        removeCurrent: (s, first) => {
            s.delete(first as number);
        },
        failFast: true,
        extraIterators: [
            {
                label: "counts()",
                create: (s) => s.counts(),
                expectedError: /MultiSet was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "PriorityQueue",
        createEmpty: () => PriorityQueue.min(),
        createSample: () => PriorityQueue.min([3, 1, 2]),
        insert: (s) => {
            s.enqueue(99);
        },
        removeCurrent: (s) => {
            s.dequeue();
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "TrieSet",
        createEmpty: () => new TrieSet(),
        createSample: () => TrieSet.from(["a", "ab", "abc"]),
        insert: (s) => {
            s.add("zzz");
        },
        removeCurrent: (s, first) => {
            s.delete(first as string);
        },
        valueUpdate: (s) => {
            s.add("a");
        },
        failFast: true,
        extraIterators: [
            {
                label: "prefixValues()",
                create: (s) => s.prefixValues("a"),
                expectedError: /TrieSet was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "SinglyLinkedList",
        createEmpty: () => new SinglyLinkedList<number>(),
        createSample: () => SinglyLinkedList.from([1, 2, 3]),
        insert: (s) => {
            s.pushBack(99);
        },
        removeCurrent: (s) => {
            s.popFront();
        },
        failFast: true,
    }),
    makeDescriptor({
        name: "OrderedMultiMap",
        createEmpty: () => new OrderedMultiMap<number, string>(defaultCompare),
        createSample: () =>
            OrderedMultiMap.from(
                [
                    [1, "a"],
                    [1, "b"],
                    [2, "c"],
                ],
                defaultCompare
            ),
        insert: (s) => {
            s.add(99, "z");
        },
        removeCurrent: (s, first) => {
            const [k, v] = first as [number, string];
            s.delete(k, v);
        },
        failFast: true,
        extraIterators: [
            {
                label: "range()",
                create: (s) => s.range(1, 2),
                expectedError: /OrderedMultiMap was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "IntervalTree",
        createEmpty: () => new IntervalTree<string>(),
        createSample: () =>
            IntervalTree.from([
                [1, 5, "a"],
                [2, 6, "b"],
                [4, 8, "c"],
            ]),
        insert: (s) => {
            s.set(90, 99, "z");
        },
        removeCurrent: (s, first) => {
            const [start, end] = first as [number, number, string];
            s.delete(start, end);
        },
        valueUpdate: (s) => {
            s.set(1, 5, "A");
        },
        failFast: true,
        extraIterators: [
            {
                label: "overlaps()",
                create: (s) => s.overlaps(1, 8),
                expectedError: /IntervalTree was modified during iteration/,
            },
            {
                label: "atPoint()",
                create: (s) => s.atPoint(5),
                expectedError: /IntervalTree was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "IntervalMultiMap",
        createEmpty: () => new IntervalMultiMap<string>(),
        createSample: () =>
            IntervalMultiMap.from([
                [1, 5, "a"],
                [2, 6, "b"],
                [4, 8, "c"],
            ]),
        insert: (s) => {
            s.add(90, 99, "z");
        },
        removeCurrent: (s, first) => {
            const [start, end, value] = first as [number, number, string];
            s.delete(start, end, value);
        },
        failFast: true,
        extraIterators: [
            {
                label: "overlaps()",
                create: (s) => s.overlaps(1, 8),
                expectedError: /IntervalMultiMap was modified during iteration/,
            },
            {
                label: "atPoint()",
                create: (s) => s.atPoint(5),
                expectedError: /IntervalMultiMap was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "SortedArray",
        createEmpty: () => new SortedArray<number>(defaultCompare),
        createSample: () => SortedArray.from([3, 1, 2], defaultCompare),
        insert: (s) => {
            s.add(99);
        },
        removeCurrent: (s, first) => {
            s.delete(first as number);
        },
        failFast: true,
        extraIterators: [
            {
                label: "range()",
                create: (s) => s.range(1, 3),
                expectedError: /SortedArray was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "SkipList",
        createEmpty: () => new SkipList<number>(defaultCompare),
        createSample: () => SkipList.from([3, 1, 2], defaultCompare),
        insert: (s) => {
            s.add(99);
        },
        removeCurrent: (s, first) => {
            s.delete(first as number);
        },
        failFast: true,
        extraIterators: [
            {
                label: "range()",
                create: (s) => s.range(1, 3),
                expectedError: /SkipList was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "RadixTree",
        createEmpty: () => new RadixTree<number>(),
        createSample: () =>
            RadixTree.from([
                ["a", 1],
                ["ab", 2],
                ["abc", 3],
            ]),
        insert: (s) => {
            s.set("zzz", 99);
        },
        removeCurrent: (s, first) => {
            const [k] = first as [string, number];
            s.delete(k);
        },
        valueUpdate: (s) => {
            s.set("a", 100);
        },
        failFast: true,
        extraIterators: [
            {
                label: "prefixEntries()",
                create: (s) => s.prefixEntries("a"),
                expectedError: /RadixTree was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "TupleMap",
        createEmpty: () => new TupleMap<[string, string], number>(),
        createSample: () =>
            TupleMap.from<[string, string], number>([
                [["a", "x"], 1],
                [["a", "y"], 2],
                [["b", "x"], 3],
            ]),
        insert: (s) => {
            s.set(["z", "z"], 99);
        },
        removeCurrent: (s, first) => {
            const [key] = first as [[string, string], number];
            s.delete(key);
        },
        valueUpdate: (s) => {
            s.set(["a", "x"], 100);
        },
        failFast: true,
        extraIterators: [
            {
                label: "keys()",
                create: (s) => s.keys(),
                expectedError: /TupleMap was modified during iteration/,
            },
            {
                label: "values()",
                create: (s) => s.values(),
                expectedError: /TupleMap was modified during iteration/,
            },
            {
                label: "prefixEntries()",
                create: (s) => s.prefixEntries(["a"]),
                expectedError: /TupleMap was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "RankedMap",
        createEmpty: () => new RankedMap<string, number>(defaultCompare),
        createSample: () =>
            RankedMap.from([
                ["a", 1],
                ["b", 2],
                ["c", 3],
            ]),
        insert: (s) => {
            s.set("z", 99);
        },
        removeCurrent: (s, first) => {
            const [key] = first as [string, number];
            s.delete(key);
        },
        valueUpdate: (s) => {
            s.set("a", 1);
        },
        failFast: true,
        extraIterators: [
            {
                label: "keys()",
                create: (s) => s.keys(),
                expectedError: /RankedMap was modified during iteration/,
            },
            {
                label: "values()",
                create: (s) => s.values(),
                expectedError: /RankedMap was modified during iteration/,
            },
        ],
    }),
    makeDescriptor({
        name: "SpatialIndex",
        createEmpty: () => new SpatialIndex<string>(),
        createSample: () =>
            SpatialIndex.from([
                ["a", { minX: 0, minY: 0, maxX: 1, maxY: 1 }],
                ["b", { minX: 2, minY: 2, maxX: 3, maxY: 3 }],
                ["c", { minX: 4, minY: 4, maxX: 5, maxY: 5 }],
            ]),
        insert: (s) => {
            s.set("z", { minX: 9, minY: 9, maxX: 9, maxY: 9 });
        },
        removeCurrent: (s, first) => {
            const [item] = first as [string, unknown];
            s.delete(item);
        },
        valueUpdate: (s) => {
            s.set("a", { minX: 7, minY: 7, maxX: 8, maxY: 8 });
        },
        failFast: true,
        extraIterators: [],
    }),
];

describe("Library Contract Suite", () => {
    describe("Basics", () => {
        for (const desc of STRUCTURES) {
            test(`${desc.name}: empty state, clear() chaining/reuse, and fresh toArray() copy`, () => {
                const empty = desc.createEmpty();
                expect(empty.size).toBe(0);
                expect(empty.isEmpty).toBe(true);
                expect(empty.toArray()).toEqual([]);
                expect([...empty]).toEqual([]);
                expect(empty.clear()).toBe(empty);

                const sample = desc.createSample();
                const expectedIter = [...sample];
                const copy = sample.toArray();
                expect(copy).toEqual(expectedIter);
                expect(sample.size).toBe(expectedIter.length);
                expect(sample.isEmpty).toBe(false);

                // Mutating toArray() result must not affect the structure
                copy.push("mutated");
                expect(sample.toArray()).toEqual(expectedIter);

                const returned = sample.clear();
                expect(returned).toBe(sample);
                if (desc.fixedLength) {
                    expect(sample.size).toBe(expectedIter.length);
                    expect(sample.toArray()).toEqual([0, 0, 0]);
                } else {
                    expect(sample.size).toBe(0);
                    expect(sample.isEmpty).toBe(true);
                    expect(sample.toArray()).toEqual([]);
                    desc.insert(sample);
                    expect(sample.size).toBe(1);
                }
            });
        }
    });

    describe("Edge Cases", () => {
        for (const desc of STRUCTURES) {
            if (!desc.failFast) {
                test(`${desc.name}: fixed-length live updates during iteration do not throw`, () => {
                    const s = desc.createSample();
                    const seen: unknown[] = [];
                    for (const item of s) {
                        seen.push(item);
                        desc.valueUpdate?.(s);
                    }
                    expect(seen.length).toBe(s.size);
                });
                continue;
            }

            test(`${desc.name}: full fail-fast matrix across all iterators`, () => {
                const expectedDefaultError = new RegExp(
                    `${desc.name} was modified during iteration`
                );

                // 1. Mutation before first .next()
                const s1 = desc.createSample();
                const it1 = s1[Symbol.iterator]();
                desc.insert(s1);
                expect(() => it1.next()).toThrow(expectedDefaultError);

                // 2. Mutation mid-iteration
                const s2 = desc.createSample();
                expect(() => {
                    let count = 0;
                    for (const _ of s2) {
                        if (count === 0) {
                            desc.insert(s2);
                        }
                        count++;
                    }
                }).toThrow(expectedDefaultError);

                // 3. Mutation on the last element (without break)
                const s3 = desc.createSample();
                const total = s3.size;
                expect(() => {
                    let count = 0;
                    for (const _ of s3) {
                        count++;
                        if (count === total) {
                            desc.insert(s3);
                        }
                    }
                }).toThrow(expectedDefaultError);

                // 4. Deleting the current element mid-iteration
                const s4 = desc.createSample();
                expect(() => {
                    for (const item of s4) {
                        desc.removeCurrent(s4, item);
                    }
                }).toThrow(expectedDefaultError);

                // 5. clear() mid-iteration
                const s5 = desc.createSample();
                expect(() => {
                    for (const _ of s5) {
                        s5.clear();
                    }
                }).toThrow(expectedDefaultError);

                // 6. Mutate then break must NOT throw
                const s6 = desc.createSample();
                let visitedBeforeBreak = 0;
                for (const _ of s6) {
                    visitedBeforeBreak++;
                    desc.insert(s6);
                    break;
                }
                expect(visitedBeforeBreak).toBe(1);

                // 7. Value-only update must NOT throw
                if (desc.valueUpdate !== undefined) {
                    const s7 = desc.createSample();
                    const seen: unknown[] = [];
                    for (const item of s7) {
                        seen.push(item);
                        desc.valueUpdate(s7);
                    }
                    expect(seen.length).toBe(s7.size);
                }

                // 8. Every extra iterator fails fast on pre-.next() and mid-iteration mutations
                for (const extra of desc.extraIterators ?? []) {
                    const se1 = desc.createSample();
                    const eit1 = extra.create(se1);
                    desc.insert(se1);
                    expect(() => eit1.next()).toThrow(extra.expectedError);

                    const se2 = desc.createSample();
                    expect(() => {
                        for (const _ of extra.create(se2)) {
                            desc.insert(se2);
                        }
                    }).toThrow(extra.expectedError);
                }
            });
        }
    });
});
