# `stellar-ds`

A zero-dependency, pure-ESM, TypeScript-native data structures library.

- **Zero runtime dependencies** (`"dependencies": {}`)
- **Pure ESM & tree-shakeable** (`"sideEffects": false` + one subpath export per structure)
- **Consistent API contract** across every structure (`size`, `isEmpty`, `clear()`, `[Symbol.iterator]()`, `toArray()`, fail-fast iteration, actionable errors)
- **Full API reference & guides:** [stellar-ds.hamadeh.dev](https://stellar-ds.hamadeh.dev)

## Install

```bash
bun add stellar-ds
# or
npm install stellar-ds
```

## Structures (`0.1.0`)

| Structure             | Subpath                   | Backing                     | Key Operations                                                                  |
| --------------------- | ------------------------- | --------------------------- | ------------------------------------------------------------------------------- |
| `Stack<T>`            | `stellar-ds/stack`        | Native array                | O(1) amortized `push`, O(1) `pop` / `peek`                                      |
| `Deque<T>`            | `stellar-ds/deque`        | Power-of-2 ring buffer      | O(1) amortized `pushFront` / `pushBack` / `popFront` / `popBack`, O(1) `at`     |
| `Queue<T>`            | `stellar-ds/queue`        | Wraps `Deque<T>`            | O(1) amortized `enqueue` / `dequeue`, O(1) `peek`                               |
| `DoublyLinkedList<T>` | `stellar-ds/linked-list`  | Owner-tracked `ListNode<T>` | O(1) `insertBefore` / `insertAfter` / `remove` / `moveToFront` / `moveToBack`   |
| `BinaryHeap<T>`       | `stellar-ds/heap`         | Binary heap array           | O(n) Floyd heapify, O(log n) `push` / `pop` / `replace`, O(n log n) `drain`     |
| `LRUCache<K, V>`      | `stellar-ds/lru-cache`    | Native `Map<K, V>`          | O(1) `get` / `set` / `peek` / `delete` / `evict` with bounded capacity          |
| `DisjointSet<T>`      | `stellar-ds/disjoint-set` | Union-Find arrays + `Map`   | O(α(n)) `union` / `find` / `connected` / `componentSize`, O(1) `componentCount` |
| `RingBuffer<T>`       | `stellar-ds/ring-buffer`  | Fixed circular array        | O(1) overwriting `push`, `popFront` / `popBack` / `at` with zero resizing       |
| `BitSet`              | `stellar-ds/bit-set`      | `Uint32Array` words         | O(1) `has` / `set` / `unset` / `toggle`, word-level `union` / `intersection`    |

## Quick Example

```ts
import { BinaryHeap } from "stellar-ds/heap";
import { Queue } from "stellar-ds/queue";

const queue = Queue.from(["a", "b", "c"]);
queue.enqueue("d");
console.log(queue.dequeue()); // "a"

const heap = BinaryHeap.min([5, 1, 4, 2, 3]);
console.log([...heap.drain()]); // [1, 2, 3, 4, 5]
```

## When to Use Something Else

`stellar-ds` focuses on clean, strongly typed, tree-shakeable core structures in pure ESM. Consider established alternatives when they fit your workload better:

- [`mnemonist`](https://github.com/Yomguithinderella/mnemonist) — broader catalog of specialized structures and CommonJS support.
- [`heap-js`](https://github.com/ignlg/heap-js) — standalone heap package with CommonJS support.
- [`lru-cache`](https://github.com/isaacs/node-lru-cache) — production HTTP/application caching with TTL and stale-while-revalidate.
- [`graphology`](https://graphology.github.io/) — full graph analytics and visualization ecosystem.

## Development

```bash
bun install
bun run check
bun run bench
```

## License

[MIT](./LICENSE)
