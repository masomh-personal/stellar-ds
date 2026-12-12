import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createRng, randInt } from "../test/helpers/rng.ts";

// Expose the private root only in this verification process, never in dist.
const target = import.meta.resolve("stellar-ds/tree-map");
const hooks = registerHooks({
    load(url, context, nextLoad) {
        const result = nextLoad(url, context);
        if (url !== target) return result;
        const source = Buffer.from(result.source)
            .toString()
            .replace(
                "export class TreeMap {",
                "export class TreeMap { get testRoot(){return this.#root;} "
            );
        return { ...result, source };
    },
});
const { TreeMap } = await import("stellar-ds/tree-map");
hooks.deregister();

function verify(tree) {
    const seen = new Set();
    function height(node, parent, low, high) {
        if (!node) return 1;
        assert(!seen.has(node), "duplicated node or cycle");
        seen.add(node);
        assert.equal(node.parent, parent);
        assert(low < node.key && node.key < high, "unordered key");
        assert(node.color === 0 || node.color === 1);
        if (!parent || parent.color === 1)
            assert.equal(node.color, 0, "red root or adjacent reds");
        const left = height(node.left, node, low, node.key);
        const right = height(node.right, node, node.key, high);
        assert.equal(left, right, "different black heights");
        return left + Number(node.color === 0);
    }
    height(tree.testRoot, undefined, -Infinity, Infinity);
    assert.equal(seen.size, tree.size);
}
for (const seed of [17, 2026, 314159]) {
    const rng = createRng(seed);
    const tree = TreeMap.from([]);
    for (let i = 0; i < 256; i++) tree.set(i, i);
    verify(tree);
    for (let i = 0; i < 5000; i++) {
        const key = randInt(rng, 384);
        if (randInt(rng, 2)) tree.set(key, i);
        else tree.delete(key);
        verify(tree);
    }
    while (tree.size) {
        tree.delete(tree.testRoot.key);
        verify(tree);
    }
}
console.log(
    "Verified Red-Black ordering, parent pointers, colors and black heights."
);
