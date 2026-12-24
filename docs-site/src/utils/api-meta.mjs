/**
 * Metadata for all stellar-ds classes used to render cohesive header chips,
 * cookbook links, and example links across generated API and example pages.
 * @type {Record<string, { category: string; accent: "sky" | "emerald" | "violet" | "amber"; subpath: string; cookbookHref?: string; exampleHref?: string }>}
 */
export const CLASS_META = {
    bimap: {
        category: "Indexes & Counting",
        accent: "violet",
        subpath: "stellar-ds/bi-map",
        cookbookHref: "/guides/structures-cookbook/#bimap",
        exampleHref: "/examples/bi-map/",
    },
    multimap: {
        category: "Indexes & Counting",
        accent: "violet",
        subpath: "stellar-ds/multi-map",
        cookbookHref: "/guides/structures-cookbook/#multimap",
        exampleHref: "/examples/multi-map/",
    },
    multiset: {
        category: "Indexes & Counting",
        accent: "violet",
        subpath: "stellar-ds/multi-set",
        cookbookHref: "/guides/structures-cookbook/#multiset",
        exampleHref: "/examples/multi-set/",
    },
    orderedmultimap: {
        category: "Indexes & Counting",
        accent: "violet",
        subpath: "stellar-ds/ordered-multi-map",
        cookbookHref: "/guides/structures-cookbook/#orderedmultimap",
        exampleHref: "/examples/ordered-multi-map/",
    },
    intervaltree: {
        category: "Indexes & Counting",
        accent: "violet",
        subpath: "stellar-ds/interval-tree",
        cookbookHref: "/guides/structures-cookbook/#intervaltree",
        exampleHref: "/examples/interval-tree/",
    },
    sortedarray: {
        category: "Indexes & Counting",
        accent: "violet",
        subpath: "stellar-ds/sorted-array",
        cookbookHref: "/guides/structures-cookbook/#sortedarray",
        exampleHref: "/examples/sorted-array/",
    },
    skiplist: {
        category: "Indexes & Counting",
        accent: "violet",
        subpath: "stellar-ds/skip-list",
        cookbookHref: "/guides/structures-cookbook/#skiplist",
        exampleHref: "/examples/skip-list/",
    },
    radixtree: {
        category: "Indexes & Counting",
        accent: "violet",
        subpath: "stellar-ds/radix-tree",
        cookbookHref: "/guides/structures-cookbook/#radixtree",
        exampleHref: "/examples/radix-tree/",
    },
    countminsketch: {
        category: "Indexes & Counting",
        accent: "violet",
        subpath: "stellar-ds/count-min-sketch",
        cookbookHref: "/guides/structures-cookbook/#countminsketch",
        exampleHref: "/examples/count-min-sketch/",
    },

    stack: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/stack",
        cookbookHref: "/guides/structures-cookbook/#stackt",
        exampleHref: "/examples/stack/",
    },
    queue: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/queue",
        cookbookHref: "/guides/structures-cookbook/#queuet",
        exampleHref: "/examples/queue/",
    },
    deque: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/deque",
        cookbookHref: "/guides/structures-cookbook/#dequet",
        exampleHref: "/examples/deque/",
    },
    ringbuffer: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/ring-buffer",
        cookbookHref: "/guides/structures-cookbook/#ringbuffert",
        exampleHref: "/examples/ring-buffer/",
    },
    doublylinkedlist: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/linked-list",
        cookbookHref: "/guides/structures-cookbook/#doublylinkedlistt",
        exampleHref: "/examples/linked-list/",
    },
    singlylinkedlist: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/singly-linked-list",
        cookbookHref: "/guides/structures-cookbook/#singlylinkedlistt",
        exampleHref: "/examples/singly-linked-list/",
    },
    listnode: {
        category: "Linear & Bounded",
        accent: "sky",
        subpath: "stellar-ds/linked-list",
        cookbookHref: "/guides/structures-cookbook/#doublylinkedlistt",
        exampleHref: "/examples/linked-list/",
    },
    lrucache: {
        category: "Bounded Caches",
        accent: "emerald",
        subpath: "stellar-ds/lru-cache",
        cookbookHref: "/guides/structures-cookbook/#lrucachek-v",
        exampleHref: "/examples/lru-cache/",
    },
    lfucache: {
        category: "Bounded Caches",
        accent: "emerald",
        subpath: "stellar-ds/lfu-cache",
        cookbookHref: "/guides/structures-cookbook/#lfucachek-v",
        exampleHref: "/examples/lfu-cache/",
    },
    binaryheap: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/heap",
        cookbookHref: "/guides/structures-cookbook/#binaryheapt",
        exampleHref: "/examples/heap/",
    },
    priorityqueue: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/priority-queue",
        cookbookHref: "/guides/structures-cookbook/#priorityqueuet",
        exampleHref: "/examples/priority-queue/",
    },
    indexedbinaryheap: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/indexed-heap",
        cookbookHref: "/guides/structures-cookbook/#indexedbinaryheapk-v",
        exampleHref: "/examples/indexed-heap/",
    },
    treemap: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/tree-map",
        cookbookHref: "/guides/structures-cookbook/#treemapk-v--treesett",
        exampleHref: "/examples/tree-map/",
    },
    treeset: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/tree-set",
        cookbookHref: "/guides/structures-cookbook/#treemapk-v--treesett",
        exampleHref: "/examples/tree-set/",
    },
    triemap: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/trie",
        cookbookHref: "/guides/structures-cookbook/#triemapv",
        exampleHref: "/examples/trie/",
    },
    trieset: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/trie-set",
        cookbookHref: "/guides/structures-cookbook/#trieset",
        exampleHref: "/examples/trie-set/",
    },
    graph: {
        category: "Heaps, Trees, Tries & Graphs",
        accent: "violet",
        subpath: "stellar-ds/graph",
        cookbookHref: "/guides/structures-cookbook/#graphv-e",
        exampleHref: "/examples/graph/",
    },
    disjointset: {
        category: "Sets, Connectivity & Range",
        accent: "amber",
        subpath: "stellar-ds/disjoint-set",
        cookbookHref: "/guides/structures-cookbook/#disjointsett",
        exampleHref: "/examples/disjoint-set/",
    },
    bitset: {
        category: "Sets, Connectivity & Range",
        accent: "amber",
        subpath: "stellar-ds/bit-set",
        cookbookHref: "/guides/structures-cookbook/#bitset",
        exampleHref: "/examples/bit-set/",
    },
    bloomfilter: {
        category: "Sets, Connectivity & Range",
        accent: "amber",
        subpath: "stellar-ds/bloom-filter",
        cookbookHref: "/guides/structures-cookbook/#bloomfilter",
        exampleHref: "/examples/bloom-filter/",
    },
    fenwicktree: {
        category: "Sets, Connectivity & Range",
        accent: "amber",
        subpath: "stellar-ds/fenwick-tree",
        cookbookHref: "/guides/structures-cookbook/#fenwicktree",
        exampleHref: "/examples/fenwick-tree/",
    },
    segmenttree: {
        category: "Sets, Connectivity & Range",
        accent: "amber",
        subpath: "stellar-ds/segment-tree",
        cookbookHref: "/guides/structures-cookbook/#segmenttreet",
        exampleHref: "/examples/segment-tree/",
    },
};

const networkRecipeLinks = [
    {
        label: "Graph Recipe",
        href: "/guides/structures-cookbook/#paths-components-and-network-cost",
    },
];

/**
 * Metadata for interfaces, type aliases, and standalone functions.
 * @type {Record<string, { category: string; accent: "sky" | "emerald" | "violet" | "amber"; subpath: string; links: Array<{ label: string; href: string }> }>}
 */
export const SYMBOL_META = {
    "api/interfaces/graphedge": {
        category: "Graph Interface",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: [{ label: "Graph API", href: "/api/classes/graph/" }],
    },
    "api/interfaces/graphoptions": {
        category: "Graph Interface",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: [{ label: "Graph API", href: "/api/classes/graph/" }],
    },
    "api/interfaces/shortestpathentry": {
        category: "Graph Interface",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: [{ label: "dijkstra()", href: "/api/functions/dijkstra/" }],
    },
    "api/type-aliases/comparable": {
        category: "Ordering Type",
        accent: "sky",
        subpath: "stellar-ds/compare",
        links: [
            {
                label: "Design Contract",
                href: "/guides/design-contract/#comparators",
            },
        ],
    },
    "api/type-aliases/comparator": {
        category: "Ordering Type",
        accent: "sky",
        subpath: "stellar-ds/compare",
        links: [
            {
                label: "Design Contract",
                href: "/guides/design-contract/#comparators",
            },
        ],
    },
    "api/type-aliases/segmentcombine": {
        category: "Range Aggregate Type",
        accent: "amber",
        subpath: "stellar-ds/segment-tree",
        links: [
            { label: "SegmentTree API", href: "/api/classes/segmenttree/" },
        ],
    },
    "api/functions/astar": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: networkRecipeLinks,
    },
    "api/functions/minimumspanningtree": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: networkRecipeLinks,
    },
    "api/functions/connectedcomponents": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: networkRecipeLinks,
    },
    "api/functions/stronglyconnectedcomponents": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: networkRecipeLinks,
    },
    "api/functions/hascycle": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: networkRecipeLinks,
    },
    "api/functions/bfs": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: [
            {
                label: "Graph Recipe",
                href: "/guides/structures-cookbook/#graphv-e",
            },
            { label: "Graph Example", href: "/examples/graph/" },
        ],
    },
    "api/functions/dfs": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: [
            {
                label: "Graph Recipe",
                href: "/guides/structures-cookbook/#graphv-e",
            },
            { label: "Graph Example", href: "/examples/graph/" },
        ],
    },
    "api/functions/topologicalsort": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: [
            {
                label: "Graph Recipe",
                href: "/guides/structures-cookbook/#graphv-e",
            },
            { label: "Graph Example", href: "/examples/graph/" },
        ],
    },
    "api/functions/dijkstra": {
        category: "Graph Algorithm",
        accent: "violet",
        subpath: "stellar-ds/graph",
        links: [
            {
                label: "Graph Recipe",
                href: "/guides/structures-cookbook/#graphv-e",
            },
            { label: "Graph Example", href: "/examples/graph/" },
        ],
    },
    "api/functions/defaultcompare": {
        category: "Ordering Helper",
        accent: "sky",
        subpath: "stellar-ds/compare",
        links: [
            {
                label: "Design Contract",
                href: "/guides/design-contract/#comparators",
            },
        ],
    },
    "api/functions/reversecompare": {
        category: "Ordering Helper",
        accent: "sky",
        subpath: "stellar-ds/compare",
        links: [
            {
                label: "Design Contract",
                href: "/guides/design-contract/#comparators",
            },
        ],
    },
};

/**
 * Lookup map from example slug (matching subpath suffix) to its primary class key.
 * @type {Record<string, string>}
 */
const EXAMPLE_SLUG_TO_CLASS = Object.fromEntries(
    Object.entries(CLASS_META)
        .filter(([key]) => key !== "listnode")
        .map(([key, meta]) => [meta.subpath.replace(/^stellar-ds\//, ""), key])
);

/**
 * @param {string} routeId
 * @returns {{ category: string; accent: "sky" | "emerald" | "violet" | "amber"; subpath: string; links: Array<{ label: string; href: string }> } | null}
 */
export function getExampleMeta(routeId) {
    const normalized = routeId.replace(/\/$/, "").toLowerCase();
    if (!normalized.startsWith("examples/")) return null;
    const slug = normalized.slice("examples/".length);
    const classKey = EXAMPLE_SLUG_TO_CLASS[slug];
    if (!classKey) return null;
    const cls = CLASS_META[classKey];
    if (!cls) return null;
    /** @type {Array<{ label: string; href: string }>} */
    const links = [
        { label: "API Reference", href: `/api/classes/${classKey}/` },
    ];
    if (cls.cookbookHref) {
        links.push({ label: "Cookbook Recipe", href: cls.cookbookHref });
    }
    return {
        category: cls.category,
        accent: cls.accent,
        subpath: cls.subpath,
        links,
    };
}

/**
 * @param {string} routeId
 * @returns {{ category: string; accent: "sky" | "emerald" | "violet" | "amber"; subpath: string; links: Array<{ label: string; href: string }> } | null}
 */
export function getApiMeta(routeId) {
    const normalized = routeId.replace(/\/$/, "").toLowerCase();
    if (normalized.startsWith("examples/")) {
        return getExampleMeta(normalized);
    }
    if (normalized.startsWith("api/classes/")) {
        const key = normalized.slice("api/classes/".length);
        const cls = CLASS_META[key];
        if (!cls) return null;
        /** @type {Array<{ label: string; href: string }>} */
        const links = [];
        if (cls.exampleHref) {
            links.push({ label: "Real-World Example", href: cls.exampleHref });
        }
        if (cls.cookbookHref) {
            links.push({ label: "Cookbook Recipe", href: cls.cookbookHref });
        }
        return {
            category: cls.category,
            accent: cls.accent,
            subpath: cls.subpath,
            links,
        };
    }
    return SYMBOL_META[normalized] ?? null;
}
