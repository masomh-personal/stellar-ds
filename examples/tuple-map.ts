import { TupleMap } from "stellar-ds/tuple-map";

// Stock levels keyed by product and region.
const stock = new TupleMap<[product: string, region: string], number>();
stock.set(["kb-1", "eu"], 4).set(["kb-1", "us"], 9).set(["mouse|2", "eu"], 2);

console.log(stock.get(["kb-1", "us"]));
for (const [[, region], count] of stock.prefixEntries(["kb-1"])) {
    console.log(`${region}: ${count}`);
}
console.log(stock.has(["mouse", "2|eu"]));
