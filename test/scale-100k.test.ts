import { BitSet } from "../src/bit-set.js";
import { BloomFilter } from "../src/bloom-filter.js";
import { Deque } from "../src/deque.js";
import { DisjointSet } from "../src/disjoint-set.js";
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
import { Stack } from "../src/stack.js";
import { TreeMap } from "../src/tree-map.js";
import { TreeSet } from "../src/tree-set.js";
import { TrieMap } from "../src/trie.js";
import { createRng, randInt } from "./helpers/rng.js";

const N = 100_000;

describe("100k-Element Scale Suite (All 18 Structures)", () => {
    describe("Stress Tests", () => {
        test("Stack holds and pops 100,000 elements in strict LIFO order", () => {
            const stack = new Stack<number>();
            for (let i = 0; i < N; i++) {
                stack.push(i);
            }
            expect(stack.size).toBe(N);
            expect(stack.peek()).toBe(N - 1);

            for (let i = N - 1; i >= 0; i--) {
                if (stack.pop() !== i) {
                    throw new Error(`Stack mismatch at ${i}`);
                }
            }
            expect(stack.isEmpty).toBe(true);
        });

        test("Deque holds 100,000 elements across pushFront/pushBack growth and hysteresis shrink", () => {
            const deque = new Deque<number>();
            const half = N / 2;
            for (let i = 0; i < half; i++) {
                deque.pushFront(half - 1 - i);
                deque.pushBack(half + i);
            }
            expect(deque.size).toBe(N);
            expect(deque.peekFront()).toBe(0);
            expect(deque.peekBack()).toBe(N - 1);
            expect(deque.at(half)).toBe(half);
            expect(deque.at(-1)).toBe(N - 1);

            for (let i = 0; i < half; i++) {
                if (deque.popFront() !== i || deque.popBack() !== N - 1 - i) {
                    throw new Error(`Deque mismatch at ${i}`);
                }
            }
            expect(deque.isEmpty).toBe(true);
        });

        test("Queue holds and dequeues 100,000 elements in strict FIFO order", () => {
            const queue = new Queue<number>();
            for (let i = 0; i < N; i++) {
                queue.enqueue(i);
            }
            expect(queue.size).toBe(N);
            expect(queue.peek()).toBe(0);

            for (let i = 0; i < N; i++) {
                if (queue.dequeue() !== i) {
                    throw new Error(`Queue mismatch at ${i}`);
                }
            }
            expect(queue.isEmpty).toBe(true);
        });

        test("DoublyLinkedList holds, reorders, and detaches 100,000 node handles", () => {
            const list = new DoublyLinkedList<number>();
            const nodes = new Array<ListNode<number>>(N);
            for (let i = 0; i < N; i++) {
                nodes[i] = list.pushBack(i);
            }
            expect(list.size).toBe(N);
            expect(list.head?.value).toBe(0);
            expect(list.tail?.value).toBe(N - 1);

            // Reorder 1,000 nodes to front and back
            for (let i = 0; i < 500; i++) {
                list.moveToFront(nodes[N - 1 - i] as ListNode<number>);
                list.moveToBack(nodes[i] as ListNode<number>);
            }
            expect(list.size).toBe(N);

            // Remove all 100,000 handles cleanly
            for (let i = 0; i < N; i++) {
                const removed = list.remove(nodes[i] as ListNode<number>);
                if (removed !== i) {
                    throw new Error(`DoublyLinkedList mismatch at ${i}`);
                }
            }
            expect(list.isEmpty).toBe(true);
            expect(() => list.remove(nodes[0] as ListNode<number>)).toThrow(
                RangeError
            );
        });

        test("RingBuffer retains 100,000 elements across 150,000 overwriting pushes", () => {
            const rb = new RingBuffer<number>(N);
            const totalPushes = N + 50_000;
            for (let i = 0; i < totalPushes; i++) {
                rb.push(i);
            }
            expect(rb.size).toBe(N);
            expect(rb.isFull).toBe(true);
            expect(rb.peekFront()).toBe(50_000);
            expect(rb.peekBack()).toBe(totalPushes - 1);
            expect(rb.at(0)).toBe(50_000);
            expect(rb.at(12_345)).toBe(62_345);
            expect(rb.at(-1)).toBe(totalPushes - 1);

            for (let i = 0; i < N; i++) {
                if (rb.popFront() !== 50_000 + i) {
                    throw new Error(`RingBuffer mismatch at ${i}`);
                }
            }
            expect(rb.isEmpty).toBe(true);
        });

        test("LRUCache holds 100,000 entries and evicts strictly least-recently-used keys", () => {
            const cache = new LRUCache<number, number>(N);
            const total = N + 20_000;
            for (let i = 0; i < total; i++) {
                cache.set(i, i * 2);
            }
            expect(cache.size).toBe(N);
            expect(cache.isFull).toBe(true);
            expect(cache.has(19_999)).toBe(false);
            expect(cache.has(20_000)).toBe(true);

            // Promote oldest retained key (20_000), then force one eviction -> 20_001 evicted
            expect(cache.get(20_000)).toBe(40_000);
            cache.set(total, total * 2);
            expect(cache.has(20_000)).toBe(true);
            expect(cache.has(20_001)).toBe(false);
            expect(cache.evict()).toEqual([20_002, 40_004]);
            expect(cache.size).toBe(N - 1);
        });

        test("LFUCache holds 100,000 entries with O(1) frequency buckets and LRU tie-breaking", () => {
            const cache = new LFUCache<number, number>(N);
            for (let i = 0; i < N; i++) {
                cache.set(i, i);
            }
            // Promote even keys to freq 2, multiples of 10 to freq 3
            for (let i = 0; i < N; i += 2) {
                cache.get(i);
            }
            for (let i = 0; i < N; i += 10) {
                cache.get(i);
            }
            expect(cache.size).toBe(N);
            expect(cache.frequency(0)).toBe(3);
            expect(cache.frequency(2)).toBe(2);
            expect(cache.frequency(1)).toBe(1);

            // Inserting 10,000 new keys must evict the 10,000 oldest freq-1 odd keys (1, 3, ..., 19999)
            for (let i = 0; i < 10_000; i++) {
                cache.set(N + i, N + i);
            }
            expect(cache.size).toBe(N);
            expect(cache.has(1)).toBe(false);
            expect(cache.has(19_999)).toBe(false);
            expect(cache.has(20_001)).toBe(true);
            expect(cache.has(0)).toBe(true);
            expect(cache.has(2)).toBe(true);
        });

        test("BinaryHeap heapifies and drains 100,000 deterministic elements in sorted order", () => {
            const rng = createRng(100_001);
            const values = new Array<number>(N);
            let expectedSum = 0;
            for (let i = 0; i < N; i++) {
                const v = randInt(rng, 1_000_000) - 500_000;
                values[i] = v;
                expectedSum += v;
            }

            const heap = BinaryHeap.min(values);
            expect(heap.size).toBe(N);

            let prev = Number.NEGATIVE_INFINITY;
            let count = 0;
            let actualSum = 0;
            for (const v of heap.drain()) {
                if (v < prev) {
                    throw new Error(
                        `BinaryHeap order violation: ${v} < ${prev}`
                    );
                }
                prev = v;
                actualSum += v;
                count++;
            }
            expect(count).toBe(N);
            expect(actualSum).toBe(expectedSum);
            expect(heap.isEmpty).toBe(true);
        });

        test("IndexedBinaryHeap manages 100,000 keyed entries with reprioritization and deletion", () => {
            const rng = createRng(100_002);
            const entries = new Array<[number, number]>(N);
            for (let i = 0; i < N; i++) {
                entries[i] = [i, randInt(rng, 1_000_000)];
            }
            const pq = IndexedBinaryHeap.min(entries);
            expect(pq.size).toBe(N);

            // Decrease 10k priorities, increase 10k priorities, delete 10k keys
            for (let i = 0; i < 10_000; i++) {
                pq.set(i, i);
                pq.set(10_000 + i, 2_000_000 + i);
                expect(pq.delete(20_000 + i)).toBe(true);
            }
            expect(pq.size).toBe(90_000);

            let prev = Number.NEGATIVE_INFINITY;
            let count = 0;
            for (const [, prio] of pq.drain()) {
                if (prio < prev) {
                    throw new Error(
                        `IndexedBinaryHeap order violation: ${prio} < ${prev}`
                    );
                }
                prev = prio;
                count++;
            }
            expect(count).toBe(90_000);
            expect(pq.isEmpty).toBe(true);
        });

        test("TreeMap holds 100,000 keys with O(log n) bounds and balanced deletions", () => {
            const rng = createRng(100_003);
            const map = TreeMap.from<number, number>([]);
            // Insert 100,000 distinct keys via stride bijection (coprime with 100,000)
            for (let i = 0; i < N; i++) {
                const key = (i * 7919) % N;
                map.set(key, key * 3);
            }
            expect(map.size).toBe(N);
            expect(map.min()).toEqual([0, 0]);
            expect(map.max()).toEqual([N - 1, (N - 1) * 3]);
            expect(map.floor(50_000.5)).toEqual([50_000, 150_000]);
            expect(map.ceil(50_000.5)).toEqual([50_001, 150_003]);
            expect([...map.range(1000, 1005)].map(([k]) => k)).toEqual([
                1000, 1001, 1002, 1003, 1004, 1005,
            ]);

            // Delete 50,000 even keys and verify sorted order of all 50,000 odd keys
            for (let i = 0; i < N; i += 2) {
                if (!map.delete(i)) {
                    throw new Error(`TreeMap delete failed at ${i}`);
                }
            }
            expect(map.size).toBe(N / 2);

            let expectedKey = 1;
            for (const k of map.keys()) {
                if (k !== expectedKey) {
                    throw new Error(
                        `TreeMap key mismatch: expected ${expectedKey}, got ${k}`
                    );
                }
                expectedKey += 2;
            }
            expect(expectedKey).toBe(N + 1);
            // Random spot checks
            for (let q = 0; q < 200; q++) {
                const probe = randInt(rng, N);
                expect(map.has(probe)).toBe(probe % 2 === 1);
            }
        });

        test("TreeSet holds 100,000 sorted unique elements and deletes half cleanly", () => {
            const set = TreeSet.from<number>([]);
            for (let i = 0; i < N; i++) {
                set.add((i * 7919) % N);
            }
            expect(set.size).toBe(N);
            expect(set.min()).toBe(0);
            expect(set.max()).toBe(N - 1);
            expect(set.floor(42_000.7)).toBe(42_000);
            expect(set.ceil(42_000.1)).toBe(42_001);

            for (let i = 1; i < N; i += 2) {
                if (!set.delete(i)) {
                    throw new Error(`TreeSet delete failed at ${i}`);
                }
            }
            expect(set.size).toBe(N / 2);

            let expected = 0;
            for (const v of set) {
                if (v !== expected) {
                    throw new Error(
                        `TreeSet order mismatch: expected ${expected}, got ${v}`
                    );
                }
                expected += 2;
            }
            expect(expected).toBe(N);
        });

        test("TrieMap stores, queries, and prunes 100,000 string keys", () => {
            const trie = new TrieMap<number>();
            for (let i = 0; i < N; i++) {
                const bucket = i % 100;
                trie.set(`ns/${bucket}/k${i}`, i);
            }
            expect(trie.size).toBe(N);
            expect(trie.get("ns/42/k42")).toBe(42);
            expect(trie.hasPrefix("ns/7/")).toBe(true);
            expect(trie.longestPrefixOf("ns/42/k42/extra")).toEqual([
                "ns/42/k42",
                42,
            ]);

            // Bucket 7 contains exactly 1,000 keys (7, 107, ..., 99907)
            let bucket7Count = 0;
            for (const _ of trie.prefixKeys("ns/7/")) {
                bucket7Count++;
            }
            expect(bucket7Count).toBe(1000);

            // Delete all 1,000 keys in bucket 7 and verify branch pruning
            for (let i = 7; i < N; i += 100) {
                if (!trie.delete(`ns/7/k${i}`)) {
                    throw new Error(`TrieMap delete failed at ${i}`);
                }
            }
            expect(trie.size).toBe(N - 1000);
            expect(trie.hasPrefix("ns/7/")).toBe(false);
        });

        test("Graph runs bfs, dfs, topologicalSort, and dijkstra on a 100,000-vertex DAG", () => {
            const g = Graph.directed<number, number>();
            for (let i = 0; i < N - 1; i++) {
                g.addEdge(i, i + 1, 2);
                if (i + 2 < N) {
                    g.addEdge(i, i + 2, 3);
                }
            }
            expect(g.size).toBe(N);
            expect(g.edgeCount).toBe(N - 1 + (N - 2));

            let bfsCount = 0;
            for (const _ of bfs(g, 0)) {
                bfsCount++;
            }
            expect(bfsCount).toBe(N);

            // Iterative DFS must handle 100k depth without stack overflow
            let dfsCount = 0;
            for (const _ of dfs(g, 0)) {
                dfsCount++;
            }
            expect(dfsCount).toBe(N);

            const topo = topologicalSort(g);
            expect(topo?.length).toBe(N);
            expect(topo?.[0]).toBe(0);
            expect(topo?.[N - 1]).toBe(N - 1);

            const paths = dijkstra(g, 0);
            expect(paths.size).toBe(N);
            // Shortest path to 99,998 is 49,999 jumps of length 2 (cost 3 each) = 149,997
            // Shortest path to 99,999 is 49,999 jumps of length 2 + 1 jump of length 1 = 149,999
            expect(paths.get(N - 2)?.distance).toBe(49_999 * 3);
            expect(paths.get(N - 1)?.distance).toBe(49_999 * 3 + 2);
        });

        test("DisjointSet partitions and queries 100,000 elements across 100 components", () => {
            const ds = new DisjointSet<number>();
            for (let i = 0; i < N; i++) {
                ds.add(i);
            }
            const groupSize = 1000;
            for (let g = 0; g < N / groupSize; g++) {
                const base = g * groupSize;
                for (let i = 1; i < groupSize; i++) {
                    ds.union(base + i - 1, base + i);
                }
            }
            expect(ds.size).toBe(N);
            expect(ds.componentCount).toBe(N / groupSize);
            expect(ds.componentSize(0)).toBe(groupSize);
            expect(ds.connected(0, groupSize - 1)).toBe(true);
            expect(ds.connected(0, groupSize)).toBe(false);
            expect(ds.components().length).toBe(N / groupSize);
        });

        test("BitSet stores 100,000 bits and performs word-level set algebra", () => {
            const evens = new BitSet(N * 2);
            const mult4 = new BitSet(N * 2);
            for (let i = 0; i < N; i++) {
                evens.set(i * 2);
                if (i % 2 === 0) {
                    mult4.set(i * 2);
                }
            }
            expect(evens.size).toBe(N);
            expect(mult4.size).toBe(N / 2);

            const inter = evens.intersection(mult4);
            const diff = evens.difference(mult4);
            const union = diff.union(mult4);
            expect(inter.equals(mult4)).toBe(true);
            expect(diff.size).toBe(N / 2);
            expect(union.equals(evens)).toBe(true);
            expect(evens.toArray().length).toBe(N);
        });

        test("BloomFilter inserts 100,000 keys with zero false negatives and bounded FPR", () => {
            const filter = BloomFilter.optimal(N, 0.01);
            for (let i = 0; i < N; i++) {
                filter.add(`k:${i}`);
            }
            expect(filter.size).toBe(N);

            let misses = 0;
            for (let i = 0; i < N; i++) {
                if (!filter.has(`k:${i}`)) {
                    misses++;
                }
            }
            expect(misses).toBe(0);

            let fps = 0;
            const probes = 10_000;
            for (let i = 0; i < probes; i++) {
                if (filter.has(`absent:${i}`)) {
                    fps++;
                }
            }
            expect(fps / probes).toBeLessThan(0.025);
        });

        test("FenwickTree builds and updates 100,000 elements with exact prefix and range sums", () => {
            const initial = new Array<number>(N);
            for (let i = 0; i < N; i++) {
                initial[i] = i + 1;
            }
            const ft = FenwickTree.from(initial);
            let totalSum = (N * (N + 1)) / 2; // 5,000,050,000 (exact in IEEE 754 float64)
            expect(ft.size).toBe(N);
            expect(ft.prefixSum(N - 1)).toBe(totalSum);
            expect(ft.rangeSum(0, 999)).toBe(500_500);

            const rng = createRng(100_004);
            for (let step = 0; step < 10_000; step++) {
                const idx = randInt(rng, N);
                if (step % 2 === 0) {
                    const delta = (step % 17) - 8;
                    ft.add(idx, delta);
                    initial[idx] = (initial[idx] as number) + delta;
                    totalSum += delta;
                } else {
                    const nextVal = step % 500;
                    totalSum += nextVal - (initial[idx] as number);
                    ft.set(idx, nextVal);
                    initial[idx] = nextVal;
                }
            }
            expect(ft.prefixSum(N - 1)).toBe(totalSum);
        });

        test("SegmentTree builds and updates 100,000 elements for sum and max queries", () => {
            const initial = new Array<number>(N);
            for (let i = 0; i < N; i++) {
                initial[i] = i + 1;
            }
            const sumTree = SegmentTree.sum(initial);
            const maxTree = SegmentTree.max(initial);
            let totalSum = (N * (N + 1)) / 2;

            expect(sumTree.size).toBe(N);
            expect(sumTree.query(0, N - 1)).toBe(totalSum);
            expect(maxTree.query(0, N - 1)).toBe(N);
            expect(maxTree.query(10_000, 20_000)).toBe(20_001);

            const rng = createRng(100_005);
            for (let step = 0; step < 10_000; step++) {
                const idx = randInt(rng, N);
                const nextVal = randInt(rng, 200_000);
                totalSum += nextVal - (initial[idx] as number);
                initial[idx] = nextVal;
                sumTree.set(idx, nextVal);
                maxTree.set(idx, nextVal);
            }

            expect(sumTree.query(0, N - 1)).toBe(totalSum);
            let expectedMax = Number.NEGATIVE_INFINITY;
            for (let i = 50_000; i <= 50_500; i++) {
                if ((initial[i] as number) > expectedMax) {
                    expectedMax = initial[i] as number;
                }
            }
            expect(maxTree.query(50_000, 50_500)).toBe(expectedMax);
        });
    });
});
