import { BitSet } from "stellar-ds/bit-set";

// Stable numeric IDs assigned to application permissions.
const PERM = {
    READ_DOCS: 0,
    EDIT_DOCS: 1,
    DELETE_DOCS: 2,
    VIEW_BILLING: 3,
    MANAGE_BILLING: 4,
    BETA_AI_SEARCH: 32, // crosses into the second 32-bit word
    BETA_EXPORT_CSV: 33,
} as const;

const editorRole = BitSet.from([
    PERM.READ_DOCS,
    PERM.EDIT_DOCS,
    PERM.BETA_AI_SEARCH,
]);
const billingRole = BitSet.from([PERM.READ_DOCS, PERM.VIEW_BILLING]);
const suspendedPerms = BitSet.from([PERM.EDIT_DOCS]);
const requiredForExport = BitSet.from([PERM.READ_DOCS, PERM.BETA_EXPORT_CSV]);

// Effective permissions = (editorRole ∪ billingRole) \ suspendedPerms.
const effective = editorRole.union(billingRole).difference(suspendedPerms);

// Grant BETA_EXPORT_CSV dynamically.
effective.set(PERM.BETA_EXPORT_CSV);

// Check whether all required permissions are satisfied.
const hasAllForExport = effective
    .intersection(requiredForExport)
    .equals(requiredForExport);

console.log(`Effective permission IDs: [${effective.toArray().join(", ")}]`);
console.log(`Total granted: ${effective.size}`);
console.log(`Can edit docs: ${effective.has(PERM.EDIT_DOCS)}`);
console.log(`Can run beta export: ${hasAllForExport}`);
console.log(`Allocated bit capacity: ${effective.bitLength}`);
