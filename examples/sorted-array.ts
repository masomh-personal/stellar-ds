import { SortedArray } from "stellar-ds/sorted-array";

const scores = SortedArray.from([90, 70, 80, 80], (a, b) => a - b);
console.log(scores.lowerBound(90));
