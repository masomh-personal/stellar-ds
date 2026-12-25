import { IntervalMultiMap } from "../src/interval-multi-map.js";
import { IntervalTree, type IntervalOptions } from "../src/interval-tree.js";
import {
    createRng,
    formatStepContext,
    randInt,
    resolveSeed,
} from "./helpers/rng.js";

type Triple = [number, number, number];

describe("IntervalMultiMap", () => {
    describe("Basics", () => {
        test("keeps every value at the same bounds, including identical ones", () => {
            const room = IntervalMultiMap.from([
                [9, 10, "Ada"],
                [9, 10, "Grace"],
                [9, 10, "Ada"],
                [8, 9, "Alan"],
            ]);
            expect(room.size).toBe(4);
            expect(room.intervalCount).toBe(2);
            expect(room.get(9, 10)).toEqual(["Ada", "Grace", "Ada"]);
            expect(room.has(9, 10, "Grace")).toBe(true);
            expect(room.delete(9, 10, "Ada")).toBe(true);
            expect(room.get(9, 10)).toEqual(["Grace", "Ada"]);
            expect(room.deleteInterval(9, 10)).toBe(true);
            expect(room.toArray()).toEqual([[8, 9, "Alan"]]);
        });

        test("closed bounds touch, half-open bounds do not", () => {
            const closed = new IntervalMultiMap<string>().add(9, 10, "a");
            const open = new IntervalMultiMap<string>({ bounds: "[)" }).add(
                9,
                10,
                "a"
            );
            expect(closed.hasOverlap(10, 11)).toBe(true);
            expect(open.hasOverlap(10, 11)).toBe(false);
            expect(open.hasOverlap(8, 9)).toBe(false);
            expect([...open.atPoint(9)]).toEqual([[9, 10, "a"]]);
            expect([...open.atPoint(10)]).toEqual([]);
            const tree = new IntervalTree<string>({ bounds: "[)" }).set(
                9,
                10,
                "a"
            );
            expect(tree.hasOverlap(10, 11)).toBe(false);
            expect([...tree.overlaps(10, 11)]).toEqual([]);
        });
    });

    describe("Edge Cases", () => {
        test("validates options and bounds", () => {
            expect(() => new IntervalMultiMap(null as never)).toThrow(
                TypeError
            );
            expect(() => new IntervalMultiMap({ bounds: 1 } as never)).toThrow(
                TypeError
            );
            expect(() => new IntervalTree({ bounds: "()" } as never)).toThrow(
                RangeError
            );
            const open = new IntervalMultiMap<number>({ bounds: "[)" });
            expect(() => open.add(1, 1, 0)).toThrow(RangeError);
            expect(() => open.hasOverlap(1, 1)).toThrow(RangeError);
            expect(() => open.overlaps(2, 1)).toThrow(RangeError);
            expect(() => open.add(0, Infinity, 0)).toThrow(RangeError);
            expect(() => open.atPoint("1" as never)).toThrow(TypeError);
            expect(open.isEmpty).toBe(true);
        });

        test("stores undefined and NaN, and ignores absent deletes", () => {
            const map = new IntervalMultiMap<number | undefined>()
                .add(1, 2, undefined)
                .add(1, 2, Number.NaN);
            expect(map.has(1, 2, undefined)).toBe(true);
            expect(map.delete(1, 2, Number.NaN)).toBe(true);
            expect(map.delete(1, 2, 5)).toBe(false);
            expect(map.delete(3, 4, 5)).toBe(false);
            expect(map.deleteInterval(3, 4)).toBe(false);
            expect(map.get(3, 4)).toEqual([]);
            expect(map.clear().clear().size).toBe(0);
        });

        test("every iterator fails fast, including within one bucket", () => {
            const map = new IntervalMultiMap<number>().add(1, 2, 1);
            const iterators = [
                map[Symbol.iterator](),
                map.overlaps(1, 2),
                map.atPoint(1),
            ];
            map.add(1, 2, 2);
            for (const iterator of iterators) {
                expect(() => iterator.next()).toThrow(
                    "IntervalMultiMap was modified during iteration"
                );
            }
        });
    });

    describe("Stress Tests", () => {
        for (const bounds of ["[]", "[)"] as const) {
            test(`matches a filtered array with ${bounds} bounds`, () => {
                const seed = resolveSeed(2202);
                const rng = createRng(seed);
                const options: IntervalOptions = { bounds };
                const map = new IntervalMultiMap<number>(options);
                const tree = new IntervalTree<number>(options);
                let model: Triple[] = [];
                const open = bounds === "[)";
                const byBounds = (a: Triple, b: Triple): number =>
                    a[0] - b[0] || a[1] - b[1];
                const overlaps = (
                    items: Triple[],
                    start: number,
                    end: number
                ): Triple[] =>
                    items.filter(([s, e]) =>
                        open ? s < end && e > start : s <= end && e >= start
                    );

                for (let step = 0; step < 5000; step++) {
                    const context = formatStepContext(seed, step);
                    const start = randInt(rng, 60);
                    const end = start + (open ? 1 : 0) + randInt(rng, 8);
                    const value = randInt(rng, 3);
                    const op = randInt(rng, 6);
                    const at = model.findIndex(
                        ([s, e, v]) => s === start && e === end && v === value
                    );
                    if (op < 3) {
                        map.add(start, end, value);
                        tree.set(start, end, value);
                        model.push([start, end, value]);
                        model.sort(byBounds);
                    } else if (op === 3) {
                        expect(map.delete(start, end, value), context).toBe(
                            at >= 0
                        );
                        if (at >= 0) {
                            model.splice(at, 1);
                        }
                        if (map.get(start, end).length === 0) {
                            tree.delete(start, end);
                        }
                    } else if (op === 4) {
                        const size = model.length;
                        model = model.filter(
                            ([s, e]) => s !== start || e !== end
                        );
                        expect(map.deleteInterval(start, end), context).toBe(
                            model.length !== size
                        );
                        tree.delete(start, end);
                    }
                    const queryStart = randInt(rng, 70);
                    const queryEnd =
                        queryStart + (open ? 1 : 0) + randInt(rng, 4);
                    const expected = overlaps(model, queryStart, queryEnd);
                    expect(
                        [...map.overlaps(queryStart, queryEnd)],
                        context
                    ).toEqual(expected);
                    expect(map.hasOverlap(queryStart, queryEnd), context).toBe(
                        expected.length > 0
                    );
                    expect(tree.hasOverlap(queryStart, queryEnd), context).toBe(
                        expected.length > 0
                    );
                    expect([...map.atPoint(queryStart)], context).toEqual(
                        model.filter(
                            ([s, e]) =>
                                s <= queryStart &&
                                (open ? e > queryStart : e >= queryStart)
                        )
                    );
                    expect(map.size, context).toBe(model.length);
                }
            });
        }
    });

    describe("IntervalTree compatibility with 2.1.0", () => {
        test("from() works as a map() callback", () => {
            const batches: [number, number, string][][] = [
                [[1, 2, "a"]],
                [
                    [3, 4, "b"],
                    [5, 6, "c"],
                ],
            ];
            const expected = [1, 2];
            const result = batches
                .map(IntervalTree.from)
                .map((tree) => tree.size);
            expect(result).toEqual(expected);
        });

        test("atPoint() keeps its error message", () => {
            expect(() => new IntervalTree().atPoint(NaN)).toThrow(
                "IntervalTree start must be a finite number, received NaN"
            );
        });

        test("null bounds throw", () => {
            const options = { bounds: null } as unknown as IntervalOptions;
            expect(() => new IntervalTree(options)).toThrow(TypeError);
            expect(() => new IntervalMultiMap(options)).toThrow(TypeError);
        });
    });
});
