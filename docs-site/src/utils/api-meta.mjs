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
 * @param {string} routeId
 */
export function getClassMeta(routeId) {
    if (!routeId.startsWith("api/classes/")) return null;
    const key = routeId
        .slice("api/classes/".length)
        .replace(/\/$/, "")
        .toLowerCase();
    return CLASS_META[key] ?? null;
}
