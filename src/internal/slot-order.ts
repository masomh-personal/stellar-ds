/**
 * Doubly linked order over reusable integer slots. Callers keep their data in
 * arrays indexed by slot, which reads faster than a graph of node objects.
 * `-1` means "no slot".
 */
export class SlotOrder {
    head = -1;
    tail = -1;
    readonly #prev: number[] = [];
    readonly #next: number[] = [];
    readonly #free: number[] = [];

    next(slot: number): number {
        return this.#next[slot] as number;
    }

    /** Returns a free or new slot, placed at the back. */
    add(): number {
        const slot = this.#free.pop() ?? this.#next.length;
        this.#append(slot);
        return slot;
    }

    /** Unlinks a slot in use and frees it for reuse. */
    remove(slot: number): void {
        this.#unlink(slot);
        this.#free.push(slot);
    }

    moveToBack(slot: number): void {
        if (slot !== this.tail) {
            this.#unlink(slot);
            this.#append(slot);
        }
    }

    #append(slot: number): void {
        const tail = this.tail;
        this.#prev[slot] = tail;
        this.#next[slot] = -1;
        if (tail === -1) {
            this.head = slot;
        } else {
            this.#next[tail] = slot;
        }
        this.tail = slot;
    }

    #unlink(slot: number): void {
        const prev = this.#prev[slot] as number;
        const next = this.#next[slot] as number;
        if (prev === -1) {
            this.head = next;
        } else {
            this.#next[prev] = next;
        }
        if (next === -1) {
            this.tail = prev;
        } else {
            this.#prev[next] = prev;
        }
    }
}
