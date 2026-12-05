import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXAMPLES_TS_DIR = path.join(ROOT, "examples");
const EXAMPLES_MDX_DIR = path.join(
    ROOT,
    "docs-site",
    "src",
    "content",
    "docs",
    "examples"
);

const NON_STRUCTURE_EXPORTS = new Set([".", "./compare"]);
const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
const expectedSlugs = Object.keys(pkg.exports)
    .filter((key) => !NON_STRUCTURE_EXPORTS.has(key))
    .map((key) => key.replace(/^\.\//, ""))
    .sort();

/**
 * @param {string} label
 * @param {string[]} actual
 */
function assertMatchesExports(label, actual) {
    const missing = expectedSlugs.filter((slug) => !actual.includes(slug));
    const extra = actual.filter((slug) => !expectedSlugs.includes(slug));
    if (missing.length > 0 || extra.length > 0) {
        const details = [
            missing.length > 0 ? `missing: ${missing.join(", ")}` : null,
            extra.length > 0 ? `unexpected: ${extra.join(", ")}` : null,
        ]
            .filter(Boolean)
            .join("; ");
        throw new Error(
            `${label} do not match package.json structure exports (${details}).`
        );
    }
}

const tsSlugs = readdirSync(EXAMPLES_TS_DIR)
    .filter((name) => name.endsWith(".ts"))
    .map((name) => name.replace(/\.ts$/, ""))
    .sort();

const mdxSlugs = readdirSync(EXAMPLES_MDX_DIR)
    .filter((name) => name.endsWith(".mdx"))
    .map((name) => name.replace(/\.mdx$/, ""))
    .sort();

assertMatchesExports("examples/*.ts files", tsSlugs);
assertMatchesExports("docs-site examples/*.mdx pages", mdxSlugs);

const OUTPUT_BLOCK_RE = /```text\s+title="Output"\n([\s\S]*?)```/;
const mismatches = [];

for (const slug of expectedSlugs) {
    const tsPath = path.join(EXAMPLES_TS_DIR, `${slug}.ts`);
    const mdxPath = path.join(EXAMPLES_MDX_DIR, `${slug}.mdx`);
    const mdxContent = readFileSync(mdxPath, "utf8");

    const expectedImport = `examples/${slug}.ts?raw`;
    if (!mdxContent.includes(expectedImport)) {
        throw new Error(
            `Expected ${mdxPath} to import "${expectedImport}" so docs stay in sync with examples/${slug}.ts.`
        );
    }

    const outMatch = OUTPUT_BLOCK_RE.exec(mdxContent);
    if (!outMatch?.[1]) {
        throw new Error(
            `Missing \`\`\`text title="Output" block in ${slug}.mdx.`
        );
    }
    const expectedOutput = outMatch[1].trimEnd();

    // Execute directly on Node (native TypeScript type stripping) against dist/*.js.
    const nodeOutput = execFileSync(process.execPath, [tsPath], {
        cwd: ROOT,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
    }).trimEnd();

    if (nodeOutput !== expectedOutput) {
        mismatches.push({
            slug,
            runtime: "node",
            expected: expectedOutput,
            actual: nodeOutput,
        });
    }
}

if (mismatches.length > 0) {
    for (const m of mismatches) {
        console.error(
            `\nOutput mismatch (${m.runtime}) in examples/${m.slug}.ts:`
        );
        console.error("--- expected ---");
        console.error(m.expected);
        console.error("--- actual ---");
        console.error(m.actual);
    }
    throw new Error(
        `${mismatches.length} example output mismatch(es) detected.`
    );
}

console.log(
    `Verified ${expectedSlugs.length} runnable examples (1:1 export coverage + Node execution + docs output match).`
);
