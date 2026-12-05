// Matches Big-O expressions like O(1), O(1)*, O(log n), O(log n + k), O(α(n)), O(V + E)
const BIGO_REGEX = /(?<![A-Za-z0-9_/])O\((?:[^()]+|\([^()]*\))+\)\*?/g;

/**
 * @param {string} expr
 * @returns {"fast" | "log" | "param" | "linear"}
 */
export function classifyBigO(expr) {
    if (/^O\((?:1|α\(n\))\)\*?$/.test(expr)) return "fast";
    if (/^O\(log\b/.test(expr)) return "log";
    if (/^O\((?:m|k)(?:\s*\/\s*\d+)?\)\*?$/.test(expr)) return "param";
    return "linear";
}

/**
 * Splits a plain string into text and Big-O tokens for Astro templates and Rehype.
 * @param {string} text
 * @returns {Array<{ value: string; tier?: "fast" | "log" | "param" | "linear" }>}
 */
export function splitBigO(text) {
    if (!text.includes("O(")) return [{ value: text }];

    /** @type {Array<{ value: string; tier?: "fast" | "log" | "param" | "linear" }>} */
    const parts = [];
    let lastIndex = 0;

    BIGO_REGEX.lastIndex = 0;
    let match;
    while ((match = BIGO_REGEX.exec(text)) !== null) {
        if (match.index > lastIndex) {
            parts.push({ value: text.slice(lastIndex, match.index) });
        }
        const expr = match[0];
        parts.push({ value: expr, tier: classifyBigO(expr) });
        lastIndex = match.index + expr.length;
    }

    if (lastIndex === 0) return [{ value: text }];
    if (lastIndex < text.length) {
        parts.push({ value: text.slice(lastIndex) });
    }
    return parts;
}
