import { RankedMap } from "stellar-ds/ranked-map";

// Leaderboard: a descending comparator puts the highest score at rank 0.
const scores = new RankedMap<string, number>((a, b) => b - a);
scores.set("ada", 910).set("grace", 950).set("linus", 700).set("alan", 880);

console.log(scores.rankOf("ada"));
scores.set("linus", 990);
console.log(
    scores
        .slice(0, 3)
        .map(([name, score]) => `${name} ${score}`)
        .join(", ")
);
console.log(scores.countBefore(900) + 1);
