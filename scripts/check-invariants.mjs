import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createRng, randInt } from "../test/helpers/rng.ts";

// Internal, so it has no package export.
const intervalIndex = new URL(
    "../dist/internal/interval-index.js",
    import.meta.url
).href;

// Expose private state only in this verification process, never in dist/.
// Internal, so it has no package export either.
const slotOrder = new URL("../dist/internal/slot-order.js", import.meta.url)
    .href;

const targets = new Map([
    [
        slotOrder,
        [
            "export class SlotOrder {",
            "export class SlotOrder { get testState(){return {slots:this.#next.length,free:this.#free.length};} ",
        ],
    ],
    [
        import.meta.resolve("stellar-ds/lru-cache"),
        [
            "export class LRUCache {",
            "export class LRUCache { get testState(){return {order:this.#order,keys:this.#keys,values:this.#values};} ",
        ],
    ],
    [
        import.meta.resolve("stellar-ds/expiring-lru-cache"),
        [
            "export class ExpiringLRUCache {",
            "export class ExpiringLRUCache { get testState(){return {order:this.#order,keys:this.#keys,values:this.#values};} ",
        ],
    ],
    [
        import.meta.resolve("stellar-ds/tree-map"),
        [
            "export class TreeMap {",
            "export class TreeMap { get testRoot(){return this.#root;} ",
        ],
    ],
    [
        import.meta.resolve("stellar-ds/ranked-map"),
        [
            "export class RankedMap {",
            "export class RankedMap { get testState(){return {root:this.#root,nodes:this.#nodes};} ",
        ],
    ],
    [
        import.meta.resolve("stellar-ds/spatial-index"),
        [
            "export class SpatialIndex {",
            "export class SpatialIndex { get testState(){return {root:this.#root,entries:this.#entries};} ",
        ],
    ],
    [
        intervalIndex,
        [
            "export class IntervalIndex {",
            "export class IntervalIndex { get testRoot(){return this.#root;} ",
        ],
    ],
    [
        import.meta.resolve("stellar-ds/skip-list"),
        [
            "export class SkipList {",
            "export class SkipList { get testHead(){return this.#head;} ",
        ],
    ],
    [
        import.meta.resolve("stellar-ds/radix-tree"),
        [
            "export class RadixTree {",
            "export class RadixTree { get testRoot(){return this.#root;} ",
        ],
    ],
    [
        import.meta.resolve("stellar-ds/deque"),
        [
            "export class Deque {",
            "export class Deque { get testState(){return {buffer:this.#buffer,head:this.#head,size:this.#size};} ",
        ],
    ],
]);

const hooks = registerHooks({
    load(url, context, nextLoad) {
        const result = nextLoad(url, context);
        const patch = targets.get(url);
        if (!patch) {
            return result;
        }
        const source = Buffer.from(result.source).toString();
        assert(
            source.includes(patch[0]),
            `Failed to instrument ${url}: marker not found`
        );
        return { ...result, source: source.replace(patch[0], patch[1]) };
    },
});

const [
    { TreeMap },
    { IntervalIndex },
    { SkipList },
    { RadixTree },
    { Deque },
    { RankedMap },
    { SpatialIndex },
    { LRUCache },
    { ExpiringLRUCache },
] = await Promise.all([
    import("stellar-ds/tree-map"),
    import(intervalIndex),
    import("stellar-ds/skip-list"),
    import("stellar-ds/radix-tree"),
    import("stellar-ds/deque"),
    import("stellar-ds/ranked-map"),
    import("stellar-ds/spatial-index"),
    import("stellar-ds/lru-cache"),
    import("stellar-ds/expiring-lru-cache"),
]);
hooks.deregister();

// 1. TreeMap (Red-Black Tree)
function verifyTreeMap(tree) {
    const seen = new Set();
    function blackHeight(node, parent, low, high) {
        if (!node) {
            return 1;
        }
        assert(!seen.has(node), "TreeMap: duplicated node or cycle");
        seen.add(node);
        assert.equal(node.parent, parent, "TreeMap: broken parent pointer");
        assert(low < node.key && node.key < high, "TreeMap: unordered key");
        assert(node.color === 0 || node.color === 1, "TreeMap: invalid color");
        if (!parent || parent.color === 1) {
            assert.equal(node.color, 0, "TreeMap: red root or adjacent reds");
        }
        const left = blackHeight(node.left, node, low, node.key);
        const right = blackHeight(node.right, node, node.key, high);
        assert.equal(left, right, "TreeMap: mismatched black heights");
        return left + Number(node.color === 0);
    }
    blackHeight(tree.testRoot, undefined, -Infinity, Infinity);
    assert.equal(seen.size, tree.size, "TreeMap: node count !== size");
}

for (const seed of [17, 2026, 314159]) {
    const rng = createRng(seed);
    const tree = TreeMap.from([]);
    for (let i = 0; i < 256; i++) {
        tree.set(i, i);
    }
    verifyTreeMap(tree);
    for (let i = 0; i < 5000; i++) {
        const key = randInt(rng, 384);
        if (randInt(rng, 2)) {
            tree.set(key, i);
        } else {
            tree.delete(key);
        }
        verifyTreeMap(tree);
    }
    while (tree.size) {
        tree.delete(tree.testRoot.key);
        verifyTreeMap(tree);
    }
}

// 2. IntervalTree (Augmented AVL Tree)
function compareInterval(aStart, aEnd, bStart, bEnd) {
    return aStart - bStart || aEnd - bEnd;
}

function verifyIntervalTree(tree) {
    const seen = new Set();
    function check(node, lowStart, lowEnd, highStart, highEnd) {
        if (!node) {
            return { height: 0, max: -Infinity };
        }
        assert(!seen.has(node), "IntervalTree: duplicated node or cycle");
        seen.add(node);
        assert(node.start <= node.end, "IntervalTree: start > end");
        assert(
            compareInterval(lowStart, lowEnd, node.start, node.end) < 0,
            "IntervalTree: violates lower BST bound"
        );
        assert(
            compareInterval(node.start, node.end, highStart, highEnd) < 0,
            "IntervalTree: violates upper BST bound"
        );
        const left = check(node.left, lowStart, lowEnd, node.start, node.end);
        const right = check(
            node.right,
            node.start,
            node.end,
            highStart,
            highEnd
        );
        assert(
            Math.abs(left.height - right.height) <= 1,
            `IntervalTree: AVL balance violated (${left.height} vs ${right.height})`
        );
        const expectedHeight = 1 + Math.max(left.height, right.height);
        const expectedMax = Math.max(node.end, left.max, right.max);
        assert.equal(
            node.height,
            expectedHeight,
            "IntervalTree: stale cached height"
        );
        assert.equal(node.max, expectedMax, "IntervalTree: stale subtree max");
        return { height: expectedHeight, max: expectedMax };
    }
    check(tree.testRoot, -Infinity, -Infinity, Infinity, Infinity);
    assert.equal(seen.size, tree.size, "IntervalTree: node count !== size");
}

for (const seed of [19, 2026]) {
    const rng = createRng(seed);
    const tree = new IntervalIndex("IntervalTree", undefined);
    for (let step = 0; step < 3000; step++) {
        const a = randInt(rng, 80);
        const b = a + randInt(rng, 40);
        if (randInt(rng, 3) < 2) {
            tree.set(a, b, step);
        } else {
            tree.delete(a, b);
        }
        verifyIntervalTree(tree);
    }
    while (tree.size > 0) {
        const root = tree.testRoot;
        tree.delete(root.start, root.end);
        verifyIntervalTree(tree);
    }
}

// 3. SkipList (Multi-level linked towers)
function verifySkipList(list) {
    const head = list.testHead;
    assert(head.next.length >= 1, "SkipList: head must have at least level 0");
    assert(head.next.length <= 32, "SkipList: head exceeds max level 32");
    if (head.next.length > 1) {
        assert(
            head.next.at(-1) !== undefined,
            "SkipList: trailing empty upper level on head"
        );
    }

    const level0Nodes = [];
    const seen0 = new Set();
    let cur = head.next[0];
    while (cur) {
        assert(!seen0.has(cur), "SkipList: cycle at level 0");
        seen0.add(cur);
        assert(
            cur.next.length >= 1 && cur.next.length <= 32,
            `SkipList: tower height out of [1, 32]: ${cur.next.length}`
        );
        if (level0Nodes.length > 0) {
            const prev = level0Nodes.at(-1);
            assert(
                prev.value < cur.value,
                "SkipList: level 0 is not strictly ascending"
            );
        }
        level0Nodes.push(cur);
        cur = cur.next[0];
    }
    assert.equal(
        level0Nodes.length,
        list.size,
        "SkipList: node count !== size"
    );

    const indexByNode = new Map(level0Nodes.map((node, idx) => [node, idx]));
    for (let lvl = 1; lvl < head.next.length; lvl++) {
        const seenLvl = new Set();
        let prevIdx = -1;
        let node = head.next[lvl];
        while (node) {
            assert(!seenLvl.has(node), `SkipList: cycle at level ${lvl}`);
            seenLvl.add(node);
            assert(
                node.next.length > lvl,
                `SkipList: node at level ${lvl} has insufficient tower height`
            );
            const idx = indexByNode.get(node);
            assert(
                idx !== undefined,
                `SkipList: node at level ${lvl} missing from level 0`
            );
            assert(
                idx > prevIdx,
                `SkipList: level ${lvl} is not an ordered subsequence of level 0`
            );
            prevIdx = idx;
            node = node.next[lvl];
        }
    }
}

for (const seed of [23, 2026]) {
    const rng = createRng(seed);
    const coinRng = createRng(seed ^ 0x9e3779b9);
    const list = new SkipList(
        (a, b) => a - b,
        () => coinRng() / 2 ** 32
    );
    for (let step = 0; step < 3000; step++) {
        const value = randInt(rng, 256);
        if (randInt(rng, 2) === 0) {
            list.add(value);
        } else {
            list.delete(value);
        }
        verifySkipList(list);
    }
    list.clear();
    verifySkipList(list);
}

// 4. RadixTree (Path-compressed trie)
function verifyRadixTree(tree) {
    const root = tree.testRoot;
    assert.equal(root.label, "", "RadixTree: root label must be empty");

    const seen = new Set();
    let terminals = 0;

    function walk(node, path, isRoot) {
        assert(!seen.has(node), "RadixTree: cycle detected");
        seen.add(node);
        if (!isRoot) {
            assert(node.label.length > 0, "RadixTree: non-root empty label");
            if (node.entry === undefined) {
                assert(
                    node.children.size >= 2,
                    `RadixTree: uncompressed internal node "${path}" has ${node.children.size} children`
                );
            }
        }
        if (node.entry !== undefined) {
            terminals++;
            assert.equal(
                node.entry[0],
                path,
                `RadixTree: entry key "${node.entry[0]}" !== path "${path}"`
            );
        }
        for (const [edgeKey, child] of node.children.entries()) {
            assert.equal(
                edgeKey.length,
                1,
                `RadixTree: child map key must be 1 char, got "${edgeKey}"`
            );
            assert.equal(
                child.label[0],
                edgeKey,
                `RadixTree: child label "${child.label}" does not start with "${edgeKey}"`
            );
            walk(child, path + child.label, false);
        }
    }

    walk(root, "", true);
    assert.equal(terminals, tree.size, "RadixTree: terminal count !== size");
}

for (const seed of [29, 2026]) {
    const rng = createRng(seed);
    const tree = new RadixTree();
    const parts = [
        "",
        "a",
        "ab",
        "abc",
        "abd",
        "b",
        "ba",
        "bar",
        "baz",
        "/api",
        "/api/v1",
        "/api/v2",
    ];
    const pool = [];
    for (const p1 of parts) {
        pool.push(p1);
        for (const p2 of parts) {
            pool.push(`${p1}${p2}`);
        }
    }
    for (let step = 0; step < 3000; step++) {
        const key = pool[randInt(rng, pool.length)];
        if (randInt(rng, 2) === 0) {
            tree.set(key, step);
        } else {
            tree.delete(key);
        }
        verifyRadixTree(tree);
    }
    for (const [key] of tree.toArray()) {
        tree.delete(key);
        verifyRadixTree(tree);
    }
    assert.equal(tree.size, 0);
}

// 5. Deque (Power-of-2 ring buffer, zero leaked object references)
function verifyDeque(deque) {
    const { buffer, head, size } = deque.testState;
    const cap = buffer.length;
    assert(cap >= 16, `Deque: capacity ${cap} < 16`);
    assert(
        (cap & (cap - 1)) === 0,
        `Deque: capacity ${cap} is not a power of 2`
    );
    assert(head >= 0 && head < cap, `Deque: head ${head} out of [0, ${cap})`);
    assert(size >= 0 && size <= cap, `Deque: size ${size} out of [0, ${cap}]`);
    assert.equal(size, deque.size, "Deque: #size mismatch");

    const mask = cap - 1;
    const occupied = new Set();
    for (let i = 0; i < size; i++) {
        occupied.add((head + i) & mask);
    }
    for (let slot = 0; slot < cap; slot++) {
        if (!occupied.has(slot)) {
            assert.equal(
                buffer[slot],
                undefined,
                `Deque: leaked reference in unused slot ${slot} (head=${head}, size=${size}, cap=${cap})`
            );
        }
    }
}

for (const seed of [31, 2026]) {
    const rng = createRng(seed);
    const deque = new Deque();
    verifyDeque(deque);
    for (let step = 0; step < 4000; step++) {
        const op = randInt(rng, 5);
        if (op === 0) {
            deque.pushBack({ step });
        } else if (op === 1) {
            deque.pushFront({ step });
        } else if (op === 2) {
            deque.popFront();
        } else if (op === 3) {
            deque.popBack();
        } else if (step % 250 === 0) {
            deque.clear();
        }
        verifyDeque(deque);
    }
    while (!deque.isEmpty) {
        deque.popFront();
        verifyDeque(deque);
    }
}

// A capacity hint is the floor for shrinking and clear().
{
    const deque = new Deque(1000);
    const capacity = () => deque.testState.buffer.length;
    assert.equal(capacity(), 1024, "Deque: hint not rounded up");
    deque.pushBack(1);
    deque.popFront();
    assert.equal(capacity(), 1024, "Deque: shrank below the hint");
    for (let i = 0; i < 5000; i++) {
        deque.pushBack(i);
    }
    assert.equal(capacity(), 8192, "Deque: did not grow");
    while (!deque.isEmpty) {
        deque.popBack();
        verifyDeque(deque);
    }
    assert.equal(capacity(), 1024, "Deque: did not return to the hint");
    for (let i = 0; i < 5000; i++) {
        deque.pushFront(i);
    }
    deque.clear();
    assert.equal(capacity(), 1024, "Deque: clear() dropped the hint");
    verifyDeque(deque);
}

// Weight-balanced tree behind RankedMap
function verifyRankedMap(map) {
    const { root, nodes } = map.testState;
    const ordered = [];
    function walk(node, parent) {
        if (!node) {
            return 0;
        }
        assert.equal(node.parent, parent, "RankedMap: broken parent pointer");
        assert.equal(nodes.get(node.key), node, "RankedMap: stale key index");
        const left = walk(node.left, node);
        ordered.push(node);
        const right = walk(node.right, node);
        assert.equal(node.size, left + right + 1, "RankedMap: wrong size");
        assert(
            left + 1 <= 3 * (right + 1) && right + 1 <= 3 * (left + 1),
            "RankedMap: unbalanced"
        );
        return node.size;
    }
    walk(root, undefined);
    assert.equal(ordered.length, map.size, "RankedMap: node count !== size");
    // Tie order is checked against a model in test/ranked-map.test.ts.
    for (let i = 1; i < ordered.length; i++) {
        assert(
            ordered[i - 1].value <= ordered[i].value,
            "RankedMap: out of order"
        );
    }
}

for (const seed of [31, 2026, 977]) {
    const rng = createRng(seed);
    const map = new RankedMap((a, b) => a - b);
    for (let step = 0; step < 4000; step++) {
        const key = randInt(rng, 300);
        if (randInt(rng, 3) === 0) {
            map.delete(key);
        } else {
            // Rising values drive one-sided growth.
            map.set(key, step % 2 ? step : randInt(rng, 50));
        }
        verifyRankedMap(map);
    }
}

// R-tree behind SpatialIndex
function verifySpatialIndex(index) {
    const { root, entries } = index.testState;
    let reached = 0;
    function walk(node, parent) {
        assert.equal(node.parent, parent, "SpatialIndex: broken parent");
        const count = node.children.length;
        assert(count <= 9, "SpatialIndex: overfull node");
        if (parent) {
            assert(count >= 4, "SpatialIndex: underfull node");
        } else if (node.height > 1) {
            assert(count >= 2, "SpatialIndex: root should have collapsed");
        }
        for (const child of node.children) {
            assert.equal(child.height, node.height - 1, "SpatialIndex: depth");
            if (node.height === 1) {
                reached++;
                assert.equal(child.parent, node, "SpatialIndex: entry parent");
                assert.equal(entries.get(child.item), child);
            } else {
                walk(child, node);
            }
        }
        for (const [edge, pick] of [
            ["minX", Math.min],
            ["minY", Math.min],
            ["maxX", Math.max],
            ["maxY", Math.max],
        ]) {
            if (count) {
                assert.equal(
                    node[edge],
                    pick(...node.children.map((child) => child[edge])),
                    `SpatialIndex: loose ${edge}`
                );
            }
        }
    }
    walk(root, undefined);
    assert.equal(reached, index.size, "SpatialIndex: entry count !== size");
}

for (const seed of [41, 2026]) {
    const rng = createRng(seed);
    const at = () => {
        const x = randInt(rng, 500);
        const y = randInt(rng, 500);
        return { minX: x, minY: y, maxX: x + randInt(rng, 9), maxY: y };
    };
    const index = new SpatialIndex(
        Array.from({ length: 700 }, (_, i) => [i, at()])
    );
    verifySpatialIndex(index);
    for (let step = 0; step < 5000; step++) {
        const id = randInt(rng, 900);
        const shrinking = Math.floor(step / 1500) % 2 === 1;
        const old = index.get(id);
        if (randInt(rng, 10) < (shrinking ? 7 : 2)) {
            index.delete(id);
        } else if (old && randInt(rng, 2)) {
            index.set(id, { ...old, maxX: old.maxX + 1 });
        } else {
            index.set(id, at());
        }
        verifySpatialIndex(index);
    }
}

// Slot storage behind both LRU caches: reused, bounded and released by clear()
for (const Cache of [LRUCache, ExpiringLRUCache]) {
    const capacity = 8;
    const cache = new Cache(capacity);
    const storage = () => {
        const { order, keys, values } = cache.testState;
        const { slots, free } = order.testState;
        return { keys: keys.length, values: values.length, slots, free };
    };
    const full = { keys: 8, values: 8, slots: 8, free: 0 };
    const released = { keys: 0, values: 0, slots: 0, free: 0 };
    for (let i = 0; i < capacity; i++) {
        cache.set(i, i);
    }
    const rng = createRng(53);
    for (let step = capacity; step < 2000; step++) {
        if (step % 2) {
            cache.evict();
        } else {
            const keys = [...cache.keys()];
            cache.delete(keys[randInt(rng, keys.length)]);
        }
        cache.set(step, step);
        assert.deepEqual(storage(), full, `${Cache.name}: slot not reused`);
    }
    while (cache.evict()) {}
    const { keys, values } = cache.testState;
    const held = [...keys, ...values].filter((item) => item !== undefined);
    assert.equal(held.length, 0, `${Cache.name}: leaked a freed slot`);
    cache.clear();
    assert.deepEqual(storage(), released, `${Cache.name}: kept empty storage`);
    cache.set("again", 1);
    assert.equal(cache.get("again"), 1, `${Cache.name}: unusable after clear`);
}

console.log(
    "Verified private structural invariants for TreeMap, IntervalTree, SkipList, RadixTree, Deque, RankedMap, SpatialIndex, and both LRU caches."
);
