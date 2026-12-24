import { TrieSet } from "stellar-ds/trie-set";

const commands = TrieSet.from(["git commit", "git checkout", "ls"]);
console.log([...commands.prefixValues("git c")].join(", "));
console.log(commands.longestPrefixOf("ls -la"));
