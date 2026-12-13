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

/**
 * Resolves a test seed, honoring `STELLAR_SEED` when set so any randomized
 * failure can be replayed deterministically (`STELLAR_SEED=<n> bun test`).
 */
export function resolveSeed(defaultSeed: number): number {
    const raw = process.env.STELLAR_SEED;
    if (raw !== undefined && raw.trim() !== "") {
        const parsed = Number.parseInt(raw, 10);
        if (Number.isFinite(parsed)) {
            return parsed >>> 0;
        }
    }
    return defaultSeed >>> 0;
}

/**
 * Formats consistent failure context for deterministic stress assertions.
 */
export function formatStepContext(seed: number, step: number): string {
    return `seed=${seed} step=${step}`;
}
