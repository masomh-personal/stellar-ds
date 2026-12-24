import { SinglyLinkedList } from "stellar-ds/singly-linked-list";

const steps = SinglyLinkedList.from(["build", "test"]);
steps.pushFront("install");
console.log(steps.toArray().join(", "));
console.log(steps.reverse().toArray().join(", "));
