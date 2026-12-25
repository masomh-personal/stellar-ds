import { defaultCompare } from "../src/compare.js";
import { Graph, aStar, bfs, dijkstra, topologicalSort } from "../src/graph.js";
import { BinaryHeap } from "../src/heap.js";
import { IndexedBinaryHeap } from "../src/indexed-heap.js";
import { createRng, randInt } from "./helpers/rng.js";

/** Hides every edge and one vertex through the public iterators only. */
class FilteredGraph extends Graph<string> {
    override *neighbors(): IterableIterator<[string, number]> {}

    override *vertices(): IterableIterator<string> {
        yield "a";
        yield "b";
    }
}

interface Item {
    readonly priority: number;
    readonly id: number;
}

const byPriority = (a: Item, b: Item): number =>
    defaultCompare(a.priority, b.priority);

/** The swap-based sifts used before 2.1.0, kept as the order oracle. */
function siftUp(items: Item[], start: number): void {
    let index = start;
    while (index > 0) {
        const parent = Math.floor((index - 1) / 2);
        if (byPriority(items[index] as Item, items[parent] as Item) >= 0) {
            break;
        }
        [items[index], items[parent]] = [
            items[parent] as Item,
            items[index] as Item,
        ];
        index = parent;
    }
}

function siftDown(items: Item[], start: number): void {
    let index = start;
    while (true) {
        let best = index;
        for (const child of [index * 2 + 1, index * 2 + 2]) {
            if (
                child < items.length &&
                byPriority(items[child] as Item, items[best] as Item) < 0
            ) {
                best = child;
            }
        }
        if (best === index) {
            return;
        }
        [items[index], items[best]] = [
            items[best] as Item,
            items[index] as Item,
        ];
        index = best;
    }
}

function swapPop(items: Item[]): Item | undefined {
    const top = items[0];
    const last = items.pop();
    if (items.length > 0) {
        items[0] = last as Item;
        siftDown(items, 0);
    }
    return top;
}

describe("Hot path behavior", () => {
    describe("Edge Cases", () => {
        test("dijkstra throws if getWeight changes the graph structure", () => {
            const graph = Graph.directed<string>().addEdge("a", "b", 1);
            expect(() =>
                dijkstra(graph, "a", (weight) => {
                    graph.addVertex("z");
                    return weight;
                })
            ).toThrow(/Graph was modified during iteration/);
        });

        test("a throwing comparator leaves every heap item in place", () => {
            const expected = [1, 2, 3, 4];
            let fail = false;
            const heap = BinaryHeap.from([2, 3, 4], (a: number, b: number) => {
                if (fail) {
                    throw new Error("compare failed");
                }
                return a - b;
            });
            fail = true;
            expect(() => heap.push(1)).toThrow("compare failed");
            const result = heap.toArray().sort();
            expect(result).toEqual(expected);
        });

        test("a comparator throwing during pop keeps the remaining items", () => {
            const expected = [2, 3, 4, 5];
            let fail = false;
            const heap = BinaryHeap.from(
                [1, 2, 3, 4, 5],
                (a: number, b: number) => {
                    if (fail) {
                        throw new Error("compare failed");
                    }
                    return a - b;
                }
            );
            fail = true;
            expect(() => heap.pop()).toThrow("compare failed");
            const result = heap.toArray().sort();
            expect(result).toEqual(expected);
        });

        test("an indexed heap keeps keys and positions in step after a throw", () => {
            const expected = [["b", "c", "d", "e"], true];
            // Throw on the second comparison, after one entry has moved.
            let remaining = Infinity;
            const heap = new IndexedBinaryHeap<string, number>((a, b) => {
                if (remaining-- === 0) {
                    throw new Error("compare failed");
                }
                return a - b;
            });
            for (const [i, key] of ["a", "b", "c", "d", "e"].entries()) {
                heap.set(key, i);
            }
            remaining = 2;
            expect(() => heap.pop()).toThrow("compare failed");
            remaining = 1;
            expect(() => heap.set("z", -1)).toThrow("compare failed");
            remaining = Infinity;
            heap.delete("z");
            const keys = [...heap].map(([key]) => key).sort();
            const found = keys.every((key) => heap.delete(key));
            const result = [keys, found && heap.size === 0];
            expect(result).toEqual(expected);
        });
    });

    describe("Edge Cases", () => {
        test("algorithms honor overridden neighbors() and vertices()", () => {
            const expected = [["a"], undefined, 1, undefined];
            const graph = new FilteredGraph()
                .addEdge("a", "b", 1)
                .addEdge("b", "c", 1);
            const result = [
                [...bfs(graph, "a")],
                topologicalSort(graph),
                dijkstra(graph, "a").size,
                aStar(graph, "a", "b", () => 0),
            ];
            expect(result).toEqual(expected);
        });
    });

    describe("Stress Tests", () => {
        test("both heaps keep the swap-based internal order with many ties", () => {
            const rng = createRng(77);
            const model: Item[] = [];
            const heap = new BinaryHeap<Item>(byPriority);
            const indexed = new IndexedBinaryHeap<number, Item>(byPriority);
            for (let id = 0; id < 5000; id++) {
                if (randInt(rng, 3) < 2) {
                    const item = { priority: randInt(rng, 8), id };
                    model.push(item);
                    siftUp(model, model.length - 1);
                    heap.push(item);
                    indexed.set(id, item);
                } else {
                    const expected = swapPop(model);
                    expect(heap.pop()).toBe(expected as Item);
                    expect(indexed.pop()?.[1]).toBe(expected);
                }
                if (id % 50 === 0) {
                    const expected = model.map((item) => item.id);
                    const result = heap.toArray().map((item) => item.id);
                    expect(result).toEqual(expected);
                    expect(indexed.toArray().map(([key]) => key)).toEqual(
                        expected
                    );
                }
            }
        });
    });

    describe("Compatibility", () => {
        test("the heap stays the comparator's receiver, as in 2.1.0", () => {
            const expected = true;
            let result = false;
            const heap: BinaryHeap<number> = new BinaryHeap<number>(function (
                this: unknown,
                a,
                b
            ) {
                result = this === heap;
                return a - b;
            });
            heap.push(2).push(1);
            expect(result).toBe(expected);
        });
    });
});
