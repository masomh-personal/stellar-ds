import { IntervalMultiMap } from "stellar-ds/interval-multi-map";

// Half-open bounds: a meeting ending at 10 does not clash with one starting at 10.
const room = new IntervalMultiMap<string>({ bounds: "[)" })
    .add(9, 10, "Sam")
    .add(9, 10, "Jo");

function book(start: number, end: number, name: string): string {
    if (room.hasOverlap(start, end)) {
        const clashes = [...room.overlaps(start, end)].map(([, , who]) => who);
        return `${name}: clashes with ${clashes.join(" and ")}`;
    }
    room.add(start, end, name);
    return `${name}: booked`;
}

console.log(book(9.5, 11, "Ana"));
console.log(book(10, 11, "Lee"));
