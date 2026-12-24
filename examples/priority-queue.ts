import { PriorityQueue } from "stellar-ds/priority-queue";

const tickets = PriorityQueue.from(
    [
        { id: "a", severity: 2 },
        { id: "b", severity: 1 },
        { id: "c", severity: 2 },
        { id: "d", severity: 1 },
    ],
    (a, b) => a.severity - b.severity
);
console.log(
    tickets
        .toArray()
        .map((ticket) => ticket.id)
        .join(", ")
);
