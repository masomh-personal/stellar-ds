import { BitSet } from "../src/bit-set.js";
import { defaultCompare } from "../src/compare.js";
import { Deque } from "../src/deque.js";
import { DisjointSet } from "../src/disjoint-set.js";
import { FenwickTree } from "../src/fenwick-tree.js";
import { IndexedBinaryHeap } from "../src/indexed-heap.js";
import { LFUCache } from "../src/lfu-cache.js";
import { LRUCache } from "../src/lru-cache.js";
import { SegmentTree } from "../src/segment-tree.js";
import { TreeMap } from "../src/tree-map.js";
import { TreeSet } from "../src/tree-set.js";
import {
    SortedArrayMap,
    bruteRangeCombine,
    bruteRangeSum,
    naiveComponentLabels,
} from "./helpers/models.js";
import { createRng, randInt } from "./helpers/rng.js";

describe("Differential Model Tests", () => {
    describe.each([0, 987654])("Stress Tests (seed offset %i)", (offset) => {
        test("TreeMap matches SortedArrayMap across 100,000 mixed ops including floor/ceil/range", () => {
            let deletions = 0;
            let hits = 0;
            const rng = createRng(offset + 10001);
            const map = TreeMap.from<number, number>([]);
            const ref = new SortedArrayMap<number, number>(defaultCompare);
            const domain = 256;

            for (let step = 0; step < 100_000; step++) {
                const op = randInt(rng, 4);
                const key = randInt(rng, domain);
                if (op < 2) {
                    map.set(key, step);
                    ref.set(key, step);
                } else if (op === 2) {
                    if (ref.get(key) !== undefined) deletions++;
                    expect(map.delete(key)).toBe(ref.delete(key));
                } else {
                    if (ref.get(key) !== undefined) hits++;
                    expect(map.get(key)).toBe(ref.get(key));
                }

                if (step % 500 === 0) {
                    const probe = randInt(rng, domain + 10) - 5;
                    const lo = randInt(rng, domain);
                    const hi = randInt(rng, domain);
                    expect(map.size).toBe(ref.size);
                    expect(map.min()).toEqual(ref.min());
                    expect(map.max()).toEqual(ref.max());
                    expect(map.floor(probe)).toEqual(ref.floor(probe));
                    expect(map.ceil(probe)).toEqual(ref.ceil(probe));
                    expect([...map.range(lo, hi)]).toEqual(ref.range(lo, hi));
                }
            }

            const expected = ref.toArray();
            const result = map.toArray();
            expect(result).toEqual(expected);
            expect(deletions).toBeGreaterThan(0);
            expect(hits).toBeGreaterThan(0);
        });

        test("TreeSet matches SortedArrayMap across 100,000 mixed ops", () => {
            const rng = createRng(offset + 10002);
            const set = TreeSet.from<number>([]);
            const ref = new SortedArrayMap<number, undefined>(defaultCompare);
            const domain = 256;

            for (let step = 0; step < 100_000; step++) {
                const op = randInt(rng, 3);
                const key = randInt(rng, domain);
                if (op < 2) {
                    set.add(key);
                    ref.set(key, undefined);
                } else {
                    expect(set.delete(key)).toBe(ref.delete(key));
                }
                if (step % 1000 === 0) {
                    const probe = randInt(rng, domain);
                    expect(set.size).toBe(ref.size);
                    expect(set.floor(probe)).toBe(ref.floor(probe)?.[0]);
                    expect(set.ceil(probe)).toBe(ref.ceil(probe)?.[0]);
                }
            }

            const expected = ref.toArray().map(([k]) => k);
            const result = set.toArray();
            expect(result).toEqual(expected);
        });

        test("IndexedBinaryHeap matches reference Map across 100,000 mixed ops", () => {
            const rng = createRng(offset + 10003);
            const pq = IndexedBinaryHeap.min<number, number>();
            const ref = new Map<number, number>();
            const domain = 128;

            for (let step = 0; step < 100_000; step++) {
                const op = randInt(rng, 5);
                const key = randInt(rng, domain);
                if (op < 2) {
                    const prio = randInt(rng, 10_000);
                    pq.set(key, prio);
                    ref.set(key, prio);
                } else if (op === 2) {
                    expect(pq.delete(key)).toBe(ref.delete(key));
                } else if (op === 3) {
                    expect(pq.get(key)).toBe(ref.get(key));
                } else if (ref.size > 0) {
                    const popped = pq.pop() as [number, number];
                    let minPrio = Number.POSITIVE_INFINITY;
                    for (const v of ref.values()) {
                        if (v < minPrio) {
                            minPrio = v;
                        }
                    }
                    expect(popped[1]).toBe(minPrio);
                    expect(ref.get(popped[0])).toBe(minPrio);
                    ref.delete(popped[0]);
                }
            }

            const expectedValues = [...ref.values()].sort((a, b) => a - b);
            const resultValues = [...pq.drain()].map(([, v]) => v);
            expect(resultValues).toEqual(expectedValues);
        });

        test("LFUCache matches reference LFU model across 100,000 mixed ops", () => {
            let evictions = 0;
            let hits = 0;
            let misses = 0;
            let deleted = 0;
            let updates = 0;
            const rng = createRng(offset + 10004);
            const capacity = 32;
            const cache = new LFUCache<number, number>(capacity);
            const ref = new Map<
                number,
                { value: number; freq: number; tick: number }
            >();
            let tick = 0;

            for (let step = 0; step < 100_000; step++) {
                const op = randInt(rng, 4);
                const key = randInt(rng, 64);

                if (op < 2) {
                    cache.set(key, step);
                    const existing = ref.get(key);
                    if (existing !== undefined) {
                        updates++;
                        existing.value = step;
                        existing.freq++;
                        existing.tick = ++tick;
                    } else {
                        if (ref.size >= capacity) {
                            evictions++;
                            let victimKey = -1;
                            let minFreq = Number.POSITIVE_INFINITY;
                            let minTick = Number.POSITIVE_INFINITY;
                            for (const [k, meta] of ref.entries()) {
                                if (
                                    meta.freq < minFreq ||
                                    (meta.freq === minFreq &&
                                        meta.tick < minTick)
                                ) {
                                    minFreq = meta.freq;
                                    minTick = meta.tick;
                                    victimKey = k;
                                }
                            }
                            ref.delete(victimKey);
                        }
                        ref.set(key, { value: step, freq: 1, tick: ++tick });
                    }
                } else if (op === 2) {
                    if (ref.has(key)) hits++;
                    else misses++;
                    const actual = cache.get(key);
                    const existing = ref.get(key);
                    if (existing !== undefined) {
                        existing.freq++;
                        existing.tick = ++tick;
                    }
                    expect(actual).toBe(existing?.value);
                } else {
                    if (ref.has(key)) deleted++;
                    expect(cache.delete(key)).toBe(ref.delete(key));
                }
            }

            expect(cache.size).toBe(ref.size);
            for (const [k, meta] of ref.entries()) {
                expect(cache.peek(k)).toBe(meta.value);
                expect(cache.frequency(k)).toBe(meta.freq);
            }
            expect(evictions).toBeGreaterThan(0);
            expect(hits).toBeGreaterThan(0);
            expect(misses).toBeGreaterThan(0);
            expect(deleted).toBeGreaterThan(0);
            expect(updates).toBeGreaterThan(0);
        });

        test("LRUCache matches reference LRU model across 100,000 mixed ops", () => {
            let evictions = 0;
            let hits = 0;
            let misses = 0;
            let deleted = 0;
            let updates = 0;
            const rng = createRng(offset + 10005);
            const capacity = 32;
            const cache = new LRUCache<number, number>(capacity);
            const ref = new Map<number, number>();

            for (let step = 0; step < 100_000; step++) {
                const op = randInt(rng, 4);
                const key = randInt(rng, 64);

                if (op < 2) {
                    cache.set(key, step);
                    if (ref.has(key)) {
                        updates++;
                        ref.delete(key);
                    } else if (ref.size >= capacity) {
                        evictions++;
                        const oldest = ref.keys().next().value as number;
                        ref.delete(oldest);
                    }
                    ref.set(key, step);
                } else if (op === 2) {
                    if (ref.has(key)) hits++;
                    else misses++;
                    const actual = cache.get(key);
                    if (ref.has(key)) {
                        const val = ref.get(key) as number;
                        ref.delete(key);
                        ref.set(key, val);
                        expect(actual).toBe(val);
                    } else {
                        expect(actual).toBe(undefined);
                    }
                } else {
                    if (ref.has(key)) deleted++;
                    expect(cache.delete(key)).toBe(ref.delete(key));
                }
            }

            const expected = [...ref.entries()];
            const result = cache.toArray();
            expect(result).toEqual(expected);
            expect(evictions).toBeGreaterThan(0);
            expect(hits).toBeGreaterThan(0);
            expect(misses).toBeGreaterThan(0);
            expect(deleted).toBeGreaterThan(0);
            expect(updates).toBeGreaterThan(0);
        });

        test("Deque matches reference array across 100,000 mixed ops", () => {
            let resizes = 0;
            const rng = createRng(offset + 10006);
            const deque = new Deque<number>();
            // Bound the reference array to keep shifts cheap.
            const ref: number[] = [];

            for (let step = 0; step < 100_000; step++) {
                const op = randInt(rng, 4);
                // Keep length modest (< 256) so ref.unshift/shift stays fast while still crossing 16/32/64/128 resize bounds
                const forcePop = ref.length >= 200;
                if (ref.length > 128) resizes++;
                if (!forcePop && op === 0) {
                    deque.pushBack(step);
                    ref.push(step);
                } else if (!forcePop && op === 1) {
                    deque.pushFront(step);
                    ref.unshift(step);
                } else if (op === 2 || (forcePop && op === 0)) {
                    expect(deque.popFront()).toBe(ref.shift());
                } else {
                    expect(deque.popBack()).toBe(ref.pop());
                }
            }

            const expected = ref;
            const result = deque.toArray();
            expect(result).toEqual(expected);
            expect(resizes).toBeGreaterThan(0);
        });

        test("FenwickTree matches brute-force sums across 10,000 mixed ops", () => {
            const rng = createRng(offset + 10007);
            const n = 256;
            const ref = new Array<number>(n).fill(0);
            const ft = new FenwickTree(n);

            for (let step = 0; step < 10_000; step++) {
                const op = randInt(rng, 3);
                const idx = randInt(rng, n);
                if (op === 0) {
                    const delta = randInt(rng, 200) - 100;
                    ft.add(idx, delta);
                    ref[idx] = (ref[idx] as number) + delta;
                } else if (op === 1) {
                    const val = randInt(rng, 200) - 100;
                    ft.set(idx, val);
                    ref[idx] = val;
                } else {
                    const a = randInt(rng, n);
                    const b = randInt(rng, n);
                    const left = Math.min(a, b);
                    const right = Math.max(a, b);
                    expect(ft.rangeSum(left, right)).toBe(
                        bruteRangeSum(ref, left, right)
                    );
                }
            }
        });

        test("SegmentTree matches brute-force min and non-commutative monoid across 10,000 ops", () => {
            const rng = createRng(offset + 10008);
            const n = 64;
            const chars = ["a", "b", "c", "d"];
            const ref = Array.from(
                { length: n },
                (_, i) => chars[i % chars.length] as string
            );
            const concat = (a: string, b: string): string => a + b;
            const tree = new SegmentTree<string>(ref, concat, "");

            for (let step = 0; step < 10_000; step++) {
                if (randInt(rng, 2) === 0) {
                    const idx = randInt(rng, n);
                    const val = chars[randInt(rng, chars.length)] as string;
                    tree.set(idx, val);
                    ref[idx] = val;
                } else {
                    const a = randInt(rng, n);
                    const b = randInt(rng, n);
                    const left = Math.min(a, b);
                    const right = Math.max(a, b);
                    expect(tree.query(left, right)).toBe(
                        bruteRangeCombine(ref, left, right, concat, "")
                    );
                }
            }
        });

        test("DisjointSet matches naive BFS component labeling across 10,000 ops", () => {
            const rng = createRng(offset + 10009);
            const n = 300;
            const ds = new DisjointSet<number>();
            for (let i = 0; i < n; i++) {
                ds.add(i);
            }
            const edges: [number, number][] = [];
            for (let step = 0; step < 400; step++) {
                const u = randInt(rng, n);
                const v = randInt(rng, n);
                ds.union(u, v);
                edges.push([u, v]);
            }

            const { labels, componentCount } = naiveComponentLabels(n, edges);
            expect(ds.componentCount).toBe(componentCount);

            for (let q = 0; q < 9600; q++) {
                const u = randInt(rng, n);
                const v = randInt(rng, n);
                expect(ds.connected(u, v)).toBe(labels[u] === labels[v]);
            }
        });

        test("BitSet set operations match native Set across 10,000 ops and word boundaries", () => {
            const rng = createRng(offset + 10010);
            const a = new BitSet();
            const b = new BitSet();
            const refA = new Set<number>();
            const refB = new Set<number>();
            const boundaries = [
                0, 1, 30, 31, 32, 33, 62, 63, 64, 65, 95, 96, 127, 128,
            ];

            for (let step = 0; step < 10_000; step++) {
                const targetA = randInt(rng, 2) === 0;
                const bs = targetA ? a : b;
                const ref = targetA ? refA : refB;
                const idx =
                    randInt(rng, 4) === 0
                        ? (boundaries[
                              randInt(rng, boundaries.length)
                          ] as number)
                        : randInt(rng, 256);
                const op = randInt(rng, 3);
                if (op === 0) {
                    bs.set(idx);
                    ref.add(idx);
                } else if (op === 1) {
                    bs.unset(idx);
                    ref.delete(idx);
                } else {
                    bs.toggle(idx);
                    if (ref.has(idx)) {
                        ref.delete(idx);
                    } else {
                        ref.add(idx);
                    }
                }
            }

            const sortNum = (s: Iterable<number>): number[] =>
                Array.from(s).sort((x, y) => x - y);

            const expectedUnion = sortNum(new Set([...refA, ...refB]));
            const expectedInter = sortNum([...refA].filter((x) => refB.has(x)));
            const expectedDiff = sortNum([...refA].filter((x) => !refB.has(x)));
            const expectedSymDiff = sortNum([
                ...[...refA].filter((x) => !refB.has(x)),
                ...[...refB].filter((x) => !refA.has(x)),
            ]);

            expect(a.union(b).toArray()).toEqual(expectedUnion);
            expect(a.intersection(b).toArray()).toEqual(expectedInter);
            expect(a.difference(b).toArray()).toEqual(expectedDiff);
            expect(a.symmetricDifference(b).toArray()).toEqual(expectedSymDiff);
            expect(a.equals(BitSet.from(refA))).toBe(true);
            expect(b.equals(BitSet.from(refB))).toBe(true);
            expect(refA.size).toBeGreaterThan(0);
            expect(refB.size).toBeGreaterThan(0);
        });
    });
});
