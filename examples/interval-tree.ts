import { IntervalTree } from "stellar-ds/interval-tree";

const shifts = new IntervalTree<string>().set(8, 12, "Sam").set(12, 16, "Jo");
console.log([...shifts.atPoint(12)].map(([, , name]) => name).join(", "));
