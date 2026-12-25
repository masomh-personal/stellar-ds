import { TreeSet } from "stellar-ds/tree-set";

// Expiration timestamps in seconds from epoch start of day.
const schedule = TreeSet.from([1200, 3600, 1800, 7200, 3600, 5400]);

// Schedule a new renewal and remove a decommissioned certificate.
schedule.add(2400);
schedule.delete(7200);

const nowSec = 1500;
const lookaheadEndSec = 3600;

const nextDue = schedule.ceil(nowSec);
const overdue = [...schedule.range(0, nowSec - 1)];
const dueInWindow = [...schedule.range(nowSec, lookaheadEndSec)];

console.log(`Unique scheduled timestamps: ${schedule.size}`);
console.log(`Overdue (< 1500s): [${overdue.join(", ")}]`);
console.log(`Next due (>= 1500s): ${nextDue}`);
console.log(`Due in [1500s..3600s]: [${dueInWindow.join(", ")}]`);
console.log(`Sorted schedule: [${schedule.toArray().join(", ")}]`);

// Strict neighbors skip the timestamp itself.
console.log(`Before 2400s: ${schedule.lower(2400)}`);
console.log(`After 2400s: ${schedule.higher(2400)}`);

// Remove and return the entry at either end.
console.log(`Renewing now: ${schedule.popMin()}`);
console.log(`Dropped from the far end: ${schedule.popMax()}`);
console.log(`Remaining: [${schedule.toArray().join(", ")}]`);
