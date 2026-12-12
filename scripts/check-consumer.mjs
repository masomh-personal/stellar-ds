import { execFileSync } from "node:child_process";
import {
    cpSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, basename } from "node:path";
import assert from "node:assert/strict";

const dir = mkdtempSync(join(tmpdir(), "stellar-consumer-"));
const root = resolve(dir, "node_modules/stellar-ds");
const guides = "docs-site/src/content/docs/guides";
const compiler = resolve(process.argv[2] ?? "node_modules/typescript/bin/tsc");
const list = (folder, ext) =>
    readdirSync(folder)
        .filter((name) => name.endsWith(ext))
        .map((name) => join(folder, name));
try {
    mkdirSync(root, { recursive: true });
    for (const part of ["package.json", "dist"])
        cpSync(part, join(root, part), { recursive: true });
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    const imports = Object.keys(pkg.exports).map(
        (key, i) => `import * as mod${i} from "stellar-ds${key.slice(1)}";`
    );
    writeFileSync(join(dir, "imports.mts"), imports.join("\n"));
    for (const path of list("examples", ".ts")) {
        cpSync(path, join(dir, `${basename(path)}.mts`));
    }
    const snippets = [];
    for (const path of [
        "README.md",
        "docs-site/src/content/docs/index.mdx",
        ...list(guides, ".mdx"),
        ...list("src", ".ts"),
    ]) {
        const content = readFileSync(path, "utf8").replace(/^ *\* ?/gm, "");
        for (const [, title, body] of content.matchAll(
            /```ts([^\n]*)\n([\s\S]*?)```/g
        )) {
            const file = join(dir, `${basename(path)}-${snippets.length}.mts`);
            writeFileSync(file, body);
            snippets.push({
                file,
                expectedThrow: title.includes("fail-fast.ts"),
            });
        }
    }
    // No repository path aliases, Bun globals, or skipLibCheck in the consumer.
    const options = {
        strict: true,
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: true,
        verbatimModuleSyntax: true,
        target: "ES2022",
        types: [],
        noEmit: true,
    };
    for (const [module, moduleResolution] of [
        ["NodeNext", "NodeNext"],
        ["ESNext", "Bundler"],
    ]) {
        writeFileSync(
            join(dir, "tsconfig.json"),
            JSON.stringify({
                compilerOptions: { ...options, module, moduleResolution },
                include: ["*.mts"],
            })
        );
        execFileSync(process.execPath, [compiler, "-p", dir], {
            cwd: dir,
            stdio: "inherit",
        });
    }
    for (const { file, expectedThrow } of snippets) {
        const run = () =>
            execFileSync(process.execPath, [file], {
                cwd: dir,
                stdio: "pipe",
                timeout: 10000,
            });
        if (expectedThrow)
            assert.throws(run, /Deque was modified during iteration/);
        else run();
    }
    console.log(
        `Verified ${imports.length} package entrypoints and ${snippets.length} standalone snippets.`
    );
} finally {
    rmSync(dir, { recursive: true, force: true });
}
