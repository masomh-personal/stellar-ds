import { performance } from "node:perf_hooks";
import { Deque } from "../dist/deque.js";
import { DoublyLinkedList } from "../dist/linked-list.js";
import { Queue } from "../dist/queue.js";

const N = 50_000;
const RUNS = 5;

function measure(name, fn) {
    // Warmup
    fn();
    let best = Number.POSITIVE_INFINITY;
    for (let i = 0; i < RUNS; i++) {
        const start = performance.now();
        fn();
        const elapsed = performance.now() - start;
        if (elapsed < best) {
            best = elapsed;
        }
    }
    const opsPerSec = Math.round((N * 2) / (best / 1000));
    console.log(
        `  ${name.padEnd(28)} ${best.toFixed(2).padStart(8)} ms  (${opsPerSec.toLocaleString()} ops/s)`
    );
}

console.log(
    `\nFIFO Benchmark: ${N.toLocaleString()} enqueue + ${N.toLocaleString()} dequeue (best of ${RUNS})`
);

measure("Deque (ring buffer)", () => {
    const deque = new Deque();
    for (let i = 0; i < N; i++) {
        deque.pushBack(i);
    }
    while (!deque.isEmpty) {
        deque.popFront();
    }
});

measure("Queue (wraps Deque)", () => {
    const queue = new Queue();
    for (let i = 0; i < N; i++) {
        queue.enqueue(i);
    }
    while (!queue.isEmpty) {
        queue.dequeue();
    }
});

measure("DoublyLinkedList", () => {
    const list = new DoublyLinkedList();
    for (let i = 0; i < N; i++) {
        list.pushBack(i);
    }
    while (!list.isEmpty) {
        list.popFront();
    }
});

measure("Array.push + Array.shift", () => {
    const arr = [];
    for (let i = 0; i < N; i++) {
        arr.push(i);
    }
    while (arr.length > 0) {
        arr.shift();
    }
});
