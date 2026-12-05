import { DoublyLinkedList, type ListNode } from "stellar-ds/linked-list";

interface Track {
    readonly id: string;
    readonly title: string;
}

class UpNextQueue {
    readonly #list = new DoublyLinkedList<Track>();
    readonly #index = new Map<string, ListNode<Track>>();

    addToEnd(track: Track): void {
        if (this.#index.has(track.id)) return;
        const node = this.#list.pushBack(track);
        this.#index.set(track.id, node);
    }

    playNext(trackId: string): boolean {
        const node = this.#index.get(trackId);
        if (!node) return false;
        this.#list.moveToFront(node);
        return true;
    }

    insertAfter(targetId: string, track: Track): boolean {
        const target = this.#index.get(targetId);
        if (!target || this.#index.has(track.id)) return false;
        const node = this.#list.insertAfter(target, track);
        this.#index.set(track.id, node);
        return true;
    }

    remove(trackId: string): Track | undefined {
        const node = this.#index.get(trackId);
        if (!node) return undefined;
        this.#index.delete(trackId);
        return this.#list.remove(node);
    }

    nextTrack(): Track | undefined {
        const track = this.#list.popFront();
        if (track) this.#index.delete(track.id);
        return track;
    }

    titles(): string[] {
        return this.#list.toArray().map((t) => t.title);
    }
}

const upNext = new UpNextQueue();
upNext.addToEnd({ id: "t1", title: "Midnight Drive" });
upNext.addToEnd({ id: "t2", title: "Solar Flare" });
upNext.addToEnd({ id: "t3", title: "Glass Harbor" });

// Promote "Glass Harbor" to the front without allocating a new node.
upNext.playNext("t3");
// Insert a bonus track directly after "Midnight Drive".
upNext.insertAfter("t1", { id: "t4", title: "Static Echo" });
// Remove "Solar Flare" from the middle in O(1).
const removed = upNext.remove("t2");

console.log(`Removed: ${removed?.title}`);
console.log(`Queue order: ${upNext.titles().join(" -> ")}`);
console.log(`Now playing: ${upNext.nextTrack()?.title}`);
console.log(`Remaining: ${upNext.titles().join(" -> ")}`);
