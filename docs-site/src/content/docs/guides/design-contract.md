---
title: Design Contract
description: Shared conventions, comparators, error policy, and fail-fast iteration across every structure.
---

Every structure in `stellar-ds` follows one unified contract so switching between collections requires zero guesswork.

## Shared Surface

Every collection implements:

- `size` — O(1) element count
- `isEmpty` — O(1) boolean check
- `clear(): this` — removes all elements and returns `this`
- `[Symbol.iterator]()` — native `for...of` and spread support
- `toArray()` — fresh shallow copy matching iteration order

## Comparators

Ordered structures (`BinaryHeap<T>`, `IndexedBinaryHeap<K, V>`, `TreeMap<K, V>`, and `TreeSet<T>`) accept a `Comparator<T>` (`(a, b) => number`), while static factories (`min()`, `max()`, `from()`) provide convenient defaults using `defaultCompare`:

```ts
export function defaultCompare<T extends number | string>(a: T, b: T): number {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
}
```

Relational `<` / `>` comparisons work on both numbers and strings and avoid `a - b` bugs like `Infinity - Infinity === NaN`.

## Error Policy

- **Empty reads return `undefined`:** `pop()`, `peek()`, `dequeue()`, `popFront()`, `popBack()`, and out-of-bounds `at()` never throw.
- **Invalid argument types throw `TypeError`:** e.g., passing a non-function comparator to `BinaryHeap` or a non-`ListNode` to `DoublyLinkedList`.
- **Invalid values or state throw `RangeError`:** e.g., negative/non-integer `initialCapacity` or passing a detached/foreign `ListNode` to `DoublyLinkedList`.
- **`undefined` is a valid element:** All structures track occupancy explicitly rather than using `value !== undefined` as a sentinel.

## Fail-Fast Iteration

Every structure increments a private `#version` counter on each structural mutation. Active iterators snapshot `#version` on creation and throw an `Error` on the next step if the collection is mutated mid-loop:

```ts
import { Deque } from "stellar-ds/deque";

const deque = Deque.from([1, 2, 3]);
for (const value of deque) {
    deque.pushBack(4); // Next iteration step throws Error("Deque was modified during iteration")
}
```
