import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildRosterPrompt, mergeRoster, buildSystemPrompt, buildUserPrompt, samePerson, namesMatch, cardMatchesChar, isMain, parseRoster, rosterFind, applyAnalysis, emptyState, responseBudget, cleanMeme, cleanCharacter, parseAnalysis, carryOwnEdits, mergeSettings, DEFAULT_SETTINGS, TOKENS_MAX, ageFromText, buildPersonaNotePrompt, parsePersonaNote, applyPersonaChoice, PTYPES, TEMPERS, mergeRel, sanitizeLoadedState, safeFace, signed, loreSectionsFor, resetBornOrientChecks, loreText, compactState, buildDreamPrompt, THINKING_MODEL, classifyError, charAge, isMinor, isKinPlatonically, shouldSkipLife, shouldSkipAttraction, thinkingBodyFor, mergeTraits, mergeDream, mergeCharacter, memeRule, mergeGoals, buildWishesPrompt } from '../src/core.js';
import { logInfo, logWarn, logError, getLogs, getLogStats, clearLogs, formatLogText, redactString, sanitizeData } from '../src/logger.js';
import { renderSettingsForm, settingsSchema, applySettingChange } from '../src/settings-ui.js';
import { memeBody, memePost, rumorBody, renderPanel, renderCharacter, renderNpcList, renderClock, renderTabs, renderInfobarHtml, buffNotes, renderShop } from '../src/render.js';
import { normCalendar, fmtDate, fmtTime, parseCalendarAnswer, sceneTimeFix, parseClockCommand, monthGrid, partOfDay, MONTHS_RU, findSkip, atHour, applySkip, buildCustomCalendar, advance, upcoming, buildUserHoliday } from '../src/clock.js';
import { baseUrl, rejectedParamsFromError, rejectedParamFromError, rejectedParamCacheKey, rememberRejectedParam, clearRejectedParamCache, stripRejectedParams, geminiThinkingConfig, chatRequest } from '../src/api.js';
import { THEME_IDS, themeFontUrls } from '../src/themes.js';

let n = 0;
function test(name, fn) {
    fn();
    n++;
}
async function testAsync(name, fn) {
    await fn();
    n++;
}

// 1. Логгер: скрытие секретов и базовые операции
test('logger: redactString скрывает ключи, токены и пароли в URL', () => {
    assert.equal(redactString('Authorization: Bearer secret_tok_123456'), 'Authorization: [СКРЫТО]');
    assert.equal(redactString('key=sk-1234567890abcdef12345'), 'key=[СКРЫТО]');
    assert.equal(redactString('key=AIzaSyA123456789012345678901'), 'key=[СКРЫТО]');
    assert.equal(redactString('https://admin:mysecret@139.100.239.18:8000/'), 'https://[СКРЫТО]@139.100.239.18:8000/');
});

test('logger: sanitizeData скрывает поля apiKey/password/token в объектах', () => {
    const clean = sanitizeData({
        model: 'gemini-3.1-pro',
        apiKey: 'sk-supersecret123456789',
        nested: { password: '123', token: 'abc', ok: 'yes' },
    });
    assert.equal(clean.model, 'gemini-3.1-pro');
    assert.equal(clean.apiKey, '[СКРЫТО]');
    assert.equal(clean.nested.password, '[СКРЫТО]');
    assert.equal(clean.nested.token, '[СКРЫТО]');
    assert.equal(clean.nested.ok, 'yes');
});

test('logger: запись, статистика, экспорт и очистка', () => {
    clearLogs();
    logInfo('lore', 'Старт разбора', { apiKey: 'sk-should-be-hidden-12345', sources: ['card'] });
    logWarn('lore', 'Предупреждение');
    logError('analyze', 'Ошибка сети', { err: new Error('500 fail') });
    const st = getLogStats();
    assert.equal(st.total, 3);
    assert.equal(st.errors, 1);
    assert.equal(st.warns, 1);
    const txt = formatLogText({ version: '1.0.0', apiKey: 'secret' });
    assert.ok(txt.includes('Старт разбора'));
    assert.ok(txt.includes('Ошибка сети'));
    assert.ok(!txt.includes('sk-should-be-hidden'));
    assert.ok(!txt.includes('"secret"'));
    assert.ok(txt.includes('[СКРЫТО]'));
    clearLogs();
    assert.equal(getLogs().length, 0);
});

// 2. Баг мультибота / НПС из лорбука персоны
test('buildRosterPrompt: обычный бот запрещает мультибот и людей из лорбука персоны в main', () => {
    const { system } = buildRosterPrompt([{ title: 'Карточка: Витя', text: 'x' }], 'Ева', 'русском', { multi: false, botName: 'Витя' });
    assert.ok(system.includes('НЕ мультибот'));
    assert.ok(system.includes('максимум 1 имя'));
    assert.ok(system.includes('лорбука персоны игрока'));
});

test('buildRosterPrompt: onlyPersona требует пустой main []', () => {
    const { system } = buildRosterPrompt([{ title: 'Лорбук персоны игрока: Ева', text: 'x' }], 'Ева', 'русском', { multi: false, botName: 'Витя', onlyPersona: true });
    assert.ok(system.includes('пустой массив []'));
});

test('mergeRoster: в обычном боте не добавляет лишнего main из fresh', () => {
    const old = { main: ['Витя'], npc: [] };
    const fresh = { main: ['Витя', 'Подруга из лорбука персоны'], npc: [{ name: 'Лёша' }] };
    const mSingle = mergeRoster(old, fresh, { multi: false });
    assert.deepEqual(mSingle.main, ['Витя']);
    assert.equal(mSingle.npc.length, 1);

    const mMulti = mergeRoster(old, fresh, { multi: true });
    assert.deepEqual(mMulti.main, ['Витя', 'Подруга из лорбука персоны']);
});

// 3. Выборочный разбор
test('buildSystemPrompt: onlyPersona исключает бота', () => {
    const sys = buildSystemPrompt(DEFAULT_SETTINGS, {
        botName: 'Витя',
        userName: 'Ева',
        trackNames: ['Витя'],
        trackPersona: true,
        onlyPersona: true,
        onlyPersonaHasBooks: false,
    });
    assert.ok(sys.includes('ТОЛЬКО ПЕРСОНЫ ИГРОКА (Ева)'));
    assert.ok(sys.includes('Главного персонажа карточки (Витя) и других героев НЕ разбирай'));
});

// 4. Вкладка «Лог ошибок» в настройках
test('settingsSchema: вкладка «Лог ошибок» стоит сразу после «Инфоблок»', () => {
    const ids = settingsSchema({}).map(s => s.id);
    const ibIdx = ids.indexOf('infobar');
    const logIdx = ids.indexOf('log');
    assert.ok(ibIdx >= 0);
    assert.equal(logIdx, ibIdx + 1);

    const htmlDiary = renderSettingsForm(DEFAULT_SETTINGS, { variant: 'diary' });
    assert.ok(htmlDiary.includes('Лог ошибок'));
    assert.ok(htmlDiary.includes('data-kb-action="downloadLog"'));
    assert.ok(htmlDiary.includes('data-kb-action="copyLog"'));
    assert.ok(htmlDiary.includes('data-kb-action="clearLog"'));

    const htmlSt = renderSettingsForm(DEFAULT_SETTINGS, { variant: 'st' });
    assert.ok(htmlSt.includes('Лог ошибок'));
    assert.ok(htmlSt.includes('data-kb-action="downloadLog"'));
});

// 5. Персона не путается с созвучным псевдонимом НПС (Diana vs Даня) + цвет Слоппи в Аське
test('samePerson: Diana совпадает с Diana Rakitina, но НЕ с Даня', () => {
    assert.equal(samePerson('Diana', 'Diana'), true);
    assert.equal(samePerson('Diana Rakitina', 'Diana'), true);
    assert.equal(samePerson('Даня', 'Diana'), false);
});

test('ui.css: в теме Аськи задан контрастный цвет для .kb-sign-nick', () => {
    const css = fs.readFileSync(new URL('../ui.css', import.meta.url), 'utf8');
    assert.ok(css.includes('.kb-panel.kb-theme-icq .kb-sign-nick'));
    assert.ok(css.includes('.kb-panel.kb-theme-icq.kb-dark .kb-sign-nick'));
});

// 6. Склейка дубликатов НПС на английском и русском
test('namesMatch: склеивает EN/RU пары (Hawk/Хоук, Yasen/Ясень, Wyatt/Уайатт) и не путает родственников', () => {
    assert.equal(namesMatch('Irina Hawk', 'Ирина Хоук'), true);
    assert.equal(namesMatch('Daniel Hawk', 'Дэниэл Хоук'), true);
    assert.equal(namesMatch('Dmitry Yasen', 'Дмитрий Ясень'), true);
    assert.equal(namesMatch('Wyatt Hawk', 'Уайатт Хоук'), true);
    assert.equal(namesMatch('Lev Morozov', 'Лев Морозов'), true);
    assert.equal(namesMatch('Ирина Хоук', 'Дэниэл Хоук'), false);
});

test('parseRoster и applyAnalysis: не создают дубликаты одного НПС на EN и RU', () => {
    const ros = parseRoster(JSON.stringify({
        main: ['Wyatt Hawk'],
        npc: [
            { name: 'Lev Morozov', who: 'друг' },
            { name: 'Лев Морозов', who: 'друг' },
            { name: 'Irina Hawk', who: 'мать' },
            { name: 'Ирина Хоук', who: 'мать' },
        ],
    }), 'Diana');
    assert.equal(ros.npc.length, 2);

    const { state } = applyAnalysis(emptyState(), [
        { name: 'Wyatt Hawk', mood: 'спокоен' },
        { name: 'Lev Morozov', mood: 'весел' },
        { name: 'Лев Морозов', mood: 'весел' },
        { name: 'Irina Hawk', mood: 'строга' },
        { name: 'Ирина Хоук', mood: 'строга' },
    ], DEFAULT_SETTINGS.modules, { userName: 'Diana', mains: ['Wyatt Hawk'], maxChars: 10 });
    assert.equal(state.order.length, 3);
});

// 7. Мемы (.kb-mr-row без white-space: nowrap), удаление неразобранных НПС и запрет выдумывать фамилии
test('ui.css: .kb-mr-row b переносит длинный текст и не сплющивает левую колонку', () => {
    const css = fs.readFileSync(new URL('../ui.css', import.meta.url), 'utf8');
    const rowB = css.match(/\.kb-mr-row b\s*\{[^}]*\}/);
    assert.ok(rowB && rowB[0].includes('white-space: normal') && rowB[0].includes('max-width:'));
});

test('render.js и core.js: у неразобранных НПС есть крестик удаления, а промпт запрещает выдумывать фамилии', () => {
    const renderSrc = fs.readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
    const seenBlock = renderSrc.slice(renderSrc.indexOf('for (const e of seenOnly)'), renderSrc.indexOf('const unknownTiles'));
    assert.ok((seenBlock.match(/data-kb-npcx=/g) || []).length >= 2);
    const { system } = buildRosterPrompt([{ title: 'Карточка: Витя', text: 'x' }], 'Ева');
    assert.ok(system.includes('НИКОГДА не выдумывай'));
});

// 8. Бюджет токенов: высокий budgetCap реально даёт запас для думающих моделей и профилей + cutBoost
test('responseBudget: поднятый budgetCap и профиль получают достаточный запас токенов', () => {
    const prof = { ...DEFAULT_SETTINGS, source: 'custom', apiKind: 'profile', budgetMode: 'auto', budgetCap: 32000 };
    assert.equal(responseBudget(prof, { kind: 'chat', mains: 2, npcs: 1, model: 'google/gemini-3.8-flash' }), 32000);
    const defProf = { ...DEFAULT_SETTINGS, source: 'custom', apiKind: 'profile', budgetMode: 'auto', budgetCap: 16000 };
    assert.ok(responseBudget(defProf, { kind: 'chat', mains: 2, npcs: 1, model: 'google/gemini-3.8-flash' }) >= 12000);
    assert.equal(responseBudget(defProf, { kind: 'chat', mains: 1, npcs: 0, model: 'plain-model', boost: 12000 }), 16000);
});

// 9. Защита от поломок перед релизом: без UTF-8 BOM, валидный manifest.json, совпадение версий, целые CSS-фиксы
test('release integrity: нет UTF-8 BOM, валидный manifest.json и версии совпадают', () => {
    const root = new URL('../', import.meta.url);
    const checkFiles = ['manifest.json', 'index.js', 'style.css', 'ui.css', 'src/core.js', 'src/api.js', 'src/clock.js', 'src/render.js', 'src/settings-ui.js', 'src/logger.js', 'src/themes.js', 'src/sound.js'];
    for (const rel of checkFiles) {
        const buf = fs.readFileSync(new URL(rel, root));
        assert.ok(!(buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF), `Найден UTF-8 BOM в ${rel}`);
    }
    const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', root), 'utf8'));
    const indexSrc = fs.readFileSync(new URL('index.js', root), 'utf8');
    const m = indexSrc.match(/const VERSION = '([^']+)'/);
    assert.ok(m && m[1] === manifest.version, `Версия в manifest.json (${manifest.version}) != index.js (${m && m[1]})`);
});

test('release integrity: баланс скобок в ui.css/style.css и ключевые CSS-фиксы на месте', () => {
    const root = new URL('../', import.meta.url);
    for (const rel of ['ui.css', 'style.css']) {
        const css = fs.readFileSync(new URL(rel, root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
        const opens = (css.match(/\{/g) || []).length;
        const closes = (css.match(/\}/g) || []).length;
        assert.equal(opens, closes, `Несовпадение скобок в ${rel}: {=${opens}, }=${closes}`);
    }
    const uiCss = fs.readFileSync(new URL('ui.css', root), 'utf8');
    assert.ok(uiCss.includes('.kb-panel:is(.kb-theme-sims, .kb-theme-vk, .kb-theme-icq)'));
    assert.ok(uiCss.includes('.kb-range-val'));
    assert.ok(uiCss.includes('scrollbar-gutter: stable'));
});

// 10. Мемы не обрываются на 120/160 символах и режутся аккуратно по границе слова
test('cleanMeme: длинные подписи до 320 символов не обрезаются на полуслове', () => {
    const longTop = 'Поставь лайк, если в 2007-м тоже клеила на набережной загадочного челкаря в рваных узкачах: он пафосно кипятил чайник паром от сигареты и читал стихи под дождём';
    const longLine = 'Он отключил все уведомления от свиты, перемазался в золе у топки и молча таскает твою плитку в темноте, пока ты пытаешься вылечить его детскую травму кремом за триста рублей';
    const m = cleanMeme({ format: 'macro', top: longTop, lines: [{ text: longLine }] });
    assert.equal(m.top, longTop);
    assert.equal(m.lines[0].text, longLine);
    const huge = cleanMeme({ format: 'when', top: 'слово '.repeat(80) });
    assert.ok(huge.top.endsWith('…') && huge.top.length <= 320);
});

test('memeBody: в мемах с картинкой рисуется HTML/CSS/SVG-сцена вместо голых эмодзи', () => {
    const html = memeBody({ format: 'when', top: 'Поставь лайк, если в 2007-м кипятил чайник', emoji: '🖤🔥🍵', at: 1 });
    assert.ok(html.includes('kb-meme-scene'));
    assert.ok(html.includes('kb-meme-doodle'));
    assert.ok(!html.includes('🖤🔥🍵'));
});

test('memeBody: рендер всех ключевых форматов без падений, undefined и разрыва 90-е / 5000 руб.', () => {
    const samples = [
        { format: 'macro', top: 'Верх', bottom: 'Низ', at: 1 },
        { format: 'when', top: 'Когда 90-е', emoji: '😎', at: 2 },
        { format: 'menu', title: 'Бизнес-ланч 90-е', lines: [{ text: 'Пельмени', who: '5000 руб.' }, { text: 'Водка', who: '1 труп' }], at: 3 },
        { format: 'priceless', lines: [{ text: 'Выдержка', who: 'Бесценно' }], bottom: 'Для остального есть карта', at: 4 },
        { format: 'receipt', title: 'Чек', lines: [{ text: 'Кофе', who: '200 руб.' }], at: 5 },
        { format: 'tier', title: 'Тир', lines: [{ who: 'S', text: 'Чай' }], at: 6 },
        { format: 'chat', lines: [{ who: 'А', text: 'Привет' }, { who: 'Б', text: 'Да' }], at: 7 },
        { format: 'quote', text: 'Цитата', who: 'Витя', at: 8 },
    ];
    for (const m of samples) {
        const html = memeBody(m);
        assert.ok(html && html.length > 20, `Пустой рендер для ${m.format}`);
        assert.ok(!html.includes('undefined') && !html.includes('NaN'), `Мусор в рендере ${m.format}`);
    }
    const menuHtml = memeBody(samples[2]);
    assert.ok(menuHtml.includes('90\u2011е'));
    assert.ok(menuHtml.includes('5000\u00A0руб.'));
});

test('release integrity: файлы js/css из manifest.json реально существуют', () => {
    const root = new URL('../', import.meta.url);
    const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', root), 'utf8'));
    assert.ok(fs.existsSync(new URL(manifest.js, root)), `Нет файла ${manifest.js}`);
    assert.ok(fs.existsSync(new URL(manifest.css, root)), `Нет файла ${manifest.css}`);
});

test('memeBody: эмодзи в сценках выбирают разные настроения, а не всегда love', () => {
    const cases = [
        ['🔥', 'kb-ms-fire'],
        ['💀', 'kb-ms-cringe'],
        ['😂', 'kb-ms-joy'],
        ['☕', 'kb-ms-cozy'],
        ['😱', 'kb-ms-panic'],
        ['🤔', 'kb-ms-think'],
    ];
    for (const [emoji, cls] of cases) {
        const html = memeBody({ format: 'when', top: 'Нейтральная строка', emoji, at: 1 });
        assert.ok(html.includes(cls), `Для эмодзи ${emoji} ожидался класс ${cls}`);
        assert.ok(!html.includes('kb-ms-love'), `Для эмодзи ${emoji} ошибочно выбрался love`);
    }
});

test('cleanCharacter / parseAnalysis: "mood": null не роняет парсер', () => {
    const c = cleanCharacter({ name: 'Виктор', mood: null, face: 'neutral' });
    assert.equal(c.name, 'Виктор');
    const arr = parseAnalysis(JSON.stringify({ characters: [{ name: 'Виктор', mood: null }] }));
    assert.equal(arr.length, 1);
});

test('cleanMeme & memeBody: bingo сохраняет пустую 5-ю клетку, macro рисует title/text, sale не падает', () => {
    const bingoLines = Array.from({ length: 9 }, (_, i) => ({ text: i === 4 ? '' : `Клетка ${i}` }));
    const bm = cleanMeme({ format: 'bingo', title: 'Бинго', lines: bingoLines });
    assert.equal(bm.format, 'bingo');
    assert.equal(bm.lines.length, 9);
    const bHtml = memeBody(bm);
    assert.ok(bHtml.includes('СВОБОДНО'));

    const macroHtml = memeBody({ format: 'macro', title: 'Заголовок', text: 'Основной текст', at: 1 });
    assert.ok(macroHtml.includes('Заголовок') && macroHtml.includes('Основной текст'));

    const saleHtml = memeBody({ format: 'sale', title: 'Лот', score: 99, lines: [], at: 1 });
    assert.ok(saleHtml.includes('★★★★★') && !saleHtml.includes('undefined'));
});

test('carryOwnEdits: удалённый вручную сон не возвращается при повторном разборе', () => {
    const base = {
        order: ['Виктор'],
        characters: {
            'Виктор': {
                name: 'Виктор',
                dreams: [{ text: 'Новый сон', at: 2 }],
            },
        },
    };
    const own = {
        characters: {
            'Виктор': {
                name: 'Виктор',
                dreams: [],
                edited: { dreams: 5 },
            },
        },
    };
    const merged = carryOwnEdits(base, own, 5);
    assert.equal(merged.characters['Виктор'].dreams.length, 0);
});

test('mergeSettings: maxChars=4 мигрирует один раз, затем сохраняется при maxCharsV2=true', () => {
    assert.equal(mergeSettings({ maxChars: 4 }).maxChars, 12);
    assert.equal(mergeSettings({ maxChars: 4, maxCharsV2: true }).maxChars, 4);
});

test('logger redactString: маскирует секреты в query-параметрах URL', () => {
    const out = redactString('https://api.example.com/v1/chat?api_key=secret123&token=abc&ok=1');
    assert.ok(!out.includes('secret123') && !out.includes('=abc'));
    assert.ok(out.includes('api_key=[СКРЫТО]') && out.includes('token=[СКРЫТО]') && out.includes('ok=1'));
});

test('settings-ui: npcLimit есть в форме, budgetCap зажимается, toasts синхронизирует popups', () => {
    const allFields = settingsSchema(DEFAULT_SETTINGS).flatMap(sec => sec.fields);
    assert.ok(allFields.some(f => f.key === 'npcLimit'), 'Нет поля npcLimit в settingsSchema');
    const s = mergeSettings({});
    applySettingChange(s, { dataset: { kbSet: 'budgetCap' }, type: 'number', value: '9999999' });
    assert.equal(s.budgetCap, TOKENS_MAX);
    applySettingChange(s, { dataset: { kbSet: 'toasts' }, type: 'checkbox', checked: false });
    assert.equal(s.toasts, false);
    assert.equal(s.popups, false);
});

test('settings-ui & core: тумблеры влияния слухов и снов (rumorInject / dreamInject) присутствуют и переключаются', () => {
    assert.equal(DEFAULT_SETTINGS.rumorInject, true);
    assert.equal(DEFAULT_SETTINGS.dreamInject, true);
    const emoSec = settingsSchema(DEFAULT_SETTINGS).find(sec => sec.id === 'emotions');
    assert.ok(emoSec, 'Нет раздела Влияние на ролевую');
    assert.ok(emoSec.fields.some(f => f.key === 'rumorInject'), 'Нет тумблера rumorInject');
    assert.ok(emoSec.fields.some(f => f.key === 'dreamInject'), 'Нет тумблера dreamInject');
    const s = mergeSettings({ rumorInject: false, dreamInject: false });
    assert.equal(s.rumorInject, false);
    assert.equal(s.dreamInject, false);
    applySettingChange(s, { dataset: { kbSet: 'rumorInject' }, type: 'checkbox', checked: true });
    applySettingChange(s, { dataset: { kbSet: 'dreamInject' }, type: 'checkbox', checked: true });
    assert.equal(s.rumorInject, true);
    assert.equal(s.dreamInject, true);
});

test('ageFromText: подтягивает возраст из английских и русских карточек (Age: 21 и др.)', () => {
    assert.equal(ageFromText('Name: Wyatt\nSex: Male\nHeight: 193 cm\nAge: 21\nSkin: Fair'), 21);
    assert.equal(ageFromText('Возраст: 34 года'), 34);
    assert.equal(ageFromText('Ему 27 лет, работает в отделе.'), 27);
    assert.equal(ageFromText('He is 19 years old.'), 19);
    assert.equal(ageFromText('Нет возраста'), null);
});

test('spoilers: настройки, первый экран, стикеры на спойлерных блоках и отдирание', () => {
    assert.equal(DEFAULT_SETTINGS.spoilers, false);
    const mainSec = settingsSchema(DEFAULT_SETTINGS).find(sec => sec.id === 'main');
    assert.ok(mainSec && mainSec.fields.some(f => f.key === 'spoilers'), 'Нет тумблера spoilers в настройках');

    const sOn = mergeSettings({ spoilers: true });
    const sOff = mergeSettings({ spoilers: false });

    // Пустой чат до первого разбора: переключатель спойлеров есть на стартовой, а в шапке нет глазика и тестовых кнопок
    const waitHtml = renderPanel({ state: emptyState(), settings: sOn, theme: 'diary', view: 'main:Виктор', mains: ['Виктор'], npcKeys: [], roster: null });
    assert.ok(waitHtml.includes('kb-quick-spoilers') && waitHtml.includes('data-kb-quick="spoilers:on" aria-pressed="true"'));
    assert.ok(!waitHtml.includes('kb-tool kb-spoilers') && !waitHtml.includes('kb-vol-test') && !waitHtml.includes('data-kb-test'));

    const bot = {
        name: 'Виктор',
        g: 'm',
        mood: 'спокоен',
        dream: { title: 'Скрытая тайна прошлого', steps: [{ text: 'Шаг 1', done: false }] },
        fears: [{ text: 'Потерять её', strength: 2, status: 'active' }],
        traits: [{ name: 'Скрытный', kind: 'base', about: 'Черта' }],
        ptype: 'INTJ',
        ptypeNote: 'На самом деле работает на два фронта',
        life: { marry: 'yes', kids: 'love', own: 'want', why: 'Секрет семьи из лорбука' },
    };
    const mods = Object.assign({}, DEFAULT_SETTINGS.modules, { life: true, dream: true, fears: true, traits: true, ptype: true });

    // При выключенных спойлерах ни одного стикера нет
    const offHtml = renderCharacter(bot, mods, 'diary', { key: 'Виктор', spoilers: false });
    assert.ok(!offHtml.includes('kb-spoiler-sticker'));

    // При включённых спойлерах закрыты life.why, dream и ptypeNote, но НЕ страхи и черты
    const onHtml = renderCharacter(bot, mods, 'diary', { key: 'Виктор', spoilers: true });
    assert.ok(onHtml.includes('data-kb-peel="life_why:виктор"'));
    assert.ok(onHtml.includes('data-kb-peel="dream:виктор"'));
    assert.ok(onHtml.includes('data-kb-peel="ptype_note:виктор"'));
    assert.ok(onHtml.includes('Потерять её') && !onHtml.includes('data-kb-peel="fears:'));
    assert.ok(onHtml.includes('Скрытный') && !onHtml.includes('data-kb-peel="traits:'));

    // На вкладке персоны игрока стикеры не лепятся
    const pcHtml = renderCharacter(bot, mods, 'diary', { key: 'Ева', persona: true, spoilers: true });
    assert.ok(!pcHtml.includes('kb-spoiler-sticker'));

    // При spoilersOpen стикер отдирается и появляется кнопка повторного закрытия
    const peeledHtml = renderCharacter(bot, mods, 'diary', { key: 'Виктор', spoilers: true, spoilersOpen: { 'life_why:виктор': true } });
    assert.ok(!peeledHtml.includes('data-kb-peel="life_why:виктор"'));
    assert.ok(peeledHtml.includes('data-kb-repeel="life_why:виктор"'));
    assert.ok(peeledHtml.includes('data-kb-peel="dream:виктор"'));

    // Список НПС: компактные стикеры, скрытие статуса «нет в живых», фильтрация неупомянутых knownBefore бота
    const katya = { name: 'Катя', g: 'f', dead: true, who: 'Погибшая студентка', met: true };
    const slava = { name: 'Слава', g: 'm', mood: 'спокоен', who: 'Эмо-поэт', met: true };
    const npcState = { order: ['Катя', 'Слава'], characters: { 'Катя': katya, 'Слава': slava } };
    const rosterMock = {
        multi: false,
        npc: [
            { name: 'Катя', g: 'f', dead: true, who: 'Погибшая студентка' },
            { name: 'Слава', g: 'm', who: 'Эмо-поэт' },
            { name: 'СкрытыйБрат', g: 'm', rel: 'брат', who: 'Тайный брат из лорбука' },
        ],
        find: k => rosterMock.npc.find(x => x.name === k) || null,
    };
    const npcOn = renderNpcList({ state: npcState, npcKeys: ['Катя', 'Слава'], roster: rosterMock, spoilers: true });
    assert.ok(npcOn.includes('data-kb-peel="npc_who:катя"'));
    assert.ok(npcOn.includes('data-kb-peel="npc_who:слава"'));
    assert.ok(!npcOn.includes('нет в живых'), 'При закрытом стикере у НПС статус «нет в живых» должен быть скрыт');
    assert.ok(!npcOn.includes('СкрытыйБрат'), 'Неупомянутый НПС из лорбука бота не должен вылезать при spoilers=true');

    const npcKatyaOpen = renderNpcList({ state: npcState, npcKeys: ['Катя', 'Слава'], roster: rosterMock, spoilers: true, spoilersOpen: { 'npc_who:катя': true } });
    assert.ok(!npcKatyaOpen.includes('data-kb-peel="npc_who:катя"'));
    assert.ok(npcKatyaOpen.includes('нет в живых'), 'После отдирания стикера статус «нет в живых» показывается');
});

// 13. Ручной выбор типа личности (MBTI) и темперамента (кнопки как у зодиака, умный возврат к Авто, замок и заметка)
test('MBTI и темперамент: кнопки-перья, умное Авто с возвратом, замок и заметка под персонажа', () => {
    const mods = Object.assign({}, DEFAULT_SETTINGS.modules, { ptype: true });
    // Пустая карточка персоны показывает кнопки выбора в стиле Знака зодиака (без встроенного <select>)
    const emptyPc = { name: 'Ева', g: 'f', persona: true };
    const hEmpty = renderCharacter(emptyPc, mods, 'diary', { key: 'Ева', persona: true });
    assert.ok(hEmpty.includes('class="kb-born-edit kb-pc-edit" data-kb-ptype="Ева"'));
    assert.ok(hEmpty.includes('class="kb-born-edit kb-pc-edit" data-kb-temper="Ева"'));
    assert.ok(!hEmpty.includes('data-kb-ptype="Ева"') || !hEmpty.includes('<select data-kb-ptype'));
    assert.ok(hEmpty.includes('Тип не выбран'));
    assert.ok(hEmpty.includes('Не выбран'));

    // В открытом дневнике в шапке нет глазика и тестовых пунктов
    const stFull = applyAnalysis(emptyState(), [{ name: 'Виктор', g: 'm', mood: 'спокоен' }], mods, { botName: 'Виктор' }).state;
    const fullHtml = renderPanel({ state: stFull, settings: mergeSettings({ spoilers: true }), theme: 'diary', view: 'main:Виктор', mains: ['Виктор'], npcKeys: [], roster: null });
    assert.ok(!fullHtml.includes('kb-tool kb-spoilers') && !fullHtml.includes('kb-vol-test') && !fullHtml.includes('data-kb-test'));

    // После ручного выбора карточки показывают описание в роде персонажа, пометку «вручную» и статус генерации
    const manualPc = { name: 'Ева', g: 'f', persona: true, ptype: 'ENFP-T', ptypeManual: true, temper: 'choleric', temperManual: true };
    const hManual = renderCharacter(manualPc, mods, 'diary', { key: 'Ева', persona: true, noteBusy: 'temper:Ева' });
    assert.ok(hManual.includes('Активист') && hManual.includes('Энтузиастка') && hManual.includes('Беспокойная'));
    assert.ok(hManual.includes('Холерик') && hManual.includes('Быстрая и горячая'));
    assert.ok(hManual.includes('· вручную'));
    assert.ok(hManual.includes('Подбираю описание под персонажа'));

    // Умный выбор «Авто» (applyPersonaChoice):
    // 1) если ранее было значение от разбора (Auto), при выборе руками запоминается ptypeAuto, а возврат на «Авто» мгновенно его возвращает
    const aiChar = { name: 'Ева', g: 'f', ptype: 'INFJ-A', ptypeNote: 'Тихо считывает чужие паузы.' };
    const toManual = applyPersonaChoice(aiChar, 'ptype', 'ENFP-T');
    assert.equal(toManual.changed, true);
    assert.equal(toManual.needNote, true);
    assert.equal(aiChar.ptypeManual, true);
    assert.deepEqual(aiChar.ptypeAuto, { value: 'INFJ-A', note: 'Тихо считывает чужие паузы.' });
    const backAuto = applyPersonaChoice(aiChar, 'ptype', '');
    assert.equal(backAuto.changed, true);
    assert.equal(backAuto.restored, true);
    assert.equal(aiChar.ptype, 'INFJ-A');
    assert.equal(aiChar.ptypeNote, 'Тихо считывает чужие паузы.');
    assert.ok(!aiChar.ptypeManual);

    // 2) если разбора не было, возврат на «Авто» очищает значение и оставляет пустым до следующего анализа
    const unanalyzed = { name: 'Новый', g: 'm' };
    applyPersonaChoice(unanalyzed, 'temper', 'choleric');
    assert.equal(unanalyzed.temper, 'choleric');
    assert.equal(unanalyzed.temperManual, true);
    const cleared = applyPersonaChoice(unanalyzed, 'temper', '');
    assert.equal(cleared.changed, true);
    assert.equal(cleared.restored, false);
    assert.equal(unanalyzed.temper, undefined);
    assert.ok(!unanalyzed.temperManual);

    // carryOwnEdits и applyAnalysis сохраняют как ручной выбор, так и сохранённое Авто-значение
    const baseSt = applyAnalysis(emptyState(), [{ name: 'Ева', g: 'f', ptype: 'ISTJ-A', ptypeNote: 'ИИ-версия.', temper: 'phlegmatic', mood: 'спокойна' }], mods, { persona: true, userName: 'Ева' }).state;
    const editedOwn = JSON.parse(JSON.stringify(baseSt));
    applyPersonaChoice(editedOwn.characters['Ева'], 'ptype', 'ENFP-T');
    editedOwn.characters['Ева'].ptypeNote = 'Живёт порывами.';
    const carried = carryOwnEdits(baseSt, editedOwn, 5);
    assert.equal(carried.characters['Ева'].ptype, 'ENFP-T');
    assert.equal(carried.characters['Ева'].ptypeManual, true);
    assert.equal(carried.characters['Ева'].ptypeAuto?.value, 'ISTJ-A');
    const reapplied = applyAnalysis(carried, [{ name: 'Ева', g: 'f', ptype: 'INTJ-A', temper: 'melancholic', mood: 'собрана' }], mods, { persona: true, userName: 'Ева', rebuild: true }).state;
    assert.equal(reapplied.characters['Ева'].ptype, 'ENFP-T', 'Модель не должна перезаписывать вручную выбранный MBTI');
    const promptU = buildUserPrompt({ botName: 'Виктор', userName: 'Ева' }, reapplied, mods);
    assert.ok(promptU.includes('ptype_locked') && promptU.includes('ENFP-T'));

    // Промпт и парсер индивидуальной заметки
    const pNote = buildPersonaNotePrompt(manualPc, 'ptype', { persona: 'Смелая студентка-художница' }, 'русском');
    assert.ok(pNote.system.includes('ENFP-T') && pNote.system.includes('женский (она)'));
    assert.ok(pNote.user.includes('Смелая студентка-художница'));
    assert.equal(parsePersonaNote('{"note": "Загорается новой идеей раньше, чем успевает всё взвесить."}'), 'Загорается новой идеей раньше, чем успевает всё взвесить.');
    assert.equal(parsePersonaNote('```json\n{"note": "Короткая заметка."}\n```'), 'Короткая заметка.');
});

// 14. Карточки с тегами/подзаголовками в названии не уводят главного героя в НПС
test('cardMatchesChar & isMain: карточки с тегами («Andrew  first meet» и др.) и защита от ложных склеек', () => {
    assert.equal(cardMatchesChar('Andrew Jones', 'Andrew  first meet'), true);
    assert.equal(isMain('Andrew Jones', ['Andrew  first meet']), true);
    assert.equal(cardMatchesChar('Claude Bass', 'Andrew  first meet'), false);
    assert.equal(cardMatchesChar('Emily Jones', 'Andrew  first meet'), false);

    assert.equal(cardMatchesChar('Ajax Darkh', 'Ajax ALT  clingy bf'), true);
    assert.equal(cardMatchesChar('Аякс Дарх', 'Ajax ALT  clingy bf'), true);
    assert.equal(cardMatchesChar('David', 'Ajax ALT  clingy bf'), false);

    assert.equal(cardMatchesChar('Percival Sinclair', 'Your Amnesic Husband  Percival'), true);
    assert.equal(cardMatchesChar('Персиваль Синклер', 'Your Amnesic Husband  Percival'), true);
    assert.equal(cardMatchesChar('Elena Sinclair', 'Your Amnesic Husband  Percival'), false);
    assert.equal(cardMatchesChar('Mother', 'Your Amnesic Husband  Percival'), false);

    assert.equal(cardMatchesChar('River Smith', 'RIVER  THE VAULT'), true);

    // Обычные двусловные имена без тегов и родственники НЕ склеиваются
    assert.equal(isMain('Ирина Соколова', ['Иван Соколов']), false);
    assert.equal(isMain('Иван Петров', ['Иван Соколов']), false);
    assert.equal(isMain('Дэниэл Хоук', ['Ирина Хоук']), false);

    // mergeRoster в !multi режиме заменяет теговое название карточки реальным именем героя и не пускает второго main
    const updated = mergeRoster({ main: ['Andrew  first meet'], npc: [] }, { main: ['Andrew Jones', 'Claude Bass'], npc: [{ name: 'Andrew Jones' }, { name: 'Claude' }] }, { multi: false });
    assert.deepEqual(updated.main, ['Andrew Jones']);
    assert.ok(!updated.npc.some(e => e.name === 'Andrew Jones'), 'Главный герой не должен дублироваться в НПС');
    assert.ok(updated.npc.some(e => e.name === 'Claude'));
});

// 15. Комплексная матрица: 48 пар EN<->RU, защита односкриптовых созвучий, дедуп гг/НПС/мультибот/персона
test('полная защита границ главный <-> НПС (EN/RU, созвучия, дедупликация, мультибот, персона)', () => {
    // Все 48 распространённых EN <-> RU пар имён должны совпадать в namesMatch и isMain
    const enRuPairs = [
        ['Эндрю', 'Andrew'], ['Энтони', 'Anthony'], ['Эшли', 'Ashley'], ['Эмбер', 'Amber'], ['Элис', 'Alice'], ['Алиса', 'Alice'],
        ['Джон', 'John'], ['Джейк', 'Jake'], ['Джек', 'Jack'], ['Джеймс', 'James'], ['Джексон', 'Jackson'], ['Джейсон', 'Jason'],
        ['Джулиан', 'Julian'], ['Джессика', 'Jessica'], ['Джошуа', 'Joshua'], ['Джереми', 'Jeremy'], ['Джозеф', 'Joseph'],
        ['Генри', 'Henry'], ['Гарри', 'Harry'], ['Гектор', 'Hector'],
        ['Томас', 'Thomas'], ['Теодор', 'Theodore'], ['Мэттью', 'Matthew'],
        ['Чарльз', 'Charles'], ['Чарли', 'Charlie'], ['Чейз', 'Chase'], ['Кристофер', 'Christopher'],
        ['Уильям', 'William'], ['Уайатт', 'Wyatt'], ['Винсент', 'Vincent'], ['Люциан', 'Lucian'],
        ['Кайл', 'Kyle'], ['Кейт', 'Kate'], ['Клэр', 'Claire'], ['Клод', 'Claude'], ['Зак', 'Zach'],
        ['Саймон', 'Simon'], ['Сайлас', 'Silas'], ['Сэм', 'Sam'], ['Аякс', 'Ajax'], ['Персиваль', 'Percival'],
        ['Хоук', 'Hawk'], ['Ясень', 'Yasen'], ['Дамиан', 'Damian'], ['Кассиан', 'Cassian'], ['Ривер', 'River'], ['Дэниэл', 'Daniel'], ['Ева', 'Eva'],
    ];
    for (const [ru, en] of enRuPairs) {
        assert.equal(namesMatch(ru, en), true, `namesMatch(${ru}, ${en}) должен совпадать`);
        assert.equal(isMain(ru, [en]), true, `isMain(${ru}, [${en}]) должен совпадать`);
    }
    assert.equal(isMain('Эндрю Джонс', ['Andrew  first meet']), true);
    assert.equal(isMain('Джон Смит', ['John  roommate']), true);
    assert.equal(isMain('Генри Уолш', ['Henry  college']), true);
    assert.equal(cardMatchesChar('Andrew Jones', '🥀 Andrew | first meet'), true);

    // Ноль ложных срабатываний на односкриптовых созвучиях, родственниках и межъязыковых разных именах
    for (const [a, b] of [
        ['Tim', 'Tom'], ['Кейт', 'Катя'], ['Лена', 'Лина'], ['Бен', 'Бонни'], ['Даня', 'Диана'],
        ['Ирина Соколова', 'Иван Соколов'], ['Emily Jones', 'Andrew  first meet'], ['Эмили Джонс', 'Andrew  first meet'],
        ['Виктор Петров', 'Виктор Громов'], ['Mother', 'Your Amnesic Husband  Percival'], ['Мама', 'Your Amnesic Husband  Percival'],
        ['Марина', 'Mark'], ['Генри', 'Harry'], ['Эндрю', 'Emily'], ['Джейк', 'John'], ['Аякс', 'Alex'],
    ]) {
        assert.equal(isMain(a, [b]), false, `НПС «${a}» НЕ должен попадать в главные «${b}»`);
    }

    // applyAnalysis не плодит дубль главного героя при смене написания («Andrew  first meet» -> «Andrew Jones» -> «Эндрю Джонс»),
    // не вешает на главного met/dead, и держит Клода с Эмили в НПС
    const mods = Object.assign({}, DEFAULT_SETTINGS.modules);
    const mains = ['Andrew Jones', 'Andrew  first meet'];
    let st = applyAnalysis(emptyState(), [
        { name: 'Andrew  first meet', g: 'm', mood: 'напряжён', met: false, dead: true },
        { name: 'Юкико', g: 'f', mood: 'спокойна', met: false, dead: true },
        { name: 'Claude Bass', g: 'm', mood: 'весел', who: 'друг Эндрю', met: true },
    ], mods, { userName: 'Юкико', persona: true, mains }).state;
    st = applyAnalysis(st, [
        { name: 'Andrew Jones', g: 'm', mood: 'смягчился' },
        { name: 'Emily Jones', g: 'f', mood: 'спокойна', who: 'сестра Эндрю', met: false },
    ], mods, { userName: 'Юкико', persona: true, mains }).state;
    st = applyAnalysis(st, [
        { name: 'Эндрю Джонс', g: 'm', mood: 'доволен' },
    ], mods, { userName: 'Юкико', persona: true, mains }).state;
    const nonPcMains = st.order.filter(k => k !== 'Юкико' && isMain(k, mains));
    assert.equal(nonPcMains.length, 1, 'Главный герой должен объединиться в одну карточку без дублей');
    assert.equal(st.characters[nonPcMains[0]].met, undefined);
    assert.equal(st.characters[nonPcMains[0]].dead, undefined);
    assert.equal(st.characters['Юкико'].persona, true);
    assert.equal(st.characters['Юкико'].met, undefined);
    assert.equal(st.characters['Юкико'].dead, undefined);
    assert.ok(st.order.includes('Claude Bass') && !isMain('Claude Bass', mains));
    assert.ok(st.order.includes('Emily Jones') && !isMain('Emily Jones', mains));

    // Мультибот: два главных героя (включая созвучных Том/Тим) не склеиваются, НПС не лезут в главные
    const multiMains = ['Том Райдер', 'Тим Коул', 'Лукаш', 'Макс'];
    const stMulti = applyAnalysis(emptyState(), [
        { name: 'Том Райдер', g: 'm', mood: 'сосредоточен' },
        { name: 'Тим Коул', g: 'm', mood: 'взволнован' },
        { name: 'Борис', g: 'm', mood: 'угрюм', who: 'охранник' },
        { name: 'Клер', g: 'f', mood: 'бодра', who: 'бармен' },
    ], mods, { userName: 'Юкико', persona: true, mains: multiMains }).state;
    assert.ok(stMulti.order.includes('Том Райдер') && stMulti.order.includes('Тим Коул'));
    assert.equal(isMain('Борис', multiMains), false);
    assert.equal(isMain('Клер', multiMains), false);
    assert.equal(applyAnalysis(stMulti, [{ name: 'Юкико', g: 'f', mood: 'удивлена' }], mods, { userName: 'Юкико', persona: true, mains: multiMains }).state.characters['Юкико'].persona, true);

    // Главный герой мультибота не должен отбрасываться лимитом maxChars, даже если до него уже разобраны НПС
    const stCapped = applyAnalysis(emptyState(), [
        { name: 'Борис', g: 'm', mood: 'угрюм', who: 'охранник' },
        { name: 'Клер', g: 'f', mood: 'бодра', who: 'бармен' },
        { name: 'Том Райдер', g: 'm', mood: 'сосредоточен' },
        { name: 'Тим Коул', g: 'm', mood: 'взволнован' },
    ], mods, { userName: 'Юкико', persona: true, maxChars: 2, mains: ['Том Райдер', 'Тим Коул'] }).state;
    assert.ok(stCapped.order.includes('Том Райдер') && stCapped.order.includes('Тим Коул'), 'Главные герои мультибота не должны резаться по maxChars');

    // buildSystemPrompt для мультибота явно перечисляет всех главных героев как обязательных (но не склеивает теги одиночной карточки)
    const multiPrompt = buildSystemPrompt(DEFAULT_SETTINGS, { userName: 'Юкико', botName: 'Squad', mainNames: ['Том Райдер', 'Тим Коул'] });
    assert.ok(multiPrompt.includes('Том Райдер, Тим Коул') && multiPrompt.includes('обязательно верни КАЖДОГО'));
    const singleTagPrompt = buildSystemPrompt(DEFAULT_SETTINGS, { userName: 'Юкико', botName: 'Andrew  first meet', mainNames: ['Andrew Jones', 'Andrew  first meet'] });
    assert.ok(!singleTagPrompt.includes('обязательно верни КАЖДОГО'));
});

// 16. Переключатель режима «в мультибот / в обычный» под наклейкой НПС
test('переключатель режима карточки (в мультибот / в обычный) под стикером НПС', () => {
    const sPts = mergeSettings({ points: true, showNpc: true });

    // На пустом экране приветствия (до первого разбора) кнопка под НПС не дублируется — переключатель уже есть на стартовой
    const waitHtml = renderPanel({ state: emptyState(), settings: sPts, theme: 'diary', view: 'main:Виктор', mains: ['Виктор'], npcKeys: [], roster: null });
    assert.ok(!waitHtml.includes('data-kb-multi-toggle'));
    assert.ok(waitHtml.includes('data-kb-multi="1"'));

    // На заполненной обычной карточке кнопка «в мультибота» стоит НАД НПС, а «вернуть блоки» — ПОД НПС
    const stMain = { order: ['Виктор', 'Слава'], characters: { 'Виктор': { name: 'Виктор', g: 'm', mood: 'спокоен' }, 'Слава': { name: 'Слава', g: 'm', mood: 'мрачен', who: 'поэт', met: true } } };
    const singleHtml = renderPanel({ state: stMain, settings: Object.assign({}, sPts, { blockOrder: ['traits', 'mood'] }), theme: 'diary', view: 'main:Виктор', mains: ['Виктор'], npcKeys: ['Слава'], roster: { multi: false, at: 1, main: ['Виктор'], npc: [] } });
    assert.ok(singleHtml.includes('class="kb-npc-col"') && singleHtml.includes('data-kb-multi-toggle="1"') && singleHtml.includes('в мультибота'));
    const multiPos = singleHtml.indexOf('data-kb-multi-toggle="1"');
    const npcPos = singleHtml.indexOf('class="kb-npc-sticker');
    const resetPos = singleHtml.indexOf('data-kb-order-reset');
    assert.ok(multiPos > 0 && npcPos > multiPos && resetPos > npcPos, 'Порядок в .kb-npc-col: сначала переключатель мультибота, затем НПС, затем «вернуть блоки»');

    // На карточке-рассказчике без главных героев кнопка над НПС НЕ висит, а на месте главного героя слева — скетчевый стикер с кнопкой «Выбрать героя»
    const stNarr = { order: ['Кай', 'Лира'], characters: { 'Кай': { name: 'Кай', g: 'm', mood: 'язвителен', who: 'алхимик', met: true }, 'Лира': { name: 'Лира', g: 'f', mood: 'приветлива', who: 'травница', met: true } }, purse: 145 };
    const narrHtml = renderPanel({ state: stNarr, settings: sPts, theme: 'diary', view: 'npc', mains: [], npcKeys: ['Кай', 'Лира'], roster: { multi: false, at: 1, main: [], npc: [] } });
    assert.ok(!narrHtml.includes('data-kb-multi-toggle="1"'), 'Без главных героев кнопка над НПС скрыта');
    assert.ok(narrHtml.includes('class="kb-nomain-sticker"') && narrHtml.includes('data-kb-pick-main="1"') && narrHtml.includes('Нет главного героя') && narrHtml.includes('Выбрать героя') && narrHtml.includes('kb-nomain-arrow'));
    assert.ok(!narrHtml.includes('data-kb-view="shop:Кай"'));

    // В режиме мультибота кнопка НАД НПС активна и предлагает вернуться «в обычную»
    const multiHtml = renderPanel({ state: stMain, settings: sPts, theme: 'diary', view: 'main:Виктор', mains: ['Виктор'], npcKeys: ['Слава'], roster: { multi: true, picked: true, at: 1, main: ['Виктор'], pickedMain: ['Виктор'], npc: [] } });
    assert.ok(multiHtml.includes('class="kb-multi-switch on" data-kb-multi-toggle="1"') && multiHtml.includes('в обычную'));

    // В pickMainsDialog больше нет кнопки «Как предложила модель»
    const idxSrc = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
    assert.ok(!idxSrc.includes('Как предложила модель'), 'Кнопку «Как предложила модель» убрали — пользователь выбирает главных сам');

    // В групповых чатах переключателя нет
    const groupHtml = renderPanel({ state: stMain, settings: sPts, theme: 'diary', view: 'main:Виктор', mains: ['Виктор'], npcKeys: ['Слава'], roster: { multi: false }, isGroup: true });
    assert.ok(!groupHtml.includes('data-kb-multi-toggle'));

    // При выключенных НПС (showNpc: false) переключатель всё равно остаётся в .kb-npc-col
    const noNpcHtml = renderPanel({ state: stMain, settings: mergeSettings({ showNpc: false }), theme: 'diary', view: 'main:Виктор', mains: ['Виктор'], npcKeys: ['Слава'], roster: { multi: false } });
    assert.ok(noNpcHtml.includes('data-kb-multi-toggle="1"'));
});

// 17. Очки отношений при свайпе, защита от резкого роста и скрытие «день 1» без даты
test('анти-инфляция rel, изоляция свайпов и скрытие «день 1»', () => {
    // bare changed: true без причины не увеличивает шаг; положительный сдвиг даже с причиной ограничен <= 12; предательство по-прежнему роняет сильно
    const rNoWhy = mergeRel({ friend: 10, romance: 5 }, { friend: 90, romance: 90, changed: true });
    assert.ok(rNoWhy.rel.friend - 10 <= 8 && rNoWhy.rel.romance - 5 <= 8, 'changed без why не даёт большого скачка');
    const rBigPos = mergeRel({ friend: 10, romance: 10 }, { friend: 90, romance: 90, changed: true, why: 'поцелуй' });
    assert.ok(rBigPos.rel.friend - 10 <= 12 && rBigPos.rel.romance - 10 <= 12, 'положительный сдвиг за раз ограничен <= 12');
    const rBetray = mergeRel({ friend: 70, romance: 60 }, { friend: 10, romance: 0, changed: true, why: 'предательство' });
    assert.ok(rBetray.rel.friend <= 50 && rBetray.rel.romance <= 40, 'предательство роняет шкалы заметно');

    // Инструкция модели просит оценивать только самое последнее сообщение
    const sys = buildSystemPrompt(DEFAULT_SETTINGS, { userName: 'Люба', botName: 'Валера', mainNames: ['Валера'] });
    assert.ok(sys.includes('ТОЛЬКО самое последнее сообщение'));

    // 5 последовательных свайпов одного и того же сообщения читают базу строго от прошлого сообщения и не накапливают rel
    const prevState = applyAnalysis(emptyState(), [{ name: 'Валера', g: 'm', mood: 'спокоен', rel: { friend: 15, romance: 10 } }], DEFAULT_SETTINGS.modules, { userName: 'Люба', mains: ['Валера'] }).state;
    let swipeState = null;
    for (let sid = 0; sid < 5; sid++) {
        swipeState = applyAnalysis(prevState, [{ name: 'Валера', g: 'm', mood: 'теплеет', rel: { friend: 80, romance: 80 } }], DEFAULT_SETTINGS.modules, { userName: 'Люба', mains: ['Валера'], mesId: 62 }).state;
    }
    assert.ok(swipeState.characters['Валера'].rel.romance <= 18, `Романтика за 5 свайпов не должна скапливаться (получили ${swipeState.characters['Валера'].rel.romance})`);

    // Проверка изоляции свайпов в index.js: неразмеченный клон swipe_info[1] не совпадает со свайпом 1, renderPanelNow не ссылается на несуществующий c.groupId
    const indexSrc = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
    assert.ok(indexSrc.includes('(fromSwipe.sid ?? 0) === sid'), 'recordOf/clockRecOf не должны принимать чужую запись без sid за текущий свайп');
    assert.ok(!indexSrc.includes('isGroup: !!c.groupId'), 'В renderPanelNow не должно быть обращения к необъявленной переменной c');
    assert.ok(indexSrc.includes('isGroup: !!ctx().groupId'));

    // Карточка без даты (type === 'days'): дата в часах и инфоблоке пустая, «день 1» не показывается, а реальные даты сохраняются
    const daysCal = normCalendar({ type: 'days' });
    const tDays = { d: 1, h: 12, mi: 0 };
    assert.equal(fmtDate(daysCal, tDays), 'день 1'); // внутреннее форматирование не ломаем
    const clkDaysHtml = renderClock({ cal: daysCal, t: tDays, draft: tDays, time: fmtTime(tDays), part: 'день', date: '', draftDate: '' });
    assert.ok(clkDaysHtml.includes('12:00') && clkDaysHtml.includes('день') && !clkDaysHtml.includes('день 1') && !clkDaysHtml.includes('kb-clock-date'));
    const ibDaysHtml = renderInfobarHtml({ clock: { t: tDays, time: '12:00', part: 'день', date: '', wx: null, today: [] }, cast: [], show: { time: true, date: true, clockOn: true } }, 'diary');
    assert.ok(ibDaysHtml.includes('12:00') && !ibDaysHtml.includes('день 1') && !ibDaysHtml.includes('kb-ib-date'));

    const realCal = normCalendar({ type: 'greg' });
    const tReal = { y: 1996, m: 10, d: 8, h: 14, mi: 30 };
    const clkRealHtml = renderClock({ cal: realCal, t: tReal, draft: tReal, time: '14:30', part: 'день', date: fmtDate(realCal, tReal), draftDate: fmtDate(realCal, tReal) });
    assert.ok(clkRealHtml.includes('14:30') && clkRealHtml.includes('вторник, 8 октября 1996'));
});

// 18. Переключение Обычная <-> Мультибот: повышение НПС «понаслышке», сохранность данных, защита аватара и отмена
test('мультибот <-> обычная: повышение met:false, отсутствие путаницы и защита аватара', () => {
    const mods = DEFAULT_SETTINGS.modules;
    // Стартовая одиночная карточка: Эндрю — главный, Клод — НПС понаслышке (met: false), Эмили — обычный НПС
    let st = applyAnalysis(emptyState(), parseAnalysis(JSON.stringify({ characters: [
        { name: 'Andrew Jones', g: 'm', mood: 'сдержан', wants: [{ text: 'дождаться дождя' }], traits: [{ name: 'наблюдательный', kind: 'base', why: 'работает со снимками' }], want_marry: 'maybe', kids_attitude: 'neutral', want_kids: 'later', kids_when: 'later', kids_count: 1, family_why: 'пока занят карьерой', rel: { friend: 20, romance: 10 }, impression: { label: 'интригующая', why: 'задержалась у окна', score: 1 } },
        { name: 'Claude Bass', g: 'm', who: 'коллега по студии', met: false, heard: ['строгий куратор'] },
        { name: 'Emily Jones', g: 'f', mood: 'осторожна', who: 'младшая сестра', wants: [{ text: 'защитить брата' }], traits: [{ name: 'прямолинейная', kind: 'base', why: 'привыкла говорить прямо' }], rel: { friend: 35, romance: 0 }, impression: { label: 'свой человек', why: 'поддержала', score: 2 } },
    ] })), mods, { userName: 'Ева', mains: ['Andrew Jones'] }).state;
    assert.equal(st.characters['Claude Bass'].met, false);

    // 1) Переключили в мультибота и выбрали ONLY НПС (Claude + Emily) главными, а Andrew ушёл в НПС:
    // Claude (даже будучи раньше met: false) раскрывается полностью, получает mood/wants/life и не затирает данные Andrew или Emily
    const npcOnlyMains = ['Claude Bass', 'Emily Jones'];
    const promptPromoted = buildUserPrompt({ botName: 'Andrew  first meet', userName: 'Ева', mainNames: npcOnlyMains, messages: ['#1: Клод вошёл в зал'] }, st, mods);
    assert.ok(/Emily Jones:[^\n]*want_marry/.test(promptPromoted) && promptPromoted.includes('"no_family":true'), 'Повышенный в главные НПС должен добирать блоки главного героя (Брак и дети)');

    st = applyAnalysis(st, parseAnalysis(JSON.stringify({ characters: [
        { name: 'Claude Bass', g: 'm', mood: 'любопытен', who: 'коллега по студии', wants: [{ text: 'увидеть новые снимки' }], traits: [{ name: 'въедливый', kind: 'base', why: 'редактор со стажем' }], want_marry: 'no', kids_attitude: 'dislike', want_kids: 'no', family_why: 'ценит свободу', rel: { friend: 12, romance: 0 }, impression: { label: 'внимательная', why: 'сразу заметил', score: 1 } },
        { name: 'Emily Jones', g: 'f', mood: 'собрана', want_marry: 'yes', kids_attitude: 'love', want_kids: 'want', kids_when: 'later', kids_count: 2, family_why: 'любит семью' },
    ] })), mods, { userName: 'Ева', mains: npcOnlyMains }).state;

    assert.equal(st.characters['Claude Bass'].met, undefined, 'Повышенный met:false НПС должен перестать быть короткой карточкой понаслышке');
    assert.equal(st.characters['Claude Bass'].mood, 'любопытен');
    assert.equal(st.characters['Claude Bass'].life.marry, 'no');
    assert.equal(st.characters['Emily Jones'].wants[0].text, 'защитить брата');
    assert.equal(st.characters['Emily Jones'].life.marry, 'yes');
    // Andrew в роли НПС сохраняет все свои накопленные данные без смешивания
    assert.equal(st.characters['Andrew Jones'].mood, 'сдержан');
    assert.equal(st.characters['Andrew Jones'].life.marry, 'maybe');
    assert.equal(st.characters['Andrew Jones'].rel.friend, 20);

    // 2) Возврат в обычную карточку: данные всех персонажей остаются на своих местах без потерь
    st = applyAnalysis(st, [
        { name: 'Andrew Jones', g: 'm', mood: 'внимателен' },
    ], mods, { userName: 'Ева', mains: ['Andrew Jones'] }).state;
    assert.equal(st.characters['Andrew Jones'].traits[0].name, 'наблюдательный');
    assert.equal(st.characters['Andrew Jones'].life.marry, 'maybe');
    assert.equal(st.characters['Claude Bass'].life.marry, 'no');

    // 3) Защита от утечки аватара карточки на единственного главного из НПС и отката при Отмене
    const idxSrc = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
    assert.ok(idxSrc.includes('mainNames().length === 1 && matchesCard'), 'Общая аватарка карточки не должна ставиться чужому НПС, выбранному единственным главным');
    assert.ok(idxSrc.includes('async function upgradePromotedMains'), 'Повышенные из НПС карточки должны сразу снимать флаг met:false');
    assert.ok(idxSrc.includes('prevPickedMain') && idxSrc.includes('if (!ok) {'), 'Отмена выбора главных при включении мультибота должна откатывать r.multi');
    assert.ok(idxSrc.includes('Превратить в мультибота') && idxSrc.includes('Вернуть в обычную'));
    assert.ok(!idxSrc.includes('Выбрать главных заново') && !idxSrc.includes('Включить и выбрать главных'));
});

// 19. Бережный доразбор при смене режима (fillOnly / fillGaps): существующие поля не перетираются, пустые дописываются
test('fillOnly / fillGaps: сохранение накопленных данных и дозаполнение только недостающих блоков', () => {
    const mods = DEFAULT_SETTINGS.modules;
    const base = applyAnalysis(emptyState(), parseAnalysis(JSON.stringify({ characters: [
        { name: 'Andrew Jones', g: 'm', mood: 'сдержан', wants: [{ text: 'дождаться дождя' }], traits: [{ name: 'наблюдательный', kind: 'base', why: 'студия' }], want_marry: 'maybe', kids_attitude: 'neutral', want_kids: 'later', rel: { friend: 20, romance: 10 }, impression: { label: 'интригующая', why: 'у окна', score: 1 } },
        { name: 'Claude Bass', g: 'm', who: 'коллега по студии', met: false, heard: ['строгий куратор'] },
        {
            name: 'Emily Jones', g: 'f', mood: 'осторожна', who: 'младшая сестра',
            moodlets: [{ emotion: 'настороженность', feel: 'держит дистанцию', why: 'новая гостья', weight: 'medium', tone: 'mid', face: 'suspicious', turns: 4 }],
            wants: [{ text: 'защитить брата', status: 'active' }],
            fears: [{ text: 'потерять брата', level: 'пугает', strength: 2, status: 'active' }],
            dream: { title: 'Открыть свою мастерскую', steps: [{ text: 'Собрать эскизы', done: false }] },
            traits: [{ name: 'прямолинейная', kind: 'base', about: 'привыкла говорить прямо' }],
            ptype: 'ISTJ-A', ptype_note: 'держит слово', temper: 'phlegmatic', temper_note: 'спокойна',
            turn_ons: ['честность'], turn_offs: ['ложь'],
            rel: { friend: 35, romance: 0 },
            impression: { label: 'свой человек', why: 'поддержала', now: 'доверяет', score: 2, now_score: 2 },
        },
    ] })), mods, { userName: 'Ева', mains: ['Andrew Jones'] }).state;

    // 1) Выбираем Emily Jones (у которой нет только life), Claude Bass (met:false) и нового Том Райдер главными при fillOnly: true
    // Модель пытается переписать уже имеющиеся mood, wants, traits, rel, impression.now у Emily — fillOnly должен всё сохранить!
    const next = applyAnalysis(base, parseAnalysis(JSON.stringify({ characters: [
        {
            name: 'Emily Jones', g: 'f', mood: 'в ярости',
            moodlets: [{ emotion: 'злость', feel: 'кипит', why: 'попытка перезаписи', weight: 'deep', tone: 'bad', face: 'angry', turns: 5 }],
            wants: [{ text: 'уехать навсегда', status: 'active' }],
            traits: [{ name: 'жестокая', kind: 'new', why: 'сломалась' }],
            rel: { friend: -40, romance: 50, changed: true, why: 'перезапись' },
            impression: { label: 'враг', why: 'плохо', now: 'ненавидит', score: -3, now_score: -3 },
            want_marry: 'yes', kids_attitude: 'love', want_kids: 'want', kids_when: 'later', kids_count: 2, family_why: 'любит семью',
        },
        {
            name: 'Claude Bass', g: 'm', mood: 'сосредоточен', who: 'совсем другой человек',
            wants: [{ text: 'довести выставку', status: 'active' }],
            fears: [{ text: 'провалить показ', level: 'тревожит', strength: 1, status: 'active' }],
            dream: { title: 'Лучшая галерея года', steps: [{ text: 'Выбрать кадры', done: false }] },
            traits: [{ name: 'въедливый', kind: 'base', about: 'редактор со стажем' }],
            ptype: 'INTJ-A', ptype_note: 'стратег', temper: 'choleric', temper_note: 'требовательный',
            want_marry: 'no', kids_attitude: 'dislike', want_kids: 'no', family_why: 'ценит свободу',
        },
        {
            name: 'Том Райдер', g: 'm', mood: 'бодр', who: 'капитан команды',
            wants: [{ text: 'проверить маршрут', status: 'active' }],
            fears: [{ text: 'подвести отряд', level: 'пугает', strength: 2, status: 'active' }],
            dream: { title: 'Вернуть всех домой', steps: [{ text: 'Пройти перевал', done: false }] },
            traits: [{ name: 'решительный', kind: 'base', about: 'отвечает за людей' }],
            ptype: 'ESTJ-A', ptype_note: 'лидер', temper: 'choleric', temper_note: 'действует сразу',
            turn_ons: ['надёжность'], turn_offs: ['трусость'],
            want_marry: 'maybe', kids_attitude: 'neutral', want_kids: 'later', kids_when: 'later', kids_count: 1, family_why: 'сначала долг',
            unmet: true,
        },
    ] })), mods, { userName: 'Ева', mains: ['Emily Jones', 'Claude Bass', 'Том Райдер'], fillOnly: true }).state;

    // Emily: всё прежнее сохранено, а пустое life дописано
    assert.equal(next.characters['Emily Jones'].mood, base.characters['Emily Jones'].mood);
    assert.equal(next.characters['Emily Jones'].moodlets.length, base.characters['Emily Jones'].moodlets.length);
    assert.equal(next.characters['Emily Jones'].wants.length, 1);
    assert.equal(next.characters['Emily Jones'].wants[0].text, 'защитить брата');
    assert.equal(next.characters['Emily Jones'].traits.length, 1);
    assert.equal(next.characters['Emily Jones'].traits[0].name, 'прямолинейная');
    assert.equal(next.characters['Emily Jones'].rel.friend, 35);
    assert.equal(next.characters['Emily Jones'].impression.now, 'доверяет');
    assert.equal(next.characters['Emily Jones'].life.marry, 'yes');
    assert.equal(next.characters['Emily Jones'].life.why, 'любит семью');

    // Claude (был met:false): сохранил прежний who, но получил недостающие блоки ГГ
    assert.equal(next.characters['Claude Bass'].met, undefined);
    assert.equal(next.characters['Claude Bass'].who, 'коллега по студии');
    assert.equal(next.characters['Claude Bass'].mood, 'сосредоточен');
    assert.equal(next.characters['Claude Bass'].life.marry, 'no');

    // Новый ГГ Том Райдер создан полностью
    assert.equal(next.characters['Том Райдер'].mood, 'бодр');
    assert.equal(next.characters['Том Райдер'].life.marry, 'maybe');
    assert.equal(next.characters['Том Райдер'].unmet, true);

    // Andrew остался нетронутым
    assert.equal(next.characters['Andrew Jones'].mood, 'сдержан');
    assert.equal(next.characters['Andrew Jones'].rel.friend, 20);

    // Промпты при fillGaps: содержат инструкцию дозаполнения, [Новые главные герои] и не просят achievement
    const pCtx = {
        botName: 'Andrew  first meet', userName: 'Ева', mainNames: ['Emily Jones', 'Том Райдер'],
        messages: ['#1 Andrew: Привет'], trackPersona: false, fromLore: true, kind: 'lore',
        fillGaps: true, fillMains: ['Том Райдер'],
    };
    const sys = buildSystemPrompt(DEFAULT_SETTINGS, pCtx);
    const usr = buildUserPrompt(pCtx, base, mods, ['Emily Jones']);
    assert.ok(sys.includes('дозаполнение дневника') && !sys.includes('achievement — достижение'));
    assert.ok(usr.includes('[Новые главные герои') && usr.includes('Том Райдер'));
    assert.ok(usr.includes('[Нужно дописать в этом ответе') && usr.includes('Emily Jones: want_marry'));
});

test('часы: свободный парсинг дат, установка с нуля (sceneTimeFix, /время) и кликабельные пустые часы (renderClock)', () => {
    const cal = normCalendar({ type: 'greg', source: 'model' });
    const a1 = parseCalendarAnswer({ calendar: { type: 'real', country: 'RU' }, now: { date: '2007-09-01', time: '08:30' } });
    assert.deepEqual(a1.now, { y: 2007, m: 9, d: 1, h: 8, mi: 30 });
    const a2 = parseCalendarAnswer({ calendar: { type: 'real' }, now: { date: '08.10.1996', time: '2:40' } });
    assert.deepEqual(a2.now, { y: 1996, m: 10, d: 8, h: 2, mi: 40 });
    const a3 = parseCalendarAnswer({ calendar: { type: 'real' }, now: { date: '15 мая 2003', time: '19:15' } });
    assert.deepEqual(a3.now, { y: 2003, m: 5, d: 15, h: 19, mi: 15 });

    // sceneTimeFix умеет заводить пустые часы (cur === null) и читает DD.MM.YYYY
    const tNull = sceneTimeFix(cal, null, { date: '01.09.2007', time: '14:20', said: '1 сентября 2007' }, 'Сегодня 1 сентября 2007, 14:20.');
    assert.deepEqual(tNull, { y: 2007, m: 9, d: 1, h: 14, mi: 20 });
    const daysCal = normCalendar({ type: 'days' });
    assert.deepEqual(sceneTimeFix(daysCal, null, { day: 3, time: '09:00' }), { d: 3, h: 9, mi: 0 });
    const tShift = sceneTimeFix(cal, { y: 2007, m: 9, d: 1, h: 10, mi: 0 }, { date: '15.09.2007', time: '18:00', said: '15.09.2007' }, 'Наступило 15.09.2007');
    assert.deepEqual(tShift, { y: 2007, m: 9, d: 15, h: 18, mi: 0 });

    // /время работает даже когда cur === null
    assert.deepEqual(parseClockCommand(cal, null, '1996-10-08'), { y: 1996, m: 10, d: 8, h: 12, mi: 0 });
    const cmdTime = parseClockCommand(cal, null, '14:30');
    assert.ok(cmdTime && cmdTime.h === 14 && cmdTime.mi === 30);

    // renderClock при unset=true рисует раскрываемую полосу и активную кнопку «Поставить»
    const draft = { y: 2007, m: 9, d: 1, h: 12, mi: 0 };
    const unsetHtml = renderClock({
        unset: true, cal, t: null, draft,
        draftChanged: true,
        draftDate: fmtDate(cal, draft),
        draftPart: partOfDay(draft.h),
        grid: monthGrid(cal, draft.y, draft.m, []),
        busy: false, open: true, monthNames: MONTHS_RU, today: [], upcoming: [], holidays: [], addOpen: false,
    });
    assert.ok(unsetHtml.includes('kb-clock-unset'));
    assert.ok(unsetHtml.includes('Время не задано'));
    assert.ok(unsetHtml.includes('data-kb-clock="set"') && !/data-kb-clock="set"[^>]*disabled/.test(unsetHtml));
    assert.ok(unsetHtml.includes('data-kb-clock="detect"'));

    // buildSystemPrompt с clockMissing просит scene_time даже без clockNow
    const sys = buildSystemPrompt(DEFAULT_SETTINGS, { botName: 'Витя', userName: 'Ева', mainNames: ['Витя'], clockMissing: true });
    assert.ok(sys.includes('scene_time — часы сцены ещё не заведены'));
});

test('свои даты в календаре: upcoming отдаёт индекс и признак user, renderClock показывает список без формы в календаре', () => {
    const cal = normCalendar({ type: 'greg', source: 'user' });
    cal.holidays = [
        { m: 5, d: 9, name: 'День Победы' },
        { m: 6, d: 12, name: 'Выпускной', user: true, from: 2007, to: 2007, about: 'школа' },
    ];
    const t = { y: 2007, m: 6, d: 1, h: 12, mi: 0 };
    const own = upcoming(cal, t, [], 60).find(e => e.name === 'Выпускной');
    assert.ok(own && own.user === true && own.hi === 1, 'своя дата приходит с индексом');
    // разовая дата с годом не повторяется в следующем году
    assert.ok(!upcoming(cal, { ...t, y: 2008 }, [], 60).some(e => e.name === 'Выпускной'));

    const html = renderClock({
        unset: true, cal, t: null, draft: { y: 2007, m: 6, d: 1, h: 12, mi: 0 },
        draftChanged: true, draftDate: '', draftPart: 'день', grid: null, busy: false, open: true,
        monthNames: MONTHS_RU, today: [], upcoming: [], holidays: [],
        userDates: [{ idx: 1, name: 'Выпускной', who: '', m: 6, d: 12, year: 2007, about: 'школа', dateText: '12 июня 2007' }],
    });
    assert.ok(html.includes('data-kb-clock="add-open"'), 'кнопка «добавить дату»');
    assert.ok(!html.includes('data-kb-clock="hol-add"'), 'форма больше не занимает место в календаре');
    assert.ok(html.includes('data-kb-clock="ev-edit:1"'), 'правка своей даты');
    assert.ok(html.includes('data-kb-clock="ev-del-i:1"'), 'удаление своей даты');
    assert.ok(html.includes('каждый год') || html.includes('только 2007'), 'подпись повторяемости');

    // дата от модели (не user) тоже правится: карандаш и удаление по индексу, а не только крестик-скрытие
    const modelEvHtml = renderClock({
        unset: false, cal, t, draft: t, draftChanged: false,
        draftDate: fmtDate(cal, t), draftPart: 'день', time: '12:00', part: 'день', date: fmtDate(cal, t),
        grid: null, busy: false, open: true, monthNames: MONTHS_RU, today: [], holidays: [],
        upcoming: [
            { m: 5, d: 9, y: 2007, inDays: 0, name: 'День Победы', kind: 'holiday', hi: 0, user: false, key: 'holiday||День Победы|5|9|', dateText: '9 мая', inDaysText: '0 дней' },
            { m: 5, d: 10, y: 2007, inDays: 1, name: 'Виктор', kind: 'birthday', key: 'birthday||Виктор|5|10|', dateText: '10 мая', inDaysText: '1 день' },
        ],
    });
    assert.ok(modelEvHtml.includes('data-kb-clock="ev-edit:0"'), 'правка даты модели');
    assert.ok(modelEvHtml.includes('data-kb-clock="ev-del-i:0"'), 'удаление даты модели');
    assert.ok(!modelEvHtml.includes('data-kb-clock="ev-edit:1"'), 'день рождения не правится как праздник');
});

test('buildUserHoliday: своя дата собирается из окна, год делает её разовой', () => {
    const cal = normCalendar({ type: 'greg', source: 'user' });
    const own = buildUserHoliday(cal, { name: 'День урожая', m: 9, d: 21 });
    assert.deepEqual(own.h, { m: 9, d: 21, name: 'День урожая', user: true });
    const one = buildUserHoliday(cal, { name: 'Выпускной', m: 6, d: 12, year: '2007', about: 'школа' });
    assert.equal(one.h.from, 2007);
    assert.equal(one.h.to, 2007);
    assert.equal(one.h.about, 'школа');
    // «Имя: дата» без отдельного поля — личная дата героя
    const canon = buildUserHoliday(cal, { name: 'Виктор: годовщина', m: 3, d: 14 });
    assert.equal(canon.h.kind, 'canon');
    assert.equal(canon.h.who, 'Виктор');
    assert.equal(canon.h.name, 'годовщина');
    // понятные ошибки вместо кривой записи
    assert.ok(buildUserHoliday(cal, { name: '', m: 3, d: 1 }).error);
    assert.ok(buildUserHoliday(cal, { name: 'X', m: 2, d: 30 }).error);
    assert.ok(buildUserHoliday(cal, { name: 'X', m: 3, d: 1, year: '20x7' }).error);
    assert.ok(buildUserHoliday(cal, { name: 'X', m: 13, d: 1 }).error);
    // свой календарь: месяцы и число дней берём из него
    const cus = normCalendar({ type: 'custom', months: [{ name: 'Янв', days: 10 }, { name: 'Фев', days: 10 }] });
    assert.ok(buildUserHoliday(cus, { name: 'X', m: 3, d: 1 }).error, 'третьего месяца нет');
    assert.ok(buildUserHoliday(cus, { name: 'X', m: 2, d: 11 }).error, 'в феврале только 10 дней');
    assert.equal(buildUserHoliday(cus, { name: 'X', m: 2, d: 10 }).h.d, 10);

    // ручные правки помечаются user и переживают normCalendar / пересборку календаря
    const kept = normCalendar({ type: 'greg', source: 'user', holidays: [{ m: 9, d: 1, name: 'День знаний', user: true }, { m: 1, d: 1, name: 'Новый год' }] });
    assert.equal(kept.holidays[0].user, true);
    assert.equal(kept.holidays[1].user, undefined);

    // правка праздника модели: становится своим, сохраняет «с какого года» и длину
    const fromPrev = { m: 1, d: 7, name: 'Рождество Христово', from: 1991 };
    const fromEdit = buildUserHoliday(cal, { name: 'Рождество', m: 1, d: 7 }, fromPrev);
    assert.equal(fromEdit.h.user, true);
    assert.equal(fromEdit.h.from, 1991);
    assert.equal(fromEdit.h.to, undefined);
    assert.equal(fromEdit.h.name, 'Рождество');
    // разовая дата модели (from === to) без года в окне снова становится ежегодной
    const onceEdit = buildUserHoliday(cal, { name: 'Выпускной', m: 6, d: 12, year: '' }, { m: 6, d: 12, name: 'Выпускной', from: 2007, to: 2007 });
    assert.equal(onceEdit.h.from, undefined);
    assert.equal(onceEdit.h.to, undefined);
    assert.equal(onceEdit.h.user, true);
    // многодневный праздник модели сохраняет длину
    const lenEdit = buildUserHoliday(cal, { name: 'Январские каникулы', m: 1, d: 1 }, { m: 1, d: 1, len: 8, name: 'Каникулы' });
    assert.equal(lenEdit.h.len, 8);
    // личная дата модели: кто был — тот и остался; убрали имя — стала общим праздником
    const canonPrev = { m: 3, d: 14, name: 'годовщина', kind: 'canon', who: 'Виктор' };
    const canonEdit = buildUserHoliday(cal, { name: 'годовщина', who: 'Виктор', m: 3, d: 15 }, canonPrev);
    assert.equal(canonEdit.h.kind, 'canon');
    assert.equal(canonEdit.h.who, 'Виктор');
    assert.equal(canonEdit.h.d, 15);
    const canonOff = buildUserHoliday(cal, { name: 'годовщина', who: '', m: 3, d: 15 }, canonPrev);
    assert.equal(canonOff.h.kind, undefined);
    assert.equal(canonOff.h.who, undefined);
    // плавающая дата (Пасха): с галочкой правило остаётся, без неё — обычное число
    const easterPrev = { rule: 'easter_o', offset: 0, name: 'Пасха' };
    const keptRule = buildUserHoliday(cal, { name: 'Пасха светлая', m: 4, d: 8, keepRule: '1' }, easterPrev);
    assert.equal(keptRule.h.rule, 'easter_o');
    assert.equal(keptRule.h.user, true);
    assert.equal(keptRule.h.name, 'Пасха светлая');
    assert.equal(keptRule.h.m, undefined);
    const fixedRule = buildUserHoliday(cal, { name: 'Пасха', m: 4, d: 8, keepRule: '' }, easterPrev);
    assert.equal(fixedRule.h.rule, undefined);
    assert.equal(fixedRule.h.m, 4);
    assert.equal(fixedRule.h.d, 8);
    // год у плавающей даты превращает её в разовую обычную дату
    const onceRule = buildUserHoliday(cal, { name: 'Пасха', m: 4, d: 8, year: '2026', keepRule: '1' }, easterPrev);
    assert.equal(onceRule.h.rule, undefined);
    assert.equal(onceRule.h.from, 2026);
    assert.equal(onceRule.h.to, 2026);
});

test('имена EN/RU, тёзки, единый язык в промпте и полный переразбор ростера (replace)', () => {
    // 1. Все проблемные EN/RU пары из логов склеиваются, но тёзки (Даниил Фелман vs Даниил Зайцев) не путаются
    assert.equal(namesMatch('Мадс Брехт', 'Mads Brecht'), true);
    assert.equal(namesMatch('Лёня Кравцов', 'Lenya Kravtsov'), true);
    assert.equal(namesMatch('Даниил Зайцев', 'Daniil Zaitsev'), true);
    assert.equal(namesMatch('Элина Цветаева', 'Elina Tsvetaeva'), true);
    assert.equal(namesMatch('Ян Коскинен', 'Yan'), true);
    assert.equal(namesMatch('Дэниэл Хоук', 'Daniel Hawk'), true);
    assert.equal(samePerson('Даниил', 'Daniil'), true);
    assert.equal(namesMatch('Daniil Fellman', 'Daniil Zaitsev'), false);

    // 2. Неоднозначный тёзка в rosterFind возвращает null (не берёт первого попавшегося «Даниила»)
    const twoDan = { npc: [{ name: 'Даниил Фелман' }, { name: 'Даниил Зайцев' }] };
    assert.equal(rosterFind(twoDan, 'Даниил'), null);
    assert.equal(rosterFind(twoDan, 'Daniil Fellman').name, 'Даниил Фелман');
    assert.equal(rosterFind(twoDan, 'Даниил Зайцев').name, 'Даниил Зайцев');

    // 3. mergeRoster с replace: true убирает старого НПС прошлой персоны и русифицирует имя с сохранением латиницы в aliases
    const oldR = {
        main: ['Wyatt Hawk'],
        npc: [
            { name: 'Daniil Fellman', aliases: [], g: 'm', who: 'бывший прошлой персоны', traits: ['упрямый'] },
            { name: 'Lev Morozov', aliases: [], g: 'm', who: 'друг', traits: ['верный'] },
        ],
    };
    const freshR = {
        main: ['Wyatt Hawk'],
        npc: [
            { name: 'Лев Морозов', aliases: [], g: 'm', who: 'друг Уайатта', traits: ['спокойный'] },
            { name: 'Даниил Зайцев', aliases: ['Daniil Zaitsev'], g: 'm', who: 'брат нового игрока', traits: [] },
        ],
    };
    const replaced = mergeRoster(oldR, freshR, { replace: true });
    assert.equal(replaced.npc.length, 2);
    assert.ok(!replaced.npc.some(e => e.name.includes('Fellman') || e.name.includes('Фелман')), 'Старый НПС прошлой персоны должен исчезнуть');
    const lev = replaced.npc.find(e => e.name === 'Лев Морозов');
    assert.ok(lev && lev.aliases.includes('Lev Morozov') && lev.traits.includes('верный'));

    // 4. Промпт ростера требует единый язык имён
    const { system } = buildRosterPrompt([{ title: 'Карточка: Витя', text: 'x' }], 'Ева', 'русском');
    assert.ok(system.includes('транслитерируй') && system.includes('ВСЕ ИМЕНА'));
});

test('ui.css: шкалы отношений в инфоблоке используют subgrid и max-content без жёсткого обрезания цифр', () => {
    const css = fs.readFileSync(new URL('../ui.css', import.meta.url), 'utf8');
    assert.ok(css.includes('.kb-ib-note .kb-ib-relcol .kb-ib-rel'));
    assert.ok(css.includes('grid-template-columns: subgrid'));
    assert.ok(css.includes('auto max-content minmax(24px, 1fr) max-content'));
    assert.ok(css.includes('.kb-ib-wrap.kb-theme-pixel .kb-ib-note .kb-ib-rel'));
});

test('безопасность: XSS-пейлоады в сохранённом состоянии и мемах не проходят ни через рендер, ни через sanitizeLoadedState', () => {
    const xss = 'kbxsstest"><img src=x onerror=alert(1)><script>alert(2)</script>';
    const xssAttr = '10%">kbxsstest<img src=x onerror=alert(1)>';
    const badChar = {
        name: 'Витя',
        mood: 'доволен',
        face: xss,
        faceSaid: xss,
        born: { y: xss, m: 5, d: xss },
        ageSaid: 25,
        moodlets: [{ emotion: 'радость', feel: 'тепло', why: 'солнце', face: xss, tone: xss, weight: xss, left: 2 }],
        wants: [{ text: 'кофе', status: 'active' }],
        fears: [{ text: 'темнота', strength: xss, status: xss }],
        traits: [{ name: 'смелый', kind: xss, left: xss }],
        log: [{ type: xss, text: 'встреча' }],
        buffs: [{ id: 'b1', kind: 'gift', title: 'кольцо', left: xss, cost: xss, art: `<svg><script>alert(1)</script><circle cx="32" cy="32" r="10"/><img src=x onerror=alert(1)></svg>` }],
        shop: [{ id: 's1', kind: 'buff', title: 'чай', turns: xss, cost: xss }],
        collection: [{ title: 'письмо', art: `<svg onload="alert(1)"><circle cx="32" cy="32" r="10"/></svg><img src=x onerror=alert(1)>` }],
        chem: { level: 'good', why: 'химия' },
        chemNow: { score: xss, why: 'сейчас' },
        attitude: [{ s: xss }, { s: xss }],
    };
    const badPersona = { name: 'Ева', persona: true, mood: 'ok', impression: { score: 1, label: 'норм' }, attitude: [{ s: xss }, { s: xss }] };
    const badState = { order: ['Витя', 'Ева'], characters: { 'Витя': badChar, 'Ева': badPersona } };
    const panelHtml = renderPanel({
        state: badState,
        settings: DEFAULT_SETTINGS,
        theme: 'diary',
        view: 'main:Витя',
        busy: false,
        status: '',
        mains: ['Витя'],
        npcKeys: [],
        showcase: { got: [], sel: '', fold: {}, art: true, view: 'list' },
    });
    const personaHtml = renderPanel({
        state: badState,
        settings: DEFAULT_SETTINGS,
        theme: 'diary',
        view: 'me:Ева',
        busy: false,
        status: '',
        mains: ['Витя'],
        npcKeys: [],
        persona: { key: 'Ева', name: 'Ева' },
        showcase: { got: [], sel: '', fold: {}, art: true, view: 'list' },
    });
    const showcaseHtml = renderPanel({
        state: badState,
        settings: DEFAULT_SETTINGS,
        theme: 'diary',
        view: 'showcase',
        busy: false,
        status: '',
        mains: ['Витя'],
        npcKeys: [],
        showcase: { got: [], sel: '', fold: {}, art: true, view: 'list' },
    });
    const shopHtml = renderShop(badChar, 'diary', 'Витя', {});
    const buffsHtml = buffNotes(badChar, 'Витя');
    const memeHtml = memeBody({
        format: 'free',
        blocks: [
            { t: 'text', text: 'привет', size: xss },
            { t: 'bar', label: 'уровень', val: xssAttr },
        ],
    });
    const tiktokHtml = memeBody({ format: 'tiktok', text: 'ок', likes: xss });
    const tweetHtml = memeBody({ format: 'tweet', text: 'ок', likes: xss, reposts: xss });
    const storyHtml = memeBody({ format: 'story', text: 'ок', score: xss });
    const mpostHtml = memePost({ format: 'macro', public: 'Паблик', likes: xss }, memeHtml);
    const rumorHtml = rumorBody({ form: 'post', text: 'слух', likes: xss, reposts: xss });
    const ibHtml = renderInfobarHtml({
        clock: null,
        cast: [{ key: 'Витя', name: 'Витя', mood: 'ok', face: xss, face2: xss }],
        show: { moods: true, meme: true },
        meme: { format: 'free', public: 'Паблик', likes: xss, blocks: [{ t: 'text', text: 'ок', size: xss }, { t: 'bar', label: 'x', val: xssAttr }] },
    }, 'diary', true);

    for (const html of [panelHtml, personaHtml, showcaseHtml, shopHtml, buffsHtml, memeHtml, tiktokHtml, tweetHtml, storyHtml, mpostHtml, rumorHtml, ibHtml]) {
        assert.ok(!/<img\b/i.test(html), 'не должно быть <img');
        assert.ok(!/<script\b/i.test(html), 'не должно быть <script');
        const noQuoted = html.replace(/"[^"]*"/g, '""');
        assert.ok(!/<[^>]*\b(?:onerror|onload)\s*=/i.test(noQuoted), 'не должно быть атрибутов onerror/onload в тегах');
        assert.ok(!html.includes('kbxsstest">'), 'не должно быть выхода из HTML-атрибута');
    }

    assert.equal(signed(xss), '0');

    // sanitizeLoadedState тоже очищает объект состояния на месте, и после неё пейлоад исчезает полностью
    const stCopy = JSON.parse(JSON.stringify(badState));
    sanitizeLoadedState(stCopy);
    const sc = stCopy.characters['Витя'];
    assert.equal(sc.face, 'neutral');
    assert.equal(sc.faceSaid, undefined);
    assert.equal(sc.born.y, undefined);
    assert.equal(sc.born.d, undefined);
    assert.equal(sc.moodlets[0].tone, 'mid');
    assert.equal(sc.moodlets[0].weight, 'medium');
    assert.equal(sc.fears[0].strength, 1);
    assert.equal(sc.fears[0].status, 'active');
    assert.equal(sc.traits[0].kind, 'base');
    assert.equal(sc.traits[0].left, 0);
    assert.equal(sc.chemNow.score, 0);
    assert.equal(sc.attitude[0].s, 0);
    assert.ok(!/<script|onload=|onerror=|<img/i.test(sc.collection[0].art));
    const cleanPanelHtml = renderPanel({
        state: stCopy,
        settings: DEFAULT_SETTINGS,
        theme: 'diary',
        view: 'main:Витя',
        busy: false,
        status: '',
        mains: ['Витя'],
        npcKeys: [],
        showcase: { got: [], sel: '', fold: {}, art: true, view: 'list' },
    });
    assert.ok(!/onerror=|onload=|alert\(/i.test(cleanPanelHtml));
    assert.equal(safeFace('toString'), 'neutral');

    // baseUrl отклоняет не-HTTP(S) схемы
    assert.equal(baseUrl({ apiKind: 'openai', apiEndpoint: 'javascript:alert(1)' }), '');
    assert.equal(baseUrl({ apiKind: 'openai', apiEndpoint: 'file:///etc/passwd' }), '');
    assert.equal(baseUrl({ apiKind: 'openai', apiEndpoint: 'https://api.example.com/v1/' }), 'https://api.example.com/v1');
});

test('локальные шрифты: нет ссылок на Google Fonts, удалён imagegen.js, все css и woff2 на месте и без BOM', () => {
    const root = new URL('..', import.meta.url);
    assert.equal(fs.existsSync(new URL('../src/imagegen.js', import.meta.url)), false);

    const codeFiles = [
        'index.js', 'style.css', 'ui.css', 'manifest.json',
        ...fs.readdirSync(new URL('../src', import.meta.url)).filter(f => f.endsWith('.js')).map(f => `src/${f}`),
    ];
    for (const rel of codeFiles) {
        const text = fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
        assert.ok(!/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(text), `${rel} не должен обращаться к Google Fonts`);
    }

    const commonUrl = new URL('../fonts/common.css', import.meta.url);
    assert.ok(fs.existsSync(commonUrl), 'fonts/common.css должен существовать');
    const cssUrls = [commonUrl, ...THEME_IDS.flatMap(id => themeFontUrls(id).map(href => new URL(href)))];
    for (const u of cssUrls) {
        assert.ok(fs.existsSync(u), `файл шрифтов не найден: ${u}`);
        const raw = fs.readFileSync(u);
        assert.ok(!(raw[0] === 0xEF && raw[1] === 0xBB && raw[2] === 0xBF), `UTF-8 BOM в ${u}`);
        const css = raw.toString('utf8');
        const refs = [...css.matchAll(/url\(\.\/([^)]+\.woff2)\)/g)].map(m => m[1]);
        assert.ok(refs.length > 0, `в ${u} нет woff2-ссылок`);
        for (const f of refs) {
            assert.ok(fs.existsSync(new URL(`../fonts/${f}`, import.meta.url)), `отсутствует ${f}`);
        }
    }
});

// #1: Возраст и ориентация из лорбука (loreSectionsFor, loreText, resetBornOrientChecks, buildUserPrompt)
test('loreSectionsFor: не режется на упоминании чужого имени, берёт все секции, алиасы и не путает однофамильцев', () => {
    const entries = [
        { comment: 'Дэниэл Хоук', key: ['Daniel Hawk'], content: 'Брат Ирины. Возраст: 29. Ориентация: гей.' },
        { comment: 'Ирина Хоук — биография', key: ['Irina Hawk', 'Иришка'], content: 'Дружила с Дэниэл Хоук с детства. Любила театр. Age: 26.' },
        { comment: 'Ирина Хоук — личное', key: ['Irina Hawk'], content: 'Orientation: bisexual. Семья строгая.' },
    ];
    const sec = loreSectionsFor(entries, { name: 'Ирина Хоук', aliases: ['Irina Hawk', 'Иришка'] }, ['Дэниэл Хоук']);
    assert.ok(sec.includes('Age: 26'), 'раннее упоминание другого персонажа не должно обрезать секцию');
    assert.ok(sec.includes('Orientation: bisexual'), 'должны собираться все секции персонажа');
    assert.ok(!sec.includes('Возраст: 29'), 'не должно цеплять запись однофамильца Дэниэла Хоук');

    // Текст с буллитами «• » и алиасом
    const bulletLore = [
        '• Дэниэл Хоук: работает в порту. Возраст: 29.',
        '• Иришка: выросла рядом с Дэниэл Хоук, но выбрала сцену. Age: 26.',
        '• Иришка — привычки: Orientation: bi.',
    ].join('\n');
    const bSec = loreSectionsFor(bulletLore, { name: 'Ирина Хоук', aliases: ['Иришка'] }, ['Дэниэл Хоук']);
    assert.ok(bSec.includes('Age: 26') && bSec.includes('Orientation: bi'));
    assert.ok(!bSec.includes('работает в порту'));
});

test('loreText, resetBornOrientChecks и buildUserPrompt: длинные записи >900, сброс и перепроверка с лорбуком', () => {
    const longBio = 'А'.repeat(1100) + '\nAge: 24\nOrientation: pansexual';
    const txt = loreText([{ comment: 'Алиса', key: ['Алиса'], content: longBio }], 9000);
    assert.ok(txt.length > 1000 && txt.includes('Age: 24') && txt.includes('Orientation: pansexual'), 'loreText не должен обрезать поля на 900 символах');

    // Симулируем состояние после обычного чат-разбора без лорбука: bornChecked/orientChecked = true
    let st = applyAnalysis(emptyState(), parseAnalysis(JSON.stringify({
        characters: [{ name: 'Алиса', mood: 'спокойна', born: 'нет', orient: 'нет' }],
    })), DEFAULT_SETTINGS.modules, { kind: 'chat', hasLore: false }).state;
    assert.equal(st.characters['Алиса'].bornChecked, true);
    assert.equal(st.characters['Алиса'].orientChecked, true);

    // Без лорбука повторный chat-разбор не просит born/orient повторно
    const upNoLore = buildUserPrompt({ botName: 'Алиса', userName: 'Ева', mainNames: ['Алиса'], kind: 'chat' }, st, DEFAULT_SETTINGS.modules);
    assert.ok(!upNoLore.includes('no_born') && !upNoLore.includes('born, age'));

    // Когда появился лорбук (hasLore / loreMain), bornChecked !== 'lore' запускает перепроверку и чек-лист
    const upWithLore = buildUserPrompt({ botName: 'Алиса', userName: 'Ева', mainNames: ['Алиса'], kind: 'chat', loreMain: ['• Алиса: Age: 24'] }, st, DEFAULT_SETTINGS.modules);
    assert.ok(upWithLore.includes('"no_born":true') && upWithLore.includes('"no_orient":true'));
    assert.ok(upWithLore.includes('born, age') && upWithLore.includes('orient'));

    // После разбора с hasLore пометка становится 'lore' и больше не спамит
    st = applyAnalysis(st, parseAnalysis(JSON.stringify({
        characters: [{ name: 'Алиса', mood: 'спокойна', born: 'нет', orient: 'нет' }],
    })), DEFAULT_SETTINGS.modules, { kind: 'chat', hasLore: true }).state;
    assert.equal(st.characters['Алиса'].bornChecked, 'lore');
    assert.equal(st.characters['Алиса'].orientChecked, 'lore');
    const upAfterLore = buildUserPrompt({ botName: 'Алиса', userName: 'Ева', mainNames: ['Алиса'], kind: 'chat', loreMain: ['• Алиса: ...'] }, st, DEFAULT_SETTINGS.modules);
    assert.ok(!upAfterLore.includes('"no_born":true') && !upAfterLore.includes('born, age'));

    // resetBornOrientChecks сбрасывает отметки для всех персонажей
    resetBornOrientChecks(st);
    assert.equal(st.characters['Алиса'].bornChecked, undefined);
    assert.equal(st.characters['Алиса'].orientChecked, undefined);
});

// #3 & #6: rejectedParamsFromError, stripRejectedParams, thinkingBodyFor, THINKING_MODEL, classifyError, chatRequest
test('api helpers (#3 & #6): детекция отклонённых параметров 400, stripRejectedParams, thinkingBodyFor, THINKING_MODEL, classifyError', () => {
    assert.deepEqual(rejectedParamsFromError('400: `temperature` is deprecated for this model.'), ['temperature']);
    assert.deepEqual(rejectedParamsFromError('400: `reasoning` is deprecated for this model.'), ['reasoning']);
    assert.deepEqual(rejectedParamsFromError('400: Unknown field `reasoning_effort` and `top_p`'), ['reasoning_effort', 'top_p']);
    assert.deepEqual(rejectedParamsFromError('400: Invalid value at thinkingConfig.thinkingLevel'), ['thinkingConfig']);
    assert.equal(rejectedParamFromError('401: Unauthorized: temperature'), null);
    assert.equal(rejectedParamFromError('400: Prompt exceeded 500 reasoning tokens limit'), null);

    const orig = { model: 'x', temperature: 0.7, reasoning_effort: 'low', reasoning: { effort: 'low' }, generationConfig: { temperature: 0.7, thinkingConfig: { thinkingLevel: 'low' } } };
    const stripped = stripRejectedParams(orig, ['temperature', 'reasoning_effort', 'thinkingConfig']);
    assert.equal('temperature' in stripped, false);
    assert.equal('reasoning_effort' in stripped, false);
    assert.equal('reasoning' in stripped, true);
    assert.equal('temperature' in stripped.generationConfig, false);
    assert.equal('thinkingConfig' in stripped.generationConfig, false);
    assert.equal(orig.temperature, 0.7, 'исходный объект не должен мутировать');

    assert.deepEqual(thinkingBodyFor('low', 'openai'), { reasoning_effort: 'low' });
    assert.deepEqual(thinkingBodyFor('medium', 'openrouter'), { reasoning: { effort: 'medium' } });
    assert.deepEqual(thinkingBodyFor('chat', 'openai'), {});

    assert.deepEqual(geminiThinkingConfig('low', 'gemini-2.5-pro', 8000), { thinkingBudget: 1024 });
    assert.deepEqual(geminiThinkingConfig('high', 'gemini-2.5-flash', 4000), { thinkingBudget: 2000 });
    assert.deepEqual(geminiThinkingConfig('low', 'models/gemini-3.1-pro', 8000), { thinkingLevel: 'low' });

    assert.ok(THINKING_MODEL.test('claude-fable-5-1'));
    assert.ok(THINKING_MODEL.test('opus-4-7'));
    assert.ok(THINKING_MODEL.test('anthropic/sonnet-4-5'));

    assert.equal(classifyError('400: `temperature` is deprecated for this model.').kind, 'param');
    assert.equal(classifyError('400: `reasoning` is not supported').kind, 'param');
});

await testAsync('chatRequest (#3 & #6): OpenAI reasoning_effort + 400 strip/cache, OpenRouter reasoning, Gemini 2.5 vs 3 + 400 strip/cache', async () => {
    clearRejectedParamCache();
    const okJson = data => ({ ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: async () => data, text: async () => '' });
    const err400 = msg => ({ ok: false, status: 400, headers: new Headers({ 'content-type': 'application/json' }), text: async () => msg });

    // 1. OpenAI-compat: шлёт reasoning_effort, при 400 отбрасывает temperature -> reasoning_effort, кэширует на следующий вызов
    const openaiBodies = [];
    const openaiFetch = async (_url, init) => {
        const b = JSON.parse(init.body);
        openaiBodies.push(b);
        if ('temperature' in b) return err400('`temperature` is deprecated for this model.');
        if ('reasoning_effort' in b) return err400('`reasoning_effort` is not supported for this model.');
        return okJson({ choices: [{ message: { content: '{"ok":true}' } }] });
    };
    const oaSettings = { apiKind: 'openai', apiEndpoint: 'https://proxy.example/v1', apiKey: 'sk-test-123456', apiModel: 'claude-fable-5-1', thinking: 'medium' };
    const r1 = await chatRequest(oaSettings, 'sys', 'usr', 4000, openaiFetch);
    assert.equal(r1, '{"ok":true}');
    assert.equal(openaiBodies.length, 3);
    assert.equal(openaiBodies[0].reasoning_effort, 'medium');
    assert.equal(openaiBodies[0].temperature, 0.7);
    assert.equal('temperature' in openaiBodies[1], false);
    assert.equal(openaiBodies[1].reasoning_effort, 'medium');
    assert.equal('reasoning_effort' in openaiBodies[2], false);

    // Повторный вызов уже сразу не шлёт закэшированные отклонённые поля
    const r2 = await chatRequest(oaSettings, 'sys', 'usr', 4000, openaiFetch);
    assert.equal(r2, '{"ok":true}');
    assert.equal(openaiBodies.length, 4);
    assert.equal('temperature' in openaiBodies[3], false);
    assert.equal('reasoning_effort' in openaiBodies[3], false);

    // 2. OpenRouter: шлёт reasoning: { effort }
    const orBodies = [];
    const orFetch = async (_url, init) => {
        orBodies.push(JSON.parse(init.body));
        return okJson({ choices: [{ message: { content: 'or-ok' } }] });
    };
    const orRes = await chatRequest({ apiKind: 'openrouter', apiKey: 'sk-or-123456', apiModel: 'deepseek/deepseek-r1', thinking: 'high' }, 'sys', 'usr', 4000, orFetch);
    assert.equal(orRes, 'or-ok');
    assert.deepEqual(orBodies[0].reasoning, { effort: 'high' });
    assert.equal('reasoning_effort' in orBodies[0], false);

    // 3. Gemini 2.5 (thinkingBudget) vs Gemini 3 (thinkingLevel) + 400 strip/cache
    const gemBodies = [];
    const gemFetch = async (_url, init) => {
        const b = JSON.parse(init.body);
        gemBodies.push(b);
        if (b.generationConfig && 'thinkingConfig' in b.generationConfig && _url.includes('gemini-3-pro')) {
            return err400('Unknown field `thinkingConfig`');
        }
        return okJson({ candidates: [{ content: { parts: [{ text: 'gem-ok' }] } }] });
    };
    await chatRequest({ apiKind: 'gemini', apiKey: 'AIzaSyTestKey1234567890', apiModel: 'gemini-2.5-pro', thinking: 'low' }, 'sys', 'usr', 4000, gemFetch);
    assert.deepEqual(gemBodies[0].generationConfig.thinkingConfig, { thinkingBudget: 1024 });

    await chatRequest({ apiKind: 'gemini', apiKey: 'AIzaSyTestKey1234567890', apiModel: 'gemini-3-pro', thinking: 'medium' }, 'sys', 'usr', 4000, gemFetch);
    assert.deepEqual(gemBodies[1].generationConfig.thinkingConfig, { thinkingLevel: 'medium' });
    assert.equal('thinkingConfig' in gemBodies[2].generationConfig, false);

    // Повторный вызов к gemini-3-pro сразу идёт без thinkingConfig из кэша
    await chatRequest({ apiKind: 'gemini', apiKey: 'AIzaSyTestKey1234567890', apiModel: 'gemini-3-pro', thinking: 'medium' }, 'sys', 'usr', 4000, gemFetch);
    assert.equal(gemBodies.length, 4);
    assert.equal('thinkingConfig' in gemBodies[3].generationConfig, false);
    clearRejectedParamCache();
});

// #4: Дети и платоническая родня (isMinor, isKinPlatonically, shouldSkipLife, shouldSkipAttraction, renderCharacter, relPlate)
test('мультибот семья/дети (#4): isMinor, isKinPlatonically, shouldSkipLife/Attraction, скрытие life и шкалы Романтика', () => {
    const clock = { cal: normCalendar({ type: 'greg' }), t: { y: 2026, m: 6, d: 1, h: 12, mi: 0 } };
    const kid = { name: 'Маша', g: 'f', mood: 'весела', born: { y: 2016, m: 4, d: 10 }, impression: { label: 'сестра', score: 2, now: 'доверяет', nowScore: 2 }, rel: { friend: 60, romance: 0, formal: 'kin' }, life: null };
    const adultKin = { name: 'Дэниэл', g: 'm', mood: 'спокоен', ageSaid: 29, impression: { label: 'брат', score: 2, now: 'доверяет', nowScore: 2 }, rel: { friend: 55, romance: 0, formal: 'kin' }, life: { marry: 'no', kids: 'neutral', own: 'no' } };
    const romanceKin = { name: 'Кузен', g: 'm', mood: 'смущён', ageSaid: 25, impression: { label: 'кузен', score: 2, now: 'нравится', nowScore: 2 }, rel: { friend: 40, romance: 12, formal: 'kin' } };

    assert.equal(charAge(kid, { clock }), 10);
    assert.equal(isMinor(kid, { clock }), true);
    assert.equal(isMinor({ name: 'Тим', who: 'школьник 5 класса' }), true);
    assert.equal(isMinor(adultKin), false);

    assert.equal(isKinPlatonically(kid), true);
    assert.equal(isKinPlatonically(adultKin), true);
    assert.equal(isKinPlatonically(romanceKin), false);

    assert.equal(shouldSkipLife(kid, { clock }), true);
    assert.equal(shouldSkipLife(adultKin, { clock }), false);
    assert.equal(shouldSkipAttraction(kid, { clock }), true);
    assert.equal(shouldSkipAttraction(adultKin, { clock }), true);
    assert.equal(shouldSkipAttraction(romanceKin, { clock }), false);

    const mods = { ...DEFAULT_SETTINGS.modules, life: true, impression: true };
    const kidHtml = renderCharacter(kid, mods, 'diary', { key: 'Маша', clock });
    assert.ok(!kidHtml.includes('kb-b-life'), 'у ребёнка не должен рендериться блок «Брак и дети»');
    assert.ok(kidHtml.includes('kb-rel-fr') && !kidHtml.includes('kb-rel-ro'), 'у платонической родни скрывается шкала Романтика');

    const adultKinHtml = renderCharacter(adultKin, mods, 'diary', { key: 'Дэниэл', clock });
    assert.ok(adultKinHtml.includes('kb-b-life'), 'у взрослого брата с заданным life блок «Брак и дети» остаётся');
    assert.ok(adultKinHtml.includes('kb-rel-fr') && !adultKinHtml.includes('kb-rel-ro'));

    const romKinHtml = renderCharacter(romanceKin, mods, 'diary', { key: 'Кузен', clock });
    assert.ok(romKinHtml.includes('kb-rel-ro'), 'если у родни romance > 0, шкала Романтика показывается');
});

// #5: Сны НПС / не-владельца карточки не тянут [Карточка: главный бот]
test('buildDreamPrompt (#5): для НПС не передаётся [Карточка: главный бот], выводится [Досье] и dream.history', () => {
    const npc = {
        name: 'Лёша',
        who: 'младший лейтенант, напарник',
        mood: 'собран',
        traits: [{ name: 'упрямый' }],
        wants: [{ text: 'раскрыть дело' }],
        fears: [{ text: 'подвести отдел' }],
        dream: {
            title: 'Сдать экзамен на старшего',
            history: [{ title: 'Получить табельное', doneAt: 10 }, { title: 'Переехать от родителей', doneAt: 22 }],
        },
    };
    const { system, user } = buildDreamPrompt({
        userName: 'Ева',
        botName: 'Лёша',
        isCardOwner: false,
        card: 'СЕКРЕТНАЯ КАРТОЧКА ГЛАВНОГО БОТА ВИКТОРА: хочет отомстить картелю.',
        dossier: {
            who: 'младший лейтенант милиции',
            age: 23,
            rel: 'напарник Виктора',
            relUser: 'коллега Евы',
            loreTraits: ['наблюдательный', 'честный'],
            cardSnippet: 'Лёша вырос в семье врачей.',
            loreSnippet: '• Лёша: мечтает о собственной квартире.',
        },
        messages: ['Виктор: Я убью босса картеля.'],
        choices: 3,
    }, npc);

    assert.ok(!user.includes('[Карточка:'), 'чужая карточка главного бота не должна попадать в промпт НПС');
    assert.ok(!user.includes('СЕКРЕТНАЯ КАРТОЧКА ГЛАВНОГО БОТА'), 'текст чужой карточки не должен утекать');
    assert.ok(user.includes('[Досье: Лёша]'));
    assert.ok(user.includes('младший лейтенант милиции') && user.includes('Возраст: 23'));
    assert.ok(user.includes('Лёша вырос в семье врачей.') && user.includes('мечтает о собственной квартире.'));
    assert.ok(user.includes('Получить табельное') && system.includes('Получить табельное'), 'dream.history должна учитываться и не повторяться');
    assert.ok(system.includes('принадлежать строго Лёша'));
});

// #7: Стабилизация chemNow (cleanCharacter, mergeCharacter clamp, compactState)
test('chemNow (#7): null/пустое не сбрасывается в 0, mergeCharacter зажимает скачок (±1 / ±2 с changed+why), compactState шлёт chem и why', () => {
    const nullChem = cleanCharacter({ name: 'Виктор', chem_now: { score: null, why: 'ничего' } });
    assert.equal(nullChem.chemNow, undefined);
    const emptyChem = cleanCharacter({ name: 'Виктор', chem_now: { score: '   ', why: 'пусто' } });
    assert.equal(emptyChem.chemNow, undefined);
    const zeroChem = cleanCharacter({ name: 'Виктор', chem_now: { score: 0, why: 'ровно' } });
    assert.equal(zeroChem.chemNow.score, 0);

    let st = applyAnalysis(emptyState(), parseAnalysis(JSON.stringify({
        characters: [{ name: 'Виктор', mood: 'спокоен', impression: { label: 'знакомый', score: 2 }, chem: { level: 'good', why: 'общее дело' }, chem_now: { score: 2, why: 'тёплое доверие' } }],
    })), DEFAULT_SETTINGS.modules).state;

    // Без changed: true скачок 2 -> -3 зажимается до 1 (шаг -1)
    st = applyAnalysis(st, parseAnalysis(JSON.stringify({
        characters: [{ name: 'Виктор', chem_now: { score: -3, why: 'холод' } }],
    })), DEFAULT_SETTINGS.modules).state;
    assert.equal(st.characters['Виктор'].chemNow.score, 1);

    // С changed: true и why скачок 1 -> -3 зажимается до -1 (шаг -2)
    st = applyAnalysis(st, parseAnalysis(JSON.stringify({
        characters: [{ name: 'Виктор', chem_now: { score: -3, changed: true, why: 'жёсткая ссора' } }],
    })), DEFAULT_SETTINGS.modules).state;
    assert.equal(st.characters['Виктор'].chemNow.score, -1);

    // compactState включает chem (level + why) и chem_now.why
    const snap = JSON.parse(compactState(st, DEFAULT_SETTINGS.modules, ['Виктор'])).characters;
    assert.deepEqual(snap[0].chem, { level: 'good', why: 'общее дело' });
    assert.deepEqual(snap[0].chem_now, { score: -1, why: 'жёсткая ссора' });
});

// #8a & #8b: Часы (sceneTimeFix, findSkip, atHour sameDay, FUTURE_RE, renderClock при t: null, cal: null)
test('часы (#8a & #8b): защита от скачков >90 мин без подтверждения, sameDay/FUTURE_RE и ручной старт в renderClock', () => {
    const cal = normCalendar({ type: 'greg' });
    const dinner = { y: 2026, m: 5, d: 10, h: 18, mi: 30 };

    // #8a: model пытается перепрыгнуть с 18:30 на 23:45 во время обычного ужина без времени в тексте
    assert.equal(sceneTimeFix(cal, dinner, { time: '23:45', date: null, said: null }, 'Они ужинали при свечах и спокойно разговаривали.'), null);
    assert.equal(sceneTimeFix(cal, dinner, { time: '23:45', date: null, said: 'ближе к полуночи' }, 'Они ужинали при свечах и спокойно разговаривали.'), null);
    // Но с подтверждённым в тексте временем/сном (>90 мин) или небольшим сдвигом (<=90 мин) — принимается
    assert.deepEqual(sceneTimeFix(cal, dinner, { time: '23:45', date: null, said: 'В 23:45 они наконец разошлись' }, 'В 23:45 они наконец разошлись по домам.'), { y: 2026, m: 5, d: 10, h: 23, mi: 45 });
    assert.deepEqual(sceneTimeFix(cal, dinner, { time: '19:45', date: null, said: null }, 'Они поужинали.'), { y: 2026, m: 5, d: 10, h: 19, mi: 45 });

    // #8a: sameDay не перебрасывает «тем же вечером» в 19:30 и «той же ночью» в 23:20 на завтра
    assert.deepEqual(atHour(cal, { y: 2026, m: 5, d: 10, h: 19, mi: 30 }, 19, { sameDay: true }), { y: 2026, m: 5, d: 10, h: 19, mi: 30 });
    assert.deepEqual(atHour(cal, { y: 2026, m: 5, d: 10, h: 23, mi: 20 }, 23, { sameDay: true }), { y: 2026, m: 5, d: 10, h: 23, mi: 20 });
    assert.deepEqual(atHour(cal, { y: 2026, m: 5, d: 11, h: 1, mi: 15 }, 23, { sameDay: true }), { y: 2026, m: 5, d: 11, h: 1, mi: 15 });
    const sameEv = findSkip('Тем же вечером они заглянули на кухню.');
    assert.deepEqual(sameEv, { at: 19, same: true });
    assert.equal(applySkip(cal, { y: 2026, m: 5, d: 10, h: 19, mi: 40 }, sameEv).d, 10);

    // #8a: планы, модальные глаголы и флешбеки не дают ложных скачков
    assert.equal(findSkip('К вечеру надо успеть закончить отчёт.'), null);
    assert.equal(findSkip('Им нужно вернуться к ночи.'), null);
    assert.equal(findSkip('Он хотел уйти через два часа.'), null);
    assert.equal(findSkip('Прошло три года с тех пор, как они расстались.'), null);
    assert.deepEqual(findSkip('К вечеру они добрались до города.'), { at: 19, same: true });

    // #8b: renderClock при t: null, cal: null (старт чата) всё равно открывает редактор с кнопкой настройки календаря и без «счёта дней»
    const emptyClockHtml = renderClock({ t: null, cal: null, open: true });
    assert.ok(!emptyClockHtml.includes('kb-clock-empty'), 'не должно быть тупикового блока без ручного ввода');
    assert.ok(emptyClockHtml.includes('kb-clock-unset'));
    assert.ok(!emptyClockHtml.includes('data-kb-clock="type:greg"'));
    assert.ok(!emptyClockHtml.includes('data-kb-clock="type:days"'));
    assert.ok(emptyClockHtml.includes('data-kb-clock="cal-open"'));
    assert.ok(emptyClockHtml.includes('data-kb-clock="set"') && !/data-kb-clock="set"[^>]*disabled/.test(emptyClockHtml));
});

// Кастомный календарь (#23): buildCustomCalendar, monthGrid нестандартной недели, чистка ДР НПС из canon, редактор calOpen + XSS
test('кастомный календарь (#23): buildCustomCalendar, monthGrid (5/8/0 дней недели), canon без ДР и renderClock calOpen с экранированием', () => {
    // 1. buildCustomCalendar: пустые месяцы -> null
    assert.equal(buildCustomCalendar({ name: 'Пусто', months: [{ name: '   ', days: 30 }] }), null);

    // 2. buildCustomCalendar: умный родительный падеж, сохранение prev.gen, переименованный месяц, фильтрация праздников (без rule)
    const prevCal = normCalendar({
        type: 'custom',
        name: 'Старый мир',
        era: 'Э1',
        months: [
            { name: 'Травень', gen: 'травня', days: 30 },
            { name: 'Снежень', gen: 'снеженя', days: 28 },
        ],
        weekdays: ['День 1', 'День 2', 'День 3', 'День 4', 'День 5'],
        holidays: [
            { name: 'Жатва', month: 1, day: 15, kind: 'holiday' },
            { name: 'Плавающий', month: 1, day: 1, rule: 'easter_o' },
            { name: 'День 40', month: 2, day: 35, kind: 'holiday' },
        ],
        wdShift: 2,
    });
    const custom = buildCustomCalendar({
        name: '  Астерия  ',
        era: ' г. Света ',
        months: [
            { name: 'Травень', days: 25 },
            { name: 'май', days: 31 },
            { name: 'Хрусталь', days: 120 },
            { name: '   ', days: 10 },
        ],
        weekdays: ['Луна', 'Огонь', 'Вода', 'Ветер', 'Земля'],
    }, prevCal);
    assert.equal(custom.type, 'custom');
    assert.equal(custom.name, 'Астерия');
    assert.equal(custom.era, 'г. Света');
    assert.equal(custom.months.length, 3);
    assert.equal(custom.months[0].gen, 'травня', 'у существующего месяца сохраняется gen из prevCal');
    assert.equal(custom.months[1].gen, 'мая', 'у русского месяца подбирается родительный из MONTHS_RU_GEN');
    assert.equal(custom.months[2].gen, 'Хрусталь', 'у нового произвольного месяца gen равен name');
    assert.equal(custom.months[2].days, 99, 'days зажимаются до 99');
    assert.equal(custom.wdShift, 2);
    assert.equal(custom.holidays.some(h => h.name === 'Жатва'), true);
    assert.equal(custom.holidays.some(h => h.name === 'Плавающий'), false, 'rule-праздники отсеиваются');
    assert.equal(custom.holidays.some(h => h.name === 'День 40'), false, 'праздники вне нового числа дней отсеиваются');

    // 3. monthGrid для 5-дневной, 8-дневной недели и 0 дней недели (без падений)
    const g5 = monthGrid(custom, 100, 1);
    assert.equal(g5.heads.length, 5);
    assert.ok(g5.weeks.every(w => w.length === 5));

    const cal8 = buildCustomCalendar({
        name: 'Октава',
        months: [{ name: 'Первый', days: 32 }],
        weekdays: ['День 1', 'День 2', 'День 3', 'День 4', 'День 5', 'День 6', 'День 7', 'День 8'],
    });
    const g8 = monthGrid(cal8, 1, 1);
    assert.equal(g8.heads.length, 8);
    assert.ok(g8.weeks.every(w => w.length === 8));

    const cal0 = buildCustomCalendar({ name: 'Без недели', months: [{ name: 'Первый', days: 20 }], weekdays: [] });
    const g0 = monthGrid(cal0, 1, 1);
    assert.deepEqual(g0.heads, []);
    assert.ok(g0.weeks.every(w => w.length === 7));

    // 4. parseCalendarAnswer очищает дни рождения НПС/персонажей из canon, но оставляет другие памятные даты
    const parsedCal = parseCalendarAnswer({
        calendar: {
            type: 'real',
            country: 'RU',
            canon: [
                { who: 'НПС Маша', name: 'День рождения', month: 3, day: 12 },
                { who: 'НПС Олег', name: 'др Олега', month: 4, day: 5 },
                { who: 'Алиса', name: 'Birthday party', month: 6, day: 1 },
                { who: 'Виктор', name: 'Годовщина выпуска', month: 5, day: 20 },
            ],
        },
        now: { date: '2026-05-01', time: '10:00' },
    });
    const canonNames = parsedCal.calendar.holidays.filter(h => h.kind === 'canon').map(h => h.name);
    assert.deepEqual(canonNames, ['Годовщина выпуска']);

    // 5. renderClock при calOpen: true (и при t: null, и при t заданном) + XSS-экранирование
    const xss = '"><img src=x onerror=alert(1)>';
    const calDraftXss = {
        name: `Мир ${xss}`,
        era: `Эра ${xss}`,
        months: [{ name: `Месяц ${xss}`, days: 30 }],
        weekdays: [`День ${xss}`],
    };
    const editUnset = renderClock({
        t: null,
        cal: null,
        open: true,
        calOpen: true,
        calDraft: calDraftXss,
    });
    const tNow = { y: 100, m: 1, d: 5, h: 12, mi: 0 };
    const editSet = renderClock({
        unset: false,
        t: tNow,
        cal: custom,
        draft: tNow,
        draftDate: fmtDate(custom, tNow),
        draftPart: partOfDay(tNow.h),
        grid: g5,
        open: true,
        calOpen: true,
        calDraft: calDraftXss,
        today: [],
        upcoming: [],
        holidays: [],
        monthNames: custom.months.map(x => x.name),
    });
    for (const html of [editUnset, editSet]) {
        assert.ok(html.includes('Настроить календарь'));
        assert.ok(!html.includes('data-kb-clock="type:greg"') && !html.includes('data-kb-clock="type:days"'));
        assert.ok(html.includes('<span>Месяц</span>') && !html.includes('<span>+ Месяц</span>'), 'плюсы не должны дублироваться');
        assert.ok(html.includes('<span>День</span>') && !html.includes('<span>+ День</span>'), 'плюсы не должны дублироваться');
        assert.ok(html.includes('kb-clock-caledit'));
        assert.ok(html.includes('data-kb-clock="cal-save"'));
        assert.ok(html.includes('data-kb-clock="cal-reset"'));
        assert.ok(html.includes('data-kb-clock-in="cm-name-0"') && html.includes('data-kb-clock-in="cwd-0"'));
        assert.ok(!/<img\b/i.test(html), 'не должно быть неэкранированного <img');
        assert.ok(!/onerror\s*=/i.test(html.replace(/"[^"]*"/g, '""')), 'не должно быть выхода из атрибута');
    }
});

// Phase 2 audit fixes (#40, #41, #42)
test('аудит Phase 2: buildUserPrompt life-чек, loreSectionsFor (тёзки и один абзац), charAge с null-годом, boolean chem_now и advance многодневный скачок', () => {
    const clock = { cal: normCalendar({ type: 'greg' }), t: { y: 2026, m: 6, d: 1, h: 12, mi: 0 } };
    const stLife = {
        order: ['ВзрослыйГотов', 'ВзрослыйПустой', 'Ребёнок'],
        characters: {
            'ВзрослыйГотов': { name: 'ВзрослыйГотов', mood: 'спокоен', ageSaid: 28, ptype: 'INTJ', temper: 'phlegmatic', life: { marry: 'yes', kids: 'love', own: 'want' }, bornChecked: true, orientChecked: true, orient: 'hetero', rel: { friend: 20, romance: 0 } },
            'ВзрослыйПустой': { name: 'ВзрослыйПустой', mood: 'спокоен', ageSaid: 28, ptype: 'INTJ', temper: 'phlegmatic', life: null, bornChecked: true, orientChecked: true, orient: 'hetero', rel: { friend: 20, romance: 0 } },
            'Ребёнок': { name: 'Ребёнок', mood: 'весел', ageSaid: 11, ptype: 'ENFP', temper: 'sanguine', life: null, bornChecked: true, orientChecked: true, orient: 'none', rel: { friend: 50, romance: 0, formal: 'kin' } },
        },
    };
    const up = buildUserPrompt({ botName: 'ВзрослыйГотов', userName: 'Ева', mainNames: ['ВзрослыйГотов', 'ВзрослыйПустой', 'Ребёнок'], kind: 'chat', clock }, stLife, DEFAULT_SETTINGS.modules);
    assert.ok(!up.includes('ВзрослыйГотов: want_marry'), 'заполненный взрослый ГГ не должен снова просить want_marry');
    assert.ok(up.includes('ВзрослыйПустой: want_marry'), 'пустой взрослый ГГ должен просить want_marry');
    assert.ok(!up.includes('Ребёнок: want_marry'), 'ребёнок не должен просить want_marry');

    // loreSectionsFor: однофамильцы/тёзки по имени и одноабзацное био главного бота
    const sameFirst = [
        { comment: 'Иван Петров', key: ['Иван Петров'], content: 'Age: 31. Кузнец.' },
        { comment: 'Иван Сидоров', key: ['Иван Сидоров'], content: 'Age: 45. Купец.' },
    ];
    const petrovSec = loreSectionsFor(sameFirst, 'Иван Петров', ['Иван Сидоров']);
    assert.ok(petrovSec.includes('Age: 31') && !petrovSec.includes('Age: 45'), 'не должно цеплять тёзку по имени Иван Сидоров');

    const singlePara = 'Лорд Влад — бессмертный вампир и хозяин замка. Однажды он нанял кучера Марка.';
    assert.equal(loreSectionsFor(singlePara, ['Марк'], ['Лорд Влад']), '', 'биография Лорда Влада в одном абзаце не должна утекать Марку');

    // charAge: born.y: null + ageSaid: 14 при fantasy now.y: 100 -> 14 (а не 100)
    assert.equal(charAge({ born: { y: null, m: 5, d: 10 }, ageSaid: 14 }, { now: { y: 100, m: 5, d: 10 } }), 14);

    // cleanCharacter: boolean chem_now.score отклоняется
    const boolChem = cleanCharacter({ name: 'Виктор', chem_now: { score: false, why: 'булево' } });
    assert.equal(boolChem.chemNow, undefined);

    // advance: многодневный скачок + время суток не перепрыгивает лишний день
    const cal = normCalendar({ type: 'greg' });
    const adv = advance(cal, { y: 2026, m: 5, d: 10, h: 9, mi: 0 }, ['Прошло два дня. Утром он проснулся.'], { step: 5 });
    assert.deepEqual(adv.t, { y: 2026, m: 5, d: 12, h: 8, mi: 0 });
});

await testAsync('аудит Phase 2: chatRequest при 400 с несколькими параметрами убирает оба за один ретрай', async () => {
    clearRejectedParamCache();
    const bodies = [];
    const fetchMulti = async (_url, init) => {
        const b = JSON.parse(init.body);
        bodies.push(b);
        if ('temperature' in b || 'reasoning_effort' in b) {
            return { ok: false, status: 400, headers: new Headers({ 'content-type': 'application/json' }), text: async () => '400: Unknown parameters `temperature` and `reasoning_effort`' };
        }
        return { ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: async () => ({ choices: [{ message: { content: 'multi-ok' } }] }), text: async () => '' };
    };
    const res = await chatRequest({ apiKind: 'openai', apiEndpoint: 'https://multi.example/v1', apiKey: 'sk-123456', apiModel: 'opus-4-7', thinking: 'low' }, 's', 'u', 4000, fetchMulti);
    assert.equal(res, 'multi-ok');
    assert.equal(bodies.length, 2, 'оба параметра должны сброситься за один ретрай');
    assert.equal('temperature' in bodies[1], false);
    assert.equal('reasoning_effort' in bodies[1], false);
    clearRejectedParamCache();
});

test('аудит Phase 2: renderClock cm-days пустое -> 30, safeCls на evRow, safeBgUrl на аватарках и CSS caledit в ui.css', () => {
    const cal = normCalendar({ type: 'greg' });
    const tNow = { y: 2026, m: 5, d: 10, h: 12, mi: 0 };
    const clockHtml = renderClock({
        unset: false,
        t: tNow,
        cal,
        draft: tNow,
        open: true,
        calOpen: true,
        calDraft: { name: 'Тест', era: '', months: [{ name: 'Май', days: '' }], weekdays: ['Пн'] },
        today: [{ name: 'Событие', month: 5, day: 10, kind: '"><img src=x onerror=alert(1)>' }],
        upcoming: [{ name: 'Скоро', month: 5, day: 11, inDays: 1, dateText: '11 мая', kind: '"><svg onload=alert(1)>' }],
        holidays: [],
        monthNames: MONTHS_RU,
    });
    assert.ok(/data-kb-clock-in="cm-days-0"[^>]*value="30"/.test(clockHtml), 'пустое cm-days должно подставлять 30, а не 0');
    assert.ok(!/<img\b/i.test(clockHtml) && !/<svg[^>]*onload/i.test(clockHtml), 'evRow должен зачищать e.kind через safeCls');

    const tabsBad = renderTabs({
        state: { order: ['Виктор'], characters: { 'Виктор': { name: 'Виктор', mood: 'ок' } } },
        mains: ['Виктор'],
        view: 'main:Виктор',
        avatarFor: () => "javascript:alert(1)",
        persona: { key: 'Ева', name: 'Ева', avatar: "https://example.com/a'\"().png" },
    });
    assert.ok(!tabsBad.includes('javascript:'), 'javascript: URL должен блокироваться в photoHtml');
    assert.ok(tabsBad.includes('%27') && tabsBad.includes('%22') && tabsBad.includes('%28'), 'опасные символы CSS url(...) должны percent-кодироваться');

    const uiCss = fs.readFileSync(new URL('../ui.css', import.meta.url), 'utf8');
    const styleCss = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    assert.ok(uiCss.includes('.kb-panel .kb-clock-caledit'), '.kb-clock-caledit должен быть в ui.css');
    assert.ok(!styleCss.includes('.kb-clock-caledit'), '.kb-clock-caledit не должен оставаться в style.css');
});

// Phase 2 fixes (#65, #66): насыщенность генерации, мемы, loreText, regex-ключи в loreSectionsFor, мобильный CSS и z-index
test('богатая генерация (#65): mergeTraits minBase: 4, mergeDream добор шагов, mergeCharacter добор wants/fears, промпты и memeRule', () => {
    // 1. mergeTraits с minBase: 4 добирает недостающие kind: 'base' без паузы и без traitChangedAt, не меняя поведение minBase: 0
    const oldTraits = {
        traits: [{ name: 'упрямый', kind: 'base', about: 'из семьи' }],
        traitChangedAt: 5,
    };
    const freshTraits = {
        traits: [
            { name: 'упрямый', kind: 'base' },
            { name: 'скрытный', kind: 'base', about: 'молчит о прошлом' },
            { name: 'верный', kind: 'base', about: 'держит слово' },
            { name: 'наблюдательный', kind: 'base', about: 'замечает детали' },
            { name: 'лишний', kind: 'base' },
            { name: 'озлобленный', kind: 'new', why: 'ссорa' },
        ],
    };
    const r0 = mergeTraits(oldTraits, freshTraits, 6, { minBase: 0 });
    assert.equal(r0.traits.length, 1, 'при minBase: 0 в кулдаун новые черты не добавляются');
    const r4 = mergeTraits(oldTraits, freshTraits, 6, { minBase: 4 });
    assert.equal(r4.traits.length, 4, 'при minBase: 4 добирает до 4 базовых черт даже внутри TRAIT_COOLDOWN');
    assert.equal(r4.changedAt, 5, 'traitChangedAt не сдвигается при базовом доборе');
    assert.ok(r4.traits.every(t => t.kind === 'base'));

    // 2. mergeDream добирает этапы пока out.steps.length < 3 даже внутри DREAM_COOLDOWN
    const oldDream = {
        dream: { title: 'Открыть мастерскую', steps: [{ text: 'Найти помещение', done: false }], plus: '' },
        dreamChangedAt: 4,
    };
    const nextDream = mergeDream(oldDream, {
        title: 'Открыть мастерскую',
        steps: [{ text: 'Найти помещение', done: false }, { text: 'Купить инструменты', done: false }, { text: 'Набрать учеников', done: false }],
    }, 5);
    assert.equal(nextDream.steps.length, 3, 'при < 3 шагов мечта добирает этапы даже внутри DREAM_COOLDOWN');

    // 3. mergeCharacter разрешает добрать wants и fears (maxNew: MAX_GOALS), когда oldActive < 2
    const oldSparse = {
        name: 'Гена',
        mood: 'собран',
        wants: [{ text: 'выпить кофе', status: 'active' }],
        fears: [{ text: 'опоздать', status: 'active', strength: 1 }],
    };
    const freshGoals = cleanCharacter({
        name: 'Гена',
        mood: 'собран',
        wants: [{ text: 'выпить кофе', status: 'active' }, { text: 'найти работу', status: 'active' }, { text: 'помириться с братом', status: 'active' }],
        fears: [{ text: 'опоздать', status: 'active' }, { text: 'потерять дом', status: 'active' }, { text: 'остаться одному', status: 'active' }],
    });
    const merged = mergeCharacter(oldSparse, freshGoals, DEFAULT_SETTINGS.modules, {});
    assert.equal(merged.wants.filter(w => w.status === 'active').length, 3);
    assert.equal(merged.fears.filter(f => f.status === 'active').length, 3);

    // 4. buildUserPrompt отмечает недозаполненные traits (< 4), wants (< 2), fears (< 2), dream (< 3 этапов)
    const sparseState = {
        order: ['Гена'],
        characters: {
            'Гена': {
                name: 'Гена', mood: 'устал', ptype: 'ISTP', temper: 'phlegmatic', ageSaid: 26, orient: 'hetero',
                bornChecked: true, orientChecked: true, life: { marry: 'no', kids: 'neutral', own: 'no' },
                traits: [{ name: 'упрямый', kind: 'base', about: 'x' }],
                wants: [{ text: 'выспаться', status: 'active' }],
                fears: [{ text: 'сорваться', status: 'active' }],
                dream: { title: 'Уехать', steps: [{ text: 'Собрать вещи', done: false }] },
                rel: { friend: 10, romance: 0 },
            },
        },
    };
    const up = buildUserPrompt({ botName: 'Гена', userName: 'Ева', mainNames: ['Гена'], kind: 'chat' }, sparseState, DEFAULT_SETTINGS.modules);
    assert.ok(up.includes('[Нужно дописать в этом ответе'));
    assert.ok(up.includes('traits (добрать до 4–5)'));
    assert.ok(up.includes('wants (добрать до 2–3)'));
    assert.ok(up.includes('fears (добрать до 2–3)'));
    assert.ok(up.includes('dream (с 3–5 этапами)'));

    // 5. buildSystemPrompt (firstRun) и memeRule при memeDue не поощряют пропуск в обычных сценах
    const sysFirst = buildSystemPrompt(DEFAULT_SETTINGS, { botName: 'Гена', userName: 'Ева', mainNames: ['Гена'], firstRun: true, memeDue: true, memeEvery: 6, memeOffer: ['macro'] });
    assert.ok(sysFirst.includes('заполни всю основу личности целиком') && sysFirst.includes('4–7 черт'));
    assert.ok(!sysFirst.includes('Если смешного повода совсем нет — не пиши.'));
    const mr = memeRule({ memeOffer: ['macro'], forced: false });
    assert.ok(!mr.includes('Если смешного повода совсем нет — не пиши.') && mr.includes('подбери живой юмористический'));
});

test('loreText, regex-ключи в loreSectionsFor (#65) и мобильный/Phone-ST CSS (#66)', () => {
    // 1. loreText: constant: true вперёд, вырезает /.../ regex-ключи из заголовка, continue при слишком длинной записи
    const entries = [
        { comment: 'Гигант', key: ['Гигант'], order: 200, constant: false, content: 'Г'.repeat(1800) },
        { comment: 'Мелкая запись', key: ['Мелкая'], order: 10, constant: false, content: 'Короткая важная деталь.' },
        { comment: 'Сеттинг', key: ['/^\\bsetting\\b/i', 'Мир'], order: 1, constant: true, content: 'Описание мира и эпохи.' },
    ];
    const lt = loreText(entries, 1200);
    assert.ok(lt.startsWith('• Сеттинг — Мир: Описание мира и эпохи.'), 'constant-запись должна идти первой без regex-ключей');
    assert.ok(lt.includes('Мелкая запись'), 'после слишком длинной записи цикл должен continue, чтобы уместились более короткие');
    assert.ok(!lt.includes('/^\\bsetting\\b/i'), 'regex-ключи не должны засорять title');

    // 2. loreSectionsFor: regex-ключи /\bGleb\b/i матчатся чисто без «bgleb b i»
    const glebSec = loreSectionsFor([
        { comment: 'Инцел', key: ['/\\bGleb\\b/i', 'Глеб'], content: 'Age: 22. Сидит дома.' },
    ], { name: 'Глеб', aliases: ['Gleb'] }, []);
    assert.ok(glebSec.includes('Age: 22'), 'regex-ключ /\\bGleb\\b/i должен матчиться чисто');

    // 3. CSS проверки: мобильный grid для кнопок шапки, mobile/coarse perf-блок и высокий z-index #kb_host
    const uiCss = fs.readFileSync(new URL('../ui.css', import.meta.url), 'utf8');
    const styleCss = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    assert.ok(!/@media\s*\(max-width:\s*760px\)[\s\S]*?\.kb-panel\s+\.kb-head-acts\s+\.kb-acts[^}]*grid-template-columns:\s*auto/.test(uiCss), 'в @media (max-width: 760px) .kb-acts не должен сжимать «Чат» до auto');
    assert.ok(/@media\s*\(max-width:\s*760px\)[\s\S]*?\.kb-panel\s+\.kb-head-acts\s+\.kb-acts[\s\S]*?grid-template-columns:\s*minmax\(0,\s*\.92fr\)\s*minmax\(0,\s*1\.18fr\)\s*minmax\(0,\s*1\.05fr\)/.test(uiCss), 'в ui.css должен быть мобильный grid-template-columns (.92fr / 1.18fr / 1.05fr) для .kb-acts');
    assert.ok(/@media\s*\(max-width:\s*380px\)[\s\S]*?\.kb-panel\s+\.kb-head-acts\s+\.kb-acts[\s\S]*?grid-template-columns:\s*minmax\(0,\s*\.86fr\)\s*minmax\(0,\s*1\.2fr\)\s*minmax\(0,\s*1\.04fr\)/.test(uiCss), 'в @media (max-width: 380px) должен быть grid-template-columns (.86fr / 1.2fr / 1.04fr) для .kb-acts');
    assert.ok(/@media\s*\(max-width:\s*760px\)\s*,\s*\(pointer:\s*coarse\)[\s\S]*?\.kb-panel\s+\.kb-npc-ico[\s\S]*?filter:\s*none\s*!important/.test(uiCss), 'в ui.css должен быть мобильный perf-блок с filter: none');
    const zMatch = styleCss.match(/#kb_host\[data-kb-open="1"\]\s*\{[^}]*z-index:\s*(\d+)/);
    assert.ok(zMatch && Number(zMatch[1]) >= 2147483150, 'открытый #kb_host должен быть выше #gp-overlay (2147483050)');
});

test('ageFromText (#71): отсекает ложные числа («в 18 лет», «с 18 лет», «18 лет назад», «at age 18») и берёт реальный возраст', () => {
    assert.equal(ageFromText('В 18 лет уехала из дома.'), null);
    assert.equal(ageFromText('С 18 лет работает в архиве.'), null);
    assert.equal(ageFromText('Это случилось 18 лет назад.'), null);
    assert.equal(ageFromText('18 лет спустя они снова встретились.'), null);
    assert.equal(ageFromText('Живёт там 18 лет.'), null);
    assert.equal(ageFromText('Он старше на 18 лет.'), null);
    assert.equal(ageFromText('Left home at age 18.'), null);
    assert.equal(ageFromText('Moved away 18 years ago.'), null);
    assert.equal(ageFromText('В 18 лет уехала, сейчас ей 26 лет.'), 26);
    assert.equal(ageFromText('Возраст: 27'), 27);
    assert.equal(ageFromText('Ева, 24 года'), 24);
    assert.equal(ageFromText('21 years old'), 21);
});

// #85 & #86: застой желаний/страхов, глубина разбора бота, бюджет, Phone-ST смешанные сообщения и стриминг-лаги
test('цели, глубина бота и стриминг/Phone-ST (#85 & #86): mergeGoals pinned headroom, промпты, responseBudget, PHONE_ST_SYS_RE, livePreview', () => {
    // 1. mergeGoals: 2 закреплённых + 1 незакреплённое -> cap = MAX_GOALS + 2 (новое желание влезает), а 3 незакреплённых упираются в MAX_GOALS = 3
    const withPinned = mergeGoals(
        [
            { text: 'Найти брата', status: 'active', pinned: true },
            { text: 'Сохранить архив', status: 'active', pinned: true },
            { text: 'Выпить кофе', status: 'active' },
        ],
        [
            { text: 'Найти брата', status: 'active' },
            { text: 'Сохранить архив', status: 'active' },
            { text: 'Выпить кофе', status: 'active' },
            { text: 'Поговорить с Евой', status: 'active' },
        ],
        { done: 'done', dropped: 'dropped', cycle: 4, maxNew: 3 },
    );
    assert.equal(withPinned.filter(w => w.status === 'active').length, 4, 'при 2 закреплённых должен оставаться запас под новое желание (cap = 4)');

    const unpinnedFull = mergeGoals(
        [
            { text: 'Цель 1', status: 'active' },
            { text: 'Цель 2', status: 'active' },
            { text: 'Цель 3', status: 'active' },
        ],
        [
            { text: 'Цель 1', status: 'active' },
            { text: 'Цель 2', status: 'active' },
            { text: 'Цель 3', status: 'active' },
            { text: 'Цель 4', status: 'active' },
        ],
        { done: 'done', dropped: 'dropped', cycle: 4, maxNew: 3 },
    );
    assert.equal(unpinnedFull.filter(w => w.status === 'active').length, 3, 'без закреплённых активных желаний не больше MAX_GOALS = 3');

    // 2. buildSystemPrompt и buildWishesPrompt: сценические желания + ротация dropped/gone, chem_now без подавления, buildWishesPrompt 2–3
    const sys = buildSystemPrompt(DEFAULT_SETTINGS, { botName: 'Виктор', userName: 'Ева', mainNames: ['Виктор'] });
    assert.ok(sys.includes('желания по текущей сцене') && sys.includes('"dropped"'), 'в wants должна быть ротация с dropped');
    assert.ok(sys.includes('"gone"') && sys.includes('освободить место новому'), 'в fears должна быть ротация с gone');
    assert.ok(!sys.includes('chem_now не пиши вовсе'), 'в chem_now не должно быть запрета писать при отсутствии сдвига');

    const wishes = buildWishesPrompt({ botName: 'Виктор', userName: 'Ева' }, { name: 'Виктор', mood: 'спокоен' });
    assert.ok(wishes.system.includes('wants — 2–3 желания') && wishes.system.includes('fears — 2–3 страха'));

    // 3. responseBudget: расширенный бюджет >= 1200 на 1 главного героя (600 + 1200 = 1800)
    const plainBudget = responseBudget(mergeSettings({ budgetCap: 16000 }), { kind: 'chat', mains: 1, npcs: 0, model: 'plain-model' });
    assert.ok(plainBudget >= 1800, `ожидался бюджет >= 1800 для 1 ГГ, получено ${plainBudget}`);

    // 4. index.js: PHONE_ST_SYS_RE пропускает только silent|log, а livePreview при скрытой панели пропускает тяжёлый разбор и рендерит через renderPanelNow
    const idxSrc = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
    assert.ok(/const PHONE_ST_SYS_RE\s*=\s*\/<!--\\s\*tel:\(\?:silent\|log\)\\s\*-->\/i/.test(idxSrc));
    assert.ok(!idxSrc.includes('PHONE_ST_MARKER_RE'));
    const liveBlock = idxSrc.slice(idxSrc.indexOf('function livePreview('), idxSrc.indexOf('async function analyze('));
    assert.ok(liveBlock.includes('if (!el || el.hidden || live.hidden) return;'));
    assert.ok(liveBlock.includes('renderPanelNow();') && !liveBlock.includes('renderAll();'));
});

test('мобильная кнопка «Лорбук» (#91): углы не режутся, скобки ui.css сходятся, .kb-books/.kb-books-menu выровнены', () => {
    const uiCss = fs.readFileSync(new URL('../ui.css', import.meta.url), 'utf8');
    const cleanCss = uiCss.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
    const opens = (cleanCss.match(/\{/g) || []).length;
    const closes = (cleanCss.match(/\}/g) || []).length;
    assert.equal(opens, closes, `дисбаланс скобок в ui.css: {=${opens}, }=${closes}`);

    const splitBlocks = [...uiCss.matchAll(/[^\n}]*\.kb-act-split\s*>\s*\.kb-act\s*\{[^}]*\}/g)].map(m => m[0]);
    assert.ok(splitBlocks.length > 0);
    for (const blk of splitBlocks) {
        assert.ok(!/border-(?:top|bottom)-right-radius\s*:\s*10px/i.test(blk), `лепестковые углы не должны перебиваться 10px: ${blk}`);
    }

    const mobIdx = uiCss.indexOf('@media (max-width: 760px)');
    const mobBlock = uiCss.slice(mobIdx);
    assert.ok(/\.kb-panel\s+\.kb-head-acts\s+\.kb-books\s*\{[^}]*align-items:\s*stretch/.test(mobBlock));
    assert.ok(/\.kb-panel\s+\.kb-head-acts\s+\.kb-books-menu\s*\{[^}]*right:\s*-96px/.test(mobBlock));
});

console.log(`fixes-and-log: ${n} проверок прошло`);
