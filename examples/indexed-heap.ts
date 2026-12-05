import { IndexedBinaryHeap } from "stellar-ds/indexed-heap";

// Lower numeric score = higher scheduling priority.
const scheduler = IndexedBinaryHeap.min<string, number>([
    ["pr-418-lint", 50],
    ["pr-419-e2e", 40],
    ["release-2.4-build", 20],
    ["nightly-bench", 80],
]);

// Hotfix PR is escalated ahead of the release build in O(log n).
scheduler.set("pr-419-e2e", 5);

// Superseded PR job is canceled cleanly in O(log n).
const canceled = scheduler.delete("pr-418-lint");

// A new security scan arrives with priority 10.
scheduler.set("sec-audit-91", 10);

const next = scheduler.peek();
console.log(`Canceled pr-418-lint: ${canceled}`);
console.log(`Current score for pr-419-e2e: ${scheduler.get("pr-419-e2e")}`);
console.log(`Next job: ${next ? `${next[0]} (priority ${next[1]})` : "none"}`);

console.log("Execution order:");
for (const [jobId, priority] of scheduler.drain()) {
    console.log(`  [${priority}] ${jobId}`);
}
