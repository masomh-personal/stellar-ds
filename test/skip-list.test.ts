import { SkipList } from "../src/skip-list.js";
import { createRng, randInt } from "./helpers/rng.js";
describe("SkipList", () => {
    describe("Basics", () => {
        test("deduplicates and respects reversed ordering", () => {
            const list = SkipList.from([1, 3, 2, 1], (a, b) => b - a);
            expect(list.toArray()).toEqual([3, 2, 1]);
            expect([...list.range(2, 1)]).toEqual([2, 1]);
        });
    });
    describe("Edge Cases", () => {
        test("supports undefined including maximum-height towers", () => {
            const list = new SkipList<number | undefined>(
                (a, b) => (a ?? 0) - (b ?? 0),
                () => 0
            ).add(undefined);
            const range = list.range(undefined, 2);
            list.add(undefined);
            expect(range.next().done).toBe(false);
            list.delete(undefined);
            expect(() => range.next()).toThrow("SkipList was modified");
            expect(list.add(1).clear().clear().isEmpty).toBe(true);
            expect(() => new SkipList(null as never)).toThrow(TypeError);
            expect(() => new SkipList(() => 0, null as never)).toThrow(
                TypeError
            );
        });
    });
    describe("Stress Tests", () => {
        test("matches a sorted unique model over random tower heights", () => {
            const rng = createRng(42),
                height = createRng(900),
                ref = new Set<number>();
            const list = new SkipList<number>(
                (a, b) => a - b,
                () => height() / 2 ** 32
            );
            for (let i = 0; i < 10000; i++) {
                const k = randInt(rng, 250);
                if (randInt(rng, 2)) {
                    list.add(k);
                    ref.add(k);
                } else expect(list.delete(k)).toBe(ref.delete(k));
                expect(list.has(k)).toBe(ref.has(k));
                if (i % 50 === 0)
                    expect([...list]).toEqual([...ref].sort((a, b) => a - b));
            }
        });
    });
});
