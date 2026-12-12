import { CountMinSketch } from "stellar-ds/count-min-sketch";

const traffic = new CountMinSketch(1024, 4);
traffic.add("/docs").add("/docs");
console.log(traffic.estimate("/docs"));
