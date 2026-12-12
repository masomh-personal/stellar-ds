import { MultiMap } from "stellar-ds/multi-map";

const teams = new MultiMap<string, string>();
teams.add("ops", "Sam").add("ops", "Jo").add("ops", "Sam");
console.log(teams.get("ops").join(", "));
