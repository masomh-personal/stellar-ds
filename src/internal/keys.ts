/** Matches native `Map` iteration, which reports a `-0` key as `+0`. */
export function normalizeKey<T>(key: T): T {
    return key === 0 ? (0 as T) : key;
}
