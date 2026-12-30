import { SpatialIndex, type BoundingBox } from "../src/spatial-index.js";
import {
    createRng,
    formatStepContext,
    randInt,
    resolveSeed,
} from "./helpers/rng.js";

const box = (
    minX: number,
    minY: number,
    maxX: number = minX,
    maxY: number = minY
): BoundingBox => ({ minX, minY, maxX, maxY });

const touches = (a: BoundingBox, b: BoundingBox): boolean =>
    a.minX <= b.maxX &&
    a.maxX >= b.minX &&
    a.minY <= b.maxY &&
    a.maxY >= b.minY;

const ascending = (values: number[]): number[] => values.sort((a, b) => a - b);

function expectMatches(
    index: SpatialIndex<number>,
    model: Map<number, BoundingBox>,
    query: BoundingBox,
    context: string
): void {
    const expected = ascending(
        [...model].filter(([, b]) => touches(b, query)).map(([id]) => id)
    );
    const result = ascending(index.search(query));
    expect(result, context).toEqual(expected);
    expect(index.hasOverlap(query), context).toBe(expected.length > 0);
}

describe("SpatialIndex", () => {
    describe("Basics", () => {
        test("finds items inside an area and follows them as they move", () => {
            const index = new SpatialIndex<string>()
                .set("ada", box(2, 3))
                .set("linus", box(20, 30));
            const before = index.search(box(0, 0, 5, 5));
            index.set("ada", box(8, 8));
            const expected = [["ada"], false, 2, box(8, 8), true];
            const result = [
                before,
                index.hasOverlap(box(0, 0, 5, 5)),
                index.size,
                index.get("ada"),
                index.has("linus"),
            ];
            expect(result).toEqual(expected);
        });

        test("from() keeps the last box of a repeated item", () => {
            const index = SpatialIndex.from([
                ["a", box(0, 0)],
                ["b", box(1, 1)],
                ["a", box(9, 9)],
            ]);
            const expected = [
                ["a", box(9, 9)],
                ["b", box(1, 1)],
            ];
            const result = index.toArray();
            expect(result).toEqual(expected as [string, BoundingBox][]);
        });

        test("works as an array callback", () => {
            const batches: [string, BoundingBox][][] = [[["a", box(0, 0)]], []];
            const expected = [1, 0];
            const result = batches
                .map(SpatialIndex.from)
                .map((index) => index.size);
            expect(result).toEqual(expected);
        });

        test("delete() removes an item without needing its box", () => {
            const index = SpatialIndex.from([["a", box(1, 1)]]);
            const expected = [true, false, 0, []];
            const result = [
                index.delete("a"),
                index.delete("a"),
                index.size,
                index.search(box(0, 0, 2, 2)),
            ];
            expect(result).toEqual(expected);
        });
    });

    describe("Edge Cases", () => {
        test("empty reads", () => {
            const index = new SpatialIndex<string>();
            const expected = [[], false, undefined, false, []];
            const result = [
                index.search(box(0, 0, 1, 1)),
                index.hasOverlap(box(0, 0, 1, 1)),
                index.get("x"),
                index.delete("x"),
                new SpatialIndex([]).toArray(),
            ];
            expect(result).toEqual(expected);
        });

        test("touching edges and corners count", () => {
            const index = SpatialIndex.from([["a", box(0, 0, 10, 10)]]);
            const expected = [true, true, true, false];
            const result = [
                index.hasOverlap(box(10, 0, 20, 10)),
                index.hasOverlap(box(10, 10)),
                index.hasOverlap(box(-5, -5, 0, 0)),
                index.hasOverlap(box(10.001, 0, 20, 10)),
            ];
            expect(result).toEqual(expected);
        });

        test("copies boxes on the way in and out", () => {
            const mine = { minX: 1, minY: 1, maxX: 2, maxY: 2 };
            const index = new SpatialIndex([["a", mine]]);
            mine.minX = 100;
            const out = index.get("a") as { minX: number };
            out.minX = 200;
            const [, fromIterator] = index.toArray()[0] as [string, typeof out];
            fromIterator.minX = 300;
            const expected = box(1, 1, 2, 2);
            const result = index.get("a");
            expect(result).toEqual(expected);
        });

        test("item identity matches Map keys", () => {
            const index = new SpatialIndex<unknown>()
                .set(-0, box(0, 0))
                .set(0, box(1, 1))
                .set(NaN, box(2, 2))
                .set(NaN, box(3, 3))
                .set(undefined, box(4, 4));
            const expected = [3, true, box(3, 3)];
            const result = [
                index.size,
                Object.is(index.search(box(1, 1))[0], 0),
                index.get(NaN),
            ];
            expect(result).toEqual(expected);
        });

        test("rejects invalid boxes and leaves the index unchanged", () => {
            const index = SpatialIndex.from([["a", box(1, 1)]]);
            const wrongType = [
                null,
                undefined,
                3,
                {},
                { minX: "0", minY: 0, maxX: 1, maxY: 1 },
            ];
            const wrongValue = [
                box(NaN, 0, 1, 1),
                box(0, 0, Infinity, 1),
                box(0, -Infinity, 1, 1),
                box(2, 0, 1, 1),
                box(0, 2, 1, 1),
            ];
            for (const [inputs, type] of [
                [wrongType, TypeError],
                [wrongValue, RangeError],
            ] as const) {
                for (const bad of inputs) {
                    const value = bad as BoundingBox;
                    expect(() => index.set("a", value)).toThrow(type);
                    expect(() => index.set("b", value)).toThrow(type);
                    expect(() => index.search(value)).toThrow(type);
                    expect(() => index.hasOverlap(value)).toThrow(type);
                    expect(() => new SpatialIndex([["a", value]])).toThrow(
                        type
                    );
                }
            }
            const expected = [["a", box(1, 1)]];
            const result = index.toArray();
            expect(result).toEqual(expected as [string, BoundingBox][]);
        });

        test("survives box getters that throw or modify the index", () => {
            const index = SpatialIndex.from([["a", box(1, 1)]]);
            const throwing = {
                ...box(2, 2),
                get maxY(): number {
                    throw new Error("boom");
                },
            };
            expect(() => index.set("a", throwing)).toThrow("boom");
            expect(index.get("a")).toEqual(box(1, 1));

            let reads = 0;
            const meddling = {
                ...box(5, 5),
                get minX(): number {
                    reads++;
                    index.delete("a");
                    return 5;
                },
            };
            index.set("a", meddling);
            const expected = [1, 1, ["a"]];
            const result = [reads, index.size, index.search(box(5, 5))];
            expect(result).toEqual(expected);
        });

        test("stays correct when areas overflow", () => {
            const huge = Number.MAX_VALUE;
            const model = new Map<number, BoundingBox>();
            const index = new SpatialIndex<number>();
            const corners = [-huge, -1e308, 0, 1e308, huge];
            const boxFor = (id: number, x: number, y: number): BoundingBox => {
                if (id % 3 === 0) return box(x, -huge, x, huge);
                if (id % 3 === 1) return box(-huge, y, huge, y);
                return box(x, y);
            };
            for (let id = 0; id < 300; id++) {
                const x = corners[id % 5] as number;
                const y = corners[Math.floor(id / 5) % 5] as number;
                const b = boxFor(id, x, y);
                model.set(id, b);
                index.set(id, b);
            }
            for (let id = 0; id < 300; id += 4) {
                model.delete(id);
                index.delete(id);
            }
            const bulk = new SpatialIndex(model);
            for (const x of corners) {
                for (const y of corners) {
                    expectMatches(index, model, box(x, y), `${x},${y}`);
                    expectMatches(bulk, model, box(x, y), `bulk ${x},${y}`);
                }
            }
        });

        test("handles many identical boxes", () => {
            const index = new SpatialIndex<number>();
            for (let id = 0; id < 500; id++) index.set(id, box(1, 1));
            expect(index.search(box(1, 1)).length).toBe(500);
            for (let id = 0; id < 500; id++) index.delete(id);
            const expected = [0, []];
            const result = [index.size, index.search(box(1, 1))];
            expect(result).toEqual(expected);
        });

        test("fails fast when items are added or removed, not moved", () => {
            const index = SpatialIndex.from([
                ["a", box(0, 0)],
                ["b", box(1, 1)],
            ]);
            const seen: string[] = [];
            for (const [item] of index) {
                index.set(item, box(50, 50));
                seen.push(item);
            }
            expect(seen).toEqual(["a", "b"]);
            const iterator = index[Symbol.iterator]();
            index.set("c", box(0, 0));
            expect(() => iterator.next()).toThrow(
                "SpatialIndex was modified during iteration"
            );
        });

        test("search results can be edited while looping", () => {
            const index = new SpatialIndex<number>();
            for (let id = 0; id < 100; id++) index.set(id, box(id, 0));
            for (const id of index.search(box(0, 0, 100, 0))) index.delete(id);
            const expected = 0;
            const result = index.size;
            expect(result).toBe(expected);
        });
    });

    describe("Stress Tests", () => {
        // Sizes straddle node capacity, so bulk loading is checked at each edge.
        test("bulk loads of every awkward size match a scan", () => {
            const rng = createRng(resolveSeed(5));
            const sizes = [0, 1, 8, 9, 10, 12, 13, 81, 82, 85, 90, 730, 1000];
            for (const size of sizes) {
                const model = new Map<number, BoundingBox>();
                for (let id = 0; id < size; id++) {
                    model.set(id, box(randInt(rng, 100), randInt(rng, 100)));
                }
                const index = new SpatialIndex(model);
                for (let q = 0; q < 20; q++) {
                    const x = randInt(rng, 100);
                    const y = randInt(rng, 100);
                    expectMatches(
                        index,
                        model,
                        box(x, y, x + 20, y + 20),
                        `size ${size}`
                    );
                }
                for (let id = 0; id < size; id += 2) {
                    model.delete(id);
                    index.delete(id);
                }
                expectMatches(
                    index,
                    model,
                    box(0, 0, 100, 100),
                    `size ${size} halved`
                );
            }
        });

        test("matches a full scan through adds, moves and deletes", () => {
            const seed = resolveSeed(88);
            const rng = createRng(seed);
            const model = new Map<number, BoundingBox>();
            const index = new SpatialIndex<number>();
            const random = (): BoundingBox => {
                // Half the boxes cluster in one corner.
                const span = randInt(rng, 2) === 0 ? 100 : 1000;
                const x = randInt(rng, span);
                const y = randInt(rng, span);
                return box(x, y, x + randInt(rng, 20), y + randInt(rng, 20));
            };
            for (let step = 0; step < 8000; step++) {
                const context = formatStepContext(seed, step);
                const id = randInt(rng, 600);
                const old = model.get(id);
                const roll = randInt(rng, 10);
                // Alternate growth and shrink phases, so trees collapse too.
                const shrinking = Math.floor(step / 2000) % 2 === 1;
                if (roll < (shrinking ? 6 : 1)) {
                    expect(index.delete(id), context).toBe(model.delete(id));
                } else {
                    const next =
                        roll < 8 && old !== undefined
                            ? box(
                                  old.minX + randInt(rng, 3) - 1,
                                  old.minY,
                                  old.maxX + 1,
                                  old.maxY
                              )
                            : random();
                    model.set(id, next);
                    index.set(id, next);
                }
                expect(index.size, context).toBe(model.size);
                if (step % 20 === 0) {
                    const x = randInt(rng, 1000);
                    const y = randInt(rng, 1000);
                    expectMatches(
                        index,
                        model,
                        box(x, y, x + 150, y + 150),
                        context
                    );
                }
            }
            for (const id of model.keys()) index.delete(id);
            const expected = [0, []];
            const result = [index.size, index.search(box(0, 0, 2000, 2000))];
            expect(result).toEqual(expected);
        });
    });
});
