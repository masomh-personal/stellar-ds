import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightTypeDoc, { typeDocSidebarGroup } from "starlight-typedoc";

/**
 * Starlight plugin that keeps the generated TypeDoc API subgroups
 * (Classes, Interfaces, Type Aliases, Functions) expanded by default so
 * navigating between API categories never collapses sibling branches or
 * jumps the left sidebar scroll position.
 */
function expandSidebarGroups(items) {
    if (!Array.isArray(items)) return items;
    return items.map((item) => {
        if (!item || typeof item !== "object" || !("items" in item)) {
            return item;
        }
        return {
            ...item,
            collapsed: false,
            items: expandSidebarGroups(item.items).map((child) =>
                child &&
                typeof child === "object" &&
                "autogenerate" in child &&
                child.autogenerate
                    ? {
                          ...child,
                          autogenerate: {
                              ...child.autogenerate,
                              collapsed: false,
                          },
                      }
                    : child
            ),
        };
    });
}

function expandApiSidebarPlugin() {
    return {
        name: "stellar-expand-api-sidebar",
        hooks: {
            "config:setup"({ config, updateConfig }) {
                if (!config.sidebar) return;
                updateConfig({
                    sidebar: expandSidebarGroups(config.sidebar),
                });
            },
        },
    };
}

export default defineConfig({
    site: "https://stellar-ds.hamadeh.dev",
    redirects: { "/api": "/api/readme/" },
    prefetch: {
        prefetchAll: true,
        defaultStrategy: "hover",
    },
    integrations: [
        starlight({
            title: "stellar-ds",
            description:
                "Zero-dependency, pure-ESM, TypeScript-native data structures.",
            pagination: false,
            favicon: "/favicon.svg",
            head: [
                {
                    tag: "link",
                    attrs: {
                        rel: "icon",
                        type: "image/svg+xml",
                        href: "/favicon.svg?v=4",
                    },
                },
            ],
            customCss: ["./src/styles/custom.css"],
            components: {
                Footer: "./src/components/Footer.astro",
                Head: "./src/components/Head.astro",
                Hero: "./src/components/Hero.astro",
                MarkdownContent: "./src/components/MarkdownContent.astro",
                PageTitle: "./src/components/PageTitle.astro",
                Search: "./src/components/Search.astro",
                SiteTitle: "./src/components/SiteTitle.astro",
                TableOfContents: "./src/components/TableOfContents.astro",
            },
            social: [
                {
                    icon: "github",
                    label: "GitHub",
                    href: "https://github.com/masomh-personal/stellar-ds",
                },
            ],
            plugins: [
                starlightTypeDoc({
                    entryPoints: ["../src/index.ts"],
                    tsconfig: "./tsconfig.typedoc.json",
                    output: "api",
                    sidebar: {
                        label: "API Reference",
                        collapsed: false,
                    },
                    typeDoc: {
                        excludeInternal: true,
                        excludePrivate: true,
                        readme: "none",
                        parametersFormat: "table",
                        propertyMembersFormat: "table",
                        interfacePropertiesFormat: "table",
                        typeDeclarationFormat: "table",
                    },
                }),
                expandApiSidebarPlugin(),
            ],
            sidebar: [
                {
                    label: "Guides",
                    items: [
                        {
                            label: "Getting Started",
                            slug: "guides/getting-started",
                        },
                        {
                            label: "Why stellar-ds",
                            slug: "guides/comparisons",
                        },
                        {
                            label: "Choosing a Structure",
                            slug: "guides/choosing-a-structure",
                        },
                        {
                            label: "Structures Cookbook",
                            slug: "guides/structures-cookbook",
                        },
                        {
                            label: "Design Contract",
                            slug: "guides/design-contract",
                        },
                        {
                            label: "Engineering & Testing",
                            slug: "guides/engineering-and-testing",
                        },
                        {
                            label: "Benchmarks",
                            slug: "guides/benchmarks",
                        },
                        {
                            label: "Full Benchmark Data",
                            slug: "guides/comparison-data",
                        },
                    ],
                },
                {
                    label: "Examples",
                    items: [
                        {
                            label: "Linear & Bounded",
                            items: [
                                { label: "Stack", slug: "examples/stack" },
                                { label: "Queue", slug: "examples/queue" },
                                { label: "Deque", slug: "examples/deque" },
                                {
                                    label: "RingBuffer",
                                    slug: "examples/ring-buffer",
                                },
                                {
                                    label: "DoublyLinkedList",
                                    slug: "examples/linked-list",
                                },
                                {
                                    label: "SinglyLinkedList",
                                    slug: "examples/singly-linked-list",
                                },
                            ],
                        },
                        {
                            label: "Bounded Caches",
                            items: [
                                {
                                    label: "LRUCache",
                                    slug: "examples/lru-cache",
                                },
                                {
                                    label: "ExpiringLRUCache",
                                    slug: "examples/expiring-lru-cache",
                                },
                                {
                                    label: "LFUCache",
                                    slug: "examples/lfu-cache",
                                },
                            ],
                        },
                        {
                            label: "Heaps, Trees, Tries & Graphs",
                            items: [
                                {
                                    label: "BinaryHeap",
                                    slug: "examples/heap",
                                },
                                {
                                    label: "PriorityQueue",
                                    slug: "examples/priority-queue",
                                },
                                {
                                    label: "IndexedBinaryHeap",
                                    slug: "examples/indexed-heap",
                                },
                                {
                                    label: "RankedMap",
                                    slug: "examples/ranked-map",
                                },
                                {
                                    label: "SpatialIndex",
                                    slug: "examples/spatial-index",
                                },
                                {
                                    label: "TreeMap",
                                    slug: "examples/tree-map",
                                },
                                {
                                    label: "TreeSet",
                                    slug: "examples/tree-set",
                                },
                                {
                                    label: "TrieMap",
                                    slug: "examples/trie",
                                },
                                { label: "TrieSet", slug: "examples/trie-set" },
                                {
                                    label: "Graph",
                                    slug: "examples/graph",
                                },
                            ],
                        },
                        {
                            label: "Indexes & Counting",
                            items: [
                                { label: "BiMap", slug: "examples/bi-map" },
                                {
                                    label: "MultiMap",
                                    slug: "examples/multi-map",
                                },
                                {
                                    label: "MultiSet",
                                    slug: "examples/multi-set",
                                },
                                {
                                    label: "OrderedMultiMap",
                                    slug: "examples/ordered-multi-map",
                                },
                                {
                                    label: "IntervalTree",
                                    slug: "examples/interval-tree",
                                },
                                {
                                    label: "IntervalMultiMap",
                                    slug: "examples/interval-multi-map",
                                },
                                {
                                    label: "TupleMap",
                                    slug: "examples/tuple-map",
                                },
                                {
                                    label: "SortedArray",
                                    slug: "examples/sorted-array",
                                },
                                {
                                    label: "SkipList",
                                    slug: "examples/skip-list",
                                },
                                {
                                    label: "RadixTree",
                                    slug: "examples/radix-tree",
                                },
                                {
                                    label: "CountMinSketch",
                                    slug: "examples/count-min-sketch",
                                },
                            ],
                        },
                        {
                            label: "Sets, Connectivity & Range",
                            items: [
                                {
                                    label: "DisjointSet",
                                    slug: "examples/disjoint-set",
                                },
                                {
                                    label: "BitSet",
                                    slug: "examples/bit-set",
                                },
                                {
                                    label: "BloomFilter",
                                    slug: "examples/bloom-filter",
                                },
                                {
                                    label: "FenwickTree",
                                    slug: "examples/fenwick-tree",
                                },
                                {
                                    label: "SegmentTree",
                                    slug: "examples/segment-tree",
                                },
                            ],
                        },
                    ],
                },
                typeDocSidebarGroup,
            ],
        }),
    ],
});
