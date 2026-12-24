import { MultiSet } from "stellar-ds/multi-set";

const stock = MultiSet.from(["pen", "pad", "pen", "ink", "ink", "ink"]);
stock.delete("pen");
console.log(stock.count("pen"));
for (const [item, count] of stock.counts()) {
    console.log(`${item}: ${count}`);
}
console.log(stock.mostCommon(1));
