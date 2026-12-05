/**
 * Metadata for all stellar-ds classes used to render cohesive header chips
 * and cookbook links across generated TypeDoc API pages.
 * @type {Record<string, { category: string; accent: "sky" | "emerald" | "violet" | "amber"; subpath: string; cookbookHref?: string }>}
 */
export const CLASS_META = {
    stack: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/stack",
        cookbookHref: "/guides/structures-cookbook/#stackt",
    },
    queue: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/queue",
        cookbookHref: "/guides/structures-cookbook/#queuet",
    },
    deque: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/deque",
        cookbookHref: "/guides/structures-cookbook/#dequet",
    },
    ringbuffer: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/ring-buffer",
        cookbookHref: "/guides/structures-cookbook/#ringbuffert",
    },
    doublylinkedlist: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/linked-list",
        cookbookHref: "/guides/structures-cookbook/#doublylinkedlistt",
    },
    listnode: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/linked-list",
        cookbookHref: "/guides/structures-cookbook/#doublylinkedlistt",
    },
    lrucache: {
        category: "Bounded Caches",
        accent: "emerald",
        subpath: "stellar-ds/lru-cache",
        cookbookHref: "/guides/structures-cookbook/#lrucachek-v",
    },
    lfucache: {
        category: "Bounded Caches",
        accent: "emerald",
        subpath: "stellar-ds/lfu-cache",
        cookbookHref: "/guides/structures-cookbook/#lfucachek-v",
    },
    binaryheap: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/heap",
        cookbookHref: "/guides/structures-cookbook/#binaryheapt",
    },
    indexedbinaryheap: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/indexed-heap",
        cookbookHref: "/guides/structures-cookbook/#indexedbinaryheapk-v",
    },
    treemap: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/tree-map",
        cookbookHref: "/guides/structures-cookbook/#treemapk-v--treesett",
    },
    treeset: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/tree-set",
        cookbookHref: "/guides/structures-cookbook/#treemapk-v--treesett",
    },
    triemap: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/trie",
        cookbookHref: "/guides/structures-cookbook/#triemapv",
    },
    graph: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/graph",
        cookbookHref: "/guides/structures-cookbook/#graphv-e",
    },
    disjointset: {
        category: "Sets, Connectivity & Range",
        accent: "amber",
        subpath: "stellar-ds/disjoint-set",
        cookbookHref: "/guides/structures-cookbook/#disjointsett",
    },
    bitset: {
        category: "Sets, Connectivity & Range",
        accent: "amber",
        subpath: "stellar-ds/bit-set",
        cookbookHref: "/guides/structures-cookbook/#bitset",
    },
    bloomfilter: {
        category: "Sets, Connectivity & Range",
        accent: "amber",
        subpath: "stellar-ds/bloom-filter",
        cookbookHref: "/guides/structures-cookbook/#bloomfilter",
    },
    fenwicktree: {
        category: "Sets, Connectivity & Range",
        accent: "amber",
        subpath: "stellar-ds/fenwick-tree",
        cookbookHref: "/guides/structures-cookbook/#fenwicktree",
    },
    segmenttree: {
        category: "Sets, Connectivity & Range",
        accent: "amber",
        subpath: "stellar-ds/segment-tree",
        cookbookHref: "/guides/structures-cookbook/#segmenttreet",
    },
};

/**
 * Metadata for interfaces, type aliases, and standalone functions.
 * @type {Record<string, { category: string; accent: "sky" | "emerald" | "violet" | "amber"; subpath: string; guideLabel?: string; guideHref?: string }>}
 */
export const SYMBOL_META = {
    "api/interfaces/graphedge": {
        category: "Graph Interface",
        accent: "violet",
        subpath: "stellar-ds/graph",
        guideLabel: "Graph API",
        guideHref: "/api/classes/graph/",
    },
    "api/interfaces/graphoptions": {
        category: "Graph Interface",
        accent: "violet",
        subpath: "stellar-ds/graph",
        guideLabel: "Graph API",
        guideHref: "/api/classes/graph/",
    },
    "api/interfaces/shortestpathentry": {
        category: "Graph Interface",
        accent: "violet",
        subpath: "stellar-ds/graph",
        guideLabel: "dijkstra()",
        guideHref: "/api/functions/dijkstra/",
    },
    "api/type-aliases/comparable": {
        category: "Ordering Type",
        accent: "sky",
        subpath: "stellar-ds/compare",
        guideLabel: "Design Contract",
        guideHref: "/guides/design-contract/#comparators",
    },
    "api/type-aliases/comparator": {
        category: "Ordering Type",
        accent: "sky",
        subpath: "stellar-ds/compare",
        guideLabel: "Design Contract",
        guideHref: "/guides/design-contract/#comparators",
    },
    "api/type-aliases/segmentcombine": {
        category: "Range Aggregate Type",
        accent: "amber",
        subpath: "stellar-ds/segment-tree",
        guideLabel: "SegmentTree API",
        guideHref: "/api/classes/segmenttree/",
    },
    "api/functions/bfs": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        guideLabel: "Graph Recipe",
        guideHref: "/guides/structures-cookbook/#graphv-e",
    },
    "api/functions/dfs": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        guideLabel: "Graph Recipe",
        guideHref: "/guides/structures-cookbook/#graphv-e",
    },
    "api/functions/topologicalsort": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        guideLabel: "Graph Recipe",
        guideHref: "/guides/structures-cookbook/#graphv-e",
    },
    "api/functions/dijkstra": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        guideLabel: "Graph Recipe",
        guideHref: "/guides/structures-cookbook/#graphv-e",
    },
    "api/functions/defaultcompare": {
        category: "Ordering Helper",
        accent: "sky",
        subpath: "stellar-ds/compare",
        guideLabel: "Design Contract",
        guideHref: "/guides/design-contract/#comparators",
    },
    "api/functions/reversecompare": {
        category: "Ordering Helper",
        accent: "sky",
        subpath: "stellar-ds/compare",
        guideLabel: "Design Contract",
        guideHref: "/guides/design-contract/#comparators",
    },
};

/**
 * @param {string} routeId
 * @returns {{ category: string; accent: "sky" | "emerald" | "violet" | "amber"; subpath: string; guideLabel?: string; guideHref?: string } | null}
 */
export function getApiMeta(routeId) {
    const normalized = routeId.replace(/\/$/, "").toLowerCase();
    if (normalized.startsWith("api/classes/")) {
        const key = normalized.slice("api/classes/".length);
        const cls = CLASS_META[key];
        if (!cls) return null;
        return {
            category: cls.category,
            accent: cls.accent,
            subpath: cls.subpath,
            guideLabel: cls.cookbookHref ? "Cookbook Recipe" : undefined,
            guideHref: cls.cookbookHref,
        };
    }
    return SYMBOL_META[normalized] ?? null;
}
