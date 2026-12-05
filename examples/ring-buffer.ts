import { RingBuffer } from "stellar-ds/ring-buffer";

interface DiagnosticEvent {
    readonly seq: number;
    readonly level: "info" | "warn" | "error";
    readonly message: string;
}

class FlightRecorder {
    readonly #buffer: RingBuffer<DiagnosticEvent>;
    #seq = 0;

    constructor(capacity: number) {
        this.#buffer = new RingBuffer<DiagnosticEvent>(capacity);
    }

    record(level: DiagnosticEvent["level"], message: string): void {
        this.#seq++;
        this.#buffer.push({ seq: this.#seq, level, message });
    }

    latest(): DiagnosticEvent | undefined {
        return this.#buffer.peekBack();
    }

    oldest(): DiagnosticEvent | undefined {
        return this.#buffer.peekFront();
    }

    dump(): string[] {
        return this.#buffer
            .toArray()
            .map((e) => `#${e.seq} [${e.level.toUpperCase()}] ${e.message}`);
    }

    get isFull(): boolean {
        return this.#buffer.isFull;
    }
}

const recorder = new FlightRecorder(4);
recorder.record("info", "worker started");
recorder.record("info", "connected to postgres pool");
recorder.record("info", "fetched batch 42");
recorder.record("warn", "upstream timeout (retry 1)");
recorder.record("warn", "upstream timeout (retry 2)");
recorder.record("error", "circuit breaker opened");

console.log(`Buffer full: ${recorder.isFull}`);
console.log(
    `Retained span: ${recorder.oldest()?.seq}..${recorder.latest()?.seq}`
);
console.log("Crash dump:");
for (const line of recorder.dump()) {
    console.log(`  ${line}`);
}
