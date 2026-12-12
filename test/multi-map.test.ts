import { MultiMap } from "../src/multi-map.js";
import { OrderedMultiMap } from "../src/ordered-multi-map.js";
import { createRng, randInt } from "./helpers/rng.js";

const compare = (a: number, b: number): number => a - b;
for (const sorted of [false, true]) {
    const create = () =>
        sorted
            ? new OrderedMultiMap<number, number | undefined>(compare)
            : new MultiMap<number, number | undefined>();
    describe(sorted ? "OrderedMultiMap" : "MultiMap", () => {
        describe("Basics", () => {
            test("groups distinct pairs, detaches reads and drops empty buckets", () => {
                const map = create()
                    .add(2, undefined)
                    .add(1, 1)
                    .add(2, 3)
                    .add(2, 3);
                const expected: [number, number | undefined][] = sorted
                    ? [
                          [1, 1],
                          [2, undefined],
                          [2, 3],
                      ]
                    : [
                          [2, undefined],
                          [2, 3],
                          [1, 1],
                      ];
                const result = map.toArray();
                expect(result).toEqual(expected);
                map.get(2).pop();
                expect(map.get(2)).toEqual([undefined, 3]);
                expect(map.has(2, undefined)).toBe(true);
                expect(map.delete(1, 1)).toBe(true);
                expect(map.keyCount).toBe(1);
                expect(map.get(1)).toEqual([]);
                expect(map.clear().clear().isEmpty).toBe(true);
                expect(map.add(3, 4).size).toBe(1);
            });
        });
        describe("Edge Cases", () => {
            test("only actual changes invalidate iteration", () => {
                const map = create().add(1, 1);
                const it = map[Symbol.iterator]();
                map.add(1, 1);
                map.deleteKey(7);
                expect(it.next().value).toEqual([1, 1]);
                map.add(1, 2);
                expect(() => it.next()).toThrow(/modified/);
                expect(map.has(2, undefined)).toBe(false);
            });
        });
        describe("Stress Tests", () => {
            test("matches a grouped array model", () => {
                const rng = createRng(172),
                    ref = new Map<number, number[]>(),
                    map = create();
                for (let i = 0; i < 10000; i++) {
                    const k = randInt(rng, 24),
                        v = randInt(rng, 12),
                        op = randInt(rng, 10);
                    const group = ref.get(k) ?? [];
                    if (op < 5) {
                        if (!group.includes(v)) group.push(v);
                        ref.set(k, group);
                        map.add(k, v);
                    } else if (op === 5)
                        expect(map.deleteKey(k)).toBe(ref.delete(k));
                    else {
                        expect(map.delete(k, v)).toBe(group.includes(v));
                        if (group.includes(v))
                            group.splice(group.indexOf(v), 1);
                        if (!group.length) ref.delete(k);
                    }
                    if (i % 50 === 0) {
                        const keys = [...ref.keys()];
                        if (sorted) keys.sort(compare);
                        const expected = keys.flatMap((key) =>
                            ref.get(key)!.map((x): [number, number] => [key, x])
                        );
                        expect(map.toArray()).toEqual(expected);
                        expect(map.size).toBe(expected.length);
                    }
                }
            });
        });
    });
}
test("MultiMap.from groups nonconsecutive keys", () => {
    const result = MultiMap.from([
        ["x", 1],
        ["y", 2],
        ["x", 3],
    ]);
    expect(result.get("x")).toEqual([1, 3]);
});
