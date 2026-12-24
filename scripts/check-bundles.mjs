import { gzipSync } from "node:zlib";
import pkg from "../package.json" with { type: "json" };

// Include all runtime imports and all named exports, before consumer tree shaking.
for (const [subpath, entry] of Object.entries(pkg.exports)) {
    const { outputs } = await Bun.build({
        entrypoints: [entry.default],
        target: "browser",
        minify: true,
    });
    const budget =
        subpath === "." ? 15 * 1024 : subpath === "./graph" ? 4608 : 2304;
    const bytes = gzipSync(await outputs[0].arrayBuffer(), { level: 9 }).length;
    if (bytes > budget)
        throw new Error(
            `${subpath} browser bundle: ${bytes} gzip bytes exceeds ${budget}`
        );
    console.log(`${subpath} bundled: ${bytes} / ${budget} B gzip`);
}
