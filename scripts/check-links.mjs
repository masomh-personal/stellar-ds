import { readFileSync } from "node:fs";
import { join } from "node:path";

const base = "https://stellar-ds.hamadeh.dev";
const pages = new Map();
const links = [];
const dist = "docs-site/dist";
for (const file of new Bun.Glob("**/*.html").scanSync({ cwd: dist })) {
    const route = "/" + file.replace(/index\.html$/, "");
    const ids = new Set();
    pages.set(route, ids);
    const html = readFileSync(join(dist, file), "utf8");
    new HTMLRewriter()
        .on("[id]", {
            element(el) {
                ids.add(el.getAttribute("id"));
            },
        })
        .on("a[href]", {
            element(el) {
                links.push([route, el.getAttribute("href")]);
            },
        })
        .transform(html);
}
if (!pages.has("/api/readme/") || !pages.has("/api/"))
    throw new Error("Missing API landing page or redirect");
for (const [, href] of readFileSync("README.md", "utf8").matchAll(
    /\]\((https:\/\/stellar-ds\.hamadeh\.dev[^)]*)\)/g
)) {
    links.push(["README.md", href]);
}
for (const [from, href] of links) {
    const { origin, pathname, hash } = new URL(href, new URL(from, base));
    if (origin !== base) continue;
    const ids = pages.get(pathname) ?? pages.get(pathname + "/");
    if (!ids || (hash && !ids.has(decodeURIComponent(hash.slice(1)))))
        throw new Error(`Broken link from ${from}: ${href}`);
}
console.log(
    `Checked local links and anchors across ${pages.size} HTML pages and README.`
);
