import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightTypeDoc, { typeDocSidebarGroup } from "starlight-typedoc";

export default defineConfig({
    site: "https://stellar-ds.hamadeh.dev",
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
                Hero: "./src/components/Hero.astro",
                MarkdownContent: "./src/components/MarkdownContent.astro",
                PageTitle: "./src/components/PageTitle.astro",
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
                    ],
                },
                typeDocSidebarGroup,
            ],
        }),
    ],
});
