import { defaultCompare } from "../src/compare.js";
import { LRUCache } from "../src/lru-cache.js";
import { MultiMap } from "../src/multi-map.js";
import { MultiSet } from "../src/multi-set.js";
import { OrderedMultiMap } from "../src/ordered-multi-map.js";

class UniqueBag extends MultiSet<string> {
    override *[Symbol.iterator](): IterableIterator<string> {
        yield "custom";
    }
}

class CustomMap extends MultiMap<string, number> {
    override *[Symbol.iterator](): IterableIterator<[string, number]> {
        yield ["custom", 1];
    }
}

class CustomOrderedMap extends OrderedMultiMap<string, number> {
    override *[Symbol.iterator](): IterableIterator<[string, number]> {
        yield ["custom", 2];
    }
}

class CustomEntries extends LRUCache<string, number> {
    override *entries(): IterableIterator<[string, number]> {
        yield ["custom", 3];
    }
}

class CustomIterator extends LRUCache<string, number> {
    override *[Symbol.iterator](): IterableIterator<[string, number]> {
        yield ["custom", 4];
    }
}

describe("toArray() on subclasses", () => {
    describe("Edge Cases", () => {
        test("uses an overridden iterator", () => {
            const expected: unknown[] = [
                ["custom"],
                [["custom", 1]],
                [["custom", 2]],
            ];
            const bag = new UniqueBag().add("a");
            const map = new CustomMap().add("a", 1);
            const ordered = new CustomOrderedMap(defaultCompare).add("a", 1);
            const result: unknown[] = [
                bag.toArray(),
                map.toArray(),
                ordered.toArray(),
            ];
            expect(result).toEqual(expected);
        });

        test("LRUCache follows entries(), not the iterator, as in 2.0.2", () => {
            const expected: [string, number][][] = [
                [["custom", 3]],
                [["a", 1]],
            ];
            const entries = new CustomEntries(2).set("a", 1);
            const iterator = new CustomIterator(2).set("a", 1);
            const result = [entries.toArray(), iterator.toArray()];
            expect(result).toEqual(expected);
        });
    });
});
