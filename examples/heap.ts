import type { Comparator } from "stellar-ds/compare";
import { BinaryHeap } from "stellar-ds/heap";

interface IncidentAlert {
    readonly id: string;
    readonly severity: 1 | 2 | 3; // 1 = highest urgency
    readonly slaDueSec: number;
    readonly seq: number;
    readonly summary: string;
}

const compareAlert: Comparator<IncidentAlert> = (a, b) => {
    if (a.severity !== b.severity) return a.severity - b.severity;
    if (a.slaDueSec !== b.slaDueSec) return a.slaDueSec - b.slaDueSec;
    return a.seq - b.seq;
};

// Build the initial queue in O(n) via Floyd's bottom-up heapify.
const dispatcher = BinaryHeap.from<IncidentAlert>(
    [
        {
            id: "inc-201",
            severity: 2,
            slaDueSec: 900,
            seq: 1,
            summary: "Elevated checkout latency",
        },
        {
            id: "inc-202",
            severity: 3,
            slaDueSec: 3600,
            seq: 2,
            summary: "Nightly export retry",
        },
        {
            id: "inc-203",
            severity: 1,
            slaDueSec: 300,
            seq: 3,
            summary: "Primary database failover",
        },
    ],
    compareAlert
);

// A second SEV1 alert arrives with an even tighter SLA deadline.
dispatcher.push({
    id: "inc-204",
    severity: 1,
    slaDueSec: 180,
    seq: 4,
    summary: "Auth token signer unreachable",
});

console.log(`Next alert to page: ${dispatcher.peek()?.id}`);
console.log("Dispatch order:");
for (const alert of dispatcher.drain()) {
    console.log(
        `  SEV${alert.severity} (SLA ${alert.slaDueSec}s) ${alert.id}: ${alert.summary}`
    );
}
console.log(`Remaining after drain: ${dispatcher.size}`);
