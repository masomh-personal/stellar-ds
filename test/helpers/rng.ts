/**
 * Deterministic 32-bit Linear Congruential Generator (Numerical Recipes params).
 * Always use fixed seeds in tests; never use `Math.random()`.
 */
export function createRng(seed: number): () => number {
    let state = seed >>> 0;
    return (): number => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state;
    };
}

/**
 * Returns a deterministic integer in `[0, max)`.
 */
export function randInt(rng: () => number, max: number): number {
    // Low LCG bits cycle quickly, coupling operation choices to subsequent keys.
    return Math.floor((rng() / 2 ** 32) * max);
}
