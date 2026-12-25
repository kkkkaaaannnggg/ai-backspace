import { parseEdits, prompt, upgradePrompt, excerpts, needsReview, rebaseEdits } from './parser.js';

const key = 'aiBackspace';
const context = () => globalThis.SillyTavern.getContext();
const ctx = context();
const settings = ctx.extensionSettings[key] ??= { enabled: true, inject: true, depth: 1, auto: false, prompt };
const updatedPrompt = upgradePrompt(settings.prompt);
if (settings.prompt !== updatedPrompt) {
    settings.prompt = updatedPrompt;
    ctx.saveSettingsDebounced();
}
const panel = document.createElement('div');
panel.className = 'aibs inline-drawer';
panel.innerHTML = `
<div class="inline-drawer-toggle inline-drawer-header">
    <b>⌫ AI 백스페이스</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
</div>
<div class="inline-drawer-content">
    <label class="checkbox_label"><input type="checkbox" name="enabled">AI 응답 교정 사용</label>
    <label class="aibs-row">삭제 방식<select class="text_pole" name="auto">
        <option value="false">삭제 전 확인</option><option value="true">자동 삭제</option>
    </select></label>
    <label class="checkbox_label"><input type="checkbox" name="inject">교정 프롬프트 주입</label>
    <label class="aibs-row">주입 깊이<input type="number" class="text_pole" name="depth" min="0" max="999" step="1"><small>0 = 대화 맨 끝</small></label>
    <details><summary>프롬프트 편집 · 시스템 역할</summary>
        <textarea class="text_pole" name="prompt" rows="9" aria-label="교정 프롬프트"></textarea>
        <button class="menu_button" data-action="reset">기본 문구 복원</button>
    </details>
    <div class="aibs-row">
        <button class="menu_button" data-action="history">삭제 내역</button>
        <button class="menu_button" data-action="review">최근 답변 다시 확인</button>
        <button class="menu_button" data-action="test">연습</button>
    </div>
    <small>응답이 끝나면 Wite⌫white → white처럼 교정합니다. 원문은 복원을 위해 해당 채팅 파일에 남습니다.</small>
</div>`;
document.querySelector('#extensions_settings2').append(panel);
const field = name => panel.querySelector('[name="' + name + '"]');
const action = name => panel.querySelector('[data-action="' + name + '"]');

function inject() {
    // SillyTavern extension_prompt_types.IN_CHAT = 1, default role = system.
    context().setExtensionPrompt(key, settings.enabled && settings.inject ? settings.prompt : '', 1, settings.depth);
}

function save() {
    inject();
    context().saveSettingsDebounced();
}

for (const name of ['enabled', 'inject', 'auto', 'depth', 'prompt']) {
    const input = field(name);
    if (input.type === 'checkbox') input.checked = settings[name];
    else input.value = settings[name];
    input.addEventListener(name === 'prompt' ? 'input' : 'change', () => {
        if (name === 'depth') {
            settings.depth = Math.min(999, Math.max(0, Math.trunc(Number(input.value) || 0)));
            input.value = settings.depth;
        } else if (name === 'auto') settings.auto = input.value === 'true';
        else settings[name] = input.type === 'checkbox' ? input.checked : input.value;
        save();
    });
}

function add(parent, tag, text = '', style = '') {
    const element = document.createElement(tag);
    element.className = style;
    element.textContent = text;
    parent.append(element);
    return element;
}

function view(title) {
    const box = document.createElement('div');
    box.className = 'aibs';
    add(box, 'h3', title);
    return box;
}

async function popup(box, confirm, cancel = '취소') {
    const c = context();
    const result = await c.callGenericPopup(box, confirm ? c.POPUP_TYPE.CONFIRM : c.POPUP_TYPE.TEXT, '', {
        okButton: confirm || '닫기', cancelButton: confirm ? cancel : false, wide: true,
    });
    return result === c.POPUP_RESULT.AFFIRMATIVE;
}

function preview(box, changes) {
    if (!changes.edits.length) return add(box, 'p', '교정할 표시가 없습니다.');
    add(box, 'small', '삭제할 부분 · ' + changes.edits.length + '곳');
    for (const { parts, tail, after } of excerpts(changes)) {
        const card = add(box, 'div', '', 'aibs-card');
        const line = add(card, 'div', '', 'aibs-text');
        for (const { text, removed } of parts) {
            line.append(text);
            add(line, 'del', removed);
        }
        line.append(tail);
        add(card, 'small', '교정 후');
        add(card, 'div', after, 'aibs-text aibs-result');
    }
}

function write(id, message, text, history) {
    message.mes = text;
    message.extra ??= {};
    message.extra[key] = history;
    delete message.extra.display_text;
    delete message.extra.token_count;
    const swipe = message.swipe_id;
    if (Number.isInteger(swipe) && Array.isArray(message.swipes)) {
        message.swipes[swipe] = text;
        const info = message.swipe_info?.[swipe];
        if (info) info.extra = structuredClone(message.extra);
    }
    context().updateMessageBlock(id, message);
}

function eligible(m) {
    return m && !m.is_user && !m.is_system && typeof m.mes === 'string';
}

async function processReply(id, type, manual = false) {
    const message = context().chat[id];
    if (!eligible(message) || (!manual && (!settings.enabled || type === 'first_message'))) return;
    const before = message.mes;
    const swipe = message.swipe_id;
    const changes = parseEdits(before);
    if (!changes.edits.length) {
        if (manual) await popup(view('교정할 표시가 없습니다.'));
        return;
    }
    const longSpan = needsReview(changes);
    if (manual || !settings.auto || longSpan) {
        const box = view('⌫ 표시된 부분을 지울까요?');
        if (longSpan) add(box, 'p', '100자를 넘는 삭제 요청이 있어 적용 전에 확인해 주세요.');
        preview(box, changes);
        if (!await popup(box, '삭제 적용', '원문 유지')) return;
    }
    const latest = message.mes;
    const sameReply = context().chat[id] === message && eligible(message) && message.swipe_id === swipe;
    const applied = sameReply ? rebaseEdits(before, changes, latest) : null;
    if (!applied?.edits.length) {
        const notice = view('답변이 바뀌어 교정을 적용하지 않았어요.');
        add(notice, 'p', '현재 답변을 확인한 뒤 ‘최근 답변 다시 확인’을 눌러 주세요.');
        await popup(notice);
        return;
    }
    const previous = type === 'swipe' ? [] : message.extra?.[key] ?? [];
    const record = { before: latest, after: applied.result, removed: applied.edits.map(e => e.removed),
        starts: applied.edits.map(e => e.start), time: Date.now() };
    write(id, message, applied.result, [...previous, record].slice(-10));
    if (manual) await context().saveChat();
    if (applied.edits.length < changes.edits.length) {
        await popup(view('변경되거나 중복된 부분은 건너뛰고 일치하는 부분만 교정했어요.'));
    }
}

function history() {
    const box = view('⌫ 삭제 내역');
    add(box, 'small', '현재 채팅에서 선택한 답변별로 최근 10건까지 표시합니다. 교정 후 내용이 바뀌면 복원할 수 없습니다.');
    let count = 0;
    context().chat.forEach((message, id) => {
        const records = message.extra?.[key];
        if (!eligible(message) || !Array.isArray(records)) return;
        for (const record of records) {
            const card = document.createElement('div');
            card.className = 'aibs-card';
            box.insertBefore(card, box.children[2] ?? null);
            count++;
            add(card, 'small', '#' + id + ' · ' + message.name + ' · ' + new Date(record.time).toLocaleString());
            add(card, 'div', record.removed.join('  /  '), 'aibs-text');
            const details = add(card, 'details');
            add(details, 'summary', '교정한 문장 보기');
            const changes = parseEdits(record.before);
            if (record.starts) changes.edits = changes.edits.filter(e => record.starts.includes(e.start));
            preview(details, { edits: changes.edits, result: record.after });
            const restore = add(card, 'button', '원문 복원', 'menu_button');
            const swipe = message.swipe_id;
            restore.disabled = records.at(-1) !== record || message.mes !== record.after;
            restore.onclick = async () => {
                if (context().chat[id] !== message || message.swipe_id !== swipe || message.mes !== record.after
                    || message.extra?.[key]?.at(-1) !== record) return;
                write(id, message, record.before, records.slice(0, -1));
                restore.disabled = true;
                restore.textContent = '복원됨';
                await context().saveChat();
            };
        }
    });
    if (!count) add(box, 'p', '아직 삭제한 문장이 없습니다.');
    return popup(box);
}

action('history').onclick = history;
action('review').onclick = () => {
    const id = context().chat.findLastIndex(eligible);
    return id < 0 ? popup(view('AI 답변이 없습니다.')) : processReply(id, '', true);
};
action('reset').onclick = async () => {
    if (await popup(view('편집한 프롬프트를 기본 문구로 바꿀까요?'), '복원')) {
        field('prompt').value = settings.prompt = prompt;
        save();
    }
};
action('test').onclick = () => {
    const box = view('⌫ 교정 연습');
    add(box, 'small', '채팅에 저장되지 않습니다. 예시를 직접 바꿔 보세요.');
    const input = add(box, 'textarea', '', 'text_pole');
    input.value = '그는 그녀의 손목⌫허리를 붙잡았다.\n그는 왼쪽으로 돌았다.⟦왼쪽으로 돌았다.⟧오른쪽으로 돌았다.';
    const output = add(box, 'div');
    input.oninput = () => {
        output.replaceChildren();
        preview(output, parseEdits(input.value));
    };
    input.oninput();
    return popup(box);
};

ctx.eventSource.on(ctx.eventTypes.CHAT_CHANGED, inject);
ctx.eventSource.on(ctx.eventTypes.GENERATION_STARTED, inject);
ctx.eventSource.on(ctx.eventTypes.MESSAGE_RECEIVED, (id, type) => processReply(id, type));
inject();
