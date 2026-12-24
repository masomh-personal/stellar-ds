/** Snapshot on invocation, including when the underlying iterator is lazy. */
export function checkedIterator<T>(
    name: string,
    version: () => number,
    items: Iterable<T>
): IterableIterator<T> {
    const expected = version();
    function* iterate(): IterableIterator<T> {
        if (version() !== expected) {
            throw new Error(`${name} was modified during iteration`);
        }
        for (const item of items) {
            yield item;
            if (version() !== expected) {
                throw new Error(`${name} was modified during iteration`);
            }
        }
    }
    return iterate();
}
