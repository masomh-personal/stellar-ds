import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
    cpSync,
    mkdirSync,
    existsSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

function parseArgs(argv) {
    let mode = "local";
    let source = null;
    let compilerArg = null;

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "--tarball" && i + 1 < argv.length) {
            mode = "tarball";
            source = resolve(argv[++i]);
        } else if (arg === "--published" && i + 1 < argv.length) {
            mode = "published";
            source = argv[++i];
        } else if (arg === "--compiler" && i + 1 < argv.length) {
            compilerArg = argv[++i];
        } else if (!arg.startsWith("-") && compilerArg === null) {
            compilerArg = arg;
        } else {
            throw new Error(`Unknown argument: ${arg}`);
        }
    }

    return {
        mode,
        source,
        compiler: resolve(compilerArg ?? "node_modules/typescript/bin/tsc"),
    };
}

const { mode, source, compiler } = parseArgs(process.argv.slice(2));
const dir = mkdtempSync(join(tmpdir(), "stellar-consumer-"));
const root = resolve(dir, "node_modules/stellar-ds");
const guides = "docs-site/src/content/docs/guides";
const list = (folder, ext) =>
    readdirSync(folder)
        .filter((name) => name.endsWith(ext))
        .map((name) => join(folder, name));

try {
    writeFileSync(
        join(dir, "package.json"),
        JSON.stringify(
            { name: "stellar-consumer-check", private: true, type: "module" },
            null,
            2
        )
    );

    if (mode === "local") {
        mkdirSync(root, { recursive: true });
        for (const part of ["package.json", "dist", "src"]) {
            cpSync(part, join(root, part), { recursive: true });
        }
    } else {
        const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
        execFileSync(
            npmBin,
            ["install", "--no-save", "--ignore-scripts", source],
            {
                cwd: dir,
                stdio: "inherit",
            }
        );
    }

    const installedPkg = JSON.parse(
        readFileSync(join(root, "package.json"), "utf8")
    );
    if (mode !== "local") {
        for (const file of ["README.md", "LICENSE"]) {
            const shipped = readFileSync(join(root, file), "utf8");
            assert(shipped.trim(), `Missing content in packaged ${file}`);
            if (mode === "tarball") {
                assert.equal(
                    shipped,
                    readFileSync(file, "utf8"),
                    `Stale ${file}`
                );
            }
        }
        assert.deepEqual(installedPkg.dependencies ?? {}, {});
    }
    const dist = join(root, "dist");
    for (const map of readdirSync(dist, { recursive: true })) {
        if (!map.endsWith(".map")) {
            continue;
        }
        const path = join(dist, map);
        for (const entry of JSON.parse(readFileSync(path, "utf8")).sources) {
            assert(
                existsSync(resolve(dirname(path), entry)),
                `${map} points at unshipped source ${entry}`
            );
        }
    }
    const imports = Object.keys(installedPkg.exports).map(
        (key, i) => `import * as mod${i} from "stellar-ds${key.slice(1)}";`
    );
    const entrypoints = join(dir, "imports.mts");
    writeFileSync(entrypoints, imports.join("\n"));
    execFileSync(process.execPath, [entrypoints], {
        cwd: dir,
        stdio: "inherit",
    });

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
        const input =
            path === "README.md" && mode !== "local" ? join(root, path) : path;
        const content = readFileSync(input, "utf8").replace(/^ *\* ?/gm, "");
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
        if (expectedThrow) {
            assert.throws(run, /Deque was modified during iteration/);
        } else {
            run();
        }
    }

    console.log(
        `Verified ${imports.length} package entrypoints and ${snippets.length} standalone snippets (mode=${mode}${source ? `, source=${source}` : ""}).`
    );
} finally {
    rmSync(dir, { recursive: true, force: true });
}
