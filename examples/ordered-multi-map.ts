import { OrderedMultiMap } from "stellar-ds/ordered-multi-map";

const jobs = new OrderedMultiMap<number, string>((a, b) => a - b);
jobs.add(3, "ship").add(1, "test").add(1, "lint");
console.log([...jobs.range(1, 2)].map(([, job]) => job).join(", "));
