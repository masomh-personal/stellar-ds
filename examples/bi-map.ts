import { BiMap } from "stellar-ds/bi-map";

const codes = BiMap.from([
    ["open", 1],
    ["closed", 2],
]);
console.log(codes.getKey(2));
