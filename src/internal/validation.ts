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
export const MAX_COLLECTION_CAPACITY: number = 2 ** 30;

/**
 * Returns the smallest power of 2 greater than or equal to `value`,
 * clamped to at least {@link MIN_RING_BUFFER_CAPACITY}.
 *
 * @throws {RangeError} If `value` is not finite or exceeds {@link MAX_COLLECTION_CAPACITY}.
 */
export function nextPowerOfTwo(value: number): number {
    if (!Number.isFinite(value) || value > MAX_COLLECTION_CAPACITY) {
        throw new RangeError(
            `Capacity must be a finite number <= ${MAX_COLLECTION_CAPACITY}, received ${String(value)}`
        );
    }
    if (value <= MIN_RING_BUFFER_CAPACITY) {
        return MIN_RING_BUFFER_CAPACITY;
    }
    return 1 << (32 - Math.clz32(Math.ceil(value) - 1));
}

/**
 * Validates that `value` is a positive integer in `[1, max]`.
 *
 * @throws {TypeError} If `value` is not a number.
 * @throws {RangeError} If `value` is not a positive integer `<= max`.
 */
export function assertPositiveInt(
    value: number,
    label: string,
    max: number = MAX_COLLECTION_CAPACITY
): void {
    if (typeof value !== "number") {
        throw new TypeError(
            `${label} must be a number, received ${typeof value}`
        );
    }
    if (!Number.isInteger(value) || value < 1 || value > max) {
        throw new RangeError(
            `${label} must be a positive integer <= ${max}, received ${String(value)}`
        );
    }
}

/**
 * Validates that `value` is a non-negative integer in `[0, max]`.
 *
 * @throws {TypeError} If `value` is not a number.
 * @throws {RangeError} If `value` is not a non-negative integer `<= max`.
 */
export function assertNonNegativeInt(
    value: number,
    label: string,
    max: number = MAX_COLLECTION_CAPACITY
): void {
    if (typeof value !== "number") {
        throw new TypeError(
            `${label} must be a number, received ${typeof value}`
        );
    }
    if (!Number.isInteger(value) || value < 0 || value > max) {
        throw new RangeError(
            `${label} must be a non-negative integer <= ${max}, received ${String(value)}`
        );
    }
}

/**
 * Validates that `value` is a finite number.
 *
 * @throws {TypeError} If `value` is not a number.
 * @throws {RangeError} If `value` is `NaN` or `±Infinity`.
 */
export function assertFiniteNumber(value: number, label: string): void {
    if (typeof value !== "number") {
        throw new TypeError(
            `${label} must be a number, received ${typeof value}`
        );
    }
    if (!Number.isFinite(value)) {
        throw new RangeError(
            `${label} must be a finite number, received ${String(value)}`
        );
    }
}

/**
 * Validates that `index` is an integer in `[0, size - 1]`.
 *
 * @throws {TypeError} If `index` is not a number.
 * @throws {RangeError} If `size === 0` or `index` is not an integer in `[0, size - 1]`.
 */
export function assertIndex(index: number, size: number, label: string): void {
    if (typeof index !== "number") {
        throw new TypeError(
            `${label} index must be a number, received ${typeof index}`
        );
    }
    if (size === 0) {
        throw new RangeError(
            `${label} index out of bounds for empty structure, received ${String(index)}`
        );
    }
    if (!Number.isInteger(index) || index < 0 || index >= size) {
        throw new RangeError(
            `${label} index must be an integer in [0, ${size - 1}], received ${String(index)}`
        );
    }
}

/**
 * Validates that `compare` is a function.
 *
 * @throws {TypeError} If `compare` is not a function.
 */
export function assertComparator(compare: unknown, label: string): void {
    if (typeof compare !== "function") {
        throw new TypeError(
            `${label} requires a comparator function, received ${typeof compare}`
        );
    }
}

/**
 * Validates that `value` is a string.
 *
 * @throws {TypeError} If `value` is not a string.
 */
export function assertString(value: unknown, label: string): void {
    if (typeof value !== "string") {
        throw new TypeError(
            `${label} expects a string, received ${typeof value}`
        );
    }
}

/**
 * Validates an optional `initialCapacity` argument for ring-buffer-backed
 * collections and returns the resolved power-of-2 backing capacity.
 *
 * @throws {TypeError} If `initialCapacity` is defined and not a number.
 * @throws {RangeError} If `initialCapacity` is not a non-negative integer
 * `<= MAX_COLLECTION_CAPACITY`.
 */
export function resolveInitialCapacity(
    initialCapacity: number | undefined,
    className: string
): number {
    if (initialCapacity === undefined) {
        return MIN_RING_BUFFER_CAPACITY;
    }
    assertNonNegativeInt(
        initialCapacity,
        `${className} initialCapacity`,
        MAX_COLLECTION_CAPACITY
    );
    return nextPowerOfTwo(initialCapacity);
}
