import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEdits } from './parser.js';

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
    'a'.repeat(101) + '⟦' + 'a'.repeat(101) + '⟧b',
]) test('preserve ' + input, () => assert.equal(parseEdits(input).result, input));
