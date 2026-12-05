import type { Comparator } from "../../src/compare.js";

/**
 * Simple sorted-array reference model for ordered map/set differential tests.
 */
export class SortedArrayMap<K, V> {
    readonly #entries: [K, V][] = [];
    readonly #compare: Comparator<K>;

    constructor(compare: Comparator<K>) {
        this.#compare = compare;
    }

    get size(): number {
        return this.#entries.length;
    }

    set(key: K, value: V): void {
        const idx = this.#lowerBound(key);
        const existing = this.#entries[idx];
        if (existing !== undefined && this.#compare(existing[0], key) === 0) {
            existing[1] = value;
            return;
        }
        this.#entries.splice(idx, 0, [key, value]);
    }

    get(key: K): V | undefined {
        const idx = this.#lowerBound(key);
        const existing = this.#entries[idx];
        return existing !== undefined && this.#compare(existing[0], key) === 0
            ? existing[1]
            : undefined;
    }

    delete(key: K): boolean {
        const idx = this.#lowerBound(key);
        const existing = this.#entries[idx];
        if (existing !== undefined && this.#compare(existing[0], key) === 0) {
            this.#entries.splice(idx, 1);
            return true;
        }
        return false;
    }

    min(): [K, V] | undefined {
        const first = this.#entries[0];
        return first === undefined ? undefined : [first[0], first[1]];
    }

    max(): [K, V] | undefined {
        const last = this.#entries[this.#entries.length - 1];
        return last === undefined ? undefined : [last[0], last[1]];
    }

    floor(key: K): [K, V] | undefined {
        const idx = this.#lowerBound(key);
        const at = this.#entries[idx];
        if (at !== undefined && this.#compare(at[0], key) === 0) {
            return [at[0], at[1]];
        }
        const prev = this.#entries[idx - 1];
        return prev === undefined ? undefined : [prev[0], prev[1]];
    }

    ceil(key: K): [K, V] | undefined {
        const idx = this.#lowerBound(key);
        const at = this.#entries[idx];
        return at === undefined ? undefined : [at[0], at[1]];
    }

    range(low: K, high: K): [K, V][] {
        if (this.#compare(low, high) > 0) {
            return [];
        }
        const result: [K, V][] = [];
        for (const [k, v] of this.#entries) {
            if (this.#compare(k, low) >= 0 && this.#compare(k, high) <= 0) {
                result.push([k, v]);
            }
        }
        return result;
    }

    toArray(): [K, V][] {
        return this.#entries.map(([k, v]) => [k, v]);
    }

    #lowerBound(key: K): number {
        let lo = 0;
        let hi = this.#entries.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            const midEntry = this.#entries[mid] as [K, V];
            if (this.#compare(midEntry[0], key) < 0) {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        return lo;
    }
}

/**
 * Brute-force inclusive range sum over `arr[left..right]`.
 */
export function bruteRangeSum(
    arr: readonly number[],
    left: number,
    right: number
): number {
    let sum = 0;
    for (let i = left; i <= right; i++) {
        sum += arr[i] as number;
    }
    return sum;
}

/**
 * Brute-force inclusive left-to-right monoid fold over `arr[left..right]`.
 */
export function bruteRangeCombine<T>(
    arr: readonly T[],
    left: number,
    right: number,
    combine: (a: T, b: T) => T,
    identity: T
): T {
    let acc = identity;
    for (let i = left; i <= right; i++) {
        acc = combine(acc, arr[i] as T);
    }
    return acc;
}

/**
 * Naive BFS component labeling for DisjointSet differential tests.
 */
export function naiveComponentLabels(
    n: number,
    edges: readonly [number, number][]
): { labels: Int32Array; componentCount: number } {
    const adj: number[][] = Array.from({ length: n }, () => []);
    for (const [u, v] of edges) {
        adj[u]?.push(v);
        adj[v]?.push(u);
    }
    const labels = new Int32Array(n).fill(-1);
    let componentCount = 0;
    for (let start = 0; start < n; start++) {
        if (labels[start] !== -1) {
            continue;
        }
        const queue = [start];
        labels[start] = componentCount;
        for (let head = 0; head < queue.length; head++) {
            const curr = queue[head] as number;
            for (const next of adj[curr] ?? []) {
                if (labels[next] === -1) {
                    labels[next] = componentCount;
                    queue.push(next);
                }
            }
        }
        componentCount++;
    }
    return { labels, componentCount };
}

/**
 * Bellman-Ford single-source shortest path distances for Graph property tests.
 */
export function bellmanFord(
    vertices: readonly number[],
    edges: readonly { from: number; to: number; weight: number }[],
    start: number
): Map<number, number> {
    const dist = new Map<number, number>();
    for (const v of vertices) {
        dist.set(v, Number.POSITIVE_INFINITY);
    }
    dist.set(start, 0);

    for (let i = 0; i < vertices.length - 1; i++) {
        let changed = false;
        for (const { from, to, weight } of edges) {
            const dFrom = dist.get(from) ?? Number.POSITIVE_INFINITY;
            if (dFrom === Number.POSITIVE_INFINITY) {
                continue;
            }
            const candidate = dFrom + weight;
            if (candidate < (dist.get(to) ?? Number.POSITIVE_INFINITY)) {
                dist.set(to, candidate);
                changed = true;
            }
        }
        if (!changed) {
            break;
        }
    }

    const reachable = new Map<number, number>();
    for (const [v, d] of dist.entries()) {
        if (Number.isFinite(d)) {
            reachable.set(v, d);
        }
    }
    return reachable;
}
