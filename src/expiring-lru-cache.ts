import {
    assertFiniteNumber,
    assertNonNegativeInt,
    assertPositiveInt,
} from "./internal/validation.js";
import { normalizeKey } from "./internal/keys.js";
import { SlotOrder } from "./internal/slot-order.js";

/**
 * Why a value left an {@link ExpiringLRUCache}.
 *
 * `"capacity"` and `"weight"` are limit evictions, `"expiry"` means the entry
 * had outlived its `ttl`, `"replace"` is an overwrite with a different value,
 * and `"delete"` covers `delete`, `evict` and `clear`.
 */
export type LRUEvictionReason =
    | "capacity"
    | "weight"
    | "expiry"
    | "replace"
    | "delete";

/**
 * Optional expiry, weight limit and eviction hook for an {@link ExpiringLRUCache}.
 *
 * @typeParam K - Type of cache keys.
 * @typeParam V - Type of cached values.
 *
 * @example
 * ```ts
 * import { ExpiringLRUCache } from "stellar-ds/expiring-lru-cache";
 *
 * const pages = new ExpiringLRUCache<string, string>(100, {
 *     ttl: 60_000,
 *     maxWeight: 1_000_000,
 *     weigh: (html) => html.length,
 * });
 * pages.set("/", "<h1>hi</h1>");
 * ```
 */
export interface ExpiringLRUCacheOptions<K, V> {
    /** Default lifetime in ms, greater than `0`. `Infinity` never expires. */
    readonly ttl?: number | undefined;
    /**
     * Clock in ms (`Date.now` by default). It must return a finite number and
     * must not modify the cache. `set`, `delete`, `evict`, `clear` and
     * `purgeExpired` read it before changing anything, so a clock that throws
     * during one of them leaves the cache as it was.
     */
    readonly now?: (() => number) | undefined;
    /** Largest total weight to keep. Requires `weigh`. */
    readonly maxWeight?: number | undefined;
    /** Weight of one entry, a non-negative safe integer. Requires `maxWeight`. */
    readonly weigh?: ((value: V, key: K) => number) | undefined;
    /** Called once whenever a value leaves the cache. */
    readonly onEvict?:
        | ((key: K, value: V, reason: LRUEvictionReason) => void)
        | undefined;
}

type Eviction<K, V> = readonly [K, V, LRUEvictionReason];

function assertFunction(value: unknown, label: string): void {
    if (typeof value !== "function") {
        throw new TypeError(
            `${label} must be a function, received ${typeof value}`
        );
    }
}

function assertOptions(options: unknown, label: string): void {
    if (typeof options !== "object" || options === null) {
        throw new TypeError(
            `${label} options must be an object, received ${options === null ? "null" : typeof options}`
        );
    }
}

function assertTtl(ttl: number): void {
    if (typeof ttl !== "number") {
        throw new TypeError(
            `ExpiringLRUCache ttl must be a number, received ${typeof ttl}`
        );
    }
    if (!(ttl > 0)) {
        throw new RangeError(
            `ExpiringLRUCache ttl must be greater than 0, received ${String(ttl)}`
        );
    }
}

/**
 * Least-Recently-Used (LRU) cache backed by a key index and array slots.
 *
 * Expected O(1) lookups with direct access to the eviction candidate.
 * Uses O(capacity) space. Entries are ordered from least-recently-used to
 * most-recently-used.
 *
 * Options add expiry (checked lazily, with no timers), a total weight limit and
 * an eviction hook. See {@link ExpiringLRUCacheOptions}. If you need none of
 * them, use `LRUCache`.
 *
 * @typeParam K - Type of cache keys.
 * @typeParam V - Type of cached values.
 *
 * @example
 * ```ts
 * import { ExpiringLRUCache } from "stellar-ds/expiring-lru-cache";
 *
 * const cache = new ExpiringLRUCache<string, number>(2);
 * cache.set("a", 1).set("b", 2);
 * cache.get("a"); // 1 ("a" is now most-recently-used)
 * cache.set("c", 3); // evicts "b"
 * cache.has("b"); // false
 * ```
 */
export class ExpiringLRUCache<K, V> {
    // Each entry has a slot: its key, value, deadline and weight live at that
    // index, and `#order` links the slots from oldest to newest.
    readonly #map = new Map<K, number>();
    #order = new SlotOrder();
    #keys: (K | undefined)[] = [];
    #values: (V | undefined)[] = [];
    // `Infinity` never expires.
    #deadlines: number[] = [];
    #weights: number[] = [];
    readonly #capacity: number;
    #version = 0;
    // Counts stored values, including ones that leave iterators valid.
    #writes = 0;
    #ttl: number | undefined = undefined;
    #now: () => number = Date.now;
    // False until an entry can expire.
    #expires = false;
    #weigh: ((value: V, key: K) => number) | undefined = undefined;
    #maxWeight = 0;
    #totalWeight = 0;
    #onEvict: ExpiringLRUCacheOptions<K, V>["onEvict"] = undefined;

    /**
     * Creates a new empty `ExpiringLRUCache` with the given maximum `capacity`.
     *
     * Time complexity: O(1).
     *
     * @param capacity - Maximum number of entries to retain (positive integer `<= 1073741824`).
     * @param options - Expiry, weight limit and eviction hook.
     * @throws {TypeError} If `capacity` or an option has the wrong type, or only one of `maxWeight` and `weigh` is given.
     * @throws {RangeError} If `capacity`, `ttl` or `maxWeight` is out of range.
     */
    constructor(capacity: number, options?: ExpiringLRUCacheOptions<K, V>) {
        assertPositiveInt(capacity, "ExpiringLRUCache capacity");
        this.#capacity = capacity;
        if (options !== undefined) {
            assertOptions(options, "ExpiringLRUCache");
            this.#configure(options);
        }
    }

    #configure({
        ttl,
        now,
        maxWeight,
        weigh,
        onEvict,
    }: ExpiringLRUCacheOptions<K, V>): void {
        if (ttl !== undefined) {
            assertTtl(ttl);
            this.#ttl = ttl;
            this.#expires = true;
        }
        if (now !== undefined) {
            assertFunction(now, "ExpiringLRUCache now");
            this.#now = now;
        }
        if (maxWeight !== undefined || weigh !== undefined) {
            assertFunction(weigh, "ExpiringLRUCache weigh");
            assertPositiveInt(
                maxWeight as number,
                "ExpiringLRUCache maxWeight",
                Number.MAX_SAFE_INTEGER
            );
            this.#maxWeight = maxWeight as number;
            this.#weigh = weigh;
        }
        if (onEvict !== undefined) {
            assertFunction(onEvict, "ExpiringLRUCache onEvict");
            this.#onEvict = onEvict;
        }
    }

    /**
     * Creates an `ExpiringLRUCache` populated from an iterable of `[key, value]` entries.
     *
     * Entries are inserted in iteration order; if `entries` yields more than
     * `capacity` distinct keys, older entries are evicted as newer ones arrive.
     *
     * Time complexity: O(n).
     *
     * @typeParam K - Key type.
     * @typeParam V - Value type.
     * @param entries - Iterable of `[key, value]` pairs.
     * @param capacity - Maximum number of entries to retain.
     * @param options - Expiry, weight limit and eviction hook.
     * @returns A new `ExpiringLRUCache` containing the most recent entries up to `capacity`.
     * @throws {TypeError} If `capacity` or an option has the wrong type.
     * @throws {RangeError} If `capacity` or an option is out of range.
     */
    static from<K, V>(
        entries: Iterable<readonly [K, V]>,
        capacity: number,
        options?: ExpiringLRUCacheOptions<K, V>
    ): ExpiringLRUCache<K, V> {
        const cache = new ExpiringLRUCache<K, V>(capacity, options);
        for (const [key, value] of entries) {
            cache.set(key, value);
        }
        return cache;
    }

    /**
     * Number of entries currently stored in the cache, including expired
     * entries that have not been removed yet.
     *
     * Time complexity: O(1).
     */
    get size(): number {
        return this.#map.size;
    }

    /**
     * Maximum number of entries the cache can hold before evicting.
     *
     * Time complexity: O(1).
     */
    get capacity(): number {
        return this.#capacity;
    }

    /**
     * Whether the cache contains no entries.
     *
     * Time complexity: O(1).
     */
    get isEmpty(): boolean {
        return this.#map.size === 0;
    }

    /**
     * Whether the cache has reached its maximum capacity.
     *
     * Time complexity: O(1).
     */
    get isFull(): boolean {
        return this.#map.size === this.#capacity;
    }

    /**
     * Returns whether a live entry for `key` exists, without updating its recency.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to check.
     * @returns `true` if `key` is present, `false` otherwise.
     */
    has(key: K): boolean {
        if (!this.#expires) {
            return this.#map.has(key);
        }
        const slot = this.#map.get(key);
        return slot !== undefined && !this.#isExpired(slot);
    }

    /**
     * Returns the value associated with `key` without updating its recency,
     * or `undefined` if not present.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to look up.
     * @returns Cached value, or `undefined` when absent.
     */
    peek(key: K): V | undefined {
        const slot = this.#map.get(key);
        if (slot === undefined || (this.#expires && this.#isExpired(slot))) {
            return undefined;
        }
        return this.#values[slot] as V;
    }

    /**
     * Returns the value associated with `key` and marks it as most-recently-used,
     * or returns `undefined` if `key` is not present.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to look up.
     * @returns Cached value, or `undefined` when absent.
     */
    get(key: K): V | undefined {
        const slot = this.#map.get(key);
        if (slot === undefined) {
            return undefined;
        }
        if (this.#expires && this.#isExpired(slot)) {
            return this.#discardExpired(slot);
        }
        this.#touch(slot);
        return this.#values[slot] as V;
    }

    /**
     * Inserts or updates `key` with `value`, restarts its lifetime and marks it
     * most-recently-used. Least-recently-used entries are evicted to stay within
     * `capacity` and `maxWeight`. An item heavier than `maxWeight` is not stored
     * and removes any entry for its key.
     *
     * Time complexity: expected O(1), plus O(1) per entry evicted for weight.
     *
     * @param key - Key to insert or update.
     * @param value - Value to associate with `key`.
     * @param options - `ttl` overrides the default lifetime for this entry.
     * @returns `this` for method chaining.
     * @throws {TypeError} If `ttl` or a `weigh` result is not a number.
     * @throws {RangeError} If `ttl` or a `weigh` result is out of range.
     */
    set(
        key: K,
        value: V,
        options?: { readonly ttl?: number | undefined }
    ): this {
        let ttl = this.#ttl;
        if (options !== undefined) {
            assertOptions(options, "ExpiringLRUCache set()");
            if (options.ttl !== undefined) {
                assertTtl(options.ttl);
                ttl = options.ttl;
            }
        }
        // Run user callbacks before reading or changing any state.
        const stored = normalizeKey(key);
        let weight = 0;
        if (this.#weigh !== undefined) {
            weight = this.#weigh(value, stored);
            assertNonNegativeInt(
                weight,
                "ExpiringLRUCache weigh() result",
                Number.MAX_SAFE_INTEGER
            );
        }
        const lifetime =
            ttl === undefined || ttl === Infinity ? undefined : ttl;
        // One reading covers every check below, and it happens before anything
        // changes. While nothing can expire, the clock is not read at all.
        const now =
            this.#expires || lifetime !== undefined
                ? this.#readClock()
                : -Infinity;
        const deadline = lifetime === undefined ? Infinity : now + lifetime;
        let slot = this.#map.get(key);
        const expired =
            slot !== undefined && (this.#deadlines[slot] as number) <= now;
        const events = this.#collector();
        // A value that stays in the cache has not been evicted.
        const replaced =
            slot !== undefined && !Object.is(this.#values[slot], value);
        const leaving: LRUEvictionReason = expired ? "expiry" : "replace";

        if (this.#weigh !== undefined && weight > this.#maxWeight) {
            if (slot !== undefined) {
                this.#remove(slot, replaced ? events : undefined, leaving);
            }
            events?.push([stored, value, "weight"]);
            this.#emit(events);
            return this;
        }

        if (slot !== undefined) {
            if (replaced) {
                events?.push([
                    this.#keys[slot] as K,
                    this.#values[slot] as V,
                    leaving,
                ]);
            }
            // Iterators skipped an expired entry and would now yield it.
            if (expired) {
                this.#version++;
            }
            this.#touch(slot);
        } else {
            if (this.isFull) {
                this.#dropOldest("capacity", now, events);
            }
            slot = this.#order.add();
            this.#keys[slot] = stored;
            this.#weights[slot] = 0;
            this.#map.set(key, slot);
            this.#version++;
        }
        this.#values[slot] = value;
        this.#deadlines[slot] = deadline;
        this.#writes++;

        if (deadline !== Infinity) {
            this.#expires = true;
        }
        if (this.#weigh !== undefined) {
            this.#totalWeight -= this.#weights[slot] as number;
            this.#weights[slot] = 0;
            // This slot is newest, so it is never the entry dropped here.
            while (this.#totalWeight > this.#maxWeight - weight) {
                this.#dropOldest("weight", now, events);
            }
            this.#weights[slot] = weight;
            this.#totalWeight += weight;
        }
        this.#emit(events);
        return this;
    }

    /**
     * Returns the live value for `key`, or stores and returns `callback(key)`.
     * A hit marks the entry most-recently-used. Matches
     * `Map.prototype.getOrInsertComputed`: the callback's result wins even if
     * the callback set `key` itself.
     *
     * To share in-flight requests, cache the promise and delete it on rejection.
     *
     * Time complexity: expected O(1) plus the callback.
     *
     * @param key - Key to look up.
     * @param callback - Creates the value when `key` is missing or expired.
     * @returns The cached or newly computed value.
     * @throws {TypeError} If `callback` is not a function, even on a hit.
     *
     * @example
     * ```ts
     * import { ExpiringLRUCache } from "stellar-ds/expiring-lru-cache";
     *
     * const squares = new ExpiringLRUCache<number, number>(10);
     * squares.getOrInsertComputed(4, (n) => n * n); // 16
     * ```
     */
    getOrInsertComputed(key: K, callback: (key: K) => V): V {
        assertFunction(
            callback,
            "ExpiringLRUCache getOrInsertComputed() callback"
        );
        const slot = this.#map.get(key);
        if (slot !== undefined) {
            if (!this.#expires || !this.#isExpired(slot)) {
                this.#touch(slot);
                return this.#values[slot] as V;
            }
            this.#discardExpired(slot);
        }
        const value = callback(normalizeKey(key));
        this.set(key, value);
        return value;
    }

    /**
     * Removes every expired entry. Never needed for correct reads: use it to
     * free memory early or to make `size` exact.
     *
     * Time complexity: O(n), or O(1) when nothing can expire.
     *
     * @returns Number of entries removed.
     */
    purgeExpired(): number {
        if (!this.#expires) {
            return 0;
        }
        const now = this.#readClock();
        const events = this.#collector();
        let removed = 0;
        let slot = this.#order.head;
        while (slot !== -1) {
            const next = this.#order.next(slot);
            if (now >= (this.#deadlines[slot] as number)) {
                this.#remove(slot, events, "expiry");
                removed++;
            }
            slot = next;
        }
        this.#emit(events);
        return removed;
    }

    #touch(slot: number): void {
        if (slot !== this.#order.tail) {
            this.#order.moveToBack(slot);
            this.#version++;
        }
    }

    #discardExpired(slot: number): undefined {
        const events = this.#collector();
        this.#remove(slot, events, "expiry");
        this.#emit(events);
        return undefined;
    }

    // The clock is only read for a slot that can expire.
    #isExpired(slot: number): boolean {
        const deadline = this.#deadlines[slot] as number;
        return deadline !== Infinity && this.#readClock() >= deadline;
    }

    // Callers hold slot numbers across this call, so a clock that changes the
    // cache is rejected rather than allowed to move entries under them.
    #readClock(): number {
        const version = this.#version;
        const writes = this.#writes;
        const now = this.#now();
        assertFiniteNumber(now, "ExpiringLRUCache now() result");
        if (this.#version !== version || this.#writes !== writes) {
            throw new Error("ExpiringLRUCache now() must not modify the cache");
        }
        return now;
    }

    // Events are only built when there is a hook to receive them.
    #collector(): Eviction<K, V>[] | undefined {
        return this.#onEvict === undefined ? undefined : [];
    }

    /** Records why the entry is leaving, then frees its slot. */
    #remove(
        slot: number,
        events: Eviction<K, V>[] | undefined,
        reason: LRUEvictionReason
    ): void {
        const key = this.#keys[slot] as K;
        events?.push([key, this.#values[slot] as V, reason]);
        this.#order.remove(slot);
        this.#map.delete(key);
        // Release the references while the slot waits to be reused.
        this.#keys[slot] = undefined;
        this.#values[slot] = undefined;
        this.#totalWeight -= this.#weights[slot] as number;
        this.#version++;
    }

    #dropOldest(
        reason: LRUEvictionReason,
        now: number,
        events: Eviction<K, V>[] | undefined
    ): void {
        const slot = this.#order.head;
        const expired = (this.#deadlines[slot] as number) <= now;
        this.#remove(slot, events, expired ? "expiry" : reason);
    }

    // Runs after the cache is consistent, so the hook may use it.
    #emit(events: readonly Eviction<K, V>[] | undefined): void {
        const onEvict = this.#onEvict;
        if (onEvict === undefined || events === undefined) {
            return;
        }
        let failure: { error: unknown } | undefined;
        for (const [key, value, reason] of events) {
            try {
                onEvict(key, value, reason);
            } catch (error) {
                failure ??= { error };
            }
        }
        if (failure) {
            throw failure.error;
        }
    }

    /**
     * Removes the entry for `key` if present.
     *
     * Time complexity: expected O(1).
     *
     * @param key - Key to remove.
     * @returns `true` if a live entry was removed, `false` otherwise.
     */
    delete(key: K): boolean {
        const slot = this.#map.get(key);
        if (slot === undefined) {
            return false;
        }
        const expired = this.#isExpired(slot);
        const events = this.#collector();
        this.#remove(slot, events, expired ? "expiry" : "delete");
        this.#emit(events);
        return !expired;
    }

    /**
     * Removes and returns the least-recently-used live `[key, value]` pair,
     * or `undefined` if there is none. Expired entries met on the way are
     * removed too.
     *
     * Time complexity: amortized expected O(1), worst case O(n).
     *
     * @returns The evicted `[key, value]` tuple, or `undefined` when empty.
     */
    evict(): [K, V] | undefined {
        const events = this.#collector();
        let found: [K, V] | undefined;
        const now =
            this.#expires && this.#order.head !== -1
                ? this.#readClock()
                : -Infinity;
        while (this.#order.head !== -1 && !found) {
            const slot = this.#order.head;
            const expired = (this.#deadlines[slot] as number) <= now;
            if (!expired) {
                found = [this.#keys[slot] as K, this.#values[slot] as V];
            }
            this.#remove(slot, events, expired ? "expiry" : "delete");
        }
        this.#emit(events);
        return found;
    }

    /**
     * Removes all entries and releases their slots. Iterators on an already
     * empty cache stay valid.
     *
     * Time complexity: O(n) or better, depending on Map.clear().
     *
     * @returns `this` for method chaining.
     */
    clear(): this {
        const occupied = this.#map.size > 0;
        const events = occupied ? this.#collector() : undefined;
        if (events !== undefined) {
            const now = this.#expires ? this.#readClock() : -Infinity;
            let slot = this.#order.head;
            for (; slot !== -1; slot = this.#order.next(slot)) {
                events.push([
                    this.#keys[slot] as K,
                    this.#values[slot] as V,
                    (this.#deadlines[slot] as number) <= now
                        ? "expiry"
                        : "delete",
                ]);
            }
        }
        if (occupied) {
            this.#version++;
        }
        // Freed slots remain after the last delete or eviction.
        this.#map.clear();
        this.#order = new SlotOrder();
        this.#keys = [];
        this.#values = [];
        this.#deadlines = [];
        this.#weights = [];
        this.#totalWeight = 0;
        this.#emit(events);
        return this;
    }

    /**
     * Iterates over keys from least-recently-used to most-recently-used.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    keys(): IterableIterator<K> {
        return this.#iterateKeys(this.#version);
    }

    /**
     * Iterates over values from least-recently-used to most-recently-used.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    values(): IterableIterator<V> {
        return this.#iterateValues(this.#version);
    }

    /**
     * Iterates over `[key, value]` entries from least-recently-used to
     * most-recently-used.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    entries(): IterableIterator<[K, V]> {
        return this.#iterateEntries(this.#version);
    }

    /**
     * Returns a shallow array copy of `[key, value]` entries ordered from
     * least-recently-used to most-recently-used.
     *
     * Time complexity: O(n).
     *
     * @returns Array of `[key, value]` tuples in LRU-to-MRU order.
     */
    toArray(): [K, V][] {
        return Array.from(this.entries());
    }

    /**
     * Iterates over `[key, value]` entries from least-recently-used to
     * most-recently-used.
     *
     * Time complexity: O(n).
     *
     * @throws {Error} If the cache is modified during iteration.
     */
    [Symbol.iterator](): IterableIterator<[K, V]> {
        return this.entries();
    }

    *#iterateKeys(expectedVersion: number): IterableIterator<K> {
        if (this.#version !== expectedVersion) {
            throw new Error("ExpiringLRUCache was modified during iteration");
        }
        let slot = this.#order.head;
        for (; slot !== -1; slot = this.#order.next(slot)) {
            if (this.#expires && this.#isExpired(slot)) {
                continue;
            }
            yield this.#keys[slot] as K;
            if (this.#version !== expectedVersion) {
                throw new Error(
                    "ExpiringLRUCache was modified during iteration"
                );
            }
        }
    }

    *#iterateValues(expectedVersion: number): IterableIterator<V> {
        if (this.#version !== expectedVersion) {
            throw new Error("ExpiringLRUCache was modified during iteration");
        }
        let slot = this.#order.head;
        for (; slot !== -1; slot = this.#order.next(slot)) {
            if (this.#expires && this.#isExpired(slot)) {
                continue;
            }
            yield this.#values[slot] as V;
            if (this.#version !== expectedVersion) {
                throw new Error(
                    "ExpiringLRUCache was modified during iteration"
                );
            }
        }
    }

    *#iterateEntries(expectedVersion: number): IterableIterator<[K, V]> {
        if (this.#version !== expectedVersion) {
            throw new Error("ExpiringLRUCache was modified during iteration");
        }
        let slot = this.#order.head;
        for (; slot !== -1; slot = this.#order.next(slot)) {
            if (this.#expires && this.#isExpired(slot)) {
                continue;
            }
            yield [this.#keys[slot] as K, this.#values[slot] as V];
            if (this.#version !== expectedVersion) {
                throw new Error(
                    "ExpiringLRUCache was modified during iteration"
                );
            }
        }
    }
}
