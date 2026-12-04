import type {
    describe as bunDescribe,
    expect as bunExpect,
    test as bunTest,
} from "bun:test";

declare global {
    const describe: typeof bunDescribe;
    const expect: typeof bunExpect;
    const test: typeof bunTest;
}
