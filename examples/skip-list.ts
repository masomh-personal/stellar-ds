import { SkipList } from "stellar-ds/skip-list";

const active = SkipList.from([9, 2, 5, 2], (a, b) => a - b);
console.log([...active.range(2, 8)].join(", "));
