import { performance } from "node:perf_hooks";

const ITERATIONS = 1_000_000;
const RUNS = 5;

class HashPrivateCounter {
    #buffer = new Array(16);
    #head = 0;
    #size = 0;

    push(value) {
        const mask = this.#buffer.length - 1;
        this.#buffer[(this.#head + this.#size) & mask] = value;
        this.#size++;
    }

    pop() {
        const mask = this.#buffer.length - 1;
        const value = this.#buffer[this.#head];
        this.#buffer[this.#head] = undefined;
        this.#head = (this.#head + 1) & mask;
        this.#size--;
        return value;
    }
}

class PlainFieldCounter {
    _buffer = new Array(16);
    _head = 0;
    _size = 0;

    push(value) {
        const mask = this._buffer.length - 1;
        this._buffer[(this._head + this._size) & mask] = value;
        this._size++;
    }

    pop() {
        const mask = this._buffer.length - 1;
        const value = this._buffer[this._head];
        this._buffer[this._head] = undefined;
        this._head = (this._head + 1) & mask;
        this._size--;
        return value;
    }
}

function measure(name, create) {
    const run = () => {
        const instance = create();
        let sum = 0;
        for (let i = 0; i < ITERATIONS; i++) {
            instance.push(i);
            sum += instance.pop();
        }
        return sum;
    };

    run();
    let best = Number.POSITIVE_INFINITY;
    for (let i = 0; i < RUNS; i++) {
        const start = performance.now();
        run();
        const elapsed = performance.now() - start;
        if (elapsed < best) {
            best = elapsed;
        }
    }
    console.log(`  ${name.padEnd(28)} ${best.toFixed(2).padStart(8)} ms`);
}

console.log(
    `\nEncapsulation Benchmark: ${ITERATIONS.toLocaleString()} push+pop hot loop (best of ${RUNS})`
);
measure("#private fields (ES2022)", () => new HashPrivateCounter());
measure("plain fields (TS private)", () => new PlainFieldCounter());
