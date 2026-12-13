/**
 * Deterministic 32-bit Linear Congruential Generator (Numerical Recipes params).
 * Matches `test/helpers/rng.ts` so traces replay identically across runtimes.
 */
export function createRng(seed) {
    let state = seed >>> 0;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state;
    };
}

/**
 * Returns a deterministic integer in `[0, max)`.
 */
export function randInt(rng, max) {
    return Math.floor((rng() / 2 ** 32) * max);
}
