import { TreeMap } from "stellar-ds/tree-map";

interface PriceLevel {
    readonly totalShares: number;
    readonly orderCount: number;
}

// Price keys are integer cents to avoid floating-point drift.
const bids = TreeMap.from<PriceLevel>([
    [9980, { totalShares: 400, orderCount: 3 }],
    [9990, { totalShares: 250, orderCount: 2 }],
    [10000, { totalShares: 600, orderCount: 5 }],
    [10015, { totalShares: 150, orderCount: 1 }],
    [10025, { totalShares: 320, orderCount: 4 }],
]);

// Add a new bid at $100.05 and cancel the $99.90 level.
bids.set(10005, { totalShares: 200, orderCount: 2 });
bids.delete(9990);

const bestBid = bids.max();
const nearestAtOrBelow = bids.floor(10010);
const nearestAtOrAbove = bids.ceil(10010);

let bandShares = 0;
const bandPrices: number[] = [];
for (const [price, level] of bids.range(10000, 10020)) {
    bandPrices.push(price);
    bandShares += level.totalShares;
}

console.log(
    `Best bid: ${bestBid ? `$${(bestBid[0] / 100).toFixed(2)} (${bestBid[1].totalShares} sh)` : "none"}`
);
console.log(`Floor(10010): ${nearestAtOrBelow?.[0]}`);
console.log(`Ceil(10010): ${nearestAtOrAbove?.[0]}`);
console.log(
    `Liquidity in [10000..10020]: ${bandShares} shares across [${bandPrices.join(", ")}]`
);

// Strict neighbors, and taking the best level off the book.
console.log(`Below 10005: ${bids.lower(10005)?.[0]}`);
console.log(`Above 10005: ${bids.higher(10005)?.[0]}`);
console.log(`Filled: ${bids.popMax()?.[0]}, next best: ${bids.max()?.[0]}`);
