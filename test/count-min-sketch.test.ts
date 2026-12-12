import { CountMinSketch } from "../src/count-min-sketch.js";
import { createRng, randInt } from "./helpers/rng.js";
describe("CountMinSketch", () => {
    describe("Basics", () => {
        test("counts repeats, overestimates collisions and resets in place", () => {
            const sketch = new CountMinSketch(1, 4).add("").add("").add("a");
            expect(sketch.estimate("")).toBe(3);
            expect(sketch.clear().isEmpty).toBe(true);
            expect(sketch.estimate("a")).toBe(0);
            expect(sketch.add("😀").estimate("😀")).toBe(1);
        });
    });
    describe("Edge Cases", () => {
        test("rejects invalid dimensions and non-string keys", () => {
            for (const width of [0, 1.2, NaN, 2 ** 30])
                expect(() => new CountMinSketch(width, 2)).toThrow(RangeError);
            expect(() => new CountMinSketch(1, 65)).toThrow(RangeError);
            expect(() => new CountMinSketch(null as never, 2)).toThrow(
                TypeError
            );
            const sketch = new CountMinSketch(32, 3);
            expect(() => sketch.add(5 as never)).toThrow(TypeError);
            expect(() => sketch.estimate(null as never)).toThrow(TypeError);
        });
    });
    describe("Stress Tests", () => {
        test("estimates never undercount and stay close on a seeded stream", () => {
            const rng = createRng(214),
                sketch = new CountMinSketch(1024, 5),
                ref = new Map<string, number>();
            for (let i = 0; i < 50000; i++) {
                const k = `url:${randInt(rng, 500)}`;
                sketch.add(k);
                ref.set(k, (ref.get(k) ?? 0) + 1);
            }
            expect(sketch.size).toBe(50000);
            let exact = 0;
            for (const [key, count] of ref) {
                const result = sketch.estimate(key);
                expect(result).toBeGreaterThanOrEqual(count);
                if (result === count) exact++;
            }
            expect(exact).toBeGreaterThan(450);
        });
    });
});
