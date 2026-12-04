/**
 * Minimum ring-buffer capacity (must be a power of 2).
 */
export const MIN_RING_BUFFER_CAPACITY: number = 16;

/**
 * Largest positive power of 2 representable as a signed 32-bit integer (2^30).
 *
 * JavaScript's bitwise operators (`&`, `<<`, `>>>`) convert operands to 32-bit
 * integers, so `Number.MAX_SAFE_INTEGER` (2^53 - 1) cannot be used with
 * `index & (capacity - 1)` bitmask indexing, and `1 << 31` overflows to
 * `-2147483648`. Capping capacity at `2 ** 30` keeps every bitmask operation
 * exact and non-negative.
 */
export const MAX_RING_BUFFER_CAPACITY: number = 2 ** 30;

/**
 * Returns the smallest power of 2 greater than or equal to `value`,
 * clamped to at least {@link MIN_RING_BUFFER_CAPACITY}.
 */
export function nextPowerOfTwo(value: number): number {
    let capacity = MIN_RING_BUFFER_CAPACITY;
    while (capacity < value) {
        capacity <<= 1;
    }
    return capacity;
}

/**
 * Validates an optional `initialCapacity` argument for ring-buffer-backed
 * collections and returns the resolved power-of-2 backing capacity.
 *
 * @throws {RangeError} If `initialCapacity` is not a non-negative integer
 * `<= MAX_RING_BUFFER_CAPACITY`.
 */
export function resolveInitialCapacity(
    initialCapacity: number | undefined,
    className: string
): number {
    if (initialCapacity === undefined) {
        return MIN_RING_BUFFER_CAPACITY;
    }
    if (
        typeof initialCapacity !== "number" ||
        !Number.isInteger(initialCapacity) ||
        initialCapacity < 0 ||
        initialCapacity > MAX_RING_BUFFER_CAPACITY
    ) {
        throw new RangeError(
            `${className} initialCapacity must be a non-negative integer <= ${MAX_RING_BUFFER_CAPACITY}, received ${String(initialCapacity)}`
        );
    }
    return initialCapacity > MIN_RING_BUFFER_CAPACITY
        ? nextPowerOfTwo(initialCapacity)
        : MIN_RING_BUFFER_CAPACITY;
}

/**
 * Validates a required positive integer `capacity` argument.
 *
 * @throws {RangeError} If `capacity` is not a finite positive integer `<= max`.
 */
export function assertPositiveCapacity(
    capacity: number,
    className: string,
    max: number = MAX_RING_BUFFER_CAPACITY
): void {
    if (
        typeof capacity !== "number" ||
        !Number.isInteger(capacity) ||
        capacity < 1 ||
        capacity > max
    ) {
        throw new RangeError(
            `${className} capacity must be a positive integer <= ${max}, received ${String(capacity)}`
        );
    }
}
