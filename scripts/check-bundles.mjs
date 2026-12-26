import { gzipSync } from "node:zlib";
import pkg from "../package.json" with { type: "json" };

// Entries that need more than the 2304-byte default.
const budgets = {
    ".": 21 * 1024,
    "./graph": 5120,
    "./spatial-index": 2560,
};

// Include all runtime imports and all named exports, before consumer tree shaking.
for (const [subpath, entry] of Object.entries(pkg.exports)) {
    const { outputs } = await Bun.build({
        entrypoints: [entry.default],
        target: "browser",
        minify: true,
    });
    const budget = budgets[subpath] ?? 2304;
    const bytes = gzipSync(await outputs[0].arrayBuffer(), { level: 9 }).length;
    if (bytes > budget)
        throw new Error(
            `${subpath} browser bundle: ${bytes} gzip bytes exceeds ${budget}`
        );
    console.log(`${subpath} bundled: ${bytes} / ${budget} B gzip`);
}
