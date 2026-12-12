import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const base = "https://stellar-ds.hamadeh.dev";
const pages = new Map();
const links = [];
const dist = "docs-site/dist";
const titles = new Set();
const descriptions = new Set();
const indexed = new Set();
const read = (file) => readFileSync(join(dist, file), "utf8");
function unique(values, value, field, route) {
    assert(value?.trim(), `Missing ${field} on ${route}`);
    assert(!values.has(value), `Duplicate ${field} on ${route}: ${value}`);
    values.add(value);
}
for (const file of new Bun.Glob("**/*.html").scanSync({ cwd: dist })) {
    const route = "/" + file.replace(/index\.html$/, "");
    const ids = new Set();
    pages.set(route, ids);
    const html = read(file);
    const metadata = new Map();
    let title = "";
    let headings = 0;
    new HTMLRewriter()
        .on("title", {
            text(chunk) {
                title += chunk.text;
            },
        })
        .on("h1", {
            element() {
                headings++;
            },
        })
        .on('link[rel="canonical"]', {
            element(el) {
                metadata.set("canonical", el.getAttribute("href"));
            },
        })
        .on("meta[content]", {
            element(el) {
                const key =
                    el.getAttribute("name") ?? el.getAttribute("property");
                if (key) metadata.set(key, el.getAttribute("content"));
            },
        })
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
    if (route === "/api/" || route === "/404.html") {
        assert.match(metadata.get("robots") ?? "", /noindex/, route);
        if (route === "/api/")
            assert.equal(metadata.get("canonical"), `${base}/api/readme/`);
        continue;
    }
    assert.equal(headings, 1, `Expected one H1 on ${route}`);
    assert.doesNotMatch(metadata.get("robots") ?? "", /noindex/i, route);
    unique(titles, title, "title", route);
    unique(descriptions, metadata.get("description"), "description", route);
    assert.equal(metadata.get("canonical"), base + route, route);
    assert.equal(metadata.get("og:url"), base + route, route);
    assert(metadata.get("og:title")?.trim(), `Missing og:title on ${route}`);
    assert.equal(
        metadata.get("og:description"),
        metadata.get("description"),
        route
    );
    assert.equal(metadata.get("og:image"), `${base}/social.png`, route);
    indexed.add(base + route);
}
assert(
    pages.has("/404.html") && !pages.has("/404/"),
    "Expected a single static 404 page"
);
assert(
    readFileSync(join(dist, "social.png")).length > 0,
    "Missing social preview"
);
const robots = read("robots.txt");
assert(robots.includes(`Sitemap: ${base}/sitemap-index.xml`));
assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/im);
const locations = (file) =>
    Array.from(
        read(file).matchAll(/<loc>([^<]+)<\/loc>/g),
        (match) => match[1]
    );
const sitemap = locations("sitemap-index.xml").flatMap((url) => {
    assert(url.startsWith(`${base}/sitemap-`), url);
    return locations(url.slice(base.length + 1));
});
assert.deepEqual(
    new Set(sitemap),
    indexed,
    "Sitemap must list exactly the indexable pages"
);
console.log(
    `Verified metadata and sitemap coverage for ${indexed.size} indexable pages.`
);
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
