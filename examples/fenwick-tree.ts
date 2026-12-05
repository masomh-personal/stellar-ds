import { FenwickTree } from "stellar-ds/fenwick-tree";

// Hourly revenue in whole dollars across 8 business hours (09:00..16:00).
const revenue = FenwickTree.from([
    1200, 1850, 2400, 3100, 2750, 1900, 2200, 1600,
]);

// New orders arrive during 10:00 (index 1) and 13:00 (index 4).
revenue.add(1, 450);
revenue.add(4, 300);

// A billing correction replaces the 11:00 bucket (index 2) directly.
revenue.set(2, 2500);

const morningTotal = revenue.rangeSum(0, 2); // 09:00..11:59
const afternoonTotal = revenue.rangeSum(3, 7); // 12:00..16:59
const dayToDate = revenue.prefixSum(7);

console.log(`Bucket 11:00 value: ${revenue.at(2)}`);
console.log(`Morning total (09:00-11:59): $${morningTotal}`);
console.log(`Afternoon total (12:00-16:59): $${afternoonTotal}`);
console.log(`Full day total: $${dayToDate}`);
console.log(`All hourly buckets: [${revenue.toArray().join(", ")}]`);
