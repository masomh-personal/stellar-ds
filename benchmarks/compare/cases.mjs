// Workloads and library adapters. Each worker process loads one library only, so
// call sites stay monomorphic and one library cannot warm the JIT for another.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createRng, randInt } from "../lib/rng.mjs";

export const SEED = 20261224;
export const SIZES = { small: 100, medium: 10_000, large: 100_000 };
const OPS = 100_000;
// Long enough that nothing expires: this measures the cost of checking.
const TTL_MS = 3_600_000;

// mnemonist exports its per-structure files to require() only.
const require = createRequire(import.meta.url);
const stellar = (file) => import(`../../dist/${file}.js`);

const LIBRARIES = {
    lru: {
        "stellar-ds": async () => {
            const { LRUCache } = await stellar("lru-cache");
            const { ExpiringLRUCache } = await stellar("expiring-lru-cache");
            return {
                create: (n, ttl) =>
                    ttl ? new ExpiringLRUCache(n, { ttl }) : new LRUCache(n),
            };
        },
        "lru-cache": async () => {
            const { LRUCache } = await import("lru-cache");
            return {
                create: (max, ttl) =>
                    new LRUCache(ttl ? { max, ttl } : { max }),
            };
        },
        "lru-cache (exact clock)": async () => {
            const { LRUCache } = await import("lru-cache");
            return {
                modes: ["ttl"],
                create: (max, ttl) =>
                    new LRUCache({ max, ttl, ttlResolution: 0 }),
            };
        },
        "mnemonist LRUMap": async () => {
            const LRUMap = require("mnemonist/lru-map");
            return { modes: ["none"], create: (n) => new LRUMap(n) };
        },
        "mnemonist LRUCache": async () => {
            const Cache = require("mnemonist/lru-cache");
            return {
                modes: ["none"],
                keys: ["string", "number"],
                create: (n) => new Cache(n),
            };
        },
        "quick-lru": async () => {
            const { default: QuickLRU } = await import("quick-lru");
            return {
                approximate: true,
                create: (maxSize, ttl) =>
                    new QuickLRU(ttl ? { maxSize, maxAge: ttl } : { maxSize }),
            };
        },
        "tiny-lru": async () => {
            const { LRU } = await import("tiny-lru");
            return {
                keys: ["string", "number"],
                // resetTtl: a write restarts the lifetime, as in the others.
                create: (n, ttl) => new LRU(n, ttl ?? 0, true),
            };
        },
    },
    heap: {
        "stellar-ds": async () => {
            const { BinaryHeap } = await stellar("heap");
            return { from: (items, cmp) => new BinaryHeap(cmp, items) };
        },
        "heap-js": async () => {
            const { Heap } = await import("heap-js");
            return {
                from(items, cmp) {
                    const heap = new Heap(cmp);
                    // init() copies its input.
                    heap.init(items);
                    return heap;
                },
            };
        },
        mnemonist: async () => {
            const Heap = require("mnemonist/heap");
            return { from: (items, cmp) => Heap.from(items, cmp) };
        },
        tinyqueue: async () => {
            const { default: TinyQueue } = await import("tinyqueue");
            return {
                from: (items, cmp) => new TinyQueue(items.slice(), cmp),
            };
        },
    },
    queue: {
        "stellar-ds": async () => {
            const { Queue } = await stellar("queue");
            return {
                create: () => new Queue(),
                push: (q, v) => q.enqueue(v),
                shift: (q) => q.dequeue(),
            };
        },
        denque: async () => {
            const { default: Denque } = await import("denque");
            return {
                create: () => new Denque(),
                push: (q, v) => q.push(v),
                shift: (q) => q.shift(),
            };
        },
        mnemonist: async () => {
            const Queue = require("mnemonist/queue");
            return {
                create: () => new Queue(),
                push: (q, v) => q.enqueue(v),
                shift: (q) => q.dequeue(),
            };
        },
    },
    deque: {
        "stellar-ds": async () => {
            const { Deque } = await stellar("deque");
            return {
                create: () => new Deque(),
                pushFront: (d, v) => d.pushFront(v),
                pushBack: (d, v) => d.pushBack(v),
                popFront: (d) => d.popFront(),
                popBack: (d) => d.popBack(),
            };
        },
        denque: async () => {
            const { default: Denque } = await import("denque");
            return {
                create: () => new Denque(),
                pushFront: (d, v) => d.unshift(v),
                pushBack: (d, v) => d.push(v),
                popFront: (d) => d.shift(),
                popBack: (d) => d.pop(),
            };
        },
        "mnemonist FixedDeque": async () => {
            const Deque = require("mnemonist/fixed-deque");
            return {
                create: (n) => new Deque(Array, n + 1),
                pushFront: (d, v) => d.unshift(v),
                pushBack: (d, v) => d.push(v),
                popFront: (d) => d.shift(),
                popBack: (d) => d.pop(),
            };
        },
    },
    map: {
        "stellar-ds": async () => {
            const { TreeMap } = await stellar("tree-map");
            return {
                create: (cmp) => new TreeMap(cmp),
                set: (m, k, v) => m.set(k, v),
                get: (m, k) => m.get(k),
                remove: (m, k) => m.delete(k),
                floor: (m, k) => m.floor(k),
                rangeSum(m, low, high) {
                    let sum = 0;
                    for (const [, v] of m.range(low, high)) sum += v;
                    return sum;
                },
                sum(m) {
                    let sum = 0;
                    for (const [, v] of m) sum += v;
                    return sum;
                },
            };
        },
        "sorted-btree": async () => {
            const module = await import("sorted-btree");
            const BTree = module.default.default ?? module.default;
            return {
                create: (cmp) => new BTree(undefined, cmp),
                set: (m, k, v) => m.set(k, v),
                get: (m, k) => m.get(k),
                remove: (m, k) => m.delete(k),
                floor: (m, k) => m.getPairOrNextLower(k),
                rangeSum(m, low, high) {
                    let sum = 0;
                    m.forRange(low, high, true, (_k, v) => {
                        sum += v;
                    });
                    return sum;
                },
                sum(m) {
                    let sum = 0;
                    for (const [, v] of m.entries()) sum += v;
                    return sum;
                },
            };
        },
    },
};

export const CATEGORIES = {
    lru: {
        keys: ["string", "number", "object"],
        workloads: ["hit", "mixed"],
        modes: ["none", "ttl"],
    },
    heap: {
        keys: ["number", "string", "object"],
        workloads: ["build", "push-pop", "replace-top"],
        modes: ["none"],
    },
    queue: {
        keys: ["number", "object"],
        workloads: ["steady", "fill-drain"],
        modes: ["none"],
    },
    deque: {
        keys: ["number", "object"],
        workloads: ["both-ends"],
        modes: ["none"],
    },
    map: {
        keys: ["number", "string"],
        workloads: ["build", "get", "floor", "range", "iterate", "delete"],
        modes: ["none"],
    },
};

export function libraryNames(category) {
    return Object.keys(LIBRARIES[category]);
}

export async function loadLibrary(category, name) {
    return LIBRARIES[category][name]();
}

export function supports(adapter, { keyType, mode }) {
    return (
        (adapter.modes?.includes(mode) ?? true) &&
        (adapter.keys?.includes(keyType) ?? true)
    );
}

function makeValue(keyType, n) {
    if (keyType === "number") return n;
    const id = String(n).padStart(9, "0");
    return keyType === "string" ? `user:${id}` : { id: n, rank: n };
}

const COMPARATORS = {
    number: (a, b) => a - b,
    string: (a, b) => (a < b ? -1 : a > b ? 1 : 0),
    object: (a, b) => a.rank - b.rank,
};

const numberOf = (keyType) =>
    ({
        number: (v) => v,
        string: (v) => Number(v.slice(5)),
        object: (v) => v.rank,
    })[keyType];

/** Returns `{ ops, setup(), run(state), expected() }` for one worker. */
export function workload(adapter, spec) {
    const rng = createRng(SEED);
    const n = SIZES[spec.size];
    return BUILDERS[spec.category](adapter, spec, n, rng);
}

// The simplest correct LRU: a Map kept in recency order.
function referenceLru(n, keys, trace, mixed) {
    const map = new Map(keys.slice(0, n).map((k, i) => [k, i]));
    const index = new Map(keys.map((k, i) => [k, i]));
    let sum = 0;
    for (const key of trace) {
        const value = map.get(key);
        if (value !== undefined) {
            sum += value + 1;
            map.delete(key);
            map.set(key, value);
        } else if (mixed) {
            if (map.size === n) map.delete(map.keys().next().value);
            map.set(key, index.get(key));
        }
    }
    return sum;
}

function lru(adapter, { keyType, workload: name, mode }, n, rng) {
    const keys = Array.from({ length: n * 2 }, (_, i) => makeValue(keyType, i));
    const mixed = name === "mixed";
    const indexes = Array.from({ length: OPS }, () =>
        mixed
            ? Math.min(randInt(rng, n * 2), randInt(rng, n * 2))
            : randInt(rng, n)
    );
    const trace = indexes.map((i) => keys[i]);
    const ttl = mode === "ttl" ? TTL_MS : undefined;
    const setup = () => {
        const cache = adapter.create(n, ttl);
        for (let i = 0; i < n; i++) cache.set(keys[i], i);
        return cache;
    };
    return {
        ops: OPS,
        setup,
        run(cache) {
            let sum = 0;
            for (let i = 0; i < OPS; i++) {
                const value = cache.get(trace[i]);
                if (value !== undefined) sum += value + 1;
                else if (mixed) cache.set(trace[i], indexes[i]);
            }
            return sum;
        },
        expected: () => referenceLru(n, keys, trace, mixed),
        // For approximate caches: every hit must still return the right value.
        verify() {
            const cache = setup();
            let hits = 0;
            for (let i = 0; i < OPS; i++) {
                const value = cache.get(trace[i]);
                if (value !== undefined) {
                    assert.equal(value, indexes[i]);
                    hits++;
                } else if (mixed) cache.set(trace[i], indexes[i]);
            }
            return hits / OPS;
        },
        hitRate() {
            const cache = setup();
            let hits = 0;
            for (let i = 0; i < OPS; i++) {
                if (cache.get(trace[i]) !== undefined) hits++;
                else if (mixed) cache.set(trace[i], indexes[i]);
            }
            return hits / OPS;
        },
        retain() {
            const cache = setup();
            for (let i = 0; i < OPS; i++) {
                if (cache.get(trace[i]) === undefined && mixed)
                    cache.set(trace[i], indexes[i]);
            }
            return cache;
        },
    };
}

function heap(adapter, { keyType, workload: name }, n, rng) {
    const compare = COMPARATORS[keyType];
    const read = numberOf(keyType);
    const draw = () => makeValue(keyType, randInt(rng, 1_000_000));
    const items = Array.from({ length: n }, draw);
    const next = Array.from({ length: OPS }, draw);
    const sorted = () => items.map(read).sort((a, b) => a - b);
    const reps = Math.max(1, Math.ceil(OPS / 2 / n));
    const full = () => adapter.from(items, compare);

    if (name === "build") {
        return {
            ops: reps * n,
            setup: () => undefined,
            run() {
                let sum = 0;
                for (let r = 0; r < reps; r++) sum += read(full().pop());
                return sum;
            },
            expected: () => reps * sorted()[0],
            retain: full,
        };
    }
    if (name === "push-pop") {
        return {
            ops: reps * n * 2,
            setup: () => undefined,
            run() {
                let sum = 0;
                for (let r = 0; r < reps; r++) {
                    const queue = adapter.from([], compare);
                    for (let i = 0; i < n; i++) queue.push(items[i]);
                    // Position-weighted, so a wrong order changes the digest.
                    for (let i = 0; i < n; i++)
                        sum += read(queue.pop()) * (i % 7);
                }
                return sum;
            },
            expected: () =>
                reps * sorted().reduce((s, v, i) => s + v * (i % 7), 0),
            retain: full,
        };
    }
    return {
        ops: OPS,
        setup: full,
        run(queue) {
            let sum = 0;
            for (let i = 0; i < OPS; i++) {
                sum += read(queue.pop());
                queue.push(next[i]);
            }
            return sum;
        },
        expected() {
            // A minimal heap, independent of every library under test.
            const h = sorted();
            let sum = 0;
            for (let i = 0; i < OPS; i++) {
                sum += h[0];
                const value = read(next[i]);
                let at = 0;
                for (;;) {
                    let child = at * 2 + 1;
                    if (child >= n) break;
                    if (child + 1 < n && h[child + 1] < h[child]) child++;
                    if (h[child] >= value) break;
                    h[at] = h[child];
                    at = child;
                }
                h[at] = value;
            }
            return sum;
        },
        retain: full,
    };
}

function queue(adapter, { keyType, workload: name }, n) {
    const read = numberOf(keyType);
    const values = Array.from({ length: Math.max(n, OPS) }, (_, i) =>
        makeValue(keyType, i)
    );
    const filled = () => {
        const q = adapter.create(n);
        for (let i = 0; i < n; i++) adapter.push(q, values[i]);
        return q;
    };
    if (name === "steady") {
        return {
            ops: OPS * 2,
            setup: filled,
            run(q) {
                let sum = 0;
                for (let i = 0; i < OPS; i++) {
                    adapter.push(q, values[i]);
                    sum += read(adapter.shift(q));
                }
                return sum;
            },
            expected() {
                const all = [...values.slice(0, n), ...values.slice(0, OPS)];
                let sum = 0;
                for (let i = 0; i < OPS; i++) sum += read(all[i]);
                return sum;
            },
            retain: filled,
        };
    }
    const reps = Math.max(1, Math.ceil(OPS / n));
    return {
        ops: reps * n * 2,
        setup: () => undefined,
        run() {
            let sum = 0;
            for (let r = 0; r < reps; r++) {
                const q = filled();
                for (let i = 0; i < n; i++)
                    sum += read(adapter.shift(q)) * (i % 7);
            }
            return sum;
        },
        expected() {
            let sum = 0;
            for (let i = 0; i < n; i++) sum += read(values[i]) * (i % 7);
            return reps * sum;
        },
        retain: filled,
    };
}

function deque(adapter, { keyType }, n) {
    const read = numberOf(keyType);
    const values = Array.from({ length: Math.max(n, OPS) }, (_, i) =>
        makeValue(keyType, i)
    );
    const filled = () => {
        const d = adapter.create(n);
        for (let i = 0; i < n; i++) adapter.pushBack(d, values[i]);
        return d;
    };
    const run = (api, d) => {
        let sum = 0;
        for (let i = 0; i < OPS; i++) {
            api.pushFront(d, values[i]);
            sum += read(api.popBack(d));
            api.pushBack(d, values[i]);
            sum += read(api.popFront(d)) * 3;
        }
        return sum;
    };
    return {
        ops: OPS * 4,
        setup: filled,
        run: (d) => run(adapter, d),
        expected() {
            // Index-based reference: positions grow in both directions.
            const items = new Map(values.slice(0, n).map((v, i) => [i, v]));
            let head = 0;
            let tail = n;
            const take = (at) => {
                const value = items.get(at);
                items.delete(at);
                return value;
            };
            return run(
                {
                    pushFront: (_d, v) => items.set(--head, v),
                    pushBack: (_d, v) => items.set(tail++, v),
                    popFront: () => take(head++),
                    popBack: () => take(--tail),
                },
                undefined
            );
        },
        retain: filled,
    };
}

function map(adapter, { keyType, workload: name }, n, rng) {
    const compare = COMPARATORS[keyType];
    // Even numbers are stored, so floor queries for odd numbers must search.
    const ids = Array.from({ length: n }, (_, i) => i * 2);
    for (let i = n - 1; i > 0; i--) {
        const j = randInt(rng, i + 1);
        [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    const keys = ids.map((id) => makeValue(keyType, id));
    const queries = Array.from({ length: OPS }, () => randInt(rng, n * 2));
    const probes = queries.map((id) => makeValue(keyType, id));
    const hits = queries.map((id) => makeValue(keyType, id - (id % 2)));
    const build = () => {
        const m = adapter.create(compare);
        for (let i = 0; i < n; i++) adapter.set(m, keys[i], ids[i]);
        return m;
    };
    const total = n * (n - 1);
    const reps = Math.max(1, Math.ceil(OPS / n));
    const common = { retain: build };

    switch (name) {
        case "build":
            return {
                ...common,
                ops: reps * n,
                setup: () => undefined,
                run() {
                    let sum = 0;
                    for (let r = 0; r < reps; r++)
                        sum += adapter.get(build(), keys[0]);
                    return sum;
                },
                expected: () => reps * ids[0],
            };
        case "get":
            return {
                ...common,
                ops: OPS,
                setup: build,
                run(m) {
                    let sum = 0;
                    for (let i = 0; i < OPS; i++)
                        sum += adapter.get(m, hits[i]);
                    return sum;
                },
                expected: () => queries.reduce((s, id) => s + id - (id % 2), 0),
            };
        case "floor":
            return {
                ...common,
                ops: OPS,
                setup: build,
                run(m) {
                    let sum = 0;
                    for (let i = 0; i < OPS; i++)
                        sum += adapter.floor(m, probes[i])[1];
                    return sum;
                },
                expected: () => queries.reduce((s, id) => s + id - (id % 2), 0),
            };
        case "range": {
            // 50 stored keys per query.
            const count = 2000;
            const lows = Array.from(
                { length: count },
                () => randInt(rng, n - 50) * 2
            );
            const bounds = lows.map((low) => [
                makeValue(keyType, low),
                makeValue(keyType, low + 98),
            ]);
            return {
                ...common,
                ops: count * 50,
                setup: build,
                run(m) {
                    let sum = 0;
                    for (const [low, high] of bounds)
                        sum += adapter.rangeSum(m, low, high);
                    return sum;
                },
                expected: () => lows.reduce((s, low) => s + 50 * low + 2450, 0),
            };
        }
        case "iterate":
            return {
                ...common,
                ops: reps * n,
                setup: build,
                run(m) {
                    let sum = 0;
                    for (let r = 0; r < reps; r++) sum += adapter.sum(m);
                    return sum;
                },
                expected: () => reps * total,
            };
        default:
            return {
                ...common,
                ops: reps * n,
                setup: () => Array.from({ length: reps }, build),
                run(maps) {
                    let removed = 0;
                    for (const m of maps)
                        for (let i = 0; i < n; i++)
                            if (adapter.remove(m, keys[i])) removed++;
                    return removed;
                },
                expected: () => reps * n,
            };
    }
}

const BUILDERS = { lru, heap, queue, deque, map };
