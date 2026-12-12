import { MultiSet } from "stellar-ds/multi-set";

const stock = MultiSet.from(["pen", "pad", "pen"]);
stock.delete("pen");
console.log(stock.count("pen"));
