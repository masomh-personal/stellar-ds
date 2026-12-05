import { splitBigO } from "../utils/bigo.mjs";

const SKIP_TAGS = new Set([
    "pre",
    "code",
    "script",
    "style",
    "svg",
    "kbd",
    "samp",
]);

/**
 * Rehype plugin that wraps inline Big-O expressions in prose with
 * `<span class="stellar-bigo stellar-bigo--<tier>">...</span>`.
 */
export default function rehypeBigO() {
    /** @param {any} node */
    function walk(node) {
        if (!node || !Array.isArray(node.children)) return;

        if (node.type === "element") {
            if (SKIP_TAGS.has(node.tagName)) return;
            const classes = node.properties?.className;
            if (
                Array.isArray(classes) &&
                (classes.includes("stellar-bigo") ||
                    classes.includes("stellar-cx-badge"))
            ) {
                return;
            }
        }

        const nextChildren = [];
        let changed = false;

        for (const child of node.children) {
            if (child.type === "text" && typeof child.value === "string") {
                const tokens = splitBigO(child.value);
                if (tokens.length === 1 && !tokens[0].tier) {
                    nextChildren.push(child);
                } else {
                    changed = true;
                    for (const token of tokens) {
                        if (token.tier) {
                            nextChildren.push({
                                type: "element",
                                tagName: "span",
                                properties: {
                                    className: [
                                        "stellar-bigo",
                                        `stellar-bigo--${token.tier}`,
                                    ],
                                },
                                children: [{ type: "text", value: token.value }],
                            });
                        } else {
                            nextChildren.push({
                                type: "text",
                                value: token.value,
                            });
                        }
                    }
                }
            } else {
                walk(child);
                nextChildren.push(child);
            }
        }

        if (changed) {
            node.children = nextChildren;
        }
    }

    return (tree) => {
        walk(tree);
    };
}
