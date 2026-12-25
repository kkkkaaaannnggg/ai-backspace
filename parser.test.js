import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEdits, excerpts, prompt, upgradePrompt, needsReview, rebaseEdits } from './parser.js';

test('default prompt permits long single-line edits and upgrades v1.0.4', () => {
    assert.doesNotMatch(prompt, /100 characters/);
    assert.match(prompt, /single line.*regardless of length/);
    const old = prompt.replace(/Keep each deletion[^\n]+/, 'Maximum deletion span: 100 characters on a single line.');
    assert.equal(upgradePrompt(old), prompt);
    assert.equal(upgradePrompt(old + ' custom'), old + ' custom');
});

test('long exact copies require confirmation, including in automatic mode', () => {
    for (const size of [100, 101, 238]) {
        const span = '가'.repeat(size);
        const changes = parseEdits(span + '⟦' + span + '⟧수정');
        assert.equal(changes.result, '수정');
        assert.equal(needsReview(changes), size > 100);
    }
});

test('keep images, updated prose and newly added markers', () => {
    const before = 'Wite⌫white wolf. 왼쪽⟦왼쪽⟧오른쪽.';
    const img = '<img src="test.png" title="a⌫b" data-autopic-id="tag-0">';
    const latest = img + '\nWite⌫white fox. ' + img + ' 왼쪽⟦왼쪽⟧오른쪽. x⌫y';
    const applied = rebaseEdits(before, parseEdits(before), latest);
    assert.equal(applied.result, img + '\nwhite fox. ' + img + ' 오른쪽. x⌫y');
    assert.equal(applied.edits.length, 2);
});

test('skip changed, ambiguous and code-protected targets', () => {
    const before = 'a⌫b c⌫d';
    for (const changed of ['x⌫b', 'a⌫b a⌫b', '`a⌫b`', 'a⌫b a⌫z']) {
        assert.equal(rebaseEdits(before, parseEdits(before), changed + ' c⌫d').result, changed + ' d');
    }
});

test('multi-word item names require an exact full-span copy', () => {
    assert.equal(parseEdits('free Chocolate Frogs⟦Chocolate Frogs⟧Chocoballs').result, 'free Chocoballs');
    assert.equal(parseEdits('free Chocolate Frogs⌫Chocoballs').result, 'free Chocolate Chocoballs');
    assert.equal(parseEdits('free Chocolate Frogs⌫Bars').result, 'free Chocolate Bars');
});

test('the multi-word prompt examples delete the full name', () => {
    for (const [input, output] of [['Red Fox⟦Red Fox⟧Sparrow', 'Sparrow'], ['초록 사과⟦초록 사과⟧배', '배']]) {
        assert.ok(prompt.includes(input));
        assert.equal(parseEdits(input).result, output);
    }
});

test('custom prompts and current defaults survive reload', () => {
    for (const value of ['', 'Custom instructions', prompt]) assert.equal(upgradePrompt(value), value);
});

test('an anachronistic phrase can be replaced inside dialogue', () => {
    const text = '"Mother stood outside with an Extendable Ear⟦an Extendable Ear⟧her ear pressed to the keyhole!"';
    assert.equal(parseEdits(text).result, '"Mother stood outside with her ear pressed to the keyhole!"');
});

test('only the marked dialogue appears, without commands or other paragraphs', () => {
    const text = '</autopic>\n\n"Stuff Quidditch—no, wait⟦—no, wait⟧, well, obviously." Next sentence.';
    const [item, other] = excerpts(parseEdits(text));
    assert.equal(other, undefined);
    assert.equal(item.after, '"Stuff Quidditch, well, obviously."');
    assert.deepEqual(item.parts, [{ text: '"Stuff Quidditch', removed: '—no, wait' }]);
    assert.equal(item.tail, ', well, obviously."');
    assert.doesNotMatch(prompt, /no, wait|I mean/i);
    assert.equal(parseEdits('—no, wait, well.').edits.length, 0);
});

test('group edits by sentence and ignore copied punctuation', () => {
    const text = '앞 문장. 그는 왼쪽으로 돌았다.⟦왼쪽으로 돌았다.⟧오른쪽으로 갔다. 다음 문장.\nA⌫B and C⌫D! 끝.';
    const items = excerpts(parseEdits(text));
    assert.deepEqual(items.map(i => i.after), ['그는 오른쪽으로 갔다.', 'B and D!']);
    assert.equal(items[1].parts.length, 2);
});

test('long run-on text is clipped around the edit', () => {
    const [item] = excerpts(parseEdits('가'.repeat(400) + ' 손목⌫허리 ' + '나'.repeat(400)));
    assert.match(item.after, /^….{1,90}허리.{1,115}…$/u);
});

for (const [input, expected] of [
    ['Wite⌫white', 'white'],
    ['그의 눈은 파랬다⌫회색이었다.', '그의 눈은 회색이었다.'],
    ['그는 그녀의 손목⌫허리를 붙잡았다.', '그는 그녀의 허리를 붙잡았다.'],
    ['He opened the door⟦opened the door⟧closed the window.', 'He closed the window.'],
    ['그는 왼쪽으로 돌았다.⟦왼쪽으로 돌았다.⟧오른쪽으로 돌았다.', '그는 오른쪽으로 돌았다.'],
    ['blue⌫green eyes, Wite⌫white hair', 'green eyes, white hair'],
    ['🙂a⌫b\nx⟦x⟧y', '🙂b\ny'],
    ['`a⌫b` c⌫d', '`a⌫b` d'],
]) test(input, () => assert.equal(parseEdits(input).result, expected));

for (const input of [
    'no, wait', 'Wite—white', 'a⌫', 'a⌫ b', '⌫abc', 'x⟦X⟧y', 'x⟦xx⟧y',
    'x⟦x⟧', 'x⟦x', 'a⌫b⌫c', 'a⟦a⟧b⌫c', 'a⌫b⟦b⟧c',
    '```js\nx⌫y\n```', '~~~\nx⌫y\n~~~', 'a\nb⟦a\nb⟧x',
    'a'.repeat(101) + '⟦' + 'b'.repeat(101) + '⟧b',
]) test('preserve ' + input, () => assert.equal(parseEdits(input).result, input));
