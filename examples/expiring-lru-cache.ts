import { ExpiringLRUCache } from "stellar-ds/expiring-lru-cache";

// Cache with expiry. An injected clock stands in for waiting.
let now = 0;
const prices = new ExpiringLRUCache<string, number>(100, {
    ttl: 60_000,
    now: () => now,
    onEvict: (sku, _cents, reason) => console.log(`dropped ${sku}: ${reason}`),
});

console.log(prices.getOrInsertComputed("sku-kb", () => 14900));
now = 60_000;
console.log(prices.get("sku-kb"));
