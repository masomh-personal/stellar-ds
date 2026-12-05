import { BloomFilter } from "stellar-ds/bloom-filter";

// Size the filter for 10,000 expected URLs at a 1% target false-positive rate.
const seenGuard = BloomFilter.optimal(10_000, 0.01);
const exactStore = new Set<string>(); // stands in for a disk-backed URL table

let diskLookups = 0;

function shouldCrawl(url: string): boolean {
    // Guaranteed new: skip the expensive disk lookup entirely.
    if (!seenGuard.has(url)) {
        seenGuard.add(url);
        exactStore.add(url);
        return true;
    }

    // Possible duplicate: verify against the exact backing store.
    diskLookups++;
    if (exactStore.has(url)) {
        return false;
    }

    // False positive: record and allow crawl.
    exactStore.add(url);
    return true;
}

const candidates = [
    "https://docs.example.com/",
    "https://docs.example.com/getting-started",
    "https://docs.example.com/api/graph",
    "https://docs.example.com/", // duplicate
    "https://docs.example.com/benchmarks",
    "https://docs.example.com/api/graph", // duplicate
];

const crawled: string[] = [];
for (const url of candidates) {
    if (shouldCrawl(url)) {
        crawled.push(url);
    }
}

console.log(
    `Bit budget: ${seenGuard.bitCount} bits, ${seenGuard.hashCount} hashes`
);
console.log(`Crawled URLs: ${crawled.length} of ${candidates.length}`);
console.log(`Disk lookups needed: ${diskLookups}`);
console.log(
    `Estimated FP rate: ${seenGuard.estimatedFalsePositiveRate().toExponential(2)}`
);
