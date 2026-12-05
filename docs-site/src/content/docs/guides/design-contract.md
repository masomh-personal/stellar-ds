---
title: Design Contract
description: Shared conventions, comparators, error policy, and fail-fast iteration across every structure.
---

Every structure in `stellar-ds` follows one unified contract so switching between collections requires zero guesswork for you or your tools.

## Shared Surface

Every collection implements the same core interface:

- `size`: O(1) element count.
- `isEmpty`: O(1) boolean check for an empty collection.
- `clear()`: removes all elements and returns `this` for chaining.
- `[Symbol.iterator]()`: native `for...of` and spread support.
- `toArray()`: returns a fresh shallow copy in iteration order.

## Comparators

Ordered structures (`BinaryHeap<T>`, `IndexedBinaryHeap<K, V>`, `TreeMap<K, V>`, and `TreeSet<T>`) accept a `Comparator<T>` function returning a negative number, zero, or a positive number. Static factories like `min()`, `max()`, and `from()` provide built-in defaults using `defaultCompare`:

```ts title="compare.ts"
export function defaultCompare<T extends number | string>(a: T, b: T): number {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
}
```

Relational `<` and `>` comparisons work safely on both numbers and strings and avoid subtraction bugs such as `Infinity - Infinity === NaN`.

## Error Policy

Predictable error handling keeps call sites clean and makes invalid inputs fail loudly at the boundary:

- **Empty reads return `undefined`:** Empty calls to `pop()`, `peek()`, `dequeue()`, `popFront()`, `popBack()`, and out-of-bounds `at()` never throw.
- **Invalid argument types throw `TypeError`:** For example, passing a non-function comparator to `BinaryHeap` or a non-`ListNode` handle to `DoublyLinkedList`.
- **Invalid values or state throw `RangeError`:** For example, negative or non-integer capacities, or passing a detached or foreign `ListNode` to `DoublyLinkedList`.
- **`undefined` is a valid element:** All structures track occupancy explicitly instead of checking `value !== undefined`.

## Fail-Fast Iteration

Mutating a collection while iterating over it is a common source of silent bugs. Every structure increments a private `#version` counter on each structural change. Active iterators snapshot `#version` on creation and throw an `Error` on the next step if the collection changes mid-loop:

```ts title="fail-fast.ts"
import { Deque } from "stellar-ds/deque";

const deque = Deque.from([1, 2, 3]);
for (const value of deque) {
    deque.pushBack(4); // Next iteration step throws Error("Deque was modified during iteration")
}
```
