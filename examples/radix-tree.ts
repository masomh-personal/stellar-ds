import { RadixTree } from "stellar-ds/radix-tree";

const routes = new RadixTree<string>().set("/", "home").set("/api/", "service");
console.log(routes.longestPrefixOf("/api/users")?.[1]);
