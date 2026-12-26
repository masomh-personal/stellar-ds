import { SpatialIndex, type BoundingBox } from "stellar-ds/spatial-index";

// Drivers on a map. A point is a box whose two corners match.
const at = (x: number, y: number): BoundingBox => ({
    minX: x,
    minY: y,
    maxX: x,
    maxY: y,
});

const drivers = new SpatialIndex<string>();
drivers.set("ada", at(2, 3)).set("grace", at(4, 1)).set("linus", at(40, 40));
const view: BoundingBox = { minX: 0, minY: 0, maxX: 10, maxY: 10 };

console.log(drivers.search(view).sort().join(", "));
drivers.set("ada", at(50, 50)); // ada drives away
console.log(drivers.search(view).join(", "));
drivers.delete("grace");
console.log(drivers.hasOverlap(view));
