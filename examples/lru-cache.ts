import { LRUCache } from "stellar-ds/lru-cache";

interface CatalogResponse {
    readonly sku: string;
    readonly priceCents: number;
    readonly etag: string;
}

const PRICE_CENTS = new Map([
    ["sku-kb", 14900],
    ["sku-ms", 7900],
]);

class CatalogGateway {
    readonly #cache: LRUCache<string, CatalogResponse>;
    #hits = 0;
    #misses = 0;

    constructor(maxEntries: number) {
        this.#cache = new LRUCache<string, CatalogResponse>(maxEntries);
    }

    fetchProduct(sku: string): {
        source: "cache" | "origin";
        data: CatalogResponse;
    } {
        const cached = this.#cache.get(sku);
        if (cached) {
            this.#hits++;
            return { source: "cache", data: cached };
        }

        this.#misses++;
        // Simulated upstream origin lookup.
        const fresh: CatalogResponse = {
            sku,
            priceCents: PRICE_CENTS.get(sku) ?? 29900,
            etag: `v1-${sku}`,
        };
        this.#cache.set(sku, fresh);
        return { source: "origin", data: fresh };
    }

    stats(): { hits: number; misses: number; cachedOrder: string[] } {
        return {
            hits: this.#hits,
            misses: this.#misses,
            cachedOrder: [...this.#cache.keys()],
        };
    }
}

const gateway = new CatalogGateway(2);

for (const sku of ["sku-kb", "sku-ms", "sku-kb", "sku-mon", "sku-ms"]) {
    const res = gateway.fetchProduct(sku);
    console.log(
        `${sku} -> ${res.source} ($${(res.data.priceCents / 100).toFixed(2)})`
    );
}

const summary = gateway.stats();
console.log(
    `Stats: hits=${summary.hits}, misses=${summary.misses}, cached=[${summary.cachedOrder.join(", ")}]`
);
