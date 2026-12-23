export const prompt = `If you notice a mistake in your own reply while writing, silently correct it instead of narrating a correction like "no, wait" or "I mean". Only use these markers for genuine accidental mistakes, never for intentional dialogue, hesitation or stuttering.
For one word (letters or digits), append ⌫ immediately after the mistaken word and write the replacement immediately after it, e.g. Wite⌫white or 손목⌫허리.
For a phrase or punctuation, append ⟦an exact copy of the mistake⟧ and then its replacement, e.g. He opened the door⟦opened the door⟧closed the window. or 그는 왼쪽으로 돌았다.⟦왼쪽으로 돌았다.⟧오른쪽으로 돌았다.
Copy the immediately preceding text exactly, including spacing, case and punctuation, on one line (max 100 characters). No spaces around markers. Never nest or chain corrections. Never manufacture mistakes, explain edits or demonstrate the markers. Otherwise write normally.`;

// Match against the original text, so one deletion cannot enable another.
export function parseEdits(text) {
    const edits = [];
    const markers = /⌫|⟦([^⟦⟧\r\n]{1,100})⟧/gu;
    const word = /[\p{L}\p{N}\p{M}]+$/u;
    const code = /\x60{3}[\s\S]*?(?:\x60{3}|$)|~~~[\s\S]*?(?:~~~|$)|\x60[^\x60\n]*\x60/gu;
    let block = code.exec(text);
    let cursor = 0;
    let result = '';
    for (const match of text.matchAll(markers)) {
        const end = match.index + match[0].length;
        const removed = match[1] ?? text.slice(0, match.index).match(word)?.[0];
        if (!removed?.trim() || !text.startsWith(removed, match.index - removed.length)) continue;
        const start = match.index - removed.length;
        if (start < cursor || /[⌫⟦⟧]/u.test(text[start - 1] ?? '')) continue;
        while (block && block.index + block[0].length <= start) block = code.exec(text);
        if (block && block.index < end) continue;
        const next = text.slice(end);
        if (!next || /^[\s⌫⟦⟧]/u.test(next)) continue;
        if (!match[1] && !/^[\p{L}\p{N}]/u.test(next)) continue;
        if (/^[\p{L}\p{N}\p{M}]+[⌫⟦]/u.test(next)) continue;
        result += text.slice(cursor, start);
        edits.push({ removed, start, end });
        cursor = end;
    }
    return { edits, result: result + text.slice(cursor) };
}
