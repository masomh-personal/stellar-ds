import {
    MAX_COLLECTION_CAPACITY,
    MIN_RING_BUFFER_CAPACITY,
    nextPowerOfTwo,
} from "../src/internal/validation.js";

describe("internal validation helpers", () => {
    describe("Edge Cases", () => {
        test("nextPowerOfTwo clamps below minimum, rounds up powers of 2, and guards overflow", () => {
            expect(nextPowerOfTwo(0)).toBe(MIN_RING_BUFFER_CAPACITY);
            expect(nextPowerOfTwo(16)).toBe(16);
            expect(nextPowerOfTwo(17)).toBe(32);
            expect(nextPowerOfTwo(MAX_COLLECTION_CAPACITY)).toBe(
                MAX_COLLECTION_CAPACITY
            );

            expect(() => nextPowerOfTwo(MAX_COLLECTION_CAPACITY + 1)).toThrow(
                RangeError
            );
            expect(() => nextPowerOfTwo(Number.POSITIVE_INFINITY)).toThrow(
                RangeError
            );
            expect(() => nextPowerOfTwo(Number.NaN)).toThrow(RangeError);
        });
    });
});
