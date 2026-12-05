import { Queue } from "stellar-ds/queue";

interface WebhookJob {
    readonly id: string;
    readonly endpoint: string;
    readonly event: string;
    readonly attempt: number;
}

const maxAttempts = 2;
const jobs = Queue.from<WebhookJob>([
    {
        id: "wh_101",
        endpoint: "https://billing.example.com/hook",
        event: "invoice.paid",
        attempt: 1,
    },
    {
        id: "wh_102",
        endpoint: "https://crm.example.com/hook",
        event: "customer.updated",
        attempt: 1,
    },
    {
        id: "wh_103",
        endpoint: "https://analytics.example.com/hook",
        event: "order.created",
        attempt: 1,
    },
]);

// Simulate a transient 503 on the first attempt of wh_102.
function deliver(job: WebhookJob): boolean {
    if (job.id === "wh_102" && job.attempt === 1) {
        return false;
    }
    return true;
}

function drainBatch(batchSize: number): string[] {
    const log: string[] = [];
    let processed = 0;

    while (processed < batchSize && !jobs.isEmpty) {
        const job = jobs.dequeue();
        if (!job) break;
        processed++;

        if (deliver(job)) {
            log.push(
                `delivered ${job.id} (${job.event}) on attempt ${job.attempt}`
            );
        } else if (job.attempt < maxAttempts) {
            jobs.enqueue({ ...job, attempt: job.attempt + 1 });
            log.push(`requeued ${job.id} for attempt ${job.attempt + 1}`);
        } else {
            log.push(`dead-lettered ${job.id} after ${job.attempt} attempts`);
        }
    }

    return log;
}

console.log(`Batch 1: ${drainBatch(2).join(" | ")}`);
console.log(`Next up: ${jobs.peek()?.id ?? "none"}`);
console.log(`Batch 2: ${drainBatch(2).join(" | ")}`);
console.log(`Remaining: ${jobs.size}`);
