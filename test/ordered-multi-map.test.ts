import { OrderedMultiMap } from "../src/ordered-multi-map.js";

test("inclusive descending ranges respect key equivalence and fail fast", () => {
    const map = OrderedMultiMap.from(
        [
            [2, 1],
            [1, 2],
            [-2, 3],
            [3, 4],
        ],
        (a, b) => Math.abs(b) - Math.abs(a)
    );
    expect([...map.range(3, 2)]).toEqual([
        [3, 4],
        [2, 1],
        [2, 3],
    ]);
    expect([...map.range(1, 2)]).toEqual([]);
    const range = map.range(3, 1);
    map.delete(-2, 3);
    expect(() => range.next()).toThrow("OrderedMultiMap was modified");
    expect(() => new OrderedMultiMap(null as never)).toThrow(TypeError);
});
