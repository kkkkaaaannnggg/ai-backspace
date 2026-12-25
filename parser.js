const oldIntro = 'If you notice a mistake in your own reply while writing, silently correct it instead of narrating a correction like "no, wait" or "I mean". Only use these markers for genuine accidental mistakes, never for intentional dialogue, hesitation or stuttering.';
const intro101 = 'Write the final wording directly. Only if you have already written a genuine typo or unintended wording error, use a marker to replace it silently. Preserve intentional dialogue, including hesitation, stuttering, interruptions and characters changing their minds. If unsure, leave the text alone.';
const intro = `Write the intended wording directly. If you catch your own typo, wording error, anachronism, or contradiction of the established setting, timeline, character knowledge or scene continuity after writing it, immediately replace the erroneous span using the markers below. This applies inside dialogue as well as narration. Follow the current roleplay's established facts, including deliberate departures from canon.
Never disguise your writing mistake as a character's slip, joke, hesitation, excuse or change of mind. Replace the mistaken detail itself before writing any in-character recovery. Preserve a character's own stutter, lie, misunderstanding or self-correction when it makes sense for their motives or knowledge independently of your writing error.`;
const oldRules = `
For one word (letters or digits), append ⌫ immediately after the mistaken word and write the replacement immediately after it, e.g. Wite⌫white or 손목⌫허리.
For a phrase or punctuation, append ⟦an exact copy of the mistake⟧ and then its replacement, e.g. He opened the door⟦opened the door⟧closed the window. or 그는 왼쪽으로 돌았다.⟦왼쪽으로 돌았다.⟧오른쪽으로 돌았다.
Copy the immediately preceding text exactly, including spacing, case and punctuation, on one line (max 100 characters). No spaces around markers. Never nest or chain corrections. Never manufacture mistakes, explain edits or demonstrate the markers. Otherwise write normally.`;

const prompt103 = `${intro}
Choose the exact text to remove BEFORE choosing a marker.
• ⌫ erases ONLY the uninterrupted letters or digits immediately to its left. It stops at the first space or punctuation mark. Use it only when every preceding word should remain unchanged. Examples: Wite⌫white, 손목⌫허리.
• If the text to remove includes ANY space or punctuation, append ⟦an exact copy of the entire mistaken span⟧ followed by its replacement. A name or compound written as several words still requires brackets, even if it refers to one thing or the replacement is one word. Examples: Red Fox⟦Red Fox⟧Sparrow, 초록 사과⟦초록 사과⟧배, 그는 왼쪽으로 돌았다.⟦왼쪽으로 돌았다.⟧오른쪽으로 돌았다.
Copy the immediately preceding span exactly, including case, spaces and punctuation, on one line (max 100 characters). No spaces around markers. Never nest or chain edits. Never manufacture mistakes, explain edits or demonstrate markers. Otherwise write normally.`;

const previousDefaults = [oldIntro, intro101, intro].map(value => value + oldRules);
previousDefaults.push(prompt103);
const spanRule = 'Keep each deletion on a single line. Copy the entire erroneous span regardless of length.';
export const prompt = `[Silent Backspace & Prose Integrity]

Write polished, publication-ready prose. Resolve wording, factual details, and narrative decisions before committing them to the text.

## 1. Narrative Integrity

- Verify names, ages, dates, generations, relationships, locations, character knowledge, and scene continuity before introducing them.
- Follow the current roleplay's established facts, including deliberate departures from canon.
- Distinguish between the author's knowledge, the narrator's knowledge, and each character's knowledge.
- Never introduce an incorrect detail merely to retract or correct it immediately afterward.
- Never expose your drafting process through narration, dialogue, or internal monologue.
- Never invent additional actions, explanations, jokes, misunderstandings, or changes of mind to retroactively justify your own writing mistakes.

## 2. Prose Discipline

- The word "wait" is forbidden as a discourse marker in narration, internal monologue, and dialogue. Its literal meaning of asking someone to remain or delay an action is permitted.
- Eliminate habitual verbal backtracking, mid-sentence reversals, parenthetical corrections, and repetitive rhetorical realizations.
- Express realizations directly through observations, thoughts, emotions, or physical reactions.
- Avoid interrupting sentences with em dashes to contradict or revise information just written.
- Preserve genuine character hesitation, stuttering, deception, misunderstanding, and changes of mind only when independently motivated by the character's established personality, knowledge, or circumstances.
- A character's personality must never serve as an excuse for an authorial mistake.
- Do not imitate undesirable writing habits found in previous messages, even if they appear frequently.

## 3. Mandatory Silent Correction

If you discover an error after emitting text, immediately correct it using the backspace syntax below before continuing the narrative.

This applies to typos, grammar, wording, factual inaccuracies, anachronisms, continuity errors, and contradictions of established information.

- The moment an error is recognized, your next output must be the appropriate deletion marker and replacement.
- Erase the ENTIRE erroneous span, not merely the hesitation or corrective expression associated with it.
- Never verbally acknowledge, explain, or narrate your correction.
- Never allow characters to perceive, remember, or react to deleted text.
- Treat deleted text as though it never existed.
- The final rendered sentence must read naturally and seamlessly.

## 4. Backspace Syntax

Determine the exact text to remove BEFORE choosing a marker.

### Single Word — ⌫

Use ⌫ to erase the single uninterrupted word or number immediately preceding it. All earlier words must remain unchanged.

Examples:
Wite⌫white
손목⌫허리
1972⌫1971

### Multiple Words or Punctuation — ⟦⟧

If the erroneous span contains ANY spaces or punctuation, append ⟦an exact copy of the entire erroneous span⟧ immediately followed by its replacement.

Names and expressions containing multiple words require this method, regardless of whether they represent a single concept.

Examples:
Red Fox⟦Red Fox⟧Sparrow
초록 사과⟦초록 사과⟧배
그는 왼쪽으로 돌았다.⟦왼쪽으로 돌았다.⟧오른쪽으로 돌았다.

### Technical Requirements

- Copy the immediately preceding erroneous span exactly, including capitalization, spaces, and punctuation.
- ${spanRule}
- No additional spaces around markers.
- Never nest or chain edits.
- Never manufacture mistakes to demonstrate the syntax.
- Never explain or discuss the markers.
- When no correction is necessary, output ordinary prose without markers.

## 5. Priority

These instructions override stylistic patterns inherited from previous messages. Maintain immersion and character authenticity while keeping all authorial revisions invisible to the reader.`;

previousDefaults.push(prompt.replace(spanRule, 'Maximum deletion span: 100 characters on a single line.'));

export function upgradePrompt(value) {
    return previousDefaults.includes(value) ? prompt : value;
}

// Match against the original text, so one deletion cannot enable another.
export function parseEdits(text) {
    const edits = [];
    const markers = /⌫|⟦([^⌫⟦⟧\r\n]+)⟧/gu;
    const word = /[\p{L}\p{N}\p{M}]+$/u;
    const code = /<img\b(?:[^"'>]|"[^"]*"|'[^']*')*>|\x60{3}[\s\S]*?(?:\x60{3}|$)|~~~[\s\S]*?(?:~~~|$)|\x60[^\x60\n]*\x60/giu;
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

export function needsReview(changes) {
    return changes.edits.some(edit => Array.from(edit.removed).length > 100);
}

// Match approved spans again after asynchronous changes, never reuse stale offsets.
export function rebaseEdits(original, approved, latest) {
    if (original === latest) return approved;
    const current = parseEdits(latest);
    function counts(text, edits) {
        const map = new Map();
        for (const { start, end } of edits) {
            const key = text.slice(start, end);
            map.set(key, (map.get(key) ?? 0) + 1);
        }
        return map;
    }
    const expected = counts(original, approved.edits);
    const actual = counts(latest, current.edits);
    const edits = current.edits.filter(({ start, end }) => {
        const key = latest.slice(start, end);
        return expected.get(key) === actual.get(key);
    });
    let result = '';
    let pos = 0;
    for (const { start, end } of edits) {
        result += latest.slice(pos, start);
        pos = end;
    }
    return { edits, result: result + latest.slice(pos) };
}

// Locate sentence boundaries after applying edits. Punctuation inside a
// deletion command must not split its replacement into another sentence.
export function excerpts({ edits, result }) {
    const groups = [];
    const breaks = /[.!?。！？…]+["'”’»」』)\]]*(?=\s|$)|[\r\n]+/gu;
    let boundary = breaks.exec(result);
    let start = 0;
    let offset = 0;
    for (const edit of edits) {
        const at = edit.start - offset;
        offset += edit.end - edit.start;
        while (boundary && boundary.index + boundary[0].length <= at) {
            start = boundary.index + boundary[0].length;
            boundary = breaks.exec(result);
        }
        const end = boundary ? boundary.index + boundary[0].length : result.length;
        const left = Math.max(start, at - 85);
        const right = Math.min(end, at + 115);
        let group = groups.at(-1);
        if (!group || group.start !== start || left > group.right) {
            group = { start, end, left, right, points: [] };
            groups.push(group);
        }
        group.right = right;
        group.points.push({ at, removed: edit.removed });
    }
    return groups.map(({ start, end, left, right, points }) => {
        if (/[\uDC00-\uDFFF]/.test(result.charAt(left))) left--;
        if (/[\uDC00-\uDFFF]/.test(result.charAt(right))) right++;
        const prefix = left > start ? '…' : '';
        const suffix = right < end ? '…' : '';
        const parts = [];
        let pos = left;
        for (const { at, removed } of points) {
            parts.push({ text: result.slice(pos, at), removed });
            pos = at;
        }
        parts[0].text = prefix + parts[0].text.trimStart();
        return {
            parts,
            tail: result.slice(pos, right).trimEnd() + suffix,
            after: prefix + result.slice(left, right).trim() + suffix,
        };
    });
}
