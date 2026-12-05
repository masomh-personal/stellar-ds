import { Stack } from "stellar-ds/stack";

interface EditCommand {
    readonly label: string;
    readonly apply: (doc: string) => string;
    readonly revert: (doc: string) => string;
}

class DocumentEditor {
    #content = "";
    readonly #undoStack = new Stack<EditCommand>();
    readonly #redoStack = new Stack<EditCommand>();

    get content(): string {
        return this.#content;
    }

    get undoDepth(): number {
        return this.#undoStack.size;
    }

    get redoDepth(): number {
        return this.#redoStack.size;
    }

    execute(cmd: EditCommand): void {
        this.#content = cmd.apply(this.#content);
        this.#undoStack.push(cmd);
        // A new edit invalidates any undone branch.
        this.#redoStack.clear();
    }

    undo(): string | undefined {
        const cmd = this.#undoStack.pop();
        if (!cmd) return undefined;
        this.#content = cmd.revert(this.#content);
        this.#redoStack.push(cmd);
        return cmd.label;
    }

    redo(): string | undefined {
        const cmd = this.#redoStack.pop();
        if (!cmd) return undefined;
        this.#content = cmd.apply(this.#content);
        this.#undoStack.push(cmd);
        return cmd.label;
    }

    recentHistory(): string[] {
        return this.#undoStack.toArray().map((cmd) => cmd.label);
    }
}

function appendText(label: string, text: string): EditCommand {
    return {
        label,
        apply: (doc) => doc + text,
        revert: (doc) => doc.slice(0, doc.length - text.length),
    };
}

const editor = new DocumentEditor();
editor.execute(appendText("insert title", "# Release Notes\n"));
editor.execute(appendText("insert intro", "Added 18 data structures.\n"));
editor.execute(appendText("insert draft", "TODO: remove me"));

console.log(`After 3 edits: ${JSON.stringify(editor.content)}`);
console.log(`Undo: ${editor.undo()} -> ${JSON.stringify(editor.content)}`);
console.log(`Redo: ${editor.redo()} -> ${JSON.stringify(editor.content)}`);

// Undo the draft line and replace it with a final line.
editor.undo();
editor.execute(appendText("insert summary", "Zero runtime dependencies."));

console.log(`Final content: ${JSON.stringify(editor.content)}`);
console.log(`History (top to bottom): ${editor.recentHistory().join(", ")}`);
console.log(`Redo depth after new edit: ${editor.redoDepth}`);
