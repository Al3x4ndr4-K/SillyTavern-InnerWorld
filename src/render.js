// Разметка дневника и всплывашек. Только строки — без обращений к таверне.
import { buyBlock, dedupeSteps, settleMood, cleanKnown, purseOf, isHearsay, isDead, npcWeight, loveFor, loveToAttitude, moodletLeftLabel, WEIGHT_NAMES, WEIGHT_TURNS, eventTitle, eventText, signed, shownAliases, SHOWN_MOODLETS, FACE_NAMES, guessFace, moodFaces, plural, genderOf, gw, PTYPES, PTYPE_GROUPS, ptypeGroup, TEMPERS, ZODIAC, bornText, CHEM_NAMES, ATTRACT_CATALOG, CHEM_SCORE, CHEM_NOW_NAMES, chemLevelOf, CONTEXT_OPTIONS, CATCHUP_OPTIONS, catchUpTokens, BUDGET_CAP_OPTIONS, RESPONSE_LENGTH_OPTIONS, MODULES, MODULE_NAMES, LIFE_FIELDS, COUNT_WORDS, relStatus, friendLevel, romanceLevel, seedRel, ORIENTS, orientName, MEME_PIC, rumorPlain as rumorPlainIb, EXTRA_MODULES, cleanArt, safeFace, shouldSkipLife, isKinPlatonically, normText } from './core.js';
import { ageNow, annivText } from './clock.js';
import { themeLabels, EVENT_ICONS, BLOCK_ICONS, toastKicker, errorKicker, icon, pictIcon, smileHtml, faceIcon, currencyIcon, bimboNicks, setIconTheme, iconStyle } from './themes.js';
import { npcBadge } from './npc-icons.js';
import { tokenPick } from './settings-ui.js';
import { REL_THEMED } from './rel-themes.js';
import { collectionOf, TIER_NAMES_RU, ACH_FACES, ACH_KINDS } from './showcase.js';
import { sceneEdges, RELATION_KINDS, relationKindOf } from './graph.js';

// Всё, что стоит отдельной строкой или плашкой, — с заглавной буквы (модель пишет со строчной).
function cap(v) {
    const t = String(v ?? '');
    return t.replace(/^([^\p{L}\p{N}]*)(\p{L})/u, (m, a, b) => a + b.toUpperCase());
}
const ce = v => esc(cap(v));
const safeTone = t => (t === 'good' || t === 'bad' || t === 'mid' ? t : 'mid');
const safeWeight = w => (w === 'light' || w === 'medium' || w === 'deep' ? w : 'medium');
const safeNum = (v, def = 0) => {
    if (v === '' || v === null || v === undefined || typeof v === 'boolean') return def;
    const n = Number(v);
    return Number.isFinite(n) ? n : def;
};
const safeCls = (v, def = '') => String(v ?? '').replace(/[^a-z0-9_-]/gi, '') || def;
function safeBgUrl(url) {
    const raw = String(url ?? '').trim();
    if (!raw || raw.startsWith('//')) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
        if (!/^https?:\/\//i.test(raw) && !/^data:image\/(?:png|jpe?g|gif|webp|avif)[;,]/i.test(raw)) return '';
    }
    return raw.replace(/[\r\n]/g, '').replace(/[\\'"()]/g, ch => '%' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
}
// Длинное слово в заголовке карточки (ориентация, знак) — чуть мельче, чтобы не залезало под кнопку
const pnLong = t => { const w = Math.max(...String(t || '').split(/\s+/).map(x => x.length)); return w >= 17 ? ' kb-pn-xlong' : (w >= 13 ? ' kb-pn-long' : ''); };

// Данные для подбора значка НПС: роль из лорбука или от модели, черты, имя, пол.
function badgeInfo(c, entry) {
    return { who: c.whoManual ? (c.who || '') : ((entry && entry.who) || c.who || ''), traits: (entry && entry.traits) || [], name: c.name, g: genderOf(c.g && c.g !== 'n' ? c.g : (entry && entry.g), c.name, (entry && entry.who) || c.who || '') };
}

// Невидимый фильтр «дрожащей линии» для рисованных тем.
const ROUGH_FILTER = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="kb-ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="3.2"/></filter><filter id="kb-rough"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="1.6"/></filter><filter id="kb-pixelate" x="0" y="0" width="100%" height="100%" primitiveUnits="userSpaceOnUse"><feFlood x="1" y="1" width="1" height="1" flood-color="#000"/><feComposite width="2" height="2"/><feTile result="dots"/><feComposite in="SourceGraphic" in2="dots" operator="in"/><feMorphology operator="dilate" radius="1"/></filter><filter id="kb-brush"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.2"/></filter><filter id="kb-stamp"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.6" result="holes"/><feComposite in="SourceGraphic" in2="holes" operator="in"/></filter></svg>';

export function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

const ICON_CHECK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 13c2 1.4 3.4 3 4.6 5 3-5.6 6.6-9.6 11.4-12.5"/></svg>';
const SCRIBBLE = '<svg class="kb-scribble" width="220" height="12" viewBox="0 0 260 12" fill="none" aria-hidden="true"><path d="M2 8c20-6 40 4 60-1s40-5 60 0 40 4 60-1 40-4 76 0" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

function delBtn(kind, i) {
    return `<button type="button" class="kb-del" data-kb-del="${kind}:${i}" title="Убрать из дневника" aria-label="Убрать из дневника">${icon('x')}</button>`;
}

// Правка записи руками: имя, «кто это», настроение, желание, страх, черта, мечта.
// Открывает маленькое окно темы с полями — не нужно ловить − / +.
function editBtn(spec, title = 'Править') {
    return `<button type="button" class="kb-edit" data-kb-edit="${esc(spec)}" title="${esc(title)}" aria-label="${esc(title)}">${icon('pen')}</button>`;
}

// Система спойлеров: стикер «Спойлер» поверх потенциально спойлерных мест; пользователь сам отдирает его кликом.
let SPOILERS = { on: false, open: {} };
const spoilerId = (kind, key) => `${kind}:${String(key || '').trim().toLowerCase()}`;
const isSpoilerHidden = id => !!(SPOILERS.on && !(SPOILERS.open && SPOILERS.open[id]));
function spoilerWrap(id, innerHtml, { compact = false, inline = false, cls = '' } = {}) {
    if (!SPOILERS.on) return innerHtml;
    const tag = inline || compact ? 'span' : 'div';
    const btnTag = compact ? 'span' : 'button';
    const btnAttrs = compact ? 'role="button" tabindex="0"' : 'type="button"';
    if (SPOILERS.open && SPOILERS.open[id]) {
        return `<${tag} class="kb-spoiler kb-spoiler-open${compact ? ' kb-spoiler-compact' : ''}${cls ? ' ' + cls : ''}">${innerHtml}<${btnTag} ${btnAttrs} class="kb-spoiler-repeel" data-kb-repeel="${esc(id)}" title="Снова закрыть стикером «Спойлер»" aria-label="Снова закрыть спойлер">${icon('eye_off')}</${btnTag}></${tag}>`;
    }
    return `<${tag} class="kb-spoiler kb-spoiler-closed${compact ? ' kb-spoiler-compact' : ''}${cls ? ' ' + cls : ''}" data-kb-spoiler="${esc(id)}"><${tag} class="kb-spoiler-blur" aria-hidden="true">${innerHtml}</${tag}><${btnTag} ${btnAttrs} class="kb-spoiler-sticker" data-kb-peel="${esc(id)}" title="Нажми, чтобы отодрать стикер «Спойлер»">${icon('eye_off')}<b class="kb-spoiler-title">Спойлер</b>${compact ? '' : '<small class="kb-spoiler-hint">отодрать</small>'}</${btnTag}></${tag}>`;
}

// Имя не рвётся посреди слова: чем длиннее самое длинное слово, тем мельче шрифт.
// Короткое имя для превью: «Виктор Громов» → «Виктор Г.», «Анна Сергеевна Белова» → «Анна Б.».
// Обращения («Мастер Кубин», «леди Ровена») и одно слово не трогаем; полное имя — в досье и подсказке.
const NAME_TITLES = /^(мастер|госпожа|господин|госпожой|леди|лорд|сэр|мисс|миссис|мистер|мадам|месье|доктор|док|профессор|капитан|майор|генерал|сержант|лейтенант|полковник|тётя|тетя|дядя|баба|бабушка|дед|дедушка|отец|мать|сестра|брат|святой|святая|король|королева|принц|принцесса|князь|княгиня|граф|графиня|барон|баронесса|lady|lord|sir|miss|mrs|mr|dr|master|captain)$/i;
export function shortName(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (words.length < 2 || NAME_TITLES.test(words[0])) return words.join(' ');
    const rest = words.slice(1).filter(w => /^\p{Lu}/u.test(w));
    if (!rest.length) return words.join(' ');
    const last = rest[rest.length - 1];
    return `${words[0]} ${[...last][0]}.`;
}

// Статус для превью: первая часть «кто это» — «мама Вити», «экономка Роберта».
export function shortStatus(who) {
    let t = String(who || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    t = t.split(/\s*[,;.(]\s*|\s+[—–-]\s+/)[0].trim();
    if ([...t].length > 34) t = [...t].slice(0, 33).join('').replace(/\s+\S*$/, '') + '…';
    return t;
}

function nameFit(name) {
    const longest = Math.max(0, ...String(name || '').split(/[\s-]+/).map(w => w.length));
    if (longest >= 13) return ' kb-name-xxl';
    if (longest >= 10) return ' kb-name-xl';
    if (longest >= 8) return ' kb-name-l';
    return '';
}

// Сворачивание блоков: какие свёрнуты. У свёрнутого блока виден только заголовок.
let FOLD = { collapsed: {} };

// Состояние раздела «Связи»: что развёрнуто и что вбито в поиск. Живёт между перерисовками,
// иначе каждая правка числа захлопывала бы карточку.
let WEB_UI = { open: new Map(), q: '' };

export function snapshotWebUi(root) {
    const web = root && root.querySelector ? root.querySelector('.kb-web') : null;
    if (!web) return;
    const search = web.querySelector('[data-kb-relsearch]');
    if (search) WEB_UI.q = String(search.value || '');
    for (const d of web.querySelectorAll('details[data-kb-relkey]')) WEB_UI.open.set(d.dataset.kbRelkey, !!d.open);
}

function blockHead(kind, label, extra = '') {
    const folded = !!FOLD.collapsed[kind];
    const grip = FOLD.drag ? `<span class="kb-drag" data-kb-drag="${kind}" title="Перетащить блок" aria-label="Перетащить блок">${icon('grip')}</span>` : '';
    const btn = kind === 'rewards' ? '' : `<button type="button" class="kb-fold" data-kb-fold="${kind}" title="${folded ? 'Развернуть' : 'Свернуть'}" aria-label="${folded ? 'Развернуть' : 'Свернуть'}" aria-expanded="${!folded}">${icon(folded ? 'plus' : 'minus')}</button>`;
    // приписка в скобках («Стена (Дуров, верни стену)») — мелко, справа от заголовка
    const m = /^(.+?)\s*\(([^()]+)\)$/.exec(String(label));
    const aside = m ? `<span class="kb-label-aside">${m[2]}</span>` : '';
    return `<div class="kb-block-head">${grip}<span class="kb-block-icon">${icon(BLOCK_ICONS[kind])}</span><span class="kb-label">${m ? m[1] : label}</span>${aside}${folded ? '' : extra}${btn}</div>`;
}

function groupHead(label, hint = '') {
    return `<div class="kb-group-head"><span>${esc(label)}</span>${hint ? `<span class="kb-group-hint">${esc(hint)}</span>` : ''}</div>`;
}

// Кошелёк в шапке: крупный значок валюты и очки текущего персонажа;
// по нажатию — что это за валюта в этой теме, за что даётся и на что тратится.
function renderWallet(wallet, theme = '') {
    const coin = icon(currencyIcon(theme));
    if (!wallet || !wallet.list.length) return '';
    const L = themeLabels(theme, 'm');
    const cur = { points: wallet.purse ?? ((wallet.list.find(x => x.key === wallet.current) || wallet.list[0]).points) };
    const name = L.currency || 'монетки';
    const Name = name.charAt(0).toUpperCase() + name.slice(1);
    return `<details class="kb-wallet"><summary title="${esc(Name)}: что это">${coin}<b>${shortPoints(cur.points)}</b></summary>
      <div class="kb-wallet-info">
        <div class="kb-wallet-title"><span class="kb-cheat-coin" data-kb-cheat="1">${coin}</span><span>${esc(Name)}</span></div>
        <p>Общий кошелёк этого чата. Монеты падают, когда что-то сбывается у любого — у персонажа, НПС или твоего героя: исполненное желание <b>+10</b>, преодолённый страх <b>+5</b>, шаг к мечте <b>+25</b>, мечта целиком <b>+100</b>.</p>
        <p>Тратится на награды для персонажа: открой «${esc(L.shop || 'Магазин наград')}» рядом, там настроение, события и вещи в коллекцию.</p>
        <p class="kb-wallet-now"><span>Сейчас:</span><b>${coin}<span>${Number(cur.points || 0).toLocaleString('ru-RU')}</span></b></p>
      </div></details>`;
}

// acts — кнопки разбора: на телефоне они живут в шапке (прилипают сверху вместе с ней), на компьютере — под вкладками.
let CASE_BTN = null; // { on, fresh } — значок витрины в шапке
export function renderHeader(settings, theme, busy, inSettings = false, wallet = null, shop = null, acts = '') {
    const L = themeLabels(theme, 'm');
    const sound = settings.sound !== false;
    // на телефоне кошелёк прячется, а монеты видны цифрой-кружком на значке лавки
    const purse = shop && wallet ? { points: wallet.purse ?? 0 } : null;
    const badge = purse ? `<b class="kb-shop-badge" aria-label="${esc(L.currency || 'монетки')}: ${Number(purse.points || 0)}">${shortPoints(purse.points)}</b>` : '';
    return `
<div class="kb-head">
  <div class="kb-titlebox"><div class="kb-title${[...String(L.title || '')].length > 9 ? ' kb-title-long' : ''}">${esc(L.title)}</div>${SCRIBBLE}</div>
  ${shop || (wallet && wallet.list && wallet.list.length) ? `<div class="kb-shopbar">
    ${shop ? `<button type="button" class="kb-shop-sticker${shop.on ? ' on' : ''}" data-kb-view="shop:${esc(shop.key)}" aria-pressed="${shop.on}" title="${esc(L.shop || 'Магазин наград')}">${icon('shop')}<span>${esc(L.shop || 'Магазин наград')}</span></button>` : ''}
    ${renderWallet(wallet, theme)}
  </div>` : ''}
  <div class="kb-tools">
    ${shop ? `<button type="button" class="kb-tool kb-shop-tool${shop.on ? ' on' : ''}" data-kb-view="shop:${esc(shop.key)}" aria-pressed="${shop.on}" title="${esc(L.shop || 'Магазин наград')}" aria-label="${esc(L.shop || 'Магазин наград')}">${icon('shop')}${badge}</button>` : ''}
    ${CASE_BTN ? `<button type="button" class="kb-tool kb-case-tool${CASE_BTN.on ? ' on' : ''}" data-kb-view="${CASE_BTN.on ? 'back' : 'showcase'}" aria-pressed="${CASE_BTN.on}" title="Витрина: памятные вещи и достижения" aria-label="Витрина">${icon('trophy')}${CASE_BTN.fresh ? `<b class="kb-case-new" aria-label="новых достижений: ${CASE_BTN.fresh}">${CASE_BTN.fresh}</b>` : ''}</button>` : ''}
    <details class="kb-vol${sound ? '' : ' off'}">
      <summary class="kb-tool" title="Звук и громкость" aria-label="Звук и громкость">${icon(sound ? 'sound' : 'mute')}</summary>
      <div class="kb-vol-menu">
        <button type="button" class="kb-vol-toggle kb-sound${sound ? '' : ' off'}" aria-pressed="${sound}">${icon(sound ? 'sound' : 'mute')}<span>${sound ? 'Звук включён' : 'Звук выключен'}</span></button>
        <div class="kb-vol-row"><span>Громкость</span><output class="kb-range-val">${Number(settings.volume ?? 50)}%</output></div>
        <input type="range" class="kb-range kb-vol-range" data-kb-volume min="0" max="100" step="1" value="${Number(settings.volume ?? 50)}" aria-label="Громкость звуков"${sound ? '' : ' disabled'}>
        <button type="button" class="kb-vol-toggle kb-popups${settings.popups === false ? ' off' : ''}" aria-pressed="${settings.popups !== false}">${icon(settings.popups === false ? 'bell_off' : 'bell')}<span>${settings.popups === false ? 'Всплывашки выключены' : 'Всплывашки включены'}</span></button>
      </div>
    </details>
    <button type="button" class="kb-tool kb-anim${settings.animations === false ? ' off' : ''}" title="${settings.animations === false ? 'Анимации выключены: нажми, чтобы включить' : 'Выключить анимации'}" aria-label="Анимации" aria-pressed="${settings.animations !== false}">${icon(settings.animations === false ? 'sparkle_off' : 'sparkle')}</button>
    <button type="button" class="kb-tool kb-gear${inSettings ? ' on' : ''}" title="${inSettings ? 'Вернуться к дневнику' : 'Настройки'}" aria-label="Настройки" aria-pressed="${inSettings}">${icon('gear')}</button>
    <button type="button" class="kb-tool kb-close" title="Закрыть" aria-label="Закрыть">${icon('x')}</button>
  </div>${acts ? `<div class="kb-head-acts">${acts}</div>` : ''}
</div>`;
}

// Лицо-смайлик на вкладке: цвет и выражение по настроению.
// Смайлик эмоции рядом с именем в открытом НПС.
function titleFace(c) {
    const [raw] = moodFaces(c);
    if (!raw) return '';
    const face = safeFace(raw);
    return ` <span class="kb-title-face kb-face-${face}" title="${esc(FACE_NAMES[face] || '')}">${faceIcon(face, '', true)}</span>`;
}

// Фон карточки в цвет главного настроения: мягкий градиент под фотографией и именем.
function tabTint(c) {
    const [a0, b0] = moodFaces(c);
    const a = a0 ? safeFace(a0) : '';
    const b = b0 ? safeFace(b0) : '';
    if (!a || a === 'neutral') return '';
    return `<span class="kb-tab-tint kb-face-${a}" aria-hidden="true">${b && b !== 'neutral' ? `<span class="kb-tab-tint2 kb-face-${b}"></span>` : ''}</span>`;
}

function faceBadge(c, npc = false) {
    const [raw] = moodFaces(c);
    if (!raw) return '';
    const face = safeFace(raw);
    return `<span class="kb-face kb-face-${face}" title="${esc(FACE_NAMES[face] || '')}">${faceIcon(face, '', npc)}</span>`;
}

// Кнопки разбора: над ними надпись «Проанализировать» с рисованной стрелкой к кнопкам;
// пока идёт разбор, надпись сменяется загрузкой в стиле темы (точки, сердечки, полоска).
// Меню у кнопки «Лорбук»: галочками отмечается, что разбирать в этом чате —
// его берут и «Лорбук», и «Всё сразу». Карточка, описание персоны и привязанные лорбуки
// (персонажа, чата, персоны) отмечены сами, но их тоже можно снять.
let MULTI_NOW = false;
let WISH_BUSY = ''; // кому сейчас придумываются новые желания и страхи
let HIST_OPEN = {}; // раскрыты ли «прошлые сны» и «прошлые слухи»
let CAL_NOW = null; // календарь истории — чтобы дата рождения писалась его месяцами

const LINK_TAG = { char: 'персонажа', chat: 'чата', persona: 'персоны' };
function booksMenu(books = [], picked = [], linked = [], busy = false, off = [], hasPersona = false, wide = false) {
    const on = new Set(picked);
    const offSet = new Set(off);
    const links = linked.map(x => (typeof x === 'string' ? { name: x, from: 'char' } : x));
    const own = new Set(links.map(x => x.name));
    const box = `<span class="kb-book-box" aria-hidden="true">${icon('tick')}</span>`;
    const opt = (key, label, tag, isOn) => `<button type="button" class="kb-book-opt linked${isOn ? ' on' : ''}" data-kb-skip-book="${esc(key)}" aria-pressed="${isOn}">${box}<span>${esc(label)}</span>${tag ? `<em>${esc(tag)}</em>` : ''}</button>`;
    const fixedRows = opt('__card', 'Карточка персонажа', 'описание', !offSet.has('__card'))
        + (hasPersona ? opt('__persona', 'Описание персоны', 'твоё', !offSet.has('__persona')) : '');
    const ownRows = links.map(x => opt(x.name, x.name, LINK_TAG[x.from] || 'свой', !offSet.has(x.name))).join('');
    const rows = books.filter(n => !own.has(n)).map(name => `<button type="button" class="kb-book-opt${on.has(name) ? ' on' : ''}" data-kb-pick-book="${esc(name)}" aria-pressed="${on.has(name)}">${box}<span>${esc(name)}</span></button>`).join('');
    const n = books.filter(x => !own.has(x) && on.has(x)).length;
    return `
      <details class="kb-books${wide ? ' kb-books-wide' : ''}">
        ${wide
            ? `<summary class="kb-books-btn kb-books-field" title="Выбрать лорбуки для разбора">${icon('bookopen')}<span class="kb-books-field-text">${booksSummary(links, books, on, offSet, hasPersona)}</span>${icon('chevron')}</summary>`
            : `<summary class="kb-books-btn" title="Выбрать лорбуки для разбора" aria-label="Выбрать лорбуки">${icon('chevron')}</summary>`}
        <div class="kb-books-menu">
          <div class="kb-books-cap">Что разбирать <span class="kb-books-count">${n ? `Ещё отмечено: ${n}` : ''}</span></div>
          <div class="kb-books-list">
            ${fixedRows}${ownRows}${rows || (ownRows ? '' : '<div class="kb-books-empty">Других лорбуков в таверне нет.</div>')}
          </div>
          <button type="button" class="kb-book-go" data-kb-analyze="lore"${busy ? ' disabled' : ''}>${icon('bookopen')}<span>Разобрать отмеченные</span></button>
          <div class="kb-books-hint">Привязанное к персонажу, чату и персоне отмечено само, но галочку можно снять. Галочки запоминаются для этого чата, «Всё сразу» берёт то же самое. Сведения добавляются к уже собранным, ничего не стирается.</div>
        </div>
      </details>`;
}

// Подпись на кнопке списка в настройках: сколько всего отмечено.
function booksSummary(links, books, on, offSet, hasPersona) {
    const own = new Set(links.map(x => x.name));
    const fixed = 1 + (hasPersona ? 1 : 0);
    const total = fixed + links.length + books.filter(n => !own.has(n)).length;
    const picked = ['__card', ...(hasPersona ? ['__persona'] : [])].filter(k => !offSet.has(k)).length
        + links.filter(x => !offSet.has(x.name)).length
        + books.filter(n => !own.has(n) && on.has(n)).length;
    return `Отмечено: ${picked} из ${total}`;
}

// Тот же список лорбуков с галочками — для настроек дневника, во всю ширину.
export function renderBooksField({ books = [], picked = [], linked = [], busy = false, off = [], hasPersona = false } = {}) {
    return booksMenu(books, picked, linked, busy, off, hasPersona, true);
}

// Сколько ответов осталось до следующего автоматического разбора (при «раз в N ответов»)
let NEXT_IN = 0;
function nextBadge() {
    if (!(NEXT_IN > 0)) return '';
    const t = `Следующий автоматический разбор — ${NEXT_IN === 1 ? 'после следующего ответа' : `через ${NEXT_IN} ${plural(NEXT_IN, 'ответ', 'ответа', 'ответов')}`}`;
    return `<span class="kb-act-next" title="${t}" aria-label="${t}">${icon('clock')}<b>${NEXT_IN}</b></span>`;
}

// ВКонтакте: пока дневник пишется — случайный стикер у надписи и на листке загрузки (один на весь разбор)
const VK_CAP = [79197, 79186, 76100, 76115, 76098, 76106];
const VK_SHEET = [79158, 79171, 79187, 76110, 76099, 76091, 76101];
const VK_LOAD = { on: false, cap: VK_CAP[0], sheet: VK_SHEET[0] };
function vkLoadPick(working) {
    if (working && !VK_LOAD.on) {
        VK_LOAD.cap = VK_CAP[Math.floor(Math.random() * VK_CAP.length)];
        VK_LOAD.sheet = VK_SHEET[Math.floor(Math.random() * VK_SHEET.length)];
    }
    VK_LOAD.on = !!working;
}
function analyzeButtons(busyKind, labels = {}, books = [], picked = [], linked = [], working = false, off = [], hasPersona = false) {
    const btn = (kind, ic, label, title) => {
        // Кнопка, которая сейчас работает, сама становится «Стоп» — на том же месте и того же размера.
        if (busyKind === kind) {
            return `<button type="button" class="kb-act kb-act-${kind} busy kb-act-stop" data-kb-stop title="Остановить разбор" aria-label="Остановить разбор"><span class="kb-stop-ring" aria-hidden="true">${icon('stop')}</span><span>Стоп</span></button>`;
        }
        return `<button type="button" class="kb-act kb-act-${kind}" data-kb-analyze="${kind}" title="${title}"${working ? ' disabled' : ''}>${icon(ic)}<span>${label}</span>${kind === 'chat' && !working ? nextBadge() : ''}</button>`;
    };
    vkLoadPick(working);
    const cap = working
        ? `<span class="kb-loader" aria-hidden="true"><i></i><i></i><i></i><b></b></span><span class="kb-cap-text">${esc(labels.analyzing || 'Записываю')}</span><span class="kb-vk-st kb-vk-st-${VK_LOAD.cap}" aria-hidden="true"></span>`
        : `<span class="kb-cap-text">${esc(labels.analyze || 'Проанализировать')}</span><span class="kb-cap-arrow" aria-hidden="true">${icon('pointer')}</span>`;
    return `
  <div class="kb-acts-wrap">
    <div class="kb-acts-cap${working ? ' busy' : ''}" role="status">${cap}</div>
    <div class="kb-acts" role="group" aria-label="Проанализировать" aria-busy="${working}">
      ${btn('chat', 'chat', 'Чат', 'Разобрать последние сообщения')}
      <span class="kb-act-split">${btn('lore', 'bookopen', 'Лорбук', 'Разобрать карточку и лорбуки: НПС и сведения о персонажах')}${booksMenu(books, picked, linked, working, off, hasPersona)}</span>
      ${btn('all', 'sparkle', 'Всё сразу', 'Сначала лорбук и карточка, потом чат')}
    </div>
  </div>`;
}

function photoHtml(c, avatarFor) {
    const bg = safeBgUrl(avatarFor ? avatarFor(c.name) : '');
    return bg
        ? `<span class="kb-photo" style="background-image:url('${esc(bg)}')"></span>`
        : `<span class="kb-photo kb-photo-letter">${esc((c.name || '?').slice(0, 1).toUpperCase())}</span>`;
}

// Вкладки: главные персонажи-фотографии и наклейка «НПС»; справа — кнопки разбора.
// День рождения на карточке: «20 авг · 27» (возраст — по часам сцены, если календарь обычный).
const MONTH_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
function tabBorn(c, clock, key = '') {
    if (!c) return '';
    // возраст: по часам сцены, а если часов нет — тот, что вписан (вручную или из карточки)
    let age = clock && clock.cal && clock.t ? ageNow(clock.cal, clock.t, c) : null;
    if (age === null && c.ageAt && Number.isFinite(c.ageAt.age)) age = c.ageAt.age;
    if (age === null && Number.isFinite(c.ageSaid)) age = c.ageSaid;
    const edit = key ? ` data-kb-born="${esc(key)}" role="button" tabindex="0"` : '';
    const by = c.born && Number.isFinite(Number(c.born.y)) ? Math.trunc(Number(c.born.y)) : null;
    if (!c.born || !c.born.d || !c.born.m) {
        if (age !== null) return `<span class="kb-tab-born"${edit} title="Возраст на дату сцены${by !== null ? `, год рождения ${by}` : ''}. Нажми, чтобы вписать день рождения">${icon('cake')}<span>${by !== null ? `${by} · ` : ''}${age} ${plural(age, 'год', 'года', 'лет')}</span></span>`;
        return key ? `<span class="kb-tab-born kb-born-none"${edit} title="День рождения не указан — нажми, чтобы вписать">${icon('cake')}<span>д.р.?</span></span>` : '';
    }
    const today = clock && clock.t && clock.cal && clock.cal.type !== 'days' && clock.t.m === c.born.m && clock.t.d === c.born.d;
    const cm = CAL_NOW && CAL_NOW.type === 'custom' && Array.isArray(CAL_NOW.months) ? CAL_NOW.months[c.born.m - 1] : null;
    const mShort = (cm && cm.name ? cm.name.slice(0, 4).toLowerCase() : MONTH_SHORT[c.born.m - 1]) || '';
    const bd = Math.trunc(safeNum(c.born.d, 0));
    return `<span class="kb-tab-born${today ? ' kb-born-today' : ''}"${edit} title="Нажми, чтобы поправить. День рождения: ${esc(bornText(c.born, CAL_NOW))}${age !== null ? `, ${age} ${plural(age, 'год', 'года', 'лет')}` : ''}">${icon('cake')}<span>${bd} ${esc(mShort)}${age !== null ? ` · ${age}` : ''}</span></span>`;
}

// Мультибот с двумя и больше главными героями: карусель — выбранный герой впереди, соседи по бокам на заднем плане;
// стрелки и клик по соседу листают по кругу. Последнего показанного героя помним, пока открыты НПС или персона.
let CAR_LAST = '';
export function renderTabs({ state, mains, view, avatarFor, npc, busyKind = '', persona = null, labels = {}, books = [], picked = [], linked = [], working = false, off = [], noActs = false, clock = null, customOrder = false, carDir = '', multi = false, canSwitchMulti = false }) {
    const tab = (key, extra = '', attrs = '') => {
        const c = state.characters[key] || { name: key };
        const on = view === 'main:' + key || view === 'shop:' + key;
        return `<button type="button" class="kb-tab${on ? ' on' : ''}${extra}" data-kb-view="main:${esc(key)}" aria-pressed="${on}"${attrs}>${tabTint(c)}<span class="kb-tape"></span><span class="kb-photo-wrap">${photoHtml(c, avatarFor)}${faceBadge(c)}</span><span class="kb-tab-name${nameFit(shortName(c.name))}" title="${esc(c.name)}">${esc(shortName(c.name))}</span>${c.mood ? `<span class="kb-tab-mood">${ce(c.mood)}</span>` : ''}${state.characters[key] ? tabBorn(c, clock, key) : ''}</button>`;
    };
    let tabs;
    if (mains.length >= 2) {
        const shown = mains.find(k => view === 'main:' + k || view === 'shop:' + k);
        if (shown) CAR_LAST = shown;
        const n = mains.length;
        const cur = Math.max(0, mains.indexOf(CAR_LAST));
        const at = d => mains[(cur + d + n) % n];
        const cards = mains.map((key, i) => {
            const d = (i - cur + n) % n;
            const pos = d === 0 ? 'c' : d === 1 ? 'r' : d === n - 1 ? 'l' : 'h';
            const dir = pos === 'r' ? 'next' : pos === 'l' ? 'prev' : '';
            return tab(key, ` kb-car-card kb-car-${pos}`, `${dir ? ` data-kb-cardir="${dir}"` : ''}${pos === 'h' ? ' tabindex="-1" aria-hidden="true"' : ''}`);
        }).join('');
        const dots = mains.map((k, i) => `<span class="kb-car-dot${i === cur ? ' on' : ''}"></span>`).join('');
        tabs = `<div class="kb-car"${carDir ? ` data-dir="${esc(carDir)}"` : ''} role="group" aria-label="Главные герои: ${n}">
          <button type="button" class="kb-car-arrow kb-car-prev" data-kb-view="main:${esc(at(-1))}" data-kb-cardir="prev" title="${esc(shortName((state.characters[at(-1)] || { name: at(-1) }).name))}" aria-label="Предыдущий герой">${icon('back')}</button>
          <div class="kb-car-stage">${cards}</div>
          <button type="button" class="kb-car-arrow kb-car-next" data-kb-view="main:${esc(at(1))}" data-kb-cardir="next" title="${esc(shortName((state.characters[at(1)] || { name: at(1) }).name))}" aria-label="Следующий герой">${icon('back')}</button>
          <div class="kb-car-dots" aria-hidden="true">${dots}</div>
        </div>`;
    } else if (!mains.length && canSwitchMulti) {
        tabs = `<div class="kb-nomain-sticker" role="region" aria-label="Главный герой не выбран">
          <span class="kb-tape" aria-hidden="true"></span>
          <span class="kb-nomain-alert" aria-hidden="true">${icon('alert')}</span>
          <span class="kb-nomain-text">Нет главного героя</span>
          <span class="kb-nomain-sub">Нажми, чтобы выбрать</span>
          <svg class="kb-nomain-arrow" viewBox="0 0 28 24" width="22" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 2c-3 5-2 11 3 17"/><path d="M8.5 16.5L14.5 20l3-6"/></svg>
          <button type="button" class="kb-nomain-btn" data-kb-pick-main="1">Выбрать героя</button>
        </div>`;
    } else {
        tabs = mains.map(key => tab(key)).join('');
    }
    const sticker = npc
        ? `<button type="button" class="kb-npc-sticker${view.startsWith('npc') ? ' on' : ''}" data-kb-view="npc" aria-pressed="${view.startsWith('npc')}">
             <span class="kb-npc-sticker-title">${icon('users')} ${esc(labels.npc || 'НПС')}</span>
             <span class="kb-npc-sticker-count">${npc.met}${npc.known ? ` из ${npc.known}` : ''}</span>
           </button>`
        : '';
    const webSticker = `<button type="button" class="kb-web-sticker${view === 'web' ? ' on' : ''}" data-kb-view="web" aria-pressed="${view === 'web'}" title="Связи между персонажами: кто с кем дружит, кому доверяет и к кому тянется">
             <span class="kb-web-sticker-title">${icon('sparkle')} ${esc(labels.web || 'Связи')}</span>
           </button>`;
    // переключение режима (в мультибота / в обычную) — над наклейкой НПС (только когда главный герой уже есть)
    const multiBtn = (canSwitchMulti && mains.length > 0)
        ? `<button type="button" class="kb-multi-switch${multi ? ' on' : ''}" data-kb-multi-toggle="1" title="${multi ? 'Вернуть в обычную карточку (один главный герой карточки, остальные — НПС)' : 'Превратить эту карточку в мультибота (несколько главных героев)'}">${icon('users')}<span>${multi ? 'в обычную' : 'в мультибота'}</span></button>`
        : '';
    const resetBtn = customOrder ? `<button type="button" class="kb-order-reset" data-kb-order-reset title="Вернуть блоки дневника на их обычные места">${icon('undo')}<span>вернуть блоки</span></button>` : '';
    const npcCol = (multiBtn || resetBtn) ? `<div class="kb-npc-col">${multiBtn}${sticker}${webSticker}${resetBtn}</div>` : `${sticker}${webSticker}`;
    // карточка персоны игрока — такая же, как у персонажа (без подписи: и так понятно, чья она)
    let me = '';
    if (persona) {
        const pc = (persona.key && state.characters[persona.key]) || { name: persona.name };
        const on = view.startsWith('me:');
        const personaBg = persona.avatar ? safeBgUrl(persona.avatar) : '';
        const photo = personaBg
            ? `<span class="kb-photo" style="background-image:url('${esc(personaBg)}')"></span>`
            : `<span class="kb-photo kb-photo-letter">${esc((pc.name || '?').slice(0, 1).toUpperCase())}</span>`;
        me = `<button type="button" class="kb-tab kb-tab-persona${on ? ' on' : ''}" data-kb-view="me:${esc(persona.key || '')}" aria-pressed="${on}" title="Дневник твоего героя: только для тебя, на ответы бота не влияет">${persona.key ? tabTint(pc) : ''}<span class="kb-tape"></span><span class="kb-photo-wrap">${photo}${persona.key ? faceBadge(pc) : ''}</span><span class="kb-tab-name${nameFit(shortName(pc.name))}" title="${esc(pc.name)}">${esc(shortName(pc.name))}</span>${pc.mood ? `<span class="kb-tab-mood">${ce(pc.mood)}</span>` : ''}${persona.key ? tabBorn(pc, clock, persona.key) : ''}</button>`;
    }
    return `<div class="kb-tabrow"><div class="kb-tabs">${tabs}${npcCol}${me}</div>${noActs ? '' : `<span class="kb-divider" aria-hidden="true"></span>${analyzeButtons(busyKind, labels, books, picked, linked, working || !!busyKind, off, !!persona)}`}</div>`;
}

function feelMeter(m, manualTurns) {
    const max = manualTurns ? (manualTurns[m.weight] || 1) : (WEIGHT_TURNS[m.weight] || WEIGHT_TURNS.medium)[2];
    const pct = Math.max(6, Math.min(100, Math.round((m.left / max) * 100)));
    return `<span class="kb-feel-meter" aria-hidden="true"><span style="width:${pct}%"></span></span>`;
}

// Слово состояния подсвечено цветом эмоции; смешанное состояние — переходом из одного цвета в другой.
function moodWord(c) {
    const [a0, b0] = moodFaces(c);
    const a = a0 ? safeFace(a0) : '';
    const b = b0 ? safeFace(b0) : '';
    const cls = a ? ` kb-face-${a}` : '';
    const style = b ? ` style="--face-bg2: var(--fb-${b}); --face-ink2: var(--fi-${b})"` : '';
    const title = a ? ` title="${esc([a, b].filter(Boolean).map(f => FACE_NAMES[f]).join(' + '))}"` : '';
    return `<span class="kb-mood-word${cls}${b ? ' kb-mood-mix' : ''}"${style}${title}><span class="kb-hl kb-hl-main">${esc(c.mood)}</span></span>`;
}

function renderMood(c, L, opts) {
    const one = (m, i) => {
        const face = safeFace(m.face || guessFace(m.emotion, m.tone));
        const tone = safeTone(m.tone);
        const weight = safeWeight(m.weight);
        return `
      <li class="kb-feel kb-tone-${tone} kb-face-${face} kb-w-${weight}">
        <div class="kb-feel-top">
          <span class="kb-feel-face" title="${esc(FACE_NAMES[face] || '')}">${faceIcon(face, '', !!(opts && opts.npc))}</span>
          <span class="kb-feel-name${[...String(m.emotion || '')].length > 15 ? ' kb-feel-xlong' : ([...String(m.emotion || '')].length > 11 ? ' kb-feel-long' : '')}">${ce(m.emotion)}</span>
          <span class="kb-feel-power">${ce(WEIGHT_NAMES[weight] || '')}</span>
          ${editBtn('moodlet:' + i, 'Править эмоцию')}
          ${delBtn('moodlets', i)}
        </div>
        ${m.feel ? `<div class="kb-feel-inner">${ce(m.feel)}</div>` : ''}
        ${m.why ? `<div class="kb-feel-why"><span class="kb-feel-cause">Из-за:</span> ${ce(m.why)}</div>` : ''}
        <div class="kb-feel-time">${feelMeter(m, opts.manualTurns)}<span>${ce(moodletLeftLabel(m))}</span></div>
      </li>`;
    };
    const list = c.moodlets || [];
    const shown = list.slice(0, SHOWN_MOODLETS).map(one).join('');
    const rest = list.slice(SHOWN_MOODLETS);
    const more = rest.length
        ? `<details class="kb-more"><summary>Ещё ${rest.length} ${plural(rest.length, 'эмоция', 'эмоции', 'эмоций')}</summary><ul class="kb-feels">${rest.map((m, j) => one(m, j + SHOWN_MOODLETS)).join('')}</ul></details>`
        : '';
    const feels = shown;
    return `
    <section class="kb-block kb-b-mood">
      ${blockHead('mood', esc(L.moodTitle), editBtn('mood', 'Править настроение') + editBtn('moodlet:new', 'Добавить эмоцию'))}
      <div class="kb-mood-now"><span class="kb-mood-lead">${esc(L.moodLead)}</span> ${c.mood ? moodWord(c) : '<span class="kb-muted">— пока не понятно</span>'}</div>
      ${feels ? `<ul class="kb-feels kb-feels-flat">${feels}</ul>${more}` : '<div class="kb-muted">Ничего особенного</div>'}
    </section>`;
}

// Вкладки «Витрина | Фотоальбом» — альбом живёт рядом с витриной, чтобы не теснить шапку

// Сны и мысли перед сном — свой блок: последний сон крупно, прошлые — списком
function renderNights(c, persona = false, L = {}) {
    const d = (c.dreams || [])[(c.dreams || []).length - 1];
    const g = genderOf(c.g, c.name, c.who);
    const who = persona ? gw(g, 'твой герой', 'твоя героиня', 'твой герой') : gw(g, 'герой', 'героиня', 'герой');
    const body = d ? dreamNote(c) : `<div class="kb-muted">Пока не ${gw(g, 'спал', 'спала', 'спал')}. Когда ${who} ляжет спать или в истории наступит утро, здесь появится, о чём ${gw(g, 'он', 'она', 'он')} ${gw(g, 'думал', 'думала', 'думал')}, засыпая, и что ${gw(g, 'ему', 'ей', 'ему')} снилось.${persona ? ' Сон только для тебя — на ответы бота не влияет.' : ''}</div>`;
    return `
    <section class="kb-block kb-b-nights">
      ${blockHead('nights', esc(L.nights || 'Сны и мысли перед сном'))}
      ${body}
    </section>`;
}

// Один сон — карточкой; i — его номер в c.dreams (для кнопки «убрать»)
const DREAM_KIND = { scene: 'Сон', fragments: 'Обрывки сна', dialog: 'Разговор во сне', memory: 'Сон-воспоминание', symbol: 'Сон-знак', recurring: 'Снова этот сон' };
function dreamBody(d) {
    const f = d.form || 'scene';
    const L = Array.isArray(d.lines) ? d.lines.map(l => (typeof l === 'string' ? { text: l } : l)).filter(l => l && l.text) : [];
    if (f === 'fragments' && L.length) return `<ul class="kb-night-frags">${L.map(l => `<li>${ce(l.text)}</li>`).join('')}</ul>`;
    if (f === 'dialog' && L.length) return `<div class="kb-night-dlg">${L.map(l => `<div class="kb-nd-line">${l.who ? `<b>${esc(l.who)}:</b> ` : ''}<span>${ce(l.text)}</span></div>`).join('')}</div>${d.text && !/^[^ ]+:/.test(d.text) ? `<div class="kb-night-sub">${ce(d.text)}</div>` : ''}`;
    if (f === 'symbol' && d.symbol) return `<div class="kb-night-sym"><span>${esc(d.symbol)}</span></div><div class="kb-night-text">${ce(d.text)}</div>`;
    if (f === 'memory') return `${d.when ? `<div class="kb-night-when">${esc(d.when)}</div>` : ''}<div class="kb-night-text kb-night-mem">${ce(d.text)}</div>`;
    return `<div class="kb-night-text">${ce(d.text)}</div>`;
}
export function nightCard(d, i, big = false) {
    const f = d.form || 'scene';
    return `<li class="kb-night${big ? ' kb-night-big' : ''} kb-night-${esc(String(d.tone || '').replace(/\s+/g, '-'))} kb-nf-${esc(f)}">
      <div class="kb-night-head">${icon(f === 'memory' ? 'clock' : (f === 'dialog' ? 'chat' : (f === 'symbol' ? 'key' : 'moon')))}<span>${DREAM_KIND[f] || 'Сон'}${d.tone ? ` · ${esc(d.tone)}` : ''}</span><button type="button" class="kb-del kb-hist-x" data-kb-del="dreams:${i}" title="Убрать этот сон" aria-label="Убрать сон">${icon('x')}</button></div>
      ${d.thought ? `<div class="kb-night-thought">Засыпая: «${ce(d.thought)}»</div>` : ''}
      ${dreamBody(d)}
      ${d.date ? `<div class="kb-night-date">${esc(d.date)}</div>` : ''}
    </li>`;
}
const cap1 = t => { const x = String(t ?? ''); return x ? x[0].toLocaleUpperCase('ru') + x.slice(1) : x; };
// В блоке — последний сон; «все сны» раскрывает прошлые тем же видом, новые сверху
function dreamNote(c) {
    const list = c.dreams || [];
    if (!list.length) return '';
    const last = list.length - 1;
    const older = list.map((d, i) => ({ d, i })).slice(0, -1).reverse();
    return `<ul class="kb-hist-list">${nightCard(list[last], last, true)}</ul>
      ${older.length ? `<details class="kb-hist" data-kb-hist="nights"${HIST_OPEN.nights ? ' open' : ''}><summary class="kb-hist-sum"><span>Прошлые сны</span><b>${older.length}</b>${icon('chevron')}</summary><ul class="kb-hist-list">${older.map(x => nightCard(x.d, x.i)).join('')}</ul></details>` : ''}`;
}

// Слухи о герое (персоне или боте): кто болтает, что говорят и насколько это правда
const RUMOR_TRUTH = { true: 'Правда', half: 'Полуправда', false: 'Выдумка' };
const nameKey = v => String(v || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9 ]/g, '').trim();
function aboutHim(r, name, persona) {
    // на странице твоего героя — все слухи; у персонажа — о нём и общие, «по городу»
    if (persona || r.town) return true;
    const a = nameKey(r.about);
    const n = nameKey(name);
    if (!a) return false;
    return a === n || a.split(' ')[0] === n.split(' ')[0];
}
// Хэштеги и @ники в посте — подсвечены
const tagged = t => esc(t).replace(/(^|\s)([#@][\p{L}\p{N}_]+)/gu, '$1<span class="kb-rp-tag">$2</span>');
const shortNum = v => {
    const n = Math.max(0, Math.round(Number(v) || 0));
    return n >= 10000 ? `${Math.round(n / 1000)}k` : (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')}k` : String(n));
};

// Тело слуха — по форме, каждая свёрстана как настоящая вещь: шёпот, «подслушано», газетная вырезка,
// свиток глашатая, пост, записка
const initial = v => esc(String(v || '').replace(/^@/, '').replace(/[^\p{L}\d]/gu, '').charAt(0).toUpperCase() || '?');
const hueOf = v => [...String(v || '')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
// Эпоха по умолчанию для старых слухов без era — как они выглядели раньше
const RUMOR_DEF_ERA = { talk: 'modern', whisper: 'medieval', dialog: 'modern', report: 'medieval', news: 'retro', herald: 'medieval', post: 'modern', note: 'modern' };
const RUMOR_EDITION = { medieval: ['свежий лист', 'цена — медяк'], retro: ['вечерний выпуск', 'цена 5 коп.'], steam: ['экстренный выпуск', 'паровая печать'], modern: ['только что', 'новости'], cyber: ['LIVE', 'лента'] };
const strips = t => String(t || '').split(/(?<=[.!?…])\s+/).filter(Boolean).map(x => `<span class="kb-g-strip">${esc(x)}</span>`).join(' ');
export function rumorBody(r) {
    const f = r.form || 'talk';
    const era = r.era || RUMOR_DEF_ERA[f] || 'modern';
    const box = (form, inner) => `<div class="kb-prop kb-pf-${form} kb-pe-${esc(era)}">${inner}</div>`;
    const head = (kick, src) => `<div class="kb-g-head"><span class="kb-g-kick">${esc(kick)}</span>${src ? `<span class="kb-g-src">${esc(src)}</span>` : ''}</div>`;
    const lines = list => {
        const who = [];
        return `<div class="kb-g-lines">${list.map(l => {
            let k = who.indexOf(l.who); if (k < 0) { who.push(l.who); k = who.length - 1; }
            return `<div class="kb-g-line kb-g-${k % 2 ? 'b' : 'a'}">${l.who ? `<b class="kb-g-who">${esc(l.who)}</b>` : ''}<span class="kb-g-say">${ce(l.text)}</span></div>`;
        }).join('')}</div>`;
    };
    const title = r.title ? `<div class="kb-g-title">${ce(r.title)}</div>` : '';
    if (f === 'whisper' && Array.isArray(r.lines) && r.lines.length) {
        return box('whisper', `${head('Шепчутся', r.place || '')}${lines(r.lines)}`);
    }
    if (f === 'dialog' && Array.isArray(r.lines) && r.lines.length) {
        const k = era === 'cyber' ? 'Перехват' : 'Подслушано';
        return box('dialog', `${head(k, r.place || r.who || '')}${lines(r.lines)}`);
    }
    if (f === 'report') {
        const kick = { medieval: 'Донесение', retro: 'Рапорт', steam: 'Донесение', modern: 'Докладывает', cyber: 'Отчёт агента' }[era] || 'Донесение';
        return box('report', `${head(kick, r.place || '')}<div class="kb-g-route"><span><i>от</i> <b class="kb-g-who">${esc(r.who || 'неизвестного')}</b></span><span><i>кому</i> <b class="kb-g-who">${esc(r.to || '—')}</b></span></div><div class="kb-g-text">${ce(r.text)}</div><span class="kb-g-deco" aria-hidden="true"></span>`);
    }
    if (f === 'news') {
        const ed = RUMOR_EDITION[era] || RUMOR_EDITION.retro;
        return box('news', `<div class="kb-g-mast">${esc(r.source || 'Городской вестник')}</div><div class="kb-g-dateline"><span>${esc(ed[0])}</span><span>${esc(ed[1])}</span></div>${title}<div class="kb-g-text">${ce(r.text)}</div>`);
    }
    if (f === 'herald') {
        return box('herald', `${head(r.source || r.who || 'Слушайте все', '')}${title}<div class="kb-g-text">${ce(r.text)}</div><span class="kb-g-deco" aria-hidden="true"></span>`);
    }
    if (f === 'post') {
        const author = r.who && r.source && r.who !== r.source ? r.who : (r.source || r.who || 'аноним');
        const handle = r.source && r.source !== author ? r.source : '';
        return box('post', `<div class="kb-g-head"><span class="kb-g-ava" aria-hidden="true">${initial(author)}</span><span class="kb-g-names"><b class="kb-g-who">${esc(author)}</b>${handle || r.via ? `<span class="kb-g-src">${esc([handle, r.via].filter(Boolean).join(' · '))}</span>` : ''}</span></div>${title}<div class="kb-g-text">${tagged(r.text)}</div><div class="kb-g-foot"><span>♡ ${shortNum(r.likes || 37 + (hueOf(r.text) % 400))}</span><span>↻ ${shortNum(r.reposts || 3 + (hueOf(author) % 40))}</span></div>`);
    }
    if (f === 'note') {
        const kick = era === 'steam' || era === 'retro' ? 'Телеграмма' : (era === 'cyber' ? 'Зашифровано' : (era === 'modern' ? 'Сообщение' : ''));
        return box('note', `${kick ? head(kick, r.title || '') : (r.title ? `<div class="kb-g-head"><span class="kb-g-kick">${ce(r.title)}</span></div>` : '')}<div class="kb-g-text">${era === 'steam' || era === 'retro' ? strips(r.text) : esc(r.text)}</div>${r.source ? `<div class="kb-g-foot">${esc(r.source)}</div>` : ''}<span class="kb-g-deco" aria-hidden="true"></span>`);
    }
    return box('talk', `<div class="kb-g-text">${ce(r.text)}</div><div class="kb-g-foot">${r.who ? `<b class="kb-g-who">${ce(r.who)}</b>` : '<b class="kb-g-who">Кто-то</b>'}<span>${r.place ? esc(r.place) : 'шепчет'}</span></div>`);
}

export function rumorCard(r, name, persona) {
    const id = r.at || r.text;
    return `<li class="kb-rumor kb-rumor-${esc(r.truth)} kb-rf-${esc(r.form || 'talk')}${r.era ? ` kb-re-${esc(r.era)}` : ''}${r.town ? ' kb-rumor-wide' : ''}">
        ${r.town ? '<div class="kb-rumor-scope"><span aria-hidden="true">◎</span>Говорит весь город</div>' : ''}
        ${rumorBody(r)}
        <div class="kb-rumor-meta">${r.town ? '' : (r.about && persona && nameKey(r.about) !== nameKey(name) ? `<span class="kb-rumor-about">о ${esc(r.about)}</span>` : '')}${r.who && !['talk', 'dialog', 'whisper', 'post', 'report'].includes(r.form || 'talk') ? `<b>${ce(r.who)}</b>` : ''}${r.date ? `<span>${esc(r.date)}</span>` : ''}<span class="kb-rumor-truth">${RUMOR_TRUTH[r.truth] || ''}</span></div>
        <button type="button" class="kb-del kb-hist-x" data-kb-rumor-del="${esc(encodeURIComponent(String(id)))}" title="Убрать этот слух" aria-label="Убрать слух">${icon('x')}</button>
      </li>`;
}
function renderRumors(list, name, persona, L = {}) {
    const mine = (list || []).filter(r => aboutHim(r, name, persona));
    if (!mine.length) {
        return `
    <section class="kb-block kb-b-rumors">
      ${blockHead('rumors', esc(L.rumors || 'Слухи'))}
      <div class="kb-muted">Пока никто не судачит. Слухи пойдут по ходу истории — время от времени: после скандала, подвига, странного поступка, если вас увидят вместе или если в округе что-то случится.</div>
    </section>`;
    }
    const newest = mine.slice().reverse();
    const older = newest.slice(1);
    return `
    <section class="kb-block kb-b-rumors">
      ${blockHead('rumors', esc(L.rumors || 'Слухи'))}
      <ul class="kb-rumors kb-hist-list">${rumorCard(newest[0], name, persona)}</ul>
      ${older.length ? `<details class="kb-hist" data-kb-hist="rumors"${HIST_OPEN.rumors ? ' open' : ''}><summary class="kb-hist-sum"><span>Прошлые слухи</span><b>${older.length}</b>${icon('chevron')}</summary><ul class="kb-rumors kb-hist-list">${older.map(r => rumorCard(r, name, persona)).join('')}</ul></details>` : ''}
    </section>`;
}

// ---------- Мемы ----------
const MEME_GRADS = ['#ff9a9e,#fad0c4', '#a18cd1,#fbc2eb', '#84fab0,#8fd3f4', '#fccb90,#d57eeb', '#f6d365,#fda085', '#89f7fe,#66a6ff', '#fddb92,#d1fdff', '#c2e9fb,#a1c4fd'];
const MEME_SCENE_DECOR = {
    love: '<svg viewBox="0 0 220 140" fill="none"><path d="M36 44c0-7 9-10 13-4 4-6 13-3 13 4 0 9-13 17-13 17S36 53 36 44Z" fill="#ff5c8a" opacity=".78"/><path d="M168 34c0-5 6.5-7 9.5-2.8 3-4.2 9.5-2.2 9.5 2.8 0 6.5-9.5 12-9.5 12s-9.5-5.5-9.5-12Z" fill="#ff5c8a" opacity=".62"/><path d="M180 86l3-7 3 7 7 3-7 3-3 7-3-7-7-3z" fill="#fff" opacity=".82"/><circle cx="48" cy="96" r="4" fill="#fff" opacity=".6"/></svg>',
    fire: '<svg viewBox="0 0 220 140" fill="none"><path d="M34 114c-8-14 0-30 10-38-2 10 6 12 8 6 4-10 14-12 12 4 6-2 10 8 4 28Z" fill="#ff6b35" opacity=".72"/><path d="M166 114c-6-12 2-24 10-30-1 8 5 9 7 4 3-8 11-10 9 3 5-2 8 6 3 23Z" fill="#ff9f1c" opacity=".72"/><path d="M48 34l8-10-2 12 10-4-8 10" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".75"/><path d="M174 28l-6 12 8-2-6 12" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".75"/></svg>',
    cozy: '<svg viewBox="0 0 220 140" fill="none"><path d="M162 84h24v18a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10V84Z" fill="#fff" stroke="#1f2430" stroke-width="2.4"/><path d="M186 89h6a5 5 0 0 1 0 10h-6" stroke="#1f2430" stroke-width="2.4" fill="none"/><path d="M169 76c-2-5 4-8 2-13M178 76c-2-5 4-8 2-13" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".85"/><path d="M44 36a14 14 0 1 0 14 18 11 11 0 1 1-14-18Z" fill="#fff3b0" opacity=".9"/><path d="M68 28l2-5 2 5 5 2-5 2-2 5-2-5-5-2z" fill="#fff" opacity=".85"/></svg>',
    sad: '<svg viewBox="0 0 220 140" fill="none"><path d="M30 42a12 12 0 0 1 22-5 14 14 0 0 1 24 6 10 10 0 0 1-2 19H33a10 10 0 0 1-3-20Z" fill="#fff" opacity=".78"/><path d="M42 70l-3 10M56 72l-3 10M70 70l-3 10M166 44l-3 10M180 54l-3 10" stroke="#4a90e2" stroke-width="2.5" stroke-linecap="round" opacity=".78"/></svg>',
    cringe: '<svg viewBox="0 0 220 140" fill="none"><path d="M42 48c0-9 12-10 12-2 0 5-6 6-6 12" stroke="#1f2430" stroke-width="2.8" stroke-linecap="round" opacity=".6"/><circle cx="48" cy="68" r="2.2" fill="#1f2430" opacity=".6"/><path d="M174 36v22" stroke="#1f2430" stroke-width="3" stroke-linecap="round" opacity=".6"/><circle cx="174" cy="66" r="2.4" fill="#1f2430" opacity=".6"/><path d="M158 92c6-6 14 6 20 0 6-6 14 6 20 0" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".7"/></svg>',
    cool: '<svg viewBox="0 0 220 140" fill="none"><g stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".65"><path d="M110 8v16M40 26l12 10M180 26l-12 10M22 72h16M182 72h16"/></g><path d="M46 92l3-8 3 8 8 3-8 3-3 8-3-8-8-3z" fill="#fff" opacity=".82"/><path d="M174 38l2.5-6.5 2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5z" fill="#fff" opacity=".82"/></svg>',
    panic: '<svg viewBox="0 0 220 140" fill="none"><g stroke="#1f2430" stroke-width="2.4" stroke-linecap="round" opacity=".45"><path d="M18 42h30M12 62h38M22 82h26M172 46h28M166 68h36M176 88h24"/></g><path d="M170 22l-8 14h8l-6 14" stroke="#ff595e" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/></svg>',
    joy: '<svg viewBox="0 0 220 140" fill="none"><circle cx="38" cy="36" r="5" fill="#ffca3a" opacity=".9"/><circle cx="182" cy="42" r="4" fill="#ff595e" opacity=".85"/><rect x="164" y="84" width="10" height="5" rx="2" transform="rotate(-24 164 84)" fill="#8ac926" opacity=".85"/><rect x="44" y="86" width="10" height="5" rx="2" transform="rotate(22 44 86)" fill="#1982c4" opacity=".8"/><path d="M174 20l2-6 2 6 6 2-6 2-2 6-2-6-6-2z" fill="#fff" opacity=".9"/><path d="M52 56l2-5 2 5 5 2-5 2-2 5-2-5-5-2z" fill="#fff" opacity=".85"/></svg>',
    think: '<svg viewBox="0 0 220 140" fill="none"><circle cx="152" cy="56" r="4" fill="#fff" opacity=".85"/><circle cx="164" cy="44" r="6" fill="#fff" opacity=".88"/><path d="M168 24a11 11 0 0 1 20-3 10 10 0 0 1 14 11 9 9 0 0 1-7 15h-26a9 9 0 0 1-1-23Z" fill="#fff" opacity=".9"/><path d="M36 36l2-5 2 5 5 2-5 2-2 5-2-5-5-2z" fill="#fff" opacity=".75"/></svg>',
    plain: '<svg viewBox="0 0 220 140" fill="none"><circle cx="42" cy="38" r="14" fill="#fff" opacity=".24"/><circle cx="178" cy="96" r="18" fill="#fff" opacity=".22"/><path d="M172 34l2.5-6.5 2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5z" fill="#fff" opacity=".75"/></svg>',
};
function memeSceneOf(m) {
    const rawText = [m.emoji, m.top, m.text, m.bottom, m.title, ...(m.lines || []).map(l => l && l.text)].filter(Boolean).join(' ').toLowerCase();
    const em = String(m.emoji || '');
    let mood = 'plain', pose = 'stand';
    if (/[❤♥🖤💕💖💘😍🥰😘💋]/u.test(em) || /любов|влюб|клеил|флирт|целов|поцелу|романт|сердц/.test(rawText)) { mood = 'love'; pose = 'love'; }
    else if (/[🔥😡🤬💢💥⚡]/u.test(em) || /горит|огн|ярост|бесит|скандал|драк|взрыв|горяч/.test(rawText)) { mood = 'fire'; pose = 'rage'; }
    else if (/[🍵☕🫖🌙🛋]/u.test(em) || /чай|кофе|чайник|кухн|уют|плед|ноч|спат|усну/.test(rawText)) { mood = 'cozy'; pose = /спат|усну|сон/.test(rawText) ? 'sleep' : 'sit'; }
    else if (/[😭😢💔🥀😞😔]/u.test(em) || /плач|слёз|слез|груст|тоск|травм|боль|один/.test(rawText)) { mood = 'sad'; pose = 'cry'; }
    else if (/[🤦🫠💀🤡🙃😬]/u.test(em) || /кринж|стыд|неловк|фейспалм|опять|зачем|почему я/.test(rawText)) { mood = 'cringe'; pose = 'facepalm'; }
    else if (/[😎🕶🗿👑💅]/u.test(em) || /пафос|крут|корол|босс|президент|выдержк|загадочн|челкар/.test(rawText)) { mood = 'cool'; pose = 'cool'; }
    else if (/[😱😰😨🏃💨🚨]/u.test(em) || /шок|страх|паник|ужас|бежа|убега|опасн|срочн/.test(rawText)) { mood = 'panic'; pose = /бежа|убега/.test(rawText) ? 'run' : 'scared'; }
    else if (/[😂🤣🎉🥳✨🙌💃]/u.test(em) || /смех|ржу|радост|побед|праздн|танц|ура|кайф/.test(rawText)) { mood = 'joy'; pose = 'happy'; }
    else if (/[🤔🧐📖🔍💭]/u.test(em) || /дума|план|чита|тайн|загад|дело|схем|улик/.test(rawText)) { mood = 'think'; pose = /чита|книг/.test(rawText) ? 'read' : 'think'; }
    else {
        const fallbackPoses = ['shrug', 'smug', 'point', 'wave', 'stand', 'think'];
        pose = fallbackPoses[Math.abs(Number(m.at) || 0) % fallbackPoses.length];
    }
    if (m.pose && Object.hasOwn(D_POSE, m.pose)) pose = m.pose;
    return { mood, pose };
}
function memePic(m, drawing) {
    const g = MEME_GRADS[Math.abs(Number(m.at) || 0) % MEME_GRADS.length].split(',');
    const { mood, pose } = memeSceneOf(m);
    const decor = MEME_SCENE_DECOR[mood] || MEME_SCENE_DECOR.plain;
    return `<div class="kb-meme-pic kb-meme-scene kb-ms-${mood}${drawing ? ' kb-meme-drawing' : ''}" style="--mg1:${g[0]};--mg2:${g[1]}"><span class="kb-ms-bg" aria-hidden="true"></span><span class="kb-ms-decor" aria-hidden="true">${decor}</span><span class="kb-ms-stage" aria-hidden="true">${doodle(pose, 'kb-meme-doodle')}<i class="kb-ms-shadow"></i></span></div>`;
}
const ALIGN = ['Законный добрый', 'Нейтральный добрый', 'Хаотичный добрый', 'Законный нейтральный', 'Истинно нейтральный', 'Хаотичный нейтральный', 'Законный злой', 'Нейтральный злой', 'Хаотичный злой'];
const PAIR = { compare: ['', ''], expect: ['Ожидание', 'Реальность'], before: ['До', 'После'], started: ['Как начиналось', 'Как идёт'], plan: ['План', 'Реальность'], now: ['Тогда', 'Сейчас'] };
const PAIR_EMO = { expect: ['✨', '🫠'], before: ['🙂', '💀'], started: ['🌱', '🔥'], plan: ['📋', '🫠'], now: ['🌸', '🥀'] };
const pct = v => Math.max(0, Math.min(100, Number(v) || 0));
// Неразрывные дефисы и пробелы для коротких связок в мемах («90‑е», «5000 руб.», «1 труп»)
const noWidow = s => String(s ?? '')
    .replace(/(\d)-([а-яёa-z]{1,3})(?=$|[\s.,!?;:»"')\]])/gi, '$1\u2011$2')
    .replace(/(\d)\s+(руб\.?|р\.|₽|\$|€|%|шт\.?|г\.|кг|см|мл|л|мин\.?|ч\.?|дн\.?|раз|труп[а-яё]*)/gi, '$1\u00A0$2');
const stripLbl = (t, lbls) => String(t || '').replace(new RegExp(`^(${lbls.filter(Boolean).join('|')})\\s*[:—-]\\s*`, 'i'), '');
function memeList(m, L, kind, mark) {
    return `<div class="kb-meme-doc kb-mdoc-${kind}">${m.title ? `<div class="kb-mdoc-title">${ce(m.title)}</div>` : ''}<ul class="kb-mdoc-list">${L.map((l, i) => `<li><i aria-hidden="true">${typeof mark === 'function' ? mark(l, i) : mark}</i><span>${ce(l.text)}</span></li>`).join('')}</ul>${m.bottom ? `<div class="kb-mdoc-foot">${ce(m.bottom)}</div>` : ''}</div>`;
}
// ---------- Нарисованные человечки для мемов ----------
// Простые SVG-фигурки в духе комиксов из пабликов: голова, палочки, лицо по настроению
const D_EYES = { dot: '<circle cx="26" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="34" cy="12" r="1.6" fill="currentColor" stroke="none"/>', closed: '<path d="M23.5 12.5q2.5 2 5 0M31.5 12.5q2.5 2 5 0"/>', big: '<circle cx="26" cy="12" r="3.2"/><circle cx="34" cy="12" r="3.2"/><circle cx="26" cy="12.4" r="1" fill="currentColor" stroke="none"/><circle cx="34" cy="12.4" r="1" fill="currentColor" stroke="none"/>', half: '<path d="M23.5 12h5M31.5 12h5"/><path d="M24 13.5q2 1.2 4 0M32 13.5q2 1.2 4 0" stroke-width="1.6"/>', angry: '<path d="M22.5 8.5l6 2.5M37.5 8.5l-6 2.5" stroke-width="2.2"/><circle cx="26" cy="13" r="1.5" fill="currentColor" stroke="none"/><circle cx="34" cy="13" r="1.5" fill="currentColor" stroke="none"/>', heart: '<path d="M26 14.5l-2.6-2.6a1.5 1.5 0 0 1 2.6-1.6a1.5 1.5 0 0 1 2.6 1.6z" fill="#e8336a" stroke="none"/><path d="M34 14.5l-2.6-2.6a1.5 1.5 0 0 1 2.6-1.6a1.5 1.5 0 0 1 2.6 1.6z" fill="#e8336a" stroke="none"/>', shades: '<path d="M21 10.5h18" stroke-width="1.8"/><rect x="22" y="10.5" width="7" height="4" rx="1.2" fill="currentColor" stroke="none"/><rect x="31" y="10.5" width="7" height="4" rx="1.2" fill="currentColor" stroke="none"/>', sad: '<path d="M23 9.5l5-1.5M37 9.5l-5-1.5" stroke-width="1.8"/><circle cx="26" cy="13" r="1.5" fill="currentColor" stroke="none"/><circle cx="34" cy="13" r="1.5" fill="currentColor" stroke="none"/>' };
const D_MOUTH = { flat: '<path d="M26 19.5h8"/>', smile: '<path d="M25 17.5q5 5.5 10 0"/>', grin: '<path d="M24.5 17h11q-1 5.5-5.5 5.5t-5.5-5.5z" class="dd-f"/>', frown: '<path d="M25 21q5-4.5 10 0"/>', open: '<ellipse cx="30" cy="19.5" rx="3" ry="3.6" fill="currentColor" stroke="none"/>', yell: '<path d="M25 17h10l-2 6h-6z" fill="currentColor" stroke="none"/>', smirk: '<path d="M26 19.5q5 2.5 9-2.5"/>', wavy: '<path d="M25 19.5q1.7-2 3.3 0t3.4 0t3.3 0"/>' };
const D_LEGS = { stand: 'M30 58L20 88M30 58L40 88', run: 'M30 58L18 74L10 86M30 58L42 72L52 66', sit: 'M30 58L48 58L48 86M30 58L44 62L44 86', dance: 'M30 58L18 86M30 58L46 70L56 64', wide: 'M30 58L16 88M30 58L44 88', weak: 'M30 60L25 88M30 60L35 88' };
const D_POSE = {
    stand: { eyes: 'dot', mouth: 'flat', arms: 'M30 34L18 52M30 34L42 52' },
    point: { eyes: 'dot', mouth: 'flat', arms: 'M30 34L18 52M30 34L58 28', extra: '<path d="M54 25l4 3l-4 2" stroke-width="2"/>' },
    facepalm: { eyes: 'closed', mouth: 'frown', arms: 'M30 34L18 52M30 34L42 40L34 12', extra: '<ellipse cx="33.5" cy="11" rx="4.5" ry="3" class="dd-f"/>' },
    shrug: { eyes: 'half', mouth: 'wavy', arms: 'M30 34L16 32L12 22M30 34L44 32L48 22', extra: '<path d="M22 6.5l5 1M38 6.5l-5 1" stroke-width="1.8"/>' },
    cry: { eyes: 'sad', mouth: 'frown', arms: 'M30 34L20 52M30 34L40 52', extra: '<path d="M25 15v8M35 15v10" stroke="#3b9cff" stroke-width="2.4"/>' },
    rage: { eyes: 'angry', mouth: 'yell', arms: 'M30 34L14 26M30 34L46 26', extra: '<circle cx="14" cy="25" r="3" fill="currentColor" stroke="none"/><circle cx="46" cy="25" r="3" fill="currentColor" stroke="none"/><path d="M8 4l4 4M52 4l-4 4M30 -1v4" stroke="#e33" stroke-width="2"/>', head: '#ffd2d2' },
    happy: { eyes: 'closed', mouth: 'grin', arms: 'M30 34L14 18M30 34L46 18' },
    think: { eyes: 'dot', mouth: 'flat', arms: 'M30 34L18 52M30 34L42 42L33 22', extra: '<circle cx="46" cy="6" r="2.4"/><circle cx="52" cy="0" r="3.4"/>' },
    run: { eyes: 'big', mouth: 'open', arms: 'M30 34L16 44M30 34L44 26', legs: 'run', extra: '<path d="M2 50h8M0 58h8M4 66h7" stroke-width="2"/>', lean: 8 },
    sit: { eyes: 'dot', mouth: 'flat', arms: 'M30 34L44 46M30 34L40 50', legs: 'sit', extra: '<path d="M16 60h36M20 60v28M48 60v28" stroke-width="2.4"/>' },
    read: { eyes: 'dot', mouth: 'flat', arms: 'M30 34L38 46M30 34L46 46', extra: '<rect x="35" y="38" width="16" height="12" rx="1" class="dd-f"/><path d="M43 38v12"/>' },
    buff: { eyes: 'angry', mouth: 'smirk', arms: 'M30 32L12 34L10 20M30 32L48 34L50 20', extra: '<circle cx="15" cy="27" r="4.5" class="dd-f"/><circle cx="45" cy="27" r="4.5" class="dd-f"/><path d="M20 28h20l-4 30h-12z" class="dd-f" stroke-width="3"/>', legs: 'wide', width: 4.5 },
    weak: { eyes: 'sad', mouth: 'wavy', arms: 'M30 36L23 60M30 36L37 60', legs: 'weak', bodyPath: 'M30 25q-4 18 0 35', width: 2.2 },
    smug: { eyes: 'half', mouth: 'smirk', arms: 'M22 40L40 46M38 40L20 46M30 34L22 40M30 34L38 40' },
    wave: { eyes: 'dot', mouth: 'smile', arms: 'M30 34L18 52M30 34L46 16', extra: '<path d="M50 10q3 3 0 6M54 7q4 5 0 10" stroke-width="1.8"/>' },
    dance: { eyes: 'closed', mouth: 'smile', arms: 'M30 34L12 22M30 34L46 46', legs: 'dance', extra: '<path d="M50 6l2-4l2 4M8 40l2-4l2 4" stroke-width="1.6"/>' },
    sleep: { eyes: 'closed', mouth: 'flat', arms: 'M30 34L22 54M30 34L38 54', extra: '<text x="42" y="8" font-size="10" font-family="Arial" font-weight="700" fill="currentColor" stroke="none">z</text><text x="50" y="0" font-size="13" font-family="Arial" font-weight="700" fill="currentColor" stroke="none">Z</text>' },
    scared: { eyes: 'big', mouth: 'open', arms: 'M30 34L16 20M30 34L44 20', extra: '<path d="M42 5q3 4 0 6q-3-2 0-6z" fill="#7cc4ff" stroke="none"/>', legs: 'wide' },
    love: { eyes: 'heart', mouth: 'smile', arms: 'M30 34L14 40M30 34L46 40', extra: '<path d="M50 4l-2.6-2.6a1.6 1.6 0 0 1 2.6-1.8a1.6 1.6 0 0 1 2.6 1.8z" fill="#e8336a" stroke="none"/>' },
    cool: { eyes: 'shades', mouth: 'smirk', arms: 'M22 40L40 46M38 40L20 46M30 34L22 40M30 34L38 40' },
};
export function doodle(pose, cls = '') {
    const p = typeof pose === 'string' && Object.hasOwn(D_POSE, pose) ? D_POSE[pose] : D_POSE.stand;
    const w = p.width || 3;
    const body = p.bodyPath || 'M30 24V58';
    const tilt = p.lean ? ` transform="rotate(${p.lean} 30 58)"` : '';
    return `<svg class="kb-doodle ${cls}" viewBox="0 -4 60 96" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g${tilt}><circle cx="30" cy="14" r="10" ${p.head ? `fill="${p.head}"` : 'class="dd-f"'} stroke-width="2.6"/><g stroke-width="2">${D_EYES[p.eyes] || D_EYES.dot}${D_MOUTH[p.mouth] || D_MOUTH.flat}</g><path d="${body}"/><path d="${p.arms}"/><path d="${D_LEGS[p.legs || 'stand']}"/>${p.extra || ''}</g></svg>`;
}
// «Свой формат»: мем собран моделью из блоков
function memeFree(m) {
    const b = (m.blocks || []).map(x => {
        if (x.t === 'text') {
            const sz = ['s', 'm', 'l', 'xl'].includes(x.size) ? x.size : 'm';
            return `<div class="kb-mfr-text kb-mfr-${sz}" style="text-align:${x.align === 'left' ? 'left' : 'center'}">${ce(x.text)}</div>`;
        }
        if (x.t === 'draw') return `<div class="kb-mfr-draw">${doodle(x.pose || 'stand')}${x.label ? `<span>${ce(x.label)}</span>` : ''}</div>`;
        if (x.t === 'emoji') return `<div class="kb-mfr-emoji" aria-hidden="true">${esc(x.emoji)}</div>`;
        if (x.t === 'row') return `<div class="kb-mfr-row">${x.items.map(it => `<div class="kb-mfr-item">${it.pose ? doodle(it.pose) : (it.emoji ? `<em aria-hidden="true">${esc(it.emoji)}</em>` : '')}${it.label ? `<span>${ce(it.label)}</span>` : ''}</div>`).join('')}</div>`;
        if (x.t === 'bubble') return `<div class="kb-mfr-bubble">${x.who ? `<b>${esc(x.who)}</b>` : ''}<span>${ce(x.text)}</span></div>`;
        if (x.t === 'list') return `<ul class="kb-mfr-list">${x.items.map(i => `<li>${ce(i)}</li>`).join('')}</ul>`;
        if (x.t === 'bar') {
            const val = pct(x.val);
            return `<div class="kb-mfr-bar"><span>${ce(x.label || '')}</span><i><u style="width:${val}%"></u></i><b>${val}%</b></div>`;
        }
        if (x.t === 'stamp') return `<div class="kb-mfr-stamp"><span>${esc(x.text)}</span></div>`;
        if (x.t === 'divider') return '<hr class="kb-mfr-hr">';
        return '';
    }).join('');
    return `<div class="kb-meme-free kb-mfr-bg-${esc(m.bg || 'white')} kb-mfr-f-${esc(m.font || 'bold')}">${b}</div>`;
}
export function memeBody(m, { drawing = false } = {}) {
    const f = m.format || 'macro';
    const L = m.lines || [];
    if (f === 'demotivator') return `<div class="kb-meme-demo">${memePic(m, drawing)}<div class="kb-md-title">${ce(m.title || m.top || '')}</div>${m.text || m.bottom ? `<div class="kb-md-sub">${ce(m.text || m.bottom)}</div>` : ''}</div>`;
    if (f === 'macro' || f === 'pov') {
        const topTxt = m.top || (f === 'pov' ? (m.text || m.title || '') : (m.title || (!m.bottom && !L.length ? m.text : '') || ''));
        const botTxt = m.bottom || (m.top || m.title ? (f === 'macro' ? (m.text || '') : '') : '');
        return `<div class="kb-meme-macro">${memePic(m, drawing)}${topTxt || f === 'pov' ? `<div class="kb-mm-top">${ce(topTxt)}</div>` : ''}${botTxt ? `<div class="kb-mm-bot">${ce(botTxt)}</div>` : ''}${!topTxt && !botTxt && L.length ? `<div class="kb-mm-bot">${ce(L.map(l => l.text).join(' / '))}</div>` : ''}</div>`;
    }
    if (f === 'when' || f === 'reaction') return `<div class="kb-meme-when"><div class="kb-mw-cap">${ce(m.top || m.text || m.title || '')}</div>${memePic(m, drawing)}${m.bottom ? `<div class="kb-mw-cap kb-mw-bot">${ce(m.bottom)}</div>` : ''}</div>`;
    if (f === 'nature') return `<div class="kb-meme-nature">${memePic(m, drawing)}<div class="kb-mn-sub">${ce(m.text || m.top || m.title || '')}</div></div>`;
    if (f === 'trailer') return `<div class="kb-meme-trailer">${memePic(m, drawing)}<div class="kb-mt-voice">${ce(m.text || m.top || '')}</div>${m.title ? `<div class="kb-mt-name">${esc(m.title)}</div>` : ''}<div class="kb-mt-soon">Скоро в кино</div></div>`;
    if (f === 'quote') return `<div class="kb-meme-quote">${memePic(m, drawing)}<div class="kb-mq-box"><div class="kb-mq-text">«${esc(String(m.text || m.top || m.title || '').replace(/^[«"]|[»"]$/g, ''))}»</div>${m.who ? `<div class="kb-mq-who">— ${esc(m.who)}</div>` : ''}</div></div>`;
    if (f === 'compare') return `<div class="kb-meme-cmp">${L.slice(0, 2).map((l, i) => `<div class="kb-mc-row kb-mc-${i ? 'yes' : 'no'}"><span class="kb-mc-ico" aria-hidden="true">${i ? '😎👉' : '🙅‍♂️'}</span><span>${ce(l.text)}</span></div>`).join('')}</div>`;
    if (Object.hasOwn(PAIR, f)) return `<div class="kb-meme-exp kb-mx-${f}">${L.slice(0, 2).map((l, i) => `<div class="kb-me-col kb-me-${i ? 'real' : 'exp'}"><b>${esc(l.who && f !== 'expect' && l.who.length < 24 ? l.who : PAIR[f][i])}</b><span class="kb-me-emo" aria-hidden="true">${PAIR_EMO[f][i]}</span><span>${ce(stripLbl(l.text, PAIR[f]))}</span></div>`).join('')}</div>`;
    if (f === 'see') return `<div class="kb-meme-see">${m.title ? `<div class="kb-msee-title">${ce(m.title)}</div>` : ''}<div class="kb-msee-grid">${L.slice(0, 4).map((l, i) => `<div class="kb-msee-cell kb-msee-${i}"><b>${esc(l.who || '')}</b><span>${ce(l.text)}</span></div>`).join('')}</div></div>`;
    if (['nobody', 'me', 'doctor', 'mom', 'therapist', 'interview', 'translator', 'friend', 'teacher', 'boss', 'grandma', 'inner', 'faq'].includes(f)) return `<div class="kb-meme-lines kb-ml-${f}">${m.title ? `<div class="kb-ml-title">${ce(m.title)}</div>` : ''}${L.map(l => `<div class="kb-ml-row"><b>${esc(l.who || '')}:</b>${l.text ? ` <span>${ce(l.text)}</span>` : ''}</div>`).join('')}</div>`;
    if (f === 'twotypes') return `<div class="kb-meme-lines kb-ml-twotypes"><div class="kb-ml-title">${ce(m.title || 'Есть два типа людей')}</div>${L.slice(0, 3).map((l, i) => `<div class="kb-ml-row kb-tt-${i}"><span>${ce(l.text)}</span></div>`).join('')}</div>`;
    if (f === 'chat' || f === 'groupchat') {
        const who = [];
        return `<div class="kb-meme-chat${f === 'groupchat' ? ' kb-mch-group' : ''}">${f === 'groupchat' ? `<div class="kb-mch-head"><span aria-hidden="true">👥</span><b>${ce(m.title || 'Общий чат')}</b></div>` : ''}${L.map(l => { let k = who.indexOf(l.who); if (k < 0) { who.push(l.who); k = who.length - 1; } return `<div class="kb-mch kb-mch-${f === 'groupchat' ? `g${k % 4}` : (k % 2 ? 'b' : 'a')}">${l.who ? `<b>${esc(l.who)}</b>` : ''}<span>${ce(l.text)}</span></div>`; }).join('')}</div>`;
    }
    if (f === 'search') return `<div class="kb-meme-search">${m.title ? `<div class="kb-ms-title">${ce(m.title)}</div>` : ''}${L.map(l => `<div class="kb-ms-row"><i aria-hidden="true">🕘</i><span>${esc(l.text)}</span></div>`).join('')}</div>`;
    if (f === 'autocomplete') return `<div class="kb-meme-search kb-ms-auto"><div class="kb-ms-box"><i aria-hidden="true">🔍</i><span>${esc(m.top || m.title || '')}</span></div>${L.map(l => { const t = String(l.text); const q = String(m.top || m.title || ''); const k = q && t.toLowerCase().startsWith(q.toLowerCase()) ? q.length : 0; return `<div class="kb-ms-row"><i aria-hidden="true">🔍</i><span>${esc(t.slice(0, k))}<b>${esc(t.slice(k))}</b></span></div>`; }).join('')}</div>`;
    if (f === 'notifications') return `<div class="kb-meme-lock"><div class="kb-mlk-time">03:47</div>${L.map(l => `<div class="kb-mlk-n"><b>${esc(l.who || 'Сообщение')}</b><span>${ce(l.text)}</span></div>`).join('')}</div>`;
    if (f === 'average' || f === 'vs' || f === 'chad') return `<div class="kb-meme-vs kb-mvs-${f}">${m.title ? `<div class="kb-mvs-title">${ce(m.title)}</div>` : ''}<div class="kb-mvs-row">${L.slice(0, 2).map((l, i) => `<div class="kb-mvs-side kb-mvs-${i ? 'b' : 'a'}"><b>${esc(l.who || (i ? 'Он' : 'Я'))}</b><span class="kb-mvs-emo" aria-hidden="true">${f === 'chad' ? (i ? '🗿' : '🤓') : (f === 'average' ? (i ? '😎' : '😩') : (i ? '🥊' : '🛡️'))}</span><span>${ce(l.text)}</span></div>`).join('<i class="kb-mvs-x" aria-hidden="true">VS</i>')}</div></div>`;
    if (f === 'diary') return `<div class="kb-meme-diary"><div class="kb-mdy-date">${ce(m.title || 'Дорогой дневник')}</div><div class="kb-mdy-text">${ce(m.text || '')}</div>${m.who ? `<div class="kb-mdy-who">${esc(m.who)}</div>` : ''}</div>`;
    if (f === 'certificate') return `<div class="kb-meme-cert"><div class="kb-mct-title">Грамота</div><div class="kb-mct-sub">награждается</div><div class="kb-mct-who">${ce(m.who || m.title || '')}</div><div class="kb-mct-text">${ce(m.text || '')}</div>${m.source ? `<div class="kb-mct-sign">${esc(m.source)}</div>` : ''}<span class="kb-mct-seal" aria-hidden="true">★</span></div>`;
    if (f === 'wanted') return `<div class="kb-meme-wanted"><div class="kb-mwt-head">Разыскивается</div>${memePic(m, drawing)}<div class="kb-mwt-name">${ce(m.title || m.who || '')}</div>${m.text ? `<div class="kb-mwt-text">${ce(m.text)}</div>` : ''}${m.bottom ? `<div class="kb-mwt-reward">${ce(m.bottom)}</div>` : ''}</div>`;
    if (f === 'ticket') return `<div class="kb-meme-ticket"><div class="kb-mtk-main"><small>Билет</small><b>${ce(m.title || '')}</b><div class="kb-mtk-rows">${L.map(l => `<span><small>${esc(l.who || '')}</small>${ce(l.text)}</span>`).join('')}</div></div><div class="kb-mtk-stub" aria-hidden="true">№ ${String((Number(m.at) || 7) % 1000).padStart(3, '0')}</div></div>`;
    if (f === 'tiktok') return `<div class="kb-meme-tiktok">${memePic(m, drawing)}<div class="kb-mtt-side" aria-hidden="true"><span>♥<small>${shortNum(m.likes || 12400)}</small></span><span>💬</span><span>↗</span></div><div class="kb-mtt-cap">${m.who ? `<b>${esc(m.who)}</b>` : ''}<span>${tagged(m.text || '')}</span>${m.source ? `<small>${esc(m.source)}</small>` : ''}</div></div>`;
    if (f === 'battery') { const v = pct(m.score ?? 12); return `<div class="kb-meme-battery"><div class="kb-mbat-title">${ce(m.title || 'Заряд')}</div><div class="kb-mbat-cell${v <= 20 ? ' kb-mbat-low' : ''}"><i style="width:${v}%"></i><b>${v}%</b></div>${m.bottom || m.text ? `<div class="kb-mbat-cap">${ce(m.bottom || m.text)}</div>` : ''}</div>`; }
    if (f === 'timeline' || f === 'forecast') return `<div class="kb-meme-timeline kb-mtl-${f}">${m.title ? `<div class="kb-mtl-title">${ce(m.title)}</div>` : ''}${L.map(l => `<div class="kb-mtl-row"><b>${esc(l.who || '')}</b><span>${ce(l.text)}</span></div>`).join('')}</div>`;
    if (f === 'manual') return memeList(m, L, 'manual', (l, i) => `${i + 1}`);
    if (f === 'menu') return `<div class="kb-meme-receipt kb-mr-menu">${m.title ? `<div class="kb-mr-title">${ce(noWidow(m.title))}</div>` : ''}${L.map(l => `<div class="kb-mr-row"><span>${ce(noWidow(l.text))}</span><i aria-hidden="true"></i><b>${esc(noWidow(l.who || ''))}</b></div>`).join('')}${m.bottom ? `<div class="kb-mr-total">${ce(noWidow(m.bottom))}</div>` : ''}</div>`;
    if (f === 'top') return memeList(m, L, 'top', (l, i) => `${i + 1}.`);
    if (f === 'redflags') return memeList(m, L, 'red', '🚩');
    if (f === 'greenflags') return memeList(m, L, 'green', '💚');
    if (f === 'rules') return memeList(m, L, 'rules', (l, i) => `${i + 1}.`);
    if (f === 'signs') return memeList(m, L, 'signs', '•');
    if (f === 'checklist') return memeList(m, L, 'check', l => (l.val ? '☑' : '☐'));
    if (f === 'iceberg') return `<div class="kb-meme-ice">${m.title ? `<div class="kb-mice-title">${ce(m.title)}</div>` : ''}${L.map((l, i) => `<div class="kb-mice-l kb-mice-${Math.min(i, 4)}">${ce(l.text)}</div>`).join('')}</div>`;
    if (f === 'starter') return `<div class="kb-meme-doc kb-mdoc-starter"><div class="kb-mdoc-title">${ce(m.title || 'Стартовый набор')}</div><div class="kb-mst-grid">${L.map(l => `<div class="kb-mst-item">${l.who && l.who.length <= 6 ? `<i aria-hidden="true">${esc(l.who)}</i>` : ''}<span>${ce(l.text)}</span></div>`).join('')}</div></div>`;
    if (f === 'recipe') return `<div class="kb-meme-doc kb-mdoc-recipe"><div class="kb-mdoc-title">${ce(m.title || 'Рецепт')}</div><ul class="kb-mdoc-list">${L.map(l => `<li><i>${esc(l.who || '•')}</i><span>${ce(l.text)}</span></li>`).join('')}</ul>${m.bottom ? `<div class="kb-mdoc-foot">${ce(m.bottom)}</div>` : ''}</div>`;
    if (f === 'patch') return `<div class="kb-meme-doc kb-mdoc-patch"><div class="kb-mdoc-title">${ce(m.title || 'Список изменений')}</div><ul class="kb-mdoc-list">${L.map(l => { const w = String(l.who || '+'); const k = /^[−-]/.test(w) ? 'del' : (/^\+/.test(w) ? 'add' : 'fix'); return `<li class="kb-mp-${k}"><i>${esc(w.slice(0, 8))}</i><span>${ce(l.text)}</span></li>`; }).join('')}</ul></div>`;
    if (f === 'receipt' || f === 'priceless') return `<div class="kb-meme-receipt kb-mr-${f}">${m.title ? `<div class="kb-mr-title">${esc(noWidow(m.title))}</div>` : ''}${L.map(l => `<div class="kb-mr-row"><span>${ce(noWidow(l.text))}</span><b>${esc(noWidow(l.who || ''))}</b></div>`).join('')}${m.bottom ? `<div class="kb-mr-total">${ce(noWidow(m.bottom))}</div>` : ''}</div>`;
    if (f === 'bingo') return `<div class="kb-meme-bingo">${m.title ? `<div class="kb-mbg-title">${ce(m.title)}</div>` : ''}<div class="kb-mbg-grid">${L.slice(0, 9).map((l, i) => `<div class="kb-mbg-c${l.val ? ' kb-mbg-on' : ''}">${i === 4 && !l.text ? 'СВОБОДНО' : ce(l.text)}</div>`).join('')}</div></div>`;
    if (f === 'align') return `<div class="kb-meme-align">${m.title ? `<div class="kb-mal-title">${ce(m.title)}</div>` : ''}<div class="kb-mal-grid">${L.slice(0, 9).map((l, i) => `<div class="kb-mal-c kb-mal-${i}"><b>${ALIGN[i]}</b><span>${ce(l.text)}</span></div>`).join('')}</div></div>`;
    if (f === 'tier') return `<div class="kb-meme-tier">${m.title ? `<div class="kb-mti-title">${ce(m.title)}</div>` : ''}${L.map((l, i) => `<div class="kb-mti-row"><b class="kb-mti-${esc(String(l.who || 'SABCDF'[i] || 'F').charAt(0).toUpperCase())}">${esc(String(l.who || 'SABCDF'[i] || 'F').slice(0, 3))}</b><span>${ce(l.text)}</span></div>`).join('')}</div>`;
    if (f === 'stats') return `<div class="kb-meme-stats">${m.title ? `<div class="kb-mss-title">${ce(m.title)}</div>` : ''}${L.map(l => { const v = l.val == null ? 50 : (l.val <= 10 ? l.val * 10 : l.val); return `<div class="kb-mss-row"><span>${ce(l.who || l.text)}</span><i><u style="width:${pct(v)}%"></u></i><b>${Math.round(pct(v) / 10)}/10</b></div>`; }).join('')}</div>`;
    if (f === 'meter') { const v = pct(m.score ?? 90); return `<div class="kb-meme-meter"><div class="kb-mmt-title">${ce(m.title || 'Уровень')}</div><div class="kb-mmt-gauge"><i style="--v:${v}"></i><span aria-hidden="true">${esc(m.emoji || '🔥')}</span></div><div class="kb-mmt-val">${v}%</div>${m.bottom || m.text ? `<div class="kb-mmt-cap">${ce(m.bottom || m.text)}</div>` : ''}</div>`; }
    if (f === 'loading') { const v = pct(m.score ?? 3); return `<div class="kb-meme-load"><div class="kb-mld-title">${ce(m.title || 'Загрузка…')}</div><div class="kb-mld-bar"><i style="width:${v}%"></i></div><div class="kb-mld-row"><span>${ce(m.text || '')}</span><b>${v}%</b></div></div>`; }
    if (f === 'poll') return `<div class="kb-meme-poll"><div class="kb-mpl-q">${ce(m.title || m.top || 'Вопрос')}</div>${L.slice(0, 3).map(l => `<div class="kb-mpl-opt"><i style="width:${pct(l.val ?? 50)}%"></i><span>${ce(l.text)}</span><b>${pct(l.val ?? 50)}%</b></div>`).join('')}</div>`;
    if (f === 'error') return `<div class="kb-meme-err"><div class="kb-merr-bar"><span>${esc(m.title || 'Ошибка')}</span><i aria-hidden="true">✕</i></div><div class="kb-merr-body"><span class="kb-merr-ico" aria-hidden="true">⛔</span><span>${ce(m.text || m.top || '')}</span></div><div class="kb-merr-btns">${(L.length ? L.slice(0, 2) : [{ text: 'ОК' }]).map(l => `<span>${esc(l.text)}</span>`).join('')}</div></div>`;
    if (f === 'achievement') return `<div class="kb-meme-ach"><span class="kb-mach-ico" aria-hidden="true">${esc(m.emoji || '🏆')}</span><div><small>Достижение получено</small><b>${ce(m.title || '')}</b>${m.text ? `<span>${ce(m.text)}</span>` : ''}</div></div>`;
    if (f === 'quest') return `<div class="kb-meme-quest"><small>Новое задание</small><b>${ce(m.title || '')}</b>${m.text ? `<p>${ce(m.text)}</p>` : ''}${L.length ? `<div class="kb-mqs-rew">Награда: ${L.map(l => ce(l.text)).join(', ')}</div>` : ''}</div>`;
    if (f === 'notice') return `<div class="kb-meme-notice"><div class="kb-mno-title">${esc(m.title || 'ОБЪЯВЛЕНИЕ')}</div><div class="kb-mno-text">${ce(m.text || '')}</div>${m.bottom ? `<div class="kb-mno-tabs">${Array.from({ length: 6 }, () => `<span>${esc(m.bottom)}</span>`).join('')}</div>` : ''}</div>`;
    if (f === 'sign') return `<div class="kb-meme-sign"><span class="kb-msg-tri" aria-hidden="true">${esc(m.emoji || '⚠️')}</span><b>${esc(m.title || 'ОСТОРОЖНО')}</b>${m.text ? `<span>${ce(m.text)}</span>` : ''}</div>`;
    if (f === 'horoscope') return `<div class="kb-meme-horo"><div class="kb-mho-head"><span aria-hidden="true">${esc(m.emoji || '🔮')}</span><b>${esc(m.who || m.title || 'Гороскоп')}</b><small>на сегодня</small></div><div class="kb-mho-text">${ce(m.text || '')}</div></div>`;
    if (f === 'news') return `<div class="kb-meme-news"><div class="kb-mnw-live"><b>СРОЧНО</b><span>${esc(m.source || 'Новости')}</span></div><div class="kb-mnw-title">${ce(String(m.title || m.top || '').replace(/^срочно\s*[:!.—-]*\s*/i, ''))}</div>${m.text ? `<div class="kb-mnw-text">${ce(m.text)}</div>` : ''}</div>`;
    if (f === 'review') { const n = Math.max(1, Math.min(5, Number(m.score) || 1)); return `<div class="kb-meme-review"><div class="kb-mrv-head"><span class="kb-rp-ava" aria-hidden="true">${esc(String(m.who || '?').charAt(0).toUpperCase())}</span><b>${esc(m.who || 'Покупатель')}</b><span class="kb-mrv-stars" aria-label="${n} из 5">${'★'.repeat(n)}<s>${'★'.repeat(5 - n)}</s></span></div>${m.title ? `<div class="kb-mrv-what">${ce(m.title)}</div>` : ''}<div class="kb-mrv-text">${ce(m.text || '')}</div></div>`; }
    if (f === 'status') return `<div class="kb-meme-status"><span class="kb-rp-ava" aria-hidden="true">${esc(String(m.who || '?').charAt(0).toUpperCase())}</span><div><b>${esc(m.who || '')}</b><span>${ce(m.text || m.title || '')}</span></div></div>`;
    if (f === 'card') return `<div class="kb-meme-card"><div class="kb-mcd-head"><span aria-hidden="true">🪪</span><b>${ce(m.title || 'Паспорт')}</b></div>${L.map(l => `<div class="kb-mcd-row"><small>${esc(l.who || '')}</small><span>${ce(l.text)}</span></div>`).join('')}</div>`;
    if (f === 'dictionary') return `<div class="kb-meme-dict"><b>${esc(m.title || m.top || '')}</b>${m.who ? ` <i>${esc(m.who)}</i>` : ''}<p>${ce(m.text || '')}</p>${m.bottom ? `<p class="kb-mdc-ex">${ce(m.bottom)}</p>` : ''}</div>`;
    if (f === 'formula') return `<div class="kb-meme-formula">${L.map(l => `<span>${ce(l.text)}</span>`).join('<i>+</i>')}<i>=</i><b>${ce(m.bottom || m.text || '?')}</b></div>`;
    if (f === 'brain') return `<div class="kb-meme-brain">${L.map((l, i) => `<div class="kb-mb-row kb-mb-${Math.min(i, 3)}"><span>${ce(l.text)}</span><i aria-hidden="true">${['🧠', '🧠✨', '🌟🧠🌟', '🌌'][Math.min(i, 3)]}</i></div>`).join('')}</div>`;
    if (f === 'buttons') return `<div class="kb-meme-btns"><div class="kb-mbt-row">${L.slice(0, 2).map(l => `<span class="kb-mbt">${ce(l.text)}</span>`).join('')}</div><div class="kb-mbt-who"><span aria-hidden="true">😰</span>${m.who ? `<b>${esc(m.who)}</b>` : ''}</div></div>`;
    if (f === 'tweet') return `<div class="kb-rumor-post kb-meme-tweet"><div class="kb-rp-head"><span class="kb-rp-ava" aria-hidden="true">${esc(String(m.who || m.source || '?').replace(/^@/, '').charAt(0).toUpperCase())}</span><span class="kb-rp-names"><b>${esc(m.who || m.source || 'аноним')}</b>${m.source && m.source !== m.who ? `<span>${esc(m.source)}</span>` : ''}</span></div><div class="kb-rp-text">${tagged(m.text || '')}</div>${m.likes || m.reposts ? `<div class="kb-rp-foot">${m.reposts ? `<span>${icon('rotate')}${shortNum(m.reposts)}</span>` : ''}${m.likes ? `<span>${icon('heart')}${shortNum(m.likes)}</span>` : ''}</div>` : ''}</div>`;
    // ----- нарисованные форматы -----
    const pick = (i, d) => (L[i] && L[i].text) || d;
    if (f === 'stick') return `<div class="kb-meme-stick">${m.title ? `<div class="kb-mst-title">${ce(m.title)}</div>` : ''}<div class="kb-mst-row kb-mst-n${Math.min(L.length, 4)}">${L.slice(0, 4).map(l => `<div class="kb-mst-cell"><div class="kb-mst-say">${ce(l.text)}</div>${doodle(l.pose || 'stand')}${l.who ? `<small>${esc(l.who)}</small>` : ''}</div>`).join('')}</div></div>`;
    if (f === 'bellcurve') return `<div class="kb-meme-bell"><svg class="kb-mbl-curve" viewBox="0 0 300 110" preserveAspectRatio="none" aria-hidden="true"><path d="M0 108 C70 108 90 6 150 6 S230 108 300 108" fill="#dfe9ff" stroke="#2b3a67" stroke-width="2"/><path d="M75 108V60M225 108V60" stroke="#2b3a67" stroke-dasharray="4 4"/></svg><div class="kb-mbl-row">${[0, 1, 2].map(i => `<div class="kb-mbl-c kb-mbl-${i}">${doodle(['happy', 'cry', 'cool'][i])}<div class="kb-mbl-say">${ce(pick(i, ''))}</div><small>${esc((L[i] && L[i].who) || ['IQ 55', 'IQ 100', 'IQ 145'][i])}</small></div>`).join('')}</div></div>`;
    if (f === 'trolley') return `<div class="kb-meme-trolley">${m.title ? `<div class="kb-mtr-title">${ce(m.title)}</div>` : ''}<svg viewBox="0 0 300 120" aria-hidden="true"><path d="M10 60H120L290 20M120 60L290 100" stroke="#555" stroke-width="5" fill="none"/><path d="M10 66H118M124 66L290 106M124 54L290 14" stroke="#999" stroke-width="2" fill="none"/><rect x="24" y="44" width="34" height="18" rx="3" fill="#c0392b"/><circle cx="32" cy="64" r="4" fill="#333"/><circle cx="50" cy="64" r="4" fill="#333"/><path d="M112 40l14 20" stroke="#333" stroke-width="3"/><circle cx="112" cy="38" r="4" fill="#e74c3c"/></svg><div class="kb-mtr-up">${ce(pick(0, ''))}</div><div class="kb-mtr-down">${ce(pick(1, ''))}</div>${m.who ? `<div class="kb-mtr-who">${doodle('think')}<span>${ce(m.who)}</span></div>` : ''}</div>`;
    if (f === 'exit') return `<div class="kb-meme-exit"><div class="kb-mex-sign"><span class="kb-mex-l">${ce(pick(0, 'прямо'))}<i>↑</i></span><span class="kb-mex-r">${ce(pick(1, 'съезд'))}<i>↗</i></span></div><svg viewBox="0 0 300 110" aria-hidden="true"><path d="M60 110L120 0M240 110L180 0" stroke="#fff" stroke-width="3"/><path d="M150 110V0" stroke="#ffd400" stroke-width="3" stroke-dasharray="12 10"/><path d="M220 110Q230 50 300 30" stroke="#fff" stroke-width="3" fill="none"/><g transform="translate(180 64) rotate(-28)"><rect x="-16" y="-9" width="32" height="18" rx="5" fill="#d33"/><rect x="-6" y="-7" width="12" height="14" rx="2" fill="#bfe3ff"/></g><path d="M172 92q8 -6 14 -2" stroke="#999" stroke-width="2" fill="none"/></svg>${m.who ? `<div class="kb-mex-car">${ce(m.who)}</div>` : ''}</div>`;
    if (f === 'pie') {
        const valOf = l => (Number.isFinite(l && l.val) ? l.val : Math.round(100 / L.length));
        const tot = L.slice(0, 5).reduce((a, l) => a + valOf(l), 0) || 100;
        const cols = ['#ff6b6b', '#ffd166', '#4ecdc4', '#5c7cfa', '#c084fc'];
        let acc = 0;
        const stops = L.slice(0, 5).map((l, i) => { const a0 = acc; acc += valOf(l) / tot * 100; return `${cols[i]} ${a0}% ${acc}%`; }).join(', ');
        return `<div class="kb-meme-pie">${m.title ? `<div class="kb-mpi-title">${ce(m.title)}</div>` : ''}<div class="kb-mpi-body"><span class="kb-mpi-disc" style="background:conic-gradient(${stops})" aria-hidden="true"></span><ul>${L.slice(0, 5).map((l, i) => `<li><i style="background:${cols[i]}"></i><span>${ce(l.text)}</span>${Number.isFinite(l.val) ? `<b>${l.val}%</b>` : ''}</li>`).join('')}</ul></div></div>`;
    }
    if (f === 'venn') return `<div class="kb-meme-venn"><div class="kb-mvn-pic"><span class="kb-mvn-a">${ce(pick(0, ''))}</span><span class="kb-mvn-b">${ce(pick(1, ''))}</span><b class="kb-mvn-mid">${ce(m.text || '')}</b></div></div>`;
    if (f === 'graph') {
        const pts = L.slice(0, 5); const n = pts.length;
        const xy = pts.map((l, i) => [20 + i * (260 / Math.max(1, n - 1)), 100 - (Number.isFinite(l.val) ? l.val : 50) * 0.85]);
        const up = n > 1 && xy[n - 1][1] < xy[0][1];
        return `<div class="kb-meme-graph">${m.title ? `<div class="kb-mgr-title">${ce(m.title)}</div>` : ''}<svg viewBox="0 0 300 120" aria-hidden="true"><path d="M14 4V106H296" stroke="#888" stroke-width="2" fill="none"/><polyline points="${xy.map(p => p.join(',')).join(' ')}" fill="none" stroke="${up ? '#1db954' : '#e63946'}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>${xy.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="#fff" stroke="${up ? '#1db954' : '#e63946'}" stroke-width="2.5"/>`).join('')}</svg><div class="kb-mgr-labels" style="--n:${n}">${pts.map(l => `<span>${ce(l.text)}</span>`).join('')}</div>${m.who ? `<div class="kb-mgr-axis">${ce(m.who)}</div>` : ''}</div>`;
    }
    if (f === 'captcha') return `<div class="kb-meme-captcha"><div class="kb-mcp-head">${ce(m.title || 'Выберите все изображения')}<small>Если их нет, нажмите «Пропустить»</small></div><div class="kb-mcp-grid">${L.slice(0, 9).map((l, i) => `<span class="kb-mcp-cell${l.val ? ' kb-on' : ''}"><em aria-hidden="true">${esc([...(m.emoji || '')][i % Math.max(1, [...(m.emoji || '')].length)] || '▦')}</em>${ce(l.text)}</span>`).join('')}</div><div class="kb-mcp-foot"><span>↻ 🎧 ⓘ</span><b>ПОДТВЕРДИТЬ</b></div></div>`;
    if (f === 'rpg') return `<div class="kb-meme-rpg"><div class="kb-mrp-box"><span class="kb-mrp-ava" aria-hidden="true">${esc(m.emoji || '🙂')}</span><div><b>${esc(m.who || '???')}</b><p>${ce(m.text || '')}</p></div></div>${L.length ? `<ul class="kb-mrp-opts">${L.slice(0, 3).map((l, i) => `<li>${i === 0 ? '▶ ' : '  '}${ce(l.text)}</li>`).join('')}</ul>` : ''}</div>`;
    if (f === 'sms') return `<div class="kb-meme-sms"><div class="kb-msm-phone"><div class="kb-msm-screen"><div class="kb-msm-top"><span>▮▮▮▯</span><span>${esc(m.bottom || '23:47')}</span><span>▭</span></div><div class="kb-msm-from">✉ ${esc(m.who || 'Номер скрыт')}</div><div class="kb-msm-text">${esc(m.text || m.top || '')}</div><div class="kb-msm-keys"><span>Ответ</span><span>Назад</span></div></div></div></div>`;
    if (f === 'tombstone') return `<div class="kb-meme-grave"><div class="kb-mgv-stone"><span class="kb-mgv-rip">R.I.P.</span><b>${ce(m.title || m.top || '')}</b>${m.text ? `<small>${ce(m.text)}</small>` : ''}</div><div class="kb-mgv-grass" aria-hidden="true"></div></div>`;
    if (f === 'tearoff') return `<div class="kb-meme-tear"><div class="kb-mte-sheet"><b>${ce(m.title || 'ОБЪЯВЛЕНИЕ')}</b><p>${ce(m.text || '')}</p></div><div class="kb-mte-tabs">${L.slice(0, 6).map((l, i) => `<span class="${i === 1 ? 'kb-gone' : ''}">${esc(l.text)}</span>`).join('')}</div></div>`;
    if (f === 'homework') return `<div class="kb-meme-hw"><div class="kb-mhw-task"><b>${ce(m.title || 'Задача №1')}</b> ${ce(m.text || '')}</div>${m.bottom ? `<div class="kb-mhw-ans"><span>Решение:</span> ${ce(m.bottom)}</div>` : ''}${m.who ? `<span class="kb-mhw-mark">${esc(m.who)}</span>` : ''}</div>`;
    if (f === 'mock') { const mk = String(m.text || m.top || '').split('').map((c, i) => (i % 2 ? c.toLocaleUpperCase('ru') : c.toLocaleLowerCase('ru'))).join(''); return `<div class="kb-meme-mock"><div class="kb-mmk-said"><b>${esc(m.who || 'Он')}:</b> ${ce(m.top || '')}</div><div class="kb-mmk-row">${doodle('smug')}<div class="kb-mmk-text">${esc(mk)}</div></div></div>`; }
    if (f === 'isthis') return `<div class="kb-meme-isthis"><div class="kb-mis-pic"><span class="kb-mis-me">${doodle('point', 'kb-mis-guy')}${m.who ? `<span class="kb-mis-who">${ce(m.who)}</span>` : ''}</span><span class="kb-mis-obj">${ce(m.top || '')}</span></div><div class="kb-mis-q">${ce(m.text || 'Это что, мем?')}</div></div>`;
    if (f === 'shrug') return `<div class="kb-meme-shrug">${m.top ? `<div class="kb-msh-top">${ce(m.top)}</div>` : ''}<div class="kb-msh-row">${doodle('shrug')}<div class="kb-msh-text">${ce(m.text || '')}<span aria-hidden="true">¯\\_(ツ)_/¯</span></div></div></div>`;
    if (f === 'facepalm') return `<div class="kb-meme-facepalm">${doodle('facepalm')}<div class="kb-mfp-text"><span>${ce(m.top || m.text || '')}</span>${m.who ? `<small>— ${esc(m.who)}</small>` : ''}</div></div>`;
    if (f === 'buff') return `<div class="kb-meme-buff"><div class="kb-mbf-c">${doodle('buff')}<b>${esc((L[0] && L[0].who) || 'Тогда')}</b><span>${ce(pick(0, ''))}</span></div><div class="kb-mbf-c">${doodle('weak')}<b>${esc((L[1] && L[1].who) || 'Сейчас')}</b><span>${ce(pick(1, ''))}</span></div></div>`;
    if (f === 'map') return `<div class="kb-meme-map">${m.title ? `<div class="kb-mmp-title">${ce(m.title)}</div>` : ''}<div class="kb-mmp-land kb-mmp-n${Math.min(L.length, 6)}">${L.slice(0, 6).map((l, i) => `<span class="kb-mmp-r kb-mmp-r${i}">${ce(l.text)}</span>`).join('')}</div></div>`;
    if (f === 'week') return `<div class="kb-meme-week">${m.title ? `<div class="kb-mwk-title">${ce(m.title)}</div>` : ''}<ul>${L.slice(0, 7).map((l, i, a) => `<li class="${i === a.length - 1 ? 'kb-last' : ''}"><b>${esc(l.who || ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][i])}</b><span>${ce(l.text)}</span></li>`).join('')}</ul></div>`;
    if (f === 'wikihow') return `<div class="kb-meme-how"><div class="kb-mhow-title">${ce(m.title || 'Как сделать всё за 3 шага')}</div><div class="kb-mhow-steps">${L.slice(0, 3).map((l, i) => `<div class="kb-mhow-step"><div class="kb-mhow-pic">${doodle(l.pose || ['stand', 'think', 'happy'][i])}</div><b>${i + 1}</b><span>${ce(l.text)}</span></div>`).join('')}</div></div>`;
    if (f === 'scroll') return `<div class="kb-meme-scroll"><div class="kb-msc-row">${doodle('read')}<div class="kb-msc-paper">${ce(m.text || '')}</div></div><div class="kb-msc-row kb-msc-2">${doodle('rage')}<span>${esc(m.who || '')}</span></div></div>`;
    if (f === 'dating') return `<div class="kb-meme-dating"><div class="kb-mdt-photo" aria-hidden="true">${esc(m.emoji || '🙂')}</div><div class="kb-mdt-info"><b>${esc(m.who || 'Кто-то, 27')}</b><span>${ce(m.text || '')}</span>${L.length ? `<div class="kb-mdt-tags">${L.slice(0, 4).map(l => `<i>${esc(l.text)}</i>`).join('')}</div>` : ''}</div><div class="kb-mdt-btns" aria-hidden="true"><span>✕</span><span>★</span><span>♥</span></div></div>`;
    if (f === 'sale') { const sc = Math.max(1, Math.min(5, Math.round(Number(m.score) || 4))); return `<div class="kb-meme-sale"><div class="kb-msl-pic" aria-hidden="true">${esc(m.emoji || '📦')}</div><div class="kb-msl-info"><b class="kb-msl-price">${esc(m.who || '999 ₽')}</b><span class="kb-msl-name">${ce(m.title || '')}</span><span class="kb-msl-stars">${'★'.repeat(sc)}${'☆'.repeat(5 - sc)} <small>${L.length || 12} ${plural(L.length || 12, 'отзыв', 'отзыва', 'отзывов')}</small></span>${m.text ? `<p>${ce(m.text)}</p>` : ''}${L.length ? L.slice(0, 2).map(l => `<q>${ce(l.text)}</q>`).join('') : ''}<span class="kb-msl-buy">В корзину</span></div></div>`; }
    if (f === 'playlist') return `<div class="kb-meme-playlist"><div class="kb-mpl-head"><span class="kb-mpl-cover" aria-hidden="true">${esc(m.emoji || '♫')}</span><div><small>ПЛЕЙЛИСТ</small><b>${ce(m.title || 'Без названия')}</b></div></div><ol>${L.slice(0, 6).map((l, i) => `<li><span>${ce(l.text)}</span><small>${esc(l.who || '')}</small><i>${2 + (i * 7) % 3}:${String(10 + (i * 23) % 49).padStart(2, '0')}</i></li>`).join('')}</ol></div>`;
    if (f === 'wrapped') return `<div class="kb-meme-wrapped"><div class="kb-mwr-title">${ce(m.title || 'Итоги года')}</div>${L.slice(0, 4).map((l, i) => `<div class="kb-mwr-card kb-mwr-${i}"><b>${esc(l.who || '')}</b><span>${ce(l.text)}</span></div>`).join('')}</div>`;
    if (f === 'free') return memeFree(m);
    if (f === 'comic') return `<div class="kb-meme-comic">${m.title ? `<div class="kb-mcm-title">${ce(m.title)}</div>` : ''}<div class="kb-mcm-grid kb-mcm-n${Math.min(L.length, 4)}">${L.slice(0, 4).map(l => `<div class="kb-mcm-cell"><span class="kb-mcm-say">${ce(l.text)}</span><span class="kb-mcm-face" aria-hidden="true">${esc(l.who && [...l.who].length <= 4 ? l.who : '😐')}</span></div>`).join('')}</div></div>`;
    if (f === 'bebill') return `<div class="kb-meme-bebill"><span class="kb-mbb-fig" aria-hidden="true"><svg viewBox="0 0 40 80" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"><circle cx="20" cy="12" r="8"/><path d="M20 20v30M20 28L8 40M20 28l12 12M20 50L10 74M20 50l10 24"/><path d="M14 4h12l-2-4h-8z" fill="#111"/></svg></span><div class="kb-mbb-text"><b>${ce(m.title || 'Это он.')}</b>${L.map(l => `<span>${ce(l.text)}</span>`).join('')}${m.bottom ? `<b>${ce(m.bottom)}</b>` : ''}</div></div>`;
    if (f === 'nothing' || f === 'likeif') return `<div class="kb-meme-vkpic kb-mvp-${f}"><div class="kb-mvp-cap">${ce(m.top || m.text || m.title || '')}</div>${memePic(m, drawing)}${m.bottom ? `<div class="kb-mvp-cap kb-mvp-bot">${ce(m.bottom)}</div>` : ''}${f === 'likeif' ? `<div class="kb-mvp-like" aria-hidden="true">♥ Мне нравится</div>` : ''}</div>`;
    if (f === 'meanwhile') return `<div class="kb-meme-meanwhile">${memePic(m, drawing)}<div class="kb-mmw-cap">${ce(m.top || m.title || 'Тем временем…')}</div>${m.bottom || m.text ? `<div class="kb-mmw-sub">${ce(m.bottom || m.text)}</div>` : ''}</div>`;
    if (f === 'rarephoto') return `<div class="kb-meme-rare">${memePic(m, drawing)}<div class="kb-mra-cap">${ce(m.top || m.title || m.text || '')}</div>${m.bottom ? `<div class="kb-mra-sub">${ce(m.bottom)}</div>` : ''}</div>`;
    if (f === 'loveis') return `<div class="kb-meme-loveis"><div class="kb-mli-pic" aria-hidden="true">${esc(m.emoji || '👫')}</div><div class="kb-mli-text"><b>Love is…</b><span>${esc((t => t.charAt(0).toLowerCase() + t.slice(1))(String(m.text || m.top || m.title || '').replace(/^love is/i, '').replace(/^[\s….]+/, '')))}</span></div><span class="kb-mli-no" aria-hidden="true">№ ${String((Math.abs(Number(m.at) || 7) % 900) + 100)}</span></div>`;
    if (f === 'story') { const sc = m.score != null ? m.score : 300 + (Math.abs(Number(m.at) || 7) % 1500); return `<div class="kb-meme-story"><div class="kb-msy-rate" aria-hidden="true"><i>▲</i><b>${shortNum(sc)}</b><i>▼</i></div><div class="kb-msy-main">${m.title ? `<div class="kb-msy-title">${ce(m.title)}</div>` : ''}<div class="kb-msy-text">${ce(m.text || '')}</div>${L.length ? `<div class="kb-msy-tags">${L.slice(0, 4).map(l => `<span>${esc(l.text)}</span>`).join('')}</div>` : ''}</div></div>`; }
    if (f === 'saywithout') return `<div class="kb-meme-say"><div class="kb-msw-q"><span class="kb-rp-ava" aria-hidden="true">?</span><span>${ce(m.title || m.top || '')}</span></div><div class="kb-msw-a"><span class="kb-rp-ava" aria-hidden="true">${esc(String(m.who || '!').charAt(0).toUpperCase())}</span><div>${m.who ? `<b>${esc(m.who)}</b>` : ''}<span>${ce(m.text || m.bottom || '')}</span></div></div></div>`;
    if (f === 'fact') return `<div class="kb-meme-fact"><div class="kb-mft-head"><span aria-hidden="true">${esc(m.emoji || '🧐')}</span><b>${ce(m.title || 'Интересный факт')}</b></div><div class="kb-mft-text">${ce(m.text || m.top || '')}</div></div>`;
    if (L.length) return memeList(m, L, 'top', '•');
    return `<div class="kb-meme-lines">${ce([m.title, m.top, m.text, m.bottom].filter(Boolean).join(' — '))}</div>`;
}
// Мем как пост в паблике: шапка с названием паблика, сам мем, лайки и репосты
const NO_POST = ['tweet', 'tiktok', 'status'];
const POSTLIKE = ['story', 'saywithout', 'likeif'];
// Пост — только когда модель назвала паблик: так выглядит лишь часть мемов, как репост из группы
export function memePost(m, body) {
    if (!m.public || NO_POST.includes(m.format) || POSTLIKE.includes(m.format)) return body;
    const seed = Math.abs(Number(m.at) || 7);
    const name = noWidow(m.public);
    const likes = m.likes || 120 + (seed % 9000);
    const reposts = Math.round(likes / (6 + (seed % 7)));
    const hue = (seed * 37) % 360;
    return `<div class="kb-mpost"><div class="kb-mpost-head"><span class="kb-mpost-ava" style="--h:${hue}" aria-hidden="true">${esc(String(name).replace(/[^\p{L}\d]/gu, '').charAt(0).toUpperCase() || 'М')}</span><span class="kb-mpost-names"><b>${esc(name)}</b><small>${esc(m.date ? 'запись к сцене' : 'только что')}</small></span><span class="kb-mpost-more" aria-hidden="true">⋯</span></div><div class="kb-mpost-body">${body}</div><div class="kb-mpost-foot" aria-hidden="true"><span>♥ ${shortNum(likes)}</span><span>💬 ${shortNum(Math.round(likes / 11))}</span><span>↪ ${shortNum(reposts)}</span></div></div>`;
}
function memeCard(m, info) {
    const rerolling = (info.rerolling || []).includes(m.at);
    const again = `<button type="button" class="kb-meme-draw kb-meme-again${rerolling ? ' kb-spin' : ''}" data-kb-meme-again="${esc(String(m.at))}"${rerolling ? ' disabled' : ''} title="Придумать другой мем — по другому моменту истории">${icon('rotate')}<span>${rerolling ? 'Придумываю…' : 'Другой мем'}</span></button>`;
    return `<li class="kb-meme kb-mf-${esc(m.format || 'macro')}">
        ${memePost(m, memeBody(m))}
        <div class="kb-meme-meta">${again}</div>
        <button type="button" class="kb-del kb-hist-x" data-kb-meme-del="${esc(String(m.at))}" title="Убрать этот мем" aria-label="Убрать мем">${icon('x')}</button>
      </li>`;
}
function renderMemes(info, L = {}) {
    const list = (info && info.list) || [];
    if (!list.length) {
        return `
    <section class="kb-block kb-b-memes">
      ${blockHead('memes', esc(L.memes || 'Мемы'))}
      <div class="kb-muted">Пока без мемов. Раз в ${info.every} ${plural(info.every, 'сообщение', 'сообщения', 'сообщений')} дневник подберёт смешной мем к тому, что творится в истории — или придумай его прямо сейчас по последней сцене.</div>
      <div class="kb-meme-meta kb-meme-first"><button type="button" class="kb-meme-draw${(info.rerolling || []).includes('new') ? ' kb-spin' : ''}" data-kb-meme-again="new"${(info.rerolling || []).includes('new') ? ' disabled' : ''} title="Придумать мем по последней сцене">${icon('sparkle')}<span>${(info.rerolling || []).includes('new') ? 'Придумываю…' : 'Сгенерировать мем'}</span></button></div>
    </section>`;
    }
    // мем всегда один — его можно только заменить другим
    const cur = list[list.length - 1];
    return `
    <section class="kb-block kb-b-memes">
      ${blockHead('memes', esc(L.memes || 'Мемы'))}
      <ul class="kb-memes kb-hist-list">${memeCard(cur, info)}</ul>
    </section>`;
}

function scoreBadge(score) {
    const tone = score > 0 ? 'good' : (score < 0 ? 'bad' : 'mid');
    return `<span class="kb-score kb-score-${tone}">${esc(signed(score))}</span>`;
}

// Маленький график: как менялось отношение от −3 до +3.
// Как менялось отношение: линия по шкале от −3 до +3, точки — отдельными значками (не сплющиваются),
// на конце — стрелка: теплеет, остывает или ровно. Вид линии и значков у каждой темы свой.
function attitudeChart(points, mark = '♥') {
    if (!points || points.length < 2) return '';
    const w = 240;
    const h = 56;
    const pad = 6;
    const step = (w - pad * 2) / (points.length - 1);
    const val = p => Math.max(-3, Math.min(3, safeNum(p && p.s, 0)));
    const y = s => pad + ((3 - s) / 6) * (h - pad * 2);
    const xs = points.map((p, i) => pad + i * step);
    const coords = points.map((p, i) => `${xs[i].toFixed(1)},${y(val(p)).toFixed(1)}`);
    const pct = (v, total) => ((v / total) * 100).toFixed(2);
    const last = val(points[points.length - 1]);
    const prev = val(points[points.length - 2]);
    const trend = last > prev ? 'up' : (last < prev ? 'down' : 'flat');
    const trendName = { up: 'теплеет', down: 'остывает', flat: 'без перемен' }[trend];
    const dots = points.slice(0, -1).map((p, i) => `<span class="kb-chart-dot" style="left:${pct(xs[i], w)}%;top:${pct(y(val(p)), h)}%"></span>`).join('');
    const end = `<span class="kb-chart-end kb-trend-${trend}" style="left:${pct(xs[xs.length - 1], w)}%;top:${pct(y(last), h)}%" title="${trendName}">${esc(mark)}</span>`;
    return `
      <div class="kb-chart-wrap" role="img" aria-label="${esc(`Как менялось отношение: ${points.map(p => signed(val(p))).join(', ')} — ${trendName}`)}">
        <svg class="kb-chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
          <line class="kb-chart-zero" x1="0" x2="${w}" y1="${y(0)}" y2="${y(0)}"/>
          <polyline points="${coords.join(' ')}"/>
        </svg>
        ${dots}${end}
      </div>`;
}

// Совместимость: первая (при знакомстве, не меняется) и как складывается сейчас — по чату, со шкалой.
function chemPlate(c) {
    if (!c.chem || !Object.hasOwn(CHEM_NAMES, c.chem.level)) return '';
    const known = c.impression && cleanKnown(c.impression.known);
    const nowScore = Math.max(-3, Math.min(3, Math.round(safeNum(c.chemNow ? c.chemNow.score : (CHEM_SCORE[c.chem.level] ?? 0), 0))));
    const nowLevel = chemLevelOf(nowScore);
    const cells = [-3, -2, -1, 0, 1, 2, 3].map(v => `<span class="kb-chem-cell${(nowScore > 0 && v > 0 && v <= nowScore) || (nowScore < 0 && v < 0 && v >= nowScore) || (v === 0) ? ' on' : ''}${v < 0 ? ' neg' : (v > 0 ? ' pos' : ' mid')}"></span>`).join('');
    return `<div class="kb-chem-wrap">
      <div class="kb-chem kb-chem-${esc(c.chem.level)}" title="Совместимость по чертам и типу личности">
        <span class="kb-chem-ico">${icon('chem_' + c.chem.level)}</span>
        <span class="kb-chem-body"><span class="kb-att-cap">${known ? `Давно знакомы: ${esc(known)}` : (c.impression && c.impression.via ? `${esc(c.impression.via)}` + ' · первая совместимость' : 'Первая совместимость')}</span><b class="kb-chem-name">${esc(CHEM_NAMES[c.chem.level])}</b>${c.chem.why ? `<span class="kb-chem-why">${ce(c.chem.why)}</span>` : ''}</span>
      </div>
      <div class="kb-chem kb-chem-now kb-chem-${nowLevel}" title="Как совместимость складывается сейчас, по событиям чата">
        <span class="kb-chem-ico">${icon('chem_' + nowLevel)}</span>
        <span class="kb-chem-body"><span class="kb-att-cap">Сейчас</span><b class="kb-chem-name">${esc(CHEM_NOW_NAMES[nowScore] || '')}</b>
          <span class="kb-chem-meter" aria-label="от отторжения до притяжения: ${nowScore > 0 ? '+' : ''}${nowScore}">${cells}</span>
          ${c.chemNow && c.chemNow.why ? `<span class="kb-chem-why">${ce(c.chemNow.why)}</span>` : ''}</span>
      </div>
    </div>`;
}

// Очки коротко, чтобы влезали в плашку: 1 200 → «1,2К», 15 300 → «15К», 2 500 000 → «2,5М».
export function shortPoints(n) {
    const v = Math.max(0, Math.round(Number(n) || 0));
    const one = x => (Math.floor(x * 10) / 10).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    if (v < 1000) return String(v);
    if (v < 10000) return one(v / 1000) + 'К';
    if (v < 1000000) return Math.floor(v / 1000) + 'К';
    return one(v / 1000000) + 'М';
}

// Брак и дети (как в модах «Симс»): устойчивые взгляды. Модель заполняет один раз и меняет только по событию;
// игрок может поправить сам — тогда взгляды закреплены и модель их не трогает.
function renderLife(c, L = {}, opts = {}) {
    const life = Object.assign({}, c.life || {});
    if (life.own === 'has') life.own = ''; // старый пункт «уже есть» убран
    const sel = (f, opts, cap) => {
        const cur = f === 'count' ? String(life.count || '') : (life[f] || '');
        const list = Object.entries(opts).map(([v, t]) => `<option value="${esc(v)}"${String(v) === cur ? ' selected' : ''}>${esc(t)}</option>`).join('');
        const locked = !!(c.lifeLock && c.lifeLock[f]) && !c.lifeSet;
        return `<label class="kb-life-row${locked ? ' kb-life-locked' : ''}"><span class="kb-life-cap">${esc(cap)}</span><select class="kb-life-sel${cur ? '' : ' kb-unk'}" data-kb-life="${f}"><option value=""${cur ? '' : ' selected'}>не ясно</option>${list}</select>${locked ? `<button type="button" class="kb-life-lock" data-kb-life-unlock="${f}" title="Ты поменяла это сама — модель этот пункт не трогает. Нажми, чтобы снова отдать его истории" aria-label="Снять замок">${icon('lock')}</button>` : ''}</label>`;
    };
    const counts = Object.fromEntries(COUNT_WORDS.slice(1).map((w, i) => [String(i + 1), w]));
    // не хочет своих детей — «когда» и «сколько» не к месту
    const ownOff = life.own === 'no';
    const log = (c.lifeLog || []).slice().reverse();
    const pinned = !!c.lifeSet;
    const pin = `<button type="button" class="kb-life-pin${pinned ? ' on' : ''}" data-kb-life-pin="1" aria-pressed="${pinned}" title="${pinned ? 'Весь блок закреплён: модель не меняет ни один пункт. Нажми, чтобы открепить' : 'Закрепить весь блок: модель не будет менять ни один пункт. Отдельный пункт закрепляется сам, когда меняешь его руками'}" aria-label="${pinned ? 'Открепить' : 'Закрепить'}">${icon('pin')}</button>`;
    const whyId = spoilerId('life_why', opts.key || c.name);
    const whyHtml = life.why ? spoilerWrap(whyId, `<div class="kb-life-why"${isSpoilerHidden(whyId) ? '' : ` title="${esc(life.why)}"`}>${ce(life.why)}</div>`, { cls: 'kb-sp-life' }) : '';
    return `
    <section class="kb-block kb-b-life">
      ${blockHead('life', esc(L.life || 'Брак и дети'), pin)}
      <div class="kb-life">
        <div class="kb-life-sec">${icon('ring')}<span>Брак</span></div>
        ${sel('marry', LIFE_FIELDS.marry.opts, 'Хочет ли в брак')}
        <div class="kb-life-sec">${icon('users')}<span>Дети</span></div>
        ${sel('kids', LIFE_FIELDS.kids.opts, 'Как относится')}
        ${sel('own', LIFE_FIELDS.own.opts, 'Свои дети')}
        ${ownOff ? '' : sel('when', LIFE_FIELDS.when.opts, 'Когда')}
        ${ownOff ? '' : sel('count', counts, 'Сколько')}
      </div>
      ${whyHtml}
      ${log.length ? `<details class="kb-more"><summary>Как менялись · ${log.length}</summary><ul class="kb-life-log">${log.map(e => `<li><b>${esc(e.from || 'не ясно')} → ${esc(e.to)}</b>${e.why ? ` — ${ce(e.why)}` : ''}</li>`).join('')}</ul></details>` : ''}
    </section>`;
}

const ATTR_SHOWN = 6; // столько тегов видно сразу, остальные — по стрелке

// Что привлекает и что отталкивает (как в «Симс»): теги от модели, их можно убрать и добавить свои из списка.
function renderAttraction(c, L, opts = {}) {
    const likes = c.likes || [];
    const dislikes = c.dislikes || [];
    const mode = opts.attrMode === 'dislikes' ? 'dislikes' : 'likes';
    const chip = (list, t, i) => `<span class="kb-attr-chip kb-attr-${list}"><span>${ce(t)}</span><button type="button" class="kb-attr-x" data-kb-attr="del:${list}:${i}" title="Убрать" aria-label="Убрать">${icon('x')}</button></span>`;
    const row = (list, cap, items) => `
        <div class="kb-attr-row kb-attr-row-${list}">
          <span class="kb-attr-cap">${icon(list === 'likes' ? 'heart' : 'x')}<span>${cap}</span><span class="kb-attr-count">${items.length || ''}</span></span>
          <div class="kb-attr-chips">${items.length ? items.map((t, i) => (i < ATTR_SHOWN || (opts.attrMore && opts.attrMore[list]) ? chip(list, t, i) : '')).join('') : '<span class="kb-muted">Пока ничего</span>'}${items.length > ATTR_SHOWN ? `<button type="button" class="kb-attr-more${opts.attrMore && opts.attrMore[list] ? ' on' : ''}" data-kb-attr="more:${list}" aria-expanded="${!!(opts.attrMore && opts.attrMore[list])}">${opts.attrMore && opts.attrMore[list] ? 'свернуть' : `ещё ${items.length - ATTR_SHOWN}`}${icon('chevron')}</button>` : ''}</div>
        </div>`;
    const have = new Set((mode === 'likes' ? likes : dislikes).map(x => x.toLowerCase()));
    const other = new Set((mode === 'likes' ? dislikes : likes).map(x => x.toLowerCase()));
    const cats = Object.entries(ATTRACT_CATALOG).map(([cat, tags]) => `
          <div class="kb-attr-cat"><div class="kb-attr-cat-name">${esc(cat)}</div><div class="kb-attr-opts">${tags.map(t => `<button type="button" class="kb-attr-opt${have.has(t) ? ' on' : ''}${other.has(t) ? ' other' : ''}" data-kb-attr="toggle:${mode}:${esc(t)}" aria-pressed="${have.has(t)}">${ce(t)}</button>`).join('')}</div></div>`).join('');
    const empty = !likes.length && !dislikes.length;
    return `
    <section class="kb-block kb-b-attraction">
      ${blockHead('attraction', esc(L.attraction || 'Что привлекает'))}
      ${chemPlate(c)}
      ${empty ? '<div class="kb-muted">Определится при следующем разборе, или выбери сама.</div>' : ''}
      <div class="kb-attr-cols">
      ${row('likes', 'Привлекает', likes)}
      ${row('dislikes', 'Отталкивает', dislikes)}
      </div>
      <details class="kb-attr-pick"${opts.attrOpen ? ' open' : ''}>
        <summary class="kb-btn kb-attr-add"><span class="kb-pm-plus">${icon('plus')}</span><span class="kb-pm-minus">${icon('minus')}</span><span>Выбрать из списка</span></summary>
        <div class="kb-attr-panel">
          <div class="kb-attr-modes">
            <button type="button" class="kb-qopt${mode === 'likes' ? ' on' : ''}" data-kb-attr="mode:likes" aria-pressed="${mode === 'likes'}">Привлекает</button>
            <button type="button" class="kb-qopt${mode === 'dislikes' ? ' on' : ''}" data-kb-attr="mode:dislikes" aria-pressed="${mode === 'dislikes'}">Отталкивает</button>
          </div>
          ${cats}
          <div class="kb-attr-own"><input type="text" class="kb-input kb-attr-input" maxlength="40" placeholder="Своё, например «шрам на брови»"><button type="button" class="kb-btn" data-kb-attr="own:${mode}">${icon('plus')}<span>Добавить</span></button></div>
        </div>
      </details>
    </section>`;
}

let LOVE = null; // данные Love Score для этого чата, если расширение стоит
function renderAttitude(c, L, opts = {}) {
    if (!c.impression && !opts.persona && (c.unmet || opts.npc)) {
        return `
    <section class="kb-block kb-b-impression kb-unmet">
      <span class="kb-tape kb-tape-blue"></span>
      ${blockHead('impression', esc(L.attitude))}
      <div class="kb-muted kb-unmet-note">${c.unmet ? 'Вы ещё не встречались лично — мыслей о тебе пока нет. Появятся после первой встречи в сцене.' : 'Мыслей о тебе пока нет — появятся, когда вы встретитесь в сцене.'}</div>
      ${relPlate(c)}
    </section>`;
    }
    // у твоего героя — те же шкалы и статус, что у персонажа: отношения одни на двоих
    const relOf = opts.persona ? opts.relOf : c;
    const plate = relOf ? relPlate(relOf) : '';
    if (!c.impression) {
        if (!opts.persona || !plate) return '';
        return `
    <section class="kb-block kb-b-impression">
      <span class="kb-tape kb-tape-blue"></span>
      ${blockHead('impression', esc(L.attitude))}
      ${plate}
    </section>`;
    }
    const im = c.impression;
    const love = !opts.persona && loveFor(LOVE, c.name);
    // если стоит соседнее расширение со счётом отношений — «сейчас» тихо сверяется с ним
    const nowScore = love ? loveToAttitude(love.score, love.max) : (im.nowScore ?? im.score);
    return `
    <section class="kb-block kb-b-impression">
      <span class="kb-tape kb-tape-blue"></span>
      ${blockHead('impression', esc(L.attitude))}
      ${opts.attrBlock ? '' : chemPlate(c)}
      <div class="kb-att-row">
        <div class="kb-att-cell">
          <div class="kb-att-cap">${cleanKnown(im.known) ? `Давно знакомы: ${esc(cleanKnown(im.known))}` : (im.via ? `Связаны через общего знакомого: ${esc(im.via)}` : ce(L.first))}</div>
          <div class="kb-imp-row">${scoreBadge(im.score)}<span class="kb-imp-label">${ce(im.label)}</span></div>
          ${im.why ? `<div class="kb-imp-why">${ce(im.why)}</div>` : ''}
        </div>
        ${im.now ? `
        <div class="kb-att-cell">
          <div class="kb-att-cap">${ce(L.now)}</div>
          <div class="kb-imp-row">${scoreBadge(nowScore)}<span class="kb-imp-now">${ce(im.now || '')}</span></div>
        </div>` : ''}
      </div>
      ${opts.persona ? (plate || attitudeChart(c.attitude, L.chartMark)) : plate}
    </section>`;
}

const REL_ICON = {
    married: 'ring', engaged: 'ring', dating: 'heart', soul: 'heart', love: 'heart', smitten: 'heart', crush: 'heart', fond: 'heart', spark: 'sparkle',
    best: 'handshake', close: 'handshake', good: 'handshake', friend: 'handshake', pal: 'smile', know: 'smile', strangers: 'user',
    cool: 'wx_cloud', dislike: 'wx_cloud', enemy: 'swords', nemesis: 'swords', rivals: 'swords', ex: 'heartbreak', exspouse: 'heartbreak', kin: 'users',
    awkward: 'wx_cloud', repel: 'wx_cloud', despise: 'swords',
};
const REL_GROUP = {
    married: 'ring', engaged: 'ring', dating: 'love', soul: 'love', love: 'love', smitten: 'love', crush: 'love', fond: 'love', spark: 'love',
    best: 'friends', close: 'friends', good: 'friends', friend: 'friends', pal: 'hello', know: 'hello', strangers: 'hello', kin: 'home',
    cool: 'storm', dislike: 'storm', enemy: 'storm', nemesis: 'storm', rivals: 'storm', ex: 'broken', exspouse: 'broken',
    awkward: 'storm', repel: 'storm', despise: 'storm',
};


// Центральный мотив под шкалами (viewBox 200×92): аккуратная виньетка — мотив по центру,
// симметричные завитки по бокам и пунктир снизу; всё внутри рамки, ничего не обрезается
const REL_FLANK = '<path class="t" d="M66 50C56 50 50 43 41 43C33 43 28 49 31 54C34 58 40 56 39 51"/><path class="t" d="M134 50C144 50 150 43 159 43C167 43 172 49 169 54C166 58 160 56 161 51"/><path class="t" d="M48 64C42 64 38 61 36 57M152 64C158 64 162 61 164 57"/><path class="t" stroke-dasharray=".1 6" stroke-width="2.4" d="M72 82H128"/>';
const SPARK = (x, y, r = 5) => `<path class="t" d="M${x} ${y - r}Q${x + r * .25} ${y - r * .25} ${x + r} ${y}Q${x + r * .25} ${y + r * .25} ${x} ${y + r}Q${x - r * .25} ${y + r * .25} ${x - r} ${y}Q${x - r * .25} ${y - r * .25} ${x} ${y - r}z"/>`;
const HEART = (x, y, k = 1) => `<path d="M${x} ${y + 15 * k}C${x - 9 * k} ${y + 8 * k} ${x - 15 * k} ${y + 2 * k} ${x - 15 * k} ${y - 5 * k}C${x - 15 * k} ${y - 13 * k} ${x - 3 * k} ${y - 15 * k} ${x} ${y - 6 * k}C${x + 3 * k} ${y - 15 * k} ${x + 15 * k} ${y - 13 * k} ${x + 15 * k} ${y - 5 * k}C${x + 15 * k} ${y + 2 * k} ${x + 9 * k} ${y + 8 * k} ${x} ${y + 15 * k}z"/>`;
const REL_ART = {
    love: REL_FLANK + HEART(100, 44, 1.45) + `<g class="t">${HEART(128, 22, .45)}</g>` + SPARK(74, 24, 4) + SPARK(132, 70, 3),
    ring: REL_FLANK + '<circle cx="90" cy="48" r="17"/><circle cx="112" cy="48" r="17"/><path class="t" d="M101 22l4-6 4 6-4 4z"/>' + SPARK(72, 24, 4) + SPARK(132, 22, 3),
    friends: REL_FLANK + '<circle cx="86" cy="46" r="15"/><path d="M80 43v.1M92 43v.1" stroke-width="3"/><path d="M79 51Q86 57 93 51"/><circle cx="116" cy="46" r="15"/><path d="M110 43v.1M122 43v.1" stroke-width="3"/><path d="M109 51Q116 57 123 51"/>' + SPARK(101, 20, 4),
    hello: REL_FLANK + '<path d="M80 52L124 30 110 66 102 56z"/><path d="M102 56L124 30"/><path class="t" stroke-dasharray="3 5" d="M78 54C72 56 70 62 74 66"/>' + SPARK(130, 66, 3.5) + SPARK(76, 26, 3),
    storm: REL_FLANK + '<path d="M80 54h40a9 9 0 0 0 1-18 13 13 0 0 0-24-6 10 10 0 0 0-18 7 9 9 0 0 0 1 17z"/><path class="t" d="M96 58l-5 9h7l-5 10M110 58l-4 7h6l-4 8"/>',
    broken: REL_FLANK + '<g transform="rotate(-4 100 46)">' + HEART(100, 44, 1.45) + '</g><path class="t" d="M101 30l-5 8 7 6-6 8 5 7"/>',
    home: REL_FLANK + '<path d="M78 48l22-19 22 19"/><path d="M83 44v28h34V44"/><path d="M95 72V60h10v12"/><path d="M111 34v-7h5v11"/>' + SPARK(130, 24, 3.5),
};

const REL_LEAD = '<path class="t" stroke-dasharray=".1 6" stroke-width="2.4" d="M60 28H104"/>';
const REL_DOODLE = {
    love: REL_LEAD + HEART(128, 24, .95) + SPARK(146, 8, 3),
    ring: REL_LEAD + '<circle cx="121" cy="26" r="10"/><circle cx="135" cy="26" r="10"/>' + SPARK(112, 8, 3),
    friends: REL_LEAD + '<circle cx="118" cy="25" r="9"/><path d="M114.5 23v.1M121.5 23v.1" stroke-width="2.6"/><path d="M114 28Q118 31.5 122 28"/><circle cx="139" cy="25" r="9"/><path d="M135.5 23v.1M142.5 23v.1" stroke-width="2.6"/><path d="M135 28Q139 31.5 143 28"/>',
    hello: REL_LEAD + '<path d="M112 28L146 12 136 40 128 32z"/><path d="M128 32L146 12"/>',
    storm: REL_LEAD + '<path d="M110 32h28a6.5 6.5 0 0 0 1-13 9 9 0 0 0-17-4 7 7 0 0 0-12 5 6.5 6.5 0 0 0 0 12z"/><path class="t" d="M124 34l-3 5h4l-3 6"/>',
    broken: REL_LEAD + '<g transform="rotate(-6 128 25)">' + HEART(128, 24, .95) + '</g><path class="t" d="M128 15l-3 5 4 4-3 5 2 4"/>',
    home: REL_LEAD + '<path d="M112 26l16-13 16 13"/><path d="M116 23v18h24V23"/><path d="M125 41v-8h6v8"/>',
};

// Кто они друг другу + две шкалы, как в «Симс 4»: дружба (зелёная) и романтика (розовая); в минусе — красные, около нуля — серые
let REL_THEME = '';
function relPlate(c) {
    const met = !!c.impression && !c.unmet;
    const rel = c.rel || seedRel(c);
    const st = relStatus(rel, met);
    const f = rel ? (rel.friend || 0) : 0;
    const r = rel ? (rel.romance || 0) : 0;
    const fl = friendLevel(f);
    const rl = romanceLevel(r);
    const tone = (v, lo) => (v <= -lo ? 'neg' : (v < lo ? 'mid' : 'pos'));
    const log = (c.relLog || []).slice(-1)[0];
    const bar = (cls, ic, cap, lvl, v, t, tip) => `
          <div class="kb-rel-bar ${cls} kb-rel-${t}" title="${esc(tip)}">
            <span class="kb-rel-cap">${icon(ic)}<span>${cap}</span><em>${esc(lvl)}</em></span>
            <span class="kb-rel-track"><span class="kb-rel-fill" style="left:${v < 0 ? 50 + v / 2 : 50}%;width:${Math.abs(v) / 2}%"></span><span class="kb-rel-ends"><i>−100</i><b>${v > 0 ? '+' + v : (v < 0 ? '−' + -v : '0')}</b><i>100</i></span></span>
          </div>`;
    const grp = REL_GROUP[st.key] || 'hello';
    // в «классических» темах — рисунки от руки; в остальных — свой набор под стиль темы
    const th = REL_THEMED[REL_THEME];
    const doodle = th ? `${th.link}<g transform="translate(104 2) scale(.9)">${th.m[grp]}</g>` : REL_DOODLE[grp];
    const art = th ? `${th.acc}<g transform="translate(64 10) scale(1.5)">${th.m[grp]}</g>` : REL_ART[grp];
    const hideRomance = st.key === 'kin' && isKinPlatonically({ rel });
    return `
      <div class="kb-rel kb-rel-${esc(st.key)}">
        <div class="kb-rel-head">
          <div class="kb-rel-badge" title="${esc(log && log.why ? `${log.from ? log.from + ' → ' : ''}${log.to}: ${log.why}` : 'Кто вы друг другу')}">
            <span class="kb-rel-ico">${icon(REL_ICON[st.key] || 'heart')}</span><b>${esc(st.label)}</b>
          </div>
          <svg class="kb-rel-doodle${th ? ' kb-rel-th' : ''}" viewBox="0 0 150 48" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${doodle}</svg>
        </div>
        <div class="kb-rel-bars">
          ${bar('kb-rel-fr', 'handshake', 'Дружба', fl[1], f, tone(f, 20), `Дружба: ${signed(f)} — ${fl[1]}. Как в «Симс»: ноль посередине, вправо — теплее, влево — хуже`)}
          ${hideRomance ? '' : bar('kb-rel-ro', 'heart', 'Романтика', rl[1], r, tone(r, 10), `Романтика: ${signed(r)} — ${rl[1]}. Ноль — романтики нет; вправо — симпатия и любовь, влево — неловкость и отвращение`)}
        </div>
        <div class="kb-rel-art${th ? ' kb-rel-th' : ''}" aria-hidden="true"><svg class="kb-rel-main" viewBox="0 0 200 92" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${art}</svg></div>
      </div>`;
}

// ===== «Симулятор жизни»: значки из пака иконок — у желаний, страхов, мечты и черт (по смыслу текста) =====
const SIMS_W = [
    [/брак|свадьб|жени|замуж|помолв|кольц|невест|жених/, 'ring'], [/поцел|губ/, 'lips'], [/обня|прижа|согре|тепл|утеш/, 'hug'],
    [/защит|оград|спас|охран|уберечь|прикры/, 'shield'], [/денег|деньг|богат|заработ|золот|монет|долг|казн/, 'money'],
    [/власт|трон|корон|импер|корол|правит|двор[ауео ]|престол/, 'crown'], [/тайн|секрет|выясн|узна|расслед|разгад|понять/, 'search'],
    [/книг|учи|изуч|прочит|знани|науч/, 'book'], [/работ|карьер|служб|договор|контракт|сделк|дел[оа]\b|поручен/, 'work'],
    [/ед[аыу]\b|поесть|ужин|обед|завтрак|приготов|накорм/, 'food'], [/выпи|вин[оа]|бокал|напит/, 'wine'], [/ча[йя]\b|кофе/, 'tea'],
    [/спать|выспа|отдох|отдых|покой|сон\b/, 'bed'], [/побед|выигр|лучш|соревн|турнир|превзойти/, 'trophy'],
    [/друз|дружб|друг/, 'friends'], [/подар/, 'gift'], [/драк|удар|бой|сраж|отомст|месть|наказ|проучи/, 'fight'],
    [/музык|песн|спе[тл]|сыгра/, 'music'], [/рисов|картин|творч/, 'paint'], [/путеш|уехать|сбеж|дорог|поход|увидеть мир/, 'trip'],
    [/дом\b|дома\b|домой|уют/, 'home'], [/ребён|ребен|дет[еи]|сын|доч/, 'baby'], [/смех|рассмеш|шут|весел|позабав/, 'joke'],
    [/довери|уваж|приня|признан/, 'trust'], [/танц/, 'dance'], [/письм|записк|напис/, 'letter'], [/ключ|отпер|открыть/, 'key'],
    [/цвет[ыо]|букет|роз[уаы]/, 'flower'], [/любв|любим|сердц|роман|свидан|влюб|нрав/, 'heart'], [/поговор|разговор|сказать|призна|объясн|расспрос|говор/, 'talk'],
];
const SIMS_W_ANY = ['star', 'cloud', 'shoot', 'bulb', 'rainbow', 'hearts', 'chest'];
const SIMS_F = [
    [/смерт|умер|умр|погиб|убьют|убит|гибел|казн/, 'death'], [/одиноч|один\b|одна\b|брош|покину|оставят|никому не нуж/, 'alone'],
    [/отверж|расстав|измен|разлюб|разбит|сердц|любов/, 'heart'], [/позор|стыд|унижен|насмеш|опозор|смешн/, 'shame'],
    [/суд\b|суда|закон|приговор|тюрьм|арест|казн/, 'law'], [/работ|карьер|должност|служб/, 'work'],
    [/отец|отц|мать|матер|семь|род[ауе ]/, 'family'], [/призрак|дух[аи ]|прошл|кошмар/, 'ghost'], [/огон|пожар|плам|сгор/, 'fire'],
    [/вод[аыу]|утон|мор[еяю]/, 'water'], [/холод|снег|зим|бур[яи]/, 'cold'], [/учеб|экзам|школ/, 'school'],
    [/осуд|мнени|осужд|взгляд|люд[ие]|толп|сплетн/, 'judge'], [/чудовищ|монстр|зверь|звер[яи]/, 'beast'], [/тьм|темнот|мрак|безум|сойти с ума|себя/, 'dark'],
    [/провал|не справ|неуда|утрат|потер|разруш|распад|рухн|слаб|сил[уы]/, 'fail'],
];
const SIMS_F_ANY = ['fail', 'judge', 'ghost', 'alone', 'dark'];
const SIMS_T = [
    [/добр|заботл|милосерд|отзывч|ласков/, 'kind'], [/романт|нежн|чувствен/, 'romantic'], [/страст|пылк/, 'passion'],
    [/умн|гени|интелл|аналит|рассудит|проницат|мудр/, 'smart'], [/амбиц|честолюб|целеустрем|властн/, 'ambition'],
    [/зл[оаы]|жесток|безжалост|бессердеч/, 'evil'], [/вспыльч|импульс|горяч|гнев|взрывн/, 'hot'], [/агресс|груб|вражд|резк/, 'mean'],
    [/весел|жизнерад|оптим|бодр|позитив|солнеч/, 'cheer'], [/шутн|игрив|озорн|дурач|насмешл/, 'goof'], [/творч|артист|креатив|мечтат|фантаз/, 'creative'],
    [/активн|спорт|энерг|подвиж/, 'active'], [/лен[иья]|безделн/, 'lazy'], [/общит|дружел|открыт|обаят|харизм|приветл|компан/, 'social'],
    [/одино|замкн|скрыт|нелюдим|интроверт|отстран|сдержан|молчал/, 'loner'], [/ревнив|завист/, 'jealous'],
    [/верн|предан|надёжн|надежн|ответств|долг/, 'loyal'], [/аккурат|педант|перфекц|порядоч|дисципл|пунктуал/, 'perfect'],
    [/горд|высокомер|сноб|надмен|аристокр|изыскан|тщесл/, 'snob'], [/уверен|смел|отваж|храбр|решител|прямолин|дерзк/, 'bold'],
    [/суров|строг|серьёзн|серьезн|мрачн|угрюм|холодн/, 'gloomy'], [/подозрит|осторож|недовер|параноид|бдител/, 'suspect'],
    [/хитр|коварн|манипул|лжив|интриг|расчётл|расчетл/, 'sly'], [/любопыт|любозн/, 'curious'], [/жадн|меркант|скуп/, 'greedy'],
    [/чистопл|опрят/, 'neat'], [/неряш/, 'slob'], [/книж|начитан|учён|учен/, 'bookworm'], [/музык/, 'music'], [/природ|лесн/, 'nature'],
    [/семейн|материн|отцовск/, 'family'], [/гурман|прожор/, 'foodie'], [/нервн|тревож|пуглив|робк|застенч|стеснит/, 'shy'],
    [/стойк|выносл|упрям|непоколеб|твёрд|тверд|сильн/, 'tough'], [/чест|справедл|прав[ды]/, 'honest'], [/благород|самоотвер|жертвен/, 'noble'],
    [/спокойн|невозмут|хладнокров|терпел|уравнов/, 'calm'], [/инфантил|ребяч|капризн/, 'childish'], [/тусов|гуляк|кутил/, 'party'],
    [/мил[аы]?[йя]?\b|очаров|кротк|послушн|покорн/, 'sweet'], [/громк|болтлив|шумн/, 'loud'], [/сонлив/, 'sleepy'], [/дик|звер|волч/, 'wolf'],
];
const SIMS_T_ANY = ['ambition', 'creative', 'kind', 'cheer', 'bold', 'smart', 'social', 'loyal', 'honest', 'sweet'];
const SIMS_D = [
    [/любов|семь|брак|свадьб|сердц/, 'heart'], [/мир[ауе ]?\b|импер|стран|народ|королевств|госуд|город/, 'world'],
    [/богат|деньг|состояни|золот/, 'gold'], [/знани|наук|истин|тайн|мудр/, 'mind'], [/сил[уаы]|мощ|воин|бой|сильн|побед/, 'power'],
    [/творч|искусств|музык|песн|картин/, 'art'], [/слав|извест|призна|сцен/, 'fame'], [/свобод|путеш|вырваться|сбежать/, 'free'],
    [/дом\b|дома|уют|покой/, 'home'], [/друз|люд[ие]|общин|команд/, 'people'], [/дет[еия]|ребён|ребен|сын|доч/, 'family'],
    [/спас|защит|помо|исцел|добр/, 'angel'], [/кухн|готов|повар/, 'chef'], [/природ|лес|сад/, 'nature'], [/маск|себя|человеком|собой/, 'mask'],
];
const SIMS_D_ANY = ['bulb', 'coin', 'book', 'gold'];
function simsHash(t) { let h = 0; for (const ch of String(t || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }
function simsPick(text, map, any) {
    const t = String(text || '').toLowerCase().replace(/ё/g, 'е');
    for (const [re, k] of map) if (re.test(t)) return k;
    return any[simsHash(t) % any.length];
}
function simsIco(prefix, text, cls = '') {
    if (REL_THEME !== 'sims') return '';
    const map = { w: [SIMS_W, SIMS_W_ANY], f: [SIMS_F, SIMS_F_ANY], t: [SIMS_T, SIMS_T_ANY], d: [SIMS_D, SIMS_D_ANY] }[prefix];
    const k = simsPick(text, map[0], map[1]);
    return `<span class="kb-si${cls ? ' ' + cls : ''}" style="--si:url('icons/sims/${prefix}-${k}.webp')" aria-hidden="true"></span>`;
}

function renderWants(c, L) {
    // закреплённые (и ещё не исполненные) желания — наверху списка
    const ordered = (c.wants || []).map((w, i) => ({ w, i }));
    const top = x => (x.w.pinned && x.w.status !== 'done' && x.w.status !== 'dropped' ? 0 : 1);
    ordered.sort((a, b) => top(a) - top(b) || a.i - b.i);
    const items = ordered.map(({ w, i }) => {
        const done = w.status === 'done';
        const dropped = w.status === 'dropped';
        const pin = !done && !dropped
            ? `<button type="button" class="kb-mini kb-want-pin${w.pinned ? ' on' : ''}" data-kb-want-pin="${i}" title="${w.pinned ? 'Закреплено: не изменится, пока не исполнится. Нажми, чтобы открепить' : 'Закрепить желание: оно останется, пока не исполнится'}" aria-pressed="${!!w.pinned}">${icon(w.pinned ? 'pin' : 'unpin')}</button>`
            : '';
        return `
      <li class="kb-want${done ? ' done' : ''}${dropped ? ' dropped' : ''}${w.pinned && !done ? ' pinned' : ''}">
        <span class="kb-box">${done ? ICON_CHECK : ''}</span>${simsIco('w', w.text, 'kb-si-want')}
        <span class="kb-want-text">${ce(w.text)}${done && !w.unclaimed ? ' <b class="kb-tag">Сбылось</b>' : ''}${dropped ? ' <b class="kb-tag">Уже неважно</b>' : ''}${done && w.unclaimed ? `<br><button type="button" class="kb-claim" data-kb-want-claim="${i}" title="Желание сбылось! Забрать награду — монеты придут в кошелёк, желание уйдёт из списка">${icon('gift')}<span>Забрать награду</span><b>+${Number(w.unclaimed)}${icon('coin')}</b></button>` : ''}</span>
        <span class="kb-row-tools">${pin}${editBtn('want:' + i, 'Править желание')}${done && w.unclaimed ? '' : delBtn('wants', i)}</span>
      </li>`;
    }).join('');
    return `
    <section class="kb-block kb-b-wants">
      ${blockHead('wants', esc(L.wants), wishTools('wants') + editBtn('want:new', 'Добавить желание'))}
      ${items ? `<ul class="kb-list">${items}</ul>` : '<div class="kb-muted">Ничего особенного</div>'}
      ${(() => {
        // несколько несобранных наград — одна кнопка на все сразу
        const open = (c.wants || []).filter(w => w.status === 'done' && w.unclaimed);
        if (open.length < 2) return '';
        const sum = open.reduce((n, w) => n + (Number(w.unclaimed) || 0), 0);
        return `<button type="button" class="kb-claim kb-claim-all" data-kb-want-claim-all title="Забрать награды за все сбывшиеся желания: монеты придут в кошелёк, желания уйдут из списка">${icon('gift')}<span>Забрать все награды · ${open.length}</span><b>+${sum.toLocaleString('ru-RU')}${icon('coin')}</b></button>`;
      })()}
    </section>`;
}

const wishTools = (kind) => (WISH_BUSY
    ? `<span class="kb-dream-tools"><button type="button" class="kb-mini kb-mini-stop" data-kb-stop="wishes" title="Остановить: желания и страхи останутся прежними" aria-label="Остановить">${icon('stop')}</button></span>`
    : `<span class="kb-dream-tools"><button type="button" class="kb-mini" data-kb-wishes="regen" title="Придумать желания и страхи заново (закреплённые желания останутся)">${icon('dice')}</button></span>`);
const FEAR_POWER = { 1: 'слабый', 2: 'сильный', 3: 'очень сильный' };

function renderFears(c, L) {
    const items = (c.fears || []).map((f, i) => {
        const fs = Math.max(1, Math.min(3, Math.round(safeNum(f.strength, 1))));
        const st = f.status === 'realized' || f.status === 'gone' ? f.status : 'active';
        return `
      <li class="kb-fear kb-fs-${fs}${st !== 'active' ? ' ' + st : ''}">
        <span class="kb-fear-mark" aria-hidden="true">${icon('ghost')}</span>${simsIco('f', f.text, 'kb-si-fear')}
        <span class="kb-fear-text">${ce(f.text)}${st === 'realized' ? ' <b class="kb-tag">Сбылся</b>' : ''}${st === 'gone' ? ' <b class="kb-tag">Прошёл</b>' : ''}${st !== 'active' ? `<br><button type="button" class="kb-claim kb-fear-cross" data-kb-fear-cross="${i}" title="${st === 'realized' ? 'Страх сбылся — вычеркнуть его из списка' : 'Страх прошёл — вычеркнуть его из списка'}">${icon('check')}<span>Вычеркнуть</span></button>` : ''}</span>
        <span class="kb-row-tools"><span class="kb-fear-power">${ce(f.level || FEAR_POWER[fs])}</span>${editBtn('fear:' + i, 'Править страх')}${delBtn('fears', i)}</span>
      </li>`;
    }).join('');
    return `
    <section class="kb-block kb-b-fears">
      ${blockHead('fears', esc(L.fears), wishTools('fears') + editBtn('fear:new', 'Добавить страх'))}
      ${items ? `<ul class="kb-list">${items}</ul>` : '<div class="kb-muted">Ничего не пугает</div>'}
    </section>`;
}

function dreamTools(c, busy) {
    const pinned = !!(c.dream && c.dream.pinned);
    return `<span class="kb-dream-tools">
      ${editBtn('dream', 'Править мечту')}
      <button type="button" class="kb-mini${pinned ? ' on' : ''}" data-kb-dream="pin" title="${pinned ? 'Мечта закреплена — не изменится. Нажми, чтобы отпустить' : 'Закрепить мечту: она не будет меняться'}" aria-pressed="${pinned}">${icon(pinned ? 'pin' : 'unpin')}</button>
      ${busy
        ? `<button type="button" class="kb-mini kb-mini-stop" data-kb-stop="dream" title="Остановить: мечта останется прежней" aria-label="Остановить">${icon('stop')}</button>`
        : `<button type="button" class="kb-mini" data-kb-dream="regen" title="${pinned ? 'Сначала открепи мечту' : 'Придумать мечту заново'}"${pinned ? ' disabled' : ''}>${icon('dice')}</button>`}
    </span>`;
}

// Мечта исполнена: большая кнопка «Выбрать новую мечту», потом — варианты на выбор
function dreamDoneBox(c, opts) {
    const busy = opts.dreamBusy === true || (!!opts.dreamBusy && opts.dreamBusy === opts.key);
    const list = c.dreamOptions || [];
    if (list.length) {
        return `<div class="kb-dream-done"><div class="kb-dream-done-cap">${icon('sparkle')}<span>Мечта исполнена. Какой будет новая?</span></div>
        <div class="kb-dream-opts">${list.map((o, i) => `<button type="button" class="kb-dream-opt" data-kb-dream-pick="${i}"${busy ? ' disabled' : ''}><b>${esc(o.title)}${o.plus ? `, <span class="kb-dream-plus">${esc(o.plus)}</span>` : ''}</b>${o.why ? `<small>${ce(o.why)}</small>` : ''}<span class="kb-dream-opt-steps">${o.steps.length} ${plural(o.steps.length, 'этап', 'этапа', 'этапов')}</span></button>`).join('')}</div>
        <button type="button" class="kb-mini-btn kb-btn kb-dream-more" data-kb-dream="choose"${busy ? ' disabled' : ''}>${icon('dice')}<span>${busy ? 'Придумываю…' : 'Другие варианты'}</span></button></div>`;
    }
    return `<div class="kb-dream-done"><div class="kb-dream-done-cap">${icon('sparkle')}<span>Мечта исполнена!</span></div>
      <button type="button" class="kb-btn kb-dream-new${busy ? ' kb-spin' : ''}" data-kb-dream="choose"${busy ? ' disabled' : ''}>${icon('star')}<span>${busy ? 'Придумываю варианты…' : 'Выбрать новую мечту'}</span></button></div>`;
}
function renderDream(c, L, opts = {}) {
    if (!c.dream) {
        return `<section class="kb-block kb-b-dream">${blockHead('dream', esc(L.dream), dreamTools(c, opts.dreamBusy === true || (!!opts.dreamBusy && opts.dreamBusy === opts.key)))}<div class="kb-muted">Ещё не ясна</div></section>`;
    }
    const steps = dedupeSteps(c.dream.steps); // старые дневники могли записать один этап дважды
    const done = steps.filter(s => s.done).length;
    const fulfilled = steps.length > 0 && done === steps.length;
    const dreamInner = `
      <div class="kb-dream-title">${simsIco('d', c.dream.title + ' ' + (c.dream.plus || ''), 'kb-si-dream')}${REL_THEME === 'sims' ? '<span class="kb-dream-tt">' : ''}${esc(c.dream.title)}${c.dream.plus ? `${/^[…,;:—–-]/.test(c.dream.plus.trim()) ? ' ' : ', '}<span class="kb-dream-plus">${esc(c.dream.plus.trim())}</span>` : ''}${REL_THEME === 'sims' ? '</span>' : ''}</div>
      ${fulfilled ? `<div class="kb-dream-stamp">${icon('check')}<span>Исполнена</span></div>` : ''}
      <ol class="kb-steps">${steps.map(s => `<li class="kb-step${s.done ? ' done' : ''}"><span class="kb-star">${s.done ? '★' : '☆'}</span><span>${ce(s.text)}</span></li>`).join('')}</ol>
      ${steps.length && done === steps.length ? dreamDoneBox(c, opts) : ''}`;
    return `
    <section class="kb-block kb-b-dream${c.dream.pinned ? ' pinned' : ''}${fulfilled ? ' kb-dream-fulfilled' : ''}">
      ${blockHead('dream', esc(L.dream), `<span class="kb-count">${done} из ${steps.length}</span>${dreamTools(c, opts.dreamBusy === true || (!!opts.dreamBusy && opts.dreamBusy === opts.key))}`)}
      ${spoilerWrap(spoilerId('dream', opts.key || c.name), dreamInner, { cls: 'kb-sp-dream' })}
    </section>`;
}

function traitChip(t, i) {
    const kind = ['base', 'new', 'up', 'down', 'gone'].includes(t.kind) ? t.kind : 'base';
    const gone = kind === 'gone';
    const acquired = kind === 'new' || !!t.kept || (gone && t.was === 'new');
    const mark = kind === 'up' ? '<span class="kb-trait-mark">Усилилась</span>' : (kind === 'down' ? '<span class="kb-trait-mark">Слабеет</span>' : (gone ? '<span class="kb-trait-mark">Ушла</span>' : ''));
    const tools = gone
        ? `${editBtn('trait:' + i, 'Править черту')}<button type="button" class="kb-trait-tool" data-kb-trait="back:${i}" title="Вернуть черту: событие её не сломало" aria-label="Вернуть черту">${icon('rotate')}</button>`
        : `${editBtn('trait:' + i, 'Править черту')}${kind === 'new' ? `<button type="button" class="kb-trait-tool" data-kb-trait="keep:${i}" title="Сделать постоянной: перенести в основные черты" aria-label="Сделать постоянной">${icon('tobase')}</button>` : ''}${delBtn('traits', i)}`;
    const leftN = Math.max(0, Math.round(safeNum(t.left, 0)));
    const left = gone && leftN ? `<span class="kb-trait-left">${leftN > 1 ? 'исчезнет через ' + leftN + ' ' + plural(leftN, 'ответ', 'ответа', 'ответов') : 'исчезнет после следующего ответа'}</span>` : '';
    // «Подробнее»: откуда черта у персонажа, а у приобретённой — какое событие её породило.
    const more = [];
    if (t.about) more.push(`<p>${esc(t.about)}</p>`);
    if (t.why) more.push(`<p class="kb-trait-origin"><b>${kind === 'up' ? 'Усилилась' : (kind === 'down' ? 'Слабеет' : (gone ? 'Ушла' : 'Появилась'))}:</b> ${ce(t.why)}</p>`);
    if (!more.length) more.push(`<p class="kb-muted">${acquired ? 'Подробности появятся после следующего разбора.' : 'Откуда эта черта, станет ясно после разбора «Всё сразу» или «Лорбук».'}</p>`);
    return `
      <span class="kb-trait kb-k-${kind}${acquired ? ' kb-acquired' : ''}">
        <span class="kb-trait-head">
        <details class="kb-trait-det">
          <summary class="kb-trait-name" title="Подробнее о черте">${simsIco('t', t.name, 'kb-si-trait')}<span class="kb-trait-label">${ce(t.name)}</span><span class="kb-trait-chev" aria-hidden="true">${icon('chevron')}</span>${mark}</summary>
          <span class="kb-trait-more">${more.join('')}</span>
        </details>
        <span class="kb-trait-tools">${tools}</span>
        </span>
        ${t.kept ? '<span class="kb-trait-kept">Приобретена</span>' : ''}
        ${left}
      </span>`;
}

// Тип личности (16 типов) и темперамент — отдельный блок «про персонажа»:
// общее описание типа и то, как он проявляется именно в этом персонаже.
// Общие описания — в роде персонажа: [он, она].
export const PTYPE_TEXT = {
    INTJ: ['Стратег с планом на всё: независим, рационален, видит систему там, где другие видят хаос.', 'Стратег с планом на всё: независима, рациональна, видит систему там, где другие видят хаос.'],
    INTP: ['Изобретательный мыслитель: любопытен, ищет логику во всём, легко уходит в свои мысли.', 'Изобретательный ум: любопытна, ищет логику во всём, легко уходит в свои мысли.'],
    ENTJ: ['Прирождённый лидер: решителен, требователен, умеет вести людей к цели.', 'Прирождённый лидер: решительна, требовательна, умеет вести людей к цели.'],
    ENTP: ['Остроумный спорщик: любит идеи и вызовы, ломает шаблоны, быстро соображает.', 'Остроумная спорщица: любит идеи и вызовы, ломает шаблоны, быстро соображает.'],
    INFJ: ['Тихий идеалист: глубоко чувствует людей, живёт по внутренним принципам, стремится помогать.', 'Тихая идеалистка: глубоко чувствует людей, живёт по внутренним принципам, стремится помогать.'],
    INFP: ['Мечтатель с большим сердцем: живёт ценностями, раним, ищет смысл и гармонию.', 'Мечтательница с большим сердцем: живёт ценностями, ранима, ищет смысл и гармонию.'],
    ENFJ: ['Вдохновляющий лидер: харизматичен, заботится о других и умеет их сплотить.', 'Вдохновляющий лидер: харизматична, заботится о других и умеет их сплотить.'],
    ENFP: ['Энтузиаст: открыт, общителен, загорается идеями и людьми.', 'Энтузиастка: открыта, общительна, загорается идеями и людьми.'],
    ISTJ: ['Надёжный и последовательный: ценит факты, порядок и данное слово.', 'Надёжная и последовательная: ценит факты, порядок и данное слово.'],
    ISFJ: ['Тёплый хранитель: внимателен к близким, предан, тихо заботится.', 'Тёплая хранительница: внимательна к близким, предана, тихо заботится.'],
    ESTJ: ['Организатор: любит порядок и правила, берёт ответственность на себя.', 'Организатор: любит порядок и правила, берёт ответственность на себя.'],
    ESFJ: ['Душа компании: заботлив, общителен, ему важно, чтобы всем было хорошо.', 'Душа компании: заботлива, общительна, ей важно, чтобы всем было хорошо.'],
    ISTP: ['Практик: хладнокровен, изобретателен, лучше всего понимает мир руками.', 'Практик: хладнокровна, изобретательна, лучше всего понимает мир руками.'],
    ISFP: ['Свободный художник: живёт моментом, чуток к красоте, не любит рамок.', 'Свободная творческая душа: живёт моментом, чутка к красоте, не любит рамок.'],
    ESTP: ['Человек действия: смел, азартен, хорошо чувствует обстановку здесь и сейчас.', 'Человек действия: смела, азартна, хорошо чувствует обстановку здесь и сейчас.'],
    ESFP: ['Звезда момента: спонтанен, энергичен, любит людей и внимание.', 'Звезда момента: спонтанна, энергична, любит людей и внимание.'],
};
export const PTYPE_TAIL = {
    A: [['уверенный', 'спокойно держит удар'], ['уверенная', 'спокойно держит удар']],
    T: [['беспокойный', 'требователен к себе, остро переживает'], ['беспокойная', 'требовательна к себе, остро переживает']],
};
export const TEMPER_TEXT = {
    choleric: ['Быстрый и горячий: решителен, вспыльчив, легко заводится и так же быстро остывает.', 'Быстрая и горячая: решительна, вспыльчива, легко заводится и так же быстро остывает.'],
    sanguine: ['Живой и лёгкий: общителен, оптимистичен, быстро переключается и не держит зла.', 'Живая и лёгкая: общительна, оптимистична, быстро переключается и не держит зла.'],
    phlegmatic: ['Спокойный и ровный: раскачивается не сразу, зато надёжен и почти никогда не теряет самообладания.', 'Спокойная и ровная: раскачивается не сразу, зато надёжна и почти никогда не теряет самообладания.'],
    melancholic: ['Чуткий и глубокий: остро переживает, раним, внимателен к мелочам и настроениям.', 'Чуткая и глубокая: остро переживает, ранима, внимательна к мелочам и настроениям.'],
};
const byGender = (pair, g) => (Array.isArray(pair) ? pair[g === 'f' ? 1 : 0] : pair || '');

function renderPersona(c, L, opts = {}) {
    const rawPtype = String(c.ptype || '');
    const code = rawPtype.slice(0, 4);
    const name = PTYPES[code];
    const grp = ptypeGroup(code);
    const tail = rawPtype.length > 5 ? rawPtype.slice(5) : '';
    const g = genderOf(c.g, c.name, c.who);
    const tailPair = tail && PTYPE_TAIL[tail] ? byGender(PTYPE_TAIL[tail], g) : null;
    const cards = [];
    {
        // тип личности (MBTI): выбирается в окне в стиле темы — как знак зодиака
        const ptypeBtn = opts.key ? `<button type="button" class="kb-born-edit kb-pc-edit" data-kb-ptype="${esc(opts.key)}" title="${name ? 'Поменять тип личности или вернуть автовыбор' : 'Выбрать тип личности вручную'}" aria-label="${name ? 'Изменить тип личности' : 'Выбрать тип личности'}">${icon('feather')}</button>` : '';
        const ptypeBusy = !!(opts.key && opts.noteBusy === `ptype:${opts.key}`);
        const ptypeSub = name ? `${esc(PTYPE_GROUPS[grp] || '')}${c.ptypeManual ? ' · вручную' : ''}` : 'MBTI · выбери или разбери';
        cards.push(`
        <div class="kb-persona-card kb-pc-editable kb-pt-${grp || 'none'}">
          <div class="kb-persona-top">
            <span class="kb-persona-code">${name ? `${esc(code)}${tail ? `<i>-${esc(tail)}</i>` : ''}` : '?'}</span>
            <span class="kb-persona-name">${esc(name || 'Тип не выбран')}<small>${ptypeSub}</small></span>
            ${ptypeBtn}
          </div>
          ${name ? `<p class="kb-persona-general">${esc(byGender(PTYPE_TEXT[code], g))}${tailPair ? ` ${esc(tailPair[0].charAt(0).toUpperCase() + tailPair[0].slice(1))}: ${esc(tailPair[1])}.` : ''}</p>` : ''}
          ${ptypeBusy ? '<p class="kb-persona-own kb-muted">Подбираю описание под персонажа…</p>' : (name && c.ptypeNote ? spoilerWrap(spoilerId('ptype_note', opts.key || c.name), `<p class="kb-persona-own">${ce(c.ptypeNote)}</p>`, { cls: 'kb-sp-note' }) : '')}
        </div>`);
    }
    {
        // темперамент: тоже выбирается в окне в стиле темы
        const tm = TEMPERS[c.temper] ? c.temper : '';
        const tmBtn = opts.key ? `<button type="button" class="kb-born-edit kb-pc-edit" data-kb-temper="${esc(opts.key)}" title="${tm ? 'Поменять темперамент или вернуть автовыбор' : 'Выбрать темперамент вручную'}" aria-label="${tm ? 'Изменить темперамент' : 'Выбрать темперамент'}">${icon('feather')}</button>` : '';
        const tmBusy = !!(opts.key && opts.noteBusy === `temper:${opts.key}`);
        cards.push(`
        <div class="kb-persona-card kb-pc-editable kb-tm-${tm || 'none'}">
          <div class="kb-persona-top">
            <span class="kb-persona-code">${icon('flame')}</span>
            <span class="kb-persona-name">${esc(tm ? cap1(TEMPERS[tm]) : 'Не выбран')}<small>Темперамент${tm && c.temperManual ? ' · вручную' : (!tm ? ' · выбери или разбери' : '')}</small></span>
            ${tmBtn}
          </div>
          ${tm ? `<p class="kb-persona-general">${esc(byGender(TEMPER_TEXT[tm], g))}</p>` : ''}
          ${tmBusy ? '<p class="kb-persona-own kb-muted">Подбираю описание под персонажа…</p>' : (tm && c.temperNote ? spoilerWrap(spoilerId('temper_note', opts.key || c.name), `<p class="kb-persona-own">${ce(c.temperNote)}</p>`, { cls: 'kb-sp-note' }) : '')}
        </div>`);
    }
    const z = ZODIAC[c.zodiac];
    // дату рождения можно вписать или поправить руками — она же попадает в календарь и на карточку
    const bornBtn = opts.key ? `<button type="button" class="kb-born-edit kb-pc-edit" data-kb-born="${esc(opts.key)}" title="${c.born ? 'Поправить дату рождения или знак зодиака' : 'Вписать дату рождения или выбрать знак зодиака'}" aria-label="${c.born ? 'Изменить' : 'Вписать'}">${icon('feather')}</button>` : '';
    {
        const born = c.born ? `${gw(g, 'Родился', 'Родилась', 'День рождения:')} ${esc(bornText(c.born, CAL_NOW))}` : 'Дата рождения не указана';
        cards.push(`
        <div class="kb-persona-card kb-pc-editable kb-zd-${z ? z.el : 'none'}">
          <div class="kb-persona-top">
            <span class="kb-persona-code kb-zodiac-glyph">${z ? `${z.glyph}\uFE0E` : icon('zodiac')}</span>
            <span class="kb-persona-name${pnLong(z ? z.name : 'Знак не ясен')}">${esc(z ? z.name : 'Знак не ясен')}<small>${born}</small></span>
            ${bornBtn}
          </div>
          ${z ? `<p class="kb-persona-general">${esc(z.text)}</p>` : ''}
        </div>`);
    }
    {
        // ориентация — из карточки, лорбука или описания персоны; если не названа, можно выбрать самой
        const ok = ORIENTS[c.orient] ? c.orient : '';
        const opts2 = ['<option value="">не указана</option>'].concat(Object.keys(ORIENTS).map(k => `<option value="${k}"${k === ok ? ' selected' : ''}>${esc(orientName(k, g))}</option>`)).join('');
        const pick = opts.key ? `<label class="kb-orient-pick kb-pc-edit" title="Выбрать ориентацию вручную — модель её больше не поменяет">${icon('feather')}<select data-kb-orient="${esc(opts.key)}" aria-label="Ориентация">${opts2}</select></label>` : '';
        const src = ok ? (c.orientManual ? 'выбрано вручную' : 'из карточки и лорбука') : 'в карточке не указана';
        cards.push(`
        <div class="kb-persona-card kb-pc-editable kb-or-${ok || 'none'}">
          <div class="kb-persona-top">
            <span class="kb-persona-code kb-orient-glyph">${icon('heart')}</span>
            <span class="kb-persona-name${pnLong(ok ? orientName(ok, g) : 'Ориентация не ясна')}">${esc(ok ? cap1(orientName(ok, g)) : 'Ориентация не ясна')}<small>Ориентация · ${src}</small></span>
            ${pick}
          </div>
          ${ok ? `<p class="kb-persona-general">${esc(ORIENTS[ok].text)}</p>` : ''}
        </div>`);
    }
    return `
    <section class="kb-block kb-b-persona">
      ${blockHead('persona', esc(L.persona || 'Тип личности'))}
      ${cards.length ? `<div class="kb-persona-grid">${cards.join('')}</div>` : '<div class="kb-muted">Определится при следующем разборе: «Всё сразу» или «Лорбук»</div>'}
    </section>`;
}

function renderTraits(c, L) {
    const list = (c.traits || []).map((t, i) => ({ t, i }));
    const isNew = t => t.kind === 'new' || (t.kind === 'gone' && t.was === 'new');
    const base = list.filter(x => !isNew(x.t));
    const gained = list.filter(x => isNew(x.t));
    if (!list.length) {
        return `<section class="kb-block kb-b-traits">${blockHead('traits', esc(L.traits), editBtn('trait:new', 'Добавить черту'))}<span class="kb-muted">Пока не разобрались</span></section>`;
    }
    return `
    <section class="kb-block kb-b-traits">
      ${blockHead('traits', esc(L.traits), editBtn('trait:new', 'Добавить черту'))}
      <div class="kb-trait-groups">
        <div class="kb-group">
          ${groupHead(L.traitsBase)}
          <div class="kb-traits">${base.map(x => traitChip(x.t, x.i)).join('') || '<span class="kb-muted">—</span>'}</div>
        </div>
        <div class="kb-group">
          ${groupHead(L.traitsGained, 'после важных событий')}
          <div class="kb-traits">${gained.map(x => traitChip(x.t, x.i)).join('') || '<span class="kb-muted kb-group-empty">Пока ничего</span>'}</div>
        </div>
      </div>
    </section>`;
}

function renderChronicle(c, L) {
    const items = (c.log || []).map(e => `
      <li class="kb-log kb-ev-${safeCls(e.type, 'note')}">
        <span class="kb-log-icon">${icon(EVENT_ICONS[e.type] || 'star')}</span>
        <span class="kb-log-body"><b>${esc(eventTitle(e))}</b> ${ce(e.text)}</span>
        ${e.m !== null && e.m !== undefined ? `<span class="kb-log-at">#${esc(e.m)}</span>` : ''}
      </li>`).join('');
    return `
    <section class="kb-block kb-b-chronicle">
      ${blockHead('chronicle', esc(L.chronicle))}
      ${items ? `<ul class="kb-list kb-logs">${items}</ul>` : `<div class="kb-muted">${esc(L.chronicleEmpty)}</div>`}
    </section>`;
}

// Купленное и ещё действующее — приклеенными листочками с кнопкой «отменить» (монеты вернутся).
export function buffNotes(c, key) {
    const list = (c && c.buffs) || [];
    if (!list.length) return '';
    return `<div class="kb-notes" role="list">${list.map((b, i) => {
        const leftN = Math.max(0, Math.round(safeNum(b.left, 0)));
        const costN = Math.max(0, Math.round(safeNum(b.cost, 0)));
        return `
      <div class="kb-note kb-note-${b.kind === 'event' || b.kind === 'gift' ? b.kind : 'buff'}" role="listitem" style="--kb-tilt:${(i % 2 ? 1 : -1) * (1 + (i % 3) * 0.6)}deg">
        <span class="kb-note-pin" aria-hidden="true"></span>
        <span class="kb-note-ico">${icon(b.icon || (b.kind === 'event' ? 'sparkle' : 'potion'))}</span>
        <span class="kb-note-body"><b>${ce(b.title)}</b><small>${b.kind === 'event' ? 'случится в следующем ответе' : b.kind === 'gift' ? 'подарит в ближайшей сцене' : `действует ещё ${leftN} ${plural(leftN, 'ответ', 'ответа', 'ответов')}`}</small></span>
        <button type="button" class="kb-note-x" data-kb-unbuy="${esc(key)}:${esc(b.id)}" title="Отменить — монеты вернутся${costN ? ` (${costN})` : ''}" aria-label="Отменить">${icon('x')}</button>
      </div>`;
    }).join('')}</div>`;
}


// Категории наград: у каждой свой цвет и понятная подпись.
const REWARD_GROUPS = [
    { kind: 'buff', icon: 'potion', name: 'На время', hint: 'эффект на несколько ответов: настроение, сила, удача' },
    { kind: 'event', icon: 'sparkle', name: 'Событие', hint: 'случится в сюжете в следующем ответе' },
    { kind: 'gift', icon: 'gift', name: 'Подарок', hint: '' },
    { kind: 'collect', icon: 'gem', name: 'В коллекцию', hint: 'памятная вещь, остаётся навсегда' },
];

export function renderShop(c, theme, key, { shopBusy = false, purse = null, personaName = '', personaOwned = [], buyOne = true } = {}) {
    const persona = null, forPersona = false;
    const userOwned = new Set(personaOwned.map(t => String(t || '').toLowerCase()));
    const own = !!c.persona; // лавка персоны игрока — только памятные вещи для неё
    const L = themeLabels(theme, genderOf(c.g, c.name, c.who));
    const pts = purse ?? (c.points || 0);
    const row = r => {
        const rCost = Math.max(0, Math.round(safeNum(r.cost, 0)));
        const rTurns = Math.max(0, Math.round(safeNum(r.turns, 0)));
        const rKind = safeCls(r.kind, 'buff');
        return `
      <li class="kb-reward kb-rk-${rKind}${pts < rCost || buyBlock(c, r.kind, buyOne) ? ' locked' : ''}${r.pinned ? ' pinned' : ''}">
        <span class="kb-rw-ico kb-rw-big">${icon(r.icon || 'gift')}</span>
        <span class="kb-rw-body"><b class="kb-rw-title">${ce(r.title)}</b>${r.forUser ? `<span class="kb-rw-for">для ${esc(personaName || 'тебя')}</span>` : ''}<span class="kb-rw-desc">${ce(r.desc || r.effect || '')}</span>${r.kind === 'buff' ? `<span class="kb-rw-kind">действует ${rTurns} ${plural(rTurns, 'ответ', 'ответа', 'ответов')}</span>` : ''}</span>
        <button type="button" class="kb-mini kb-shop-pin${r.pinned ? ' on' : ''}" data-kb-shop-pin="${esc(r.id)}" title="${r.pinned ? 'Закреплено: останется в лавке при «Подобрать заново» и после разборов — можно купить позже. Нажми, чтобы открепить' : 'Закрепить: награда не пропадёт при «Подобрать заново», можно купить позже'}" aria-pressed="${!!r.pinned}">${icon(r.pinned ? 'pin' : 'unpin')}</button>
        <button type="button" class="kb-buy" data-kb-buy="${esc(r.id)}"${pts < rCost || buyBlock(c, r.kind, buyOne) ? ' disabled' : ''} title="${esc(buyBlock(c, r.kind, buyOne) || (pts < rCost ? 'Не хватает очков' : 'Купить'))}">${icon(currencyIcon(theme))}<span>${rCost}</span></button>
      </li>`;
    };
    // купленное уходит с полки: действующее висит листочком, памятная вещь — уже на витрине
    const active = new Set((c.buffs || []).map(b => b.id));
    // памятная вещь уходит с полки, когда она уже есть у того, кому её сейчас покупают
    const owned = new Set(((forPersona ? persona.collection : c.collection) || []).map(x => String(x.title || '').toLowerCase()));
    const shop = (c.shop || []).filter(r => !active.has(r.id) && !(r.kind === 'collect' && (r.forUser ? userOwned : owned).has(String(r.title || '').toLowerCase())));
    const groups = REWARD_GROUPS.map(g => {
        if (own && g.kind !== 'collect') return '';
        const list = shop.filter(r => r.kind === g.kind);
        if (!list.length) return '';
        const gift = g.kind === 'collect' && persona
            ? `<div class="kb-gift-to" role="group" aria-label="Кому купить"><span class="kb-muted">Кому:</span><button type="button" class="kb-gift-opt${forPersona ? '' : ' on'}" data-kb-giftto="owner" aria-pressed="${!forPersona}">${esc(c.name)}</button><button type="button" class="kb-gift-opt${forPersona ? ' on' : ''}" data-kb-giftto="persona" aria-pressed="${forPersona}">${esc(persona.name)}</button></div>`
            : '';
        return `
    <div class="kb-rw-group kb-rg-${g.kind}${buyBlock(c, g.kind, buyOne) ? ' kb-rg-wait' : ''}">
      <div class="kb-rw-cat"><span class="kb-rw-cat-name">${icon(g.icon)}${g.kind === 'gift' ? `Подарок ${esc(personaName ? `для ${personaName}` : 'тебе')}` : g.name}</span><span class="kb-rw-cat-hint">${g.kind === 'gift' ? `${esc(c.name)} ${gw(genderOf(c.g, c.name, c.who), "сам", "сама", "сам")} подарит это в ближайшей сцене — как умеет и как сейчас относится` : (own && g.kind === 'collect' ? `вещи для ${esc(c.name)}, лягут в ${gw(genderOf(c.g, c.name, c.who), 'его', 'её', 'его')} коллекцию` : g.hint)}</span></div>${gift}
      <ul class="kb-list kb-rewards">${list.map(row).join('')}</ul>
    </div>`;
    }).join('');
    // лавку ещё ни разу не подбирали — кнопка «наполнить» на языке темы; уже подбирали — «Подобрать заново»
    const shopMade = (c.shop || []).length > 0;
    const firstLabel = SHOP_FIRST[theme] || 'Подобрать награды';
    return `
<button type="button" class="kb-back" data-kb-view="${own ? 'me' : 'main'}:${esc(key)}">${icon('back')}<span>к дневнику</span></button>
<section class="kb-block kb-b-shop">
  ${blockHead('rewards', esc(L.shop), `<span class="kb-points" title="${Number(pts || 0).toLocaleString('ru-RU')}"><span class="kb-cheat-coin" data-kb-cheat="1">${icon(currencyIcon(theme))}</span><b>${shortPoints(pts)}</b></span>`)}
  <div class="kb-muted">${own ? `Памятные вещи для ${esc(c.name)}: покупаются за общие монеты чата и встают на витрину.` : `Очки: желание +10, этап мечты +25, мечта целиком +100. Награды подобраны под персонажа: ${esc(c.name)}.`}</div>
  <div class="kb-shop-top"><button type="button" class="kb-btn${shopBusy ? ' busy' : ''}" data-kb-shop="regen"${shopBusy ? ' disabled' : ''}>${icon(shopBusy ? 'rotate' : 'dice')}<span>${shopMade ? 'Подобрать заново' : esc(firstLabel)}</span></button></div>
  ${buffNotes(c, key)}
  ${groups || (shopMade ? '<div class="kb-empty">Всё уже куплено. Нажми «Подобрать заново» — появятся новые награды.</div>' : `<div class="kb-empty">Наград пока нет — нажми «${esc(firstLabel)}».</div>`)}
</section>`;
}

const SHOP_FIRST = {
    icq: 'Загрузить смайлы и подарки', vk: 'Найти подарки', sims: 'Заполнить магазин', bimbo: 'Хочу шопинг ♡',
    medieval: 'Наполнить лавку', china: 'Наполнить лавку', herbal: 'Собрать травы', arcana: 'Разложить талисманы',
    nav: 'Наполнить лавку', seance: 'Собрать подношения', cyber: 'Загрузить бонусы', dossier: 'Запросить снабжение',
    logbook: 'Пополнить склад', noir: 'Открыть салон', grid: 'Подобрать награды', diary: 'Подобрать награды', dark: 'Подобрать награды',
};

// Витрина — как лавка: список памятных вещей и достижений, значки в скетчевых кружках, звёздочки за достоинство.
const TIER_STARS = { bronze: 1, silver: 2, gold: 3 };
// значок достижения: обычный рисунок или лицо-эмоция (для смешных и милых)
export function achIcon(name) {
    const sims = simsPict(name || 'trophy');
    if (sims) return sims;
    return ACH_FACES.includes(name) ? faceIcon(name, 'kb-ach-face') : pictIcon(name || 'trophy');
}
// «Симулятор жизни»: значки достижений и вещей — из пака иконок игры
const SIMS_PICT = new Set(['trophy', 'star', 'crown', 'heart', 'lips', 'flower', 'gift', 'ribbon', 'cake', 'cup', 'potion', 'shield', 'flame', 'key', 'lock', 'ghost', 'eye', 'letter', 'scroll', 'book', 'feather', 'note', 'dice', 'coin', 'gem', 'sun', 'moon', 'clock', 'chat', 'users', 'sparkle', 'alert', 'trash']);
function simsPict(name) {
    if (REL_THEME !== 'sims') return '';
    const file = SIMS_PICT.has(name) ? `a-${name}` : (ACH_FACES.includes(name) ? `e-${name}` : '');
    return file ? `<span class="kb-si-pict" style="--si:url('icons/sims/${file}.webp')" aria-hidden="true"></span>` : '';
}
// Витрина: два сворачиваемых раздела — достижения (внутри по золоту, серебру, бронзе) и памятные вещи.
// Что открыто, а что свёрнуто — запоминается. Памятные вещи могут быть нарисованы моделью (настройка «Рисовать…»).
const CASE_FOLD_DEFAULT = { ach: true, items: true, gifts: true, gold: true, silver: false, bronze: false };
// «Нарисовать» — перо и подпись словом, чтобы было понятно без подсказки
function drawBtn(x, art, artBusy) {
    if (!art) return '';
    const id = `${x.key}:${x.pending ? 'b' + x.bi : x.i}`;
    const busyHere = artBusy === id;
    const label = busyHere ? 'рисую…' : (x.art ? 'перерисовать' : 'нарисовать');
    return `<button type="button" class="kb-case-draw${busyHere ? ' kb-spin' : ''}" data-kb-art="${esc(id)}"${artBusy ? ' disabled' : ''} title="${x.art ? 'Перерисовать картинку' : 'Нарисовать картинку по смыслу вещи и истории'}">${icon('feather')}<span>${label}</span></button>`;
}
function renderShowcase({ state, theme, got = [], sel = '', fold = {}, art = true, artBusy = '', view = 'list' }) {
    const all = collectionOf(state);
    // подарки персонажа (и те, что ещё ждут вручения) — отдельной розовой полкой
    const pending = [];
    for (const [k, c] of Object.entries((state && state.characters) || {})) ((c && c.buffs) || []).forEach((b, bi) => { if (b && b.kind === 'gift') pending.push({ title: b.title, icon: b.icon, desc: b.desc || '', owner: c.name, key: k, pending: true, bi, art: b.art || '' }); });
    const gifts = all.filter(x => x.gift).concat(pending);
    const items = all.filter(x => !x.gift);
    const grid = view === 'grid' || view === 'cards'; // «Карточками» больше нет — показываем сеткой
    const cards = false;
    const isOpen = k => (fold && fold[k] !== undefined ? !!fold[k] : CASE_FOLD_DEFAULT[k]);
    const list = (Array.isArray(got) ? got : []).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
    const stars = (t, word = true) => {
        const tier = t === 'gold' || t === 'silver' || t === 'bronze' ? t : 'bronze';
        return `<span class="kb-case-stars kb-tier-${tier}" title="${esc(TIER_NAMES_RU[tier] || '')}">${Array.from({ length: TIER_STARS[tier] || 1 }, () => icon('star')).join('')}${word ? `<em>${esc(TIER_NAMES_RU[tier] || '')}</em>` : ''}</span>`;
    };
    const kindTag = a => (a.kind && Object.hasOwn(ACH_KINDS, a.kind) ? `<span class="kb-ach-kind kb-ach-${esc(a.kind)}">${esc(ACH_KINDS[a.kind])}</span>` : '');
    const safeArt = x => (art && x && x.art ? cleanArt(x.art, x.key || 'art') : '');
    const pic = x => {
        const svg = safeArt(x);
        return svg ? `<span class="kb-case-art" aria-hidden="true">${svg}</span>` : `<span class="kb-case-ico">${simsPict(x.icon || 'gift') || pictIcon(x.icon || 'gift')}</span>`;
    };
    const achDel = a => `<button type="button" class="kb-mini kb-case-x" data-kb-achdel="${esc(a.id)}" title="Убрать с витрины" aria-label="Убрать с витрины">${icon('x')}</button>`;
    const achMeta = a => `${a.scene ? `<span>${esc(a.scene)}</span>` : ''}${a.mes !== undefined ? `<span>сообщение #${esc(a.mes)}</span>` : ''}`;
    const owner = x => (x.pending ? `${esc(x.owner)} подарит в ближайшей сцене` : (x.gift ? `подарок · ${esc(x.desc && /^Подарок от ([^:]+)/.test(x.desc) ? x.desc.match(/^Подарок от ([^:]+)/)[1] : x.owner)}` : `в коллекции: ${esc(x.owner)}`));
    const itemDesc = x => (x.gift && x.desc ? x.desc.replace(/^Подарок от [^:]+:?\s*/, '') : x.desc);
    // столбиком: тег — сразу у названия
    const achRow = a => {
        const tier = a.tier === 'gold' || a.tier === 'silver' || a.tier === 'bronze' ? a.tier : 'bronze';
        return `
      <li class="kb-reward kb-case-row kb-case-ach kb-tier-${tier}${sel === `a:${a.id}` ? ' on' : ''}">
        <span class="kb-case-ico">${achIcon(a.icon)}</span>
        <span class="kb-rw-body"><span class="kb-case-titleline"><b class="kb-rw-title">${ce(a.title)}</b>${kindTag(a)}</span>${a.desc ? `<span class="kb-rw-desc">${ce(a.desc)}</span>` : ''}<span class="kb-rw-kind">${stars(tier)}${achMeta(a)}</span></span>
        ${achDel(a)}
      </li>`;
    };
    const itemRow = (x, cls) => `
      <li class="kb-reward ${cls} kb-case-row${safeArt(x) ? ' kb-has-art' : ''}${x.pending ? ' kb-case-pending' : ''}">
        ${pic(x)}
        <span class="kb-rw-body"><b class="kb-rw-title">${ce(x.title)}</b>${itemDesc(x) ? `<span class="kb-rw-desc">${ce(itemDesc(x))}</span>` : ''}<span class="kb-rw-kind">${owner(x)}</span>${drawBtn(x, art, artBusy)}</span>
      </li>`;
    // сеткой: значок, название и ранг; нажала — плитка раскрывается во всю строку
    const achTile = a => {
        const tier = a.tier === 'gold' || a.tier === 'silver' || a.tier === 'bronze' ? a.tier : 'bronze';
        return `
      <li class="kb-case-cell kb-case-ach kb-tier-${tier}"><details class="kb-case-tile" data-kb-tile="a:${esc(a.id)}"${sel === `a:${a.id}` ? ' open' : ''}>
        <summary class="kb-case-tile-sum"><span class="kb-case-ico">${achIcon(a.icon)}</span><span class="kb-case-tile-name">${ce(a.title)}</span>${stars(tier, false)}</summary>
        <div class="kb-case-tile-more"><div class="kb-case-tile-tags">${stars(tier)}${kindTag(a)}</div>${a.desc ? `<p class="kb-case-tile-desc">${ce(a.desc)}</p>` : ''}<div class="kb-case-tile-meta">${achMeta(a)}${achDel(a)}</div></div>
      </details></li>`;
    };
    const itemTile = (x, cls) => `
      <li class="kb-case-cell ${cls}${x.pending ? ' kb-case-pending' : ''}"><details class="kb-case-tile" data-kb-tile="i:${esc(x.key)}:${x.i ?? 'p'}:${esc(x.title)}"${sel === `i:${x.key}:${x.i ?? 'p'}:${x.title}` ? ' open' : ''}>
        <summary class="kb-case-tile-sum">${pic(x)}<span class="kb-case-tile-name">${ce(x.title)}</span></summary>
        <div class="kb-case-tile-more">${itemDesc(x) ? `<p class="kb-case-tile-desc">${ce(itemDesc(x))}</p>` : ''}<div class="kb-case-tile-meta"><span>${owner(x)}</span></div>${drawBtn(x, art, artBusy)}</div>
      </details></li>`;
    // карточками по две в ряд: крупная картинка сверху, под ней всё о вещи
    const achCard = a => {
        const tier = a.tier === 'gold' || a.tier === 'silver' || a.tier === 'bronze' ? a.tier : 'bronze';
        return `
      <li class="kb-case-card kb-case-ach kb-tier-${tier}">
        <span class="kb-case-card-pic">${achIcon(a.icon)}</span>
        <span class="kb-case-card-body"><b class="kb-rw-title">${ce(a.title)}</b>${stars(tier)}${kindTag(a)}${a.desc ? `<span class="kb-rw-desc">${ce(a.desc)}</span>` : ''}<span class="kb-case-card-meta">${achMeta(a)}</span></span>
        ${achDel(a)}
      </li>`;
    };
    const itemCard = (x, cls) => {
        const svg = safeArt(x);
        return `
      <li class="kb-case-card ${cls}${svg ? ' kb-has-art' : ''}${x.pending ? ' kb-case-pending' : ''}">
        <span class="kb-case-card-pic">${svg ? `<span class="kb-case-art" aria-hidden="true">${svg}</span>` : (simsPict(x.icon || 'gift') || pictIcon(x.icon || 'gift'))}</span>
        <span class="kb-case-card-body"><b class="kb-rw-title">${ce(x.title)}</b>${itemDesc(x) ? `<span class="kb-rw-desc">${ce(itemDesc(x))}</span>` : ''}<span class="kb-rw-kind">${owner(x)}</span>${drawBtn(x, art, artBusy)}</span>
      </li>`;
    };
    const ul = (rows, f, cls = '') => `<ul class="kb-list kb-rewards${grid ? ' kb-case-grid' : ''}" lang="ru">${rows.map(x => f(x, cls)).join('')}</ul>`;
    const tiers = ['gold', 'silver', 'bronze'].map(tier => {
        const rows = list.filter(a => (a.tier || 'bronze') === tier);
        if (!rows.length) return '';
        return `
    <details class="kb-case-tier kb-tier-${tier}" data-kb-case="${tier}"${isOpen(tier) ? ' open' : ''}>
      <summary class="kb-case-tier-head">${stars(tier)}<span class="kb-case-n">${rows.length}</span><span class="kb-case-pm" aria-hidden="true">${icon('plus')}${icon('minus')}</span></summary>
      ${ul(rows, grid ? achTile : achRow)}
    </details>`;
    }).join('');
    const sec = (k, cls, ico, name, hint, body) => `
  <details class="kb-rw-group kb-case-sec ${cls}" data-kb-case="${k}"${isOpen(k) ? ' open' : ''}>
    <summary class="kb-rw-cat"><span class="kb-rw-cat-name">${icon(ico)}${name}</span><span class="kb-rw-cat-hint">${hint}</span><span class="kb-case-pm" aria-hidden="true">${icon('plus')}${icon('minus')}</span></summary>
    ${body}
  </details>`;
    // «Нарисовать все сразу» — у своей полки: памятные вещи и подарки рисуются отдельно
    const drawAll = (which, rows) => (art && rows.length ? `<div class="kb-case-sectools"><button type="button" class="kb-case-vbtn kb-case-drawall" data-kb-art-all="${which}"${artBusy || !rows.some(x => !x.art) ? ' disabled' : ''} title="${rows.some(x => !x.art) ? `Нарисовать ${which === 'gifts' ? 'подарки' : 'памятные вещи'} без картинки: ${rows.filter(x => !x.art).length}. Уже нарисованные не трогаются — перерисовать можно кнопкой у самой вещи` : 'Всё уже нарисовано. Перерисовать можно кнопкой у самой вещи'}">${icon('feather')}<span>${artBusy ? 'рисую…' : 'Нарисовать все сразу'}</span></button></div>` : '');
    const doodles = '<div class="kb-cal-doodles kb-case-doodles" aria-hidden="true"><i class="kb-dd kb-dd-a"></i><i class="kb-dd kb-dd-b"></i><i class="kb-dd kb-dd-c"></i></div>';
    const toolbar = `<div class="kb-case-bar">
    <div class="kb-case-views" role="group" aria-label="Как показывать витрину">
      <button type="button" class="kb-case-vbtn${grid ? '' : ' on'}" data-kb-caseview="list" aria-pressed="${!grid}" title="Столбиком: всё сразу подробно">${icon('list')}<span>Столбиком</span></button>
      <button type="button" class="kb-case-vbtn${grid ? ' on' : ''}" data-kb-caseview="grid" aria-pressed="${grid}" title="Сеткой: значки с названиями; нажми, чтобы раскрыть">${icon('grid')}<span>Сеткой</span></button>
    </div>
  </div>`;
    return `
<button type="button" class="kb-back" data-kb-view="back">${icon('back')}<span>к дневнику</span></button>
<section class="kb-block kb-b-shop kb-b-showcase${grid ? ' kb-case-gridview' : ''}${cards ? ' kb-case-cardview' : ''}">
  ${blockHead('rewards', 'Витрина', `<span class="kb-points kb-case-count" title="Достижений: ${list.length}">${icon('trophy')}<b>${list.length}</b></span>`)}
  <div class="kb-muted">Памятные вещи, подарки и достижения истории. Достижения появляются сами, когда случается что-то по-настоящему важное.</div>
  ${toolbar}
  ${sec('ach', 'kb-rg-ach', 'trophy', 'Достижения', list.length ? `получено: ${list.length}` : 'появятся по ходу истории', list.length ? tiers : '<p class="kb-case-empty-text">Пока пусто. Признание, спасение, предательство, большая победа — и здесь появится первая запись.</p>')}
  ${sec('items', 'kb-rg-collect', 'gem', 'Памятные вещи', items.length ? `${items.length} ${plural(items.length, 'вещь', 'вещи', 'вещей')}` : 'покупаются в лавке «в коллекцию»', items.length ? drawAll('items', items) + ul(items, grid ? itemTile : itemRow, 'kb-rk-collect') : '<p class="kb-case-empty-text">Пока пусто. Загляни в лавку — там есть вещицы «в коллекцию».</p>')}
  ${sec('gifts', 'kb-rg-gift', 'gift', 'Подарки', gifts.length ? `${gifts.length} ${plural(gifts.length, 'подарок', 'подарка', 'подарков')}` : 'покупаются в лавке персонажа «в подарок»', gifts.length ? drawAll('gifts', gifts) + ul(gifts, grid ? itemTile : itemRow, 'kb-rk-gift') : '<p class="kb-case-empty-text">Пока пусто. В лавке персонажа можно купить подарок — он вручит его сам, и подарок ляжет сюда.</p>')}
  ${doodles}
</section>`;
}

// Раскладка блоков без дыр. Блоки остаются в своей части дневника:
// узкие (настроение, отношение, желания, страхи) — открытые парами, под ними свёрнутые плашками по две;
// если узкому не хватило пары, он растягивается на всю ширину. Широкий блок сворачивается полоской на своём месте.
const NARROW_BLOCKS = new Set(['mood', 'impression', 'wants', 'fears', 'life', 'nights', 'rumors', 'memes']);
export const BLOCK_ORDER = ['mood', 'impression', 'wants', 'fears', 'dream', 'traits', 'persona', 'attraction', 'life', 'nights', 'rumors', 'memes', 'chronicle'];
export function orderOfBlocks(custom) {
    const own = Array.isArray(custom) ? custom.filter(k => BLOCK_ORDER.includes(k)) : [];
    const rest = BLOCK_ORDER.filter(k => !own.includes(k));
    // новые блоки, которых не было в сохранённом порядке, встают на свои обычные места
    const out = own.slice();
    for (const k of rest) {
        const i = BLOCK_ORDER.indexOf(k);
        const after = BLOCK_ORDER.slice(0, i).reverse().find(x => out.includes(x));
        out.splice(after ? out.indexOf(after) + 1 : 0, 0, k);
    }
    return out;
}
export function layoutBlocks(blocks, collapsed = {}) {
    const items = blocks.filter(Boolean).map(h => ({ h, k: (h.match(/class="kb-block kb-b-([a-z]+)/) || [])[1] || '' }));
    const mark = (x, cls) => (cls ? x.h.replace(/class="kb-block kb-b-([a-z]+)(?=[" ])/, m => `${m}${cls}`) : x.h);
    const out = [];
    let run = [];
    // блоки держат своё место: пару составляют соседи в одном состоянии (оба открыты или оба свёрнуты),
    // иначе блок растягивается на всю ширину. Раньше открытые уезжали наверх, обгоняя свёрнутые.
    const flush = () => {
        for (let i = 0; i < run.length;) {
            const a = run[i], b = run[i + 1];
            const fa = collapsed[a.k] ? ' kb-collapsed' : '';
            if (b && !!collapsed[a.k] === !!collapsed[b.k]) {
                out.push(mark(a, fa), mark(b, fa));
                i += 2;
            } else {
                out.push(mark(a, `${fa} kb-solo`));
                i += 1;
            }
        }
        run = [];
    };
    for (const x of items) {
        if (NARROW_BLOCKS.has(x.k)) { run.push(x); continue; }
        flush();
        out.push(mark(x, collapsed[x.k] ? ' kb-collapsed kb-solo' : ''));
    }
    flush();
    return out.join('');
}

// ===== ВКонтакте: «сейчас играет» в статусе, как в старом ВК. Песни 2006–2010, что крутили школьники и студенты;
// после каждого разбора дневника выпадает другая (меняется вместе с записями персонажа) =====
const VK_SONGS = [
    ['Stigmata', 'Сентябрь'], ['Tokio Hotel', 'Durch den Monsun'], ['Tokio Hotel', 'Schrei'], ['Tokio Hotel', 'Rette mich'], ['Tokio Hotel', 'Spring nicht'],
    ['Звери', 'Районы-кварталы'], ['Звери', 'Всё, что тебя касается'], ['Звери', 'Напитки покрепче'], ['Uma2rmaH', 'Проститься'], ['Uma2rmaH', 'Ночной дозор'],
    ['Серебро', 'Song #1'], ['Серебро', 'Дыши'], ['Ранетки', 'Ангелы'], ['Ранетки', 'О тебе'], ['Город 312', 'Останусь'], ['Город 312', 'Вне зоны доступа'],
    ['Банд\'Эрос', 'Коламбия Пикчерз не представляет'], ['Банд\'Эрос', 'Манхэттен'], ['Дима Билан', 'Невозможное возможно'], ['Дима Билан', 'Believe'],
    ['МакSим', 'Знаешь ли ты'], ['МакSим', 'Трудный возраст'], ['МакSим', 'Нежность'], ['МакSим', 'Отпускаю'], ['Винтаж', 'Плохая девочка'], ['Винтаж', 'Ева'],
    ['Нюша', 'Выбирать чудо'], ['Animal ДжаZ', 'Три полоски'], ['Lumen', 'Сид и Нэнси'], ['Lumen', 'Гореть'], ['Мельница', 'Ночная кобыла'], ['Мельница', 'Дракон'],
    ['Земфира', 'Хочешь?'], ['Земфира', 'Небомореоблака'], ['Би-2', 'Полковнику никто не пишет'], ['Сплин', 'Выхода нет'], ['Ёлка', 'Девушка из высшего общества'],
    ['Каста', 'Вокруг шум'], ['Тимати', 'Не сходи с ума'], ['Ангина', 'Болела'], ['Кукрыниксы', 'По раскрашенной душе'], ['Король и Шут', 'Лесник'],
    ['Пропаганда', 'Мелом'], ['Корни', 'Ты узнаешь её'], ['Фабрика', 'Про любовь'], ['ВИА Гра', 'Поцелуи'], ['Т.А.Т.у.', 'Нас не догонят'], ['Ленинград', 'WWW'],
    ['Smash!!', 'Freeway'], ['Мумий Тролль', 'Невеста?'], ['Ночные Снайперы', '31-я весна'], ['Найк Борзов', 'Лошадка'], ['Агата Кристи', 'Как на войне'],
    ['Evanescence', 'Bring Me to Life'], ['Evanescence', 'My Immortal'], ['Linkin Park', 'What I\'ve Done'], ['Linkin Park', 'Numb'], ['Linkin Park', 'Leave Out All the Rest'],
    ['My Chemical Romance', 'Welcome to the Black Parade'], ['My Chemical Romance', 'Helena'], ['Fall Out Boy', 'Sugar, We\'re Goin Down'], ['Panic! at the Disco', 'I Write Sins Not Tragedies'],
    ['30 Seconds to Mars', 'The Kill'], ['30 Seconds to Mars', 'From Yesterday'], ['The Rasmus', 'In the Shadows'], ['Green Day', 'Boulevard of Broken Dreams'],
    ['Green Day', 'Wake Me Up When September Ends'], ['Avril Lavigne', 'Girlfriend'], ['Avril Lavigne', 'When You\'re Gone'], ['Rihanna', 'Umbrella'], ['Timbaland', 'Apologize'],
    ['Nelly Furtado', 'Say It Right'], ['Lady Gaga', 'Poker Face'], ['Katy Perry', 'Hot n Cold'], ['Akon', 'Lonely'], ['Gwen Stefani', 'The Sweet Escape'],
    ['Placebo', 'Running Up That Hill'], ['HIM', 'Wings of a Butterfly'], ['Muse', 'Supermassive Black Hole'], ['The Pretty Reckless', 'Make Me Wanna Die'],
    ['Billy Talent', 'Fallen Leaves'], ['Simple Plan', 'Welcome to My Life'], ['Kerli', 'Walking on Air'], ['Within Temptation', 'What Have You Done'],
    ['Lordi', 'Hard Rock Hallelujah'], ['Scooter', 'Jumping All Over the World'], ['Basshunter', 'Now You\'re Gone'], ['Alexander Rybak', 'Fairytale'], ['Gotan Project', 'Diferente'],
];
function vkSong(c) {
    const seed = `${c.name || ''}|${(c.log || []).length}|${c.moodSaid || c.mood || ''}|${(c.feels || c.moodlets || []).length}`;
    let h = 2166136261;
    for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    return VK_SONGS[h % VK_SONGS.length];
}
function vkStatus(c) {
    if (REL_THEME !== 'vk' || !c) return '';
    const [who, title] = vkSong(c);
    return `<div class="kb-vk-status" title="Статус: сейчас играет. Меняется после каждого разбора дневника"><span class="kb-vk-status-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor"><path d="M9 17.5a3 3 0 1 1-2-2.83V5.6c0-.7.46-1.3 1.13-1.48l9-2.4A1.5 1.5 0 0 1 19 3.17v11.83a3 3 0 1 1-2-2.83V6.9l-8 2.13z"/></svg></span><span class="kb-vk-status-eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="kb-vk-status-txt"><b>${esc(who)}</b> — ${esc(title)}</span><button type="button" class="kb-vk-status-x" data-kb-vkmusic="hide" title="Скрыть песню. Вернуть — в настройках оформления" aria-label="Скрыть песню">${icon('x')}</button></div>`;
}

export function renderCharacter(c, modules, theme, opts = {}) {
    REL_THEME = theme;
    const prevSpoilers = SPOILERS;
    SPOILERS = opts.spoilers !== undefined
        ? { on: !!opts.spoilers && !opts.persona, open: opts.spoilersOpen || {} }
        : (opts.persona ? { on: false, open: {} } : SPOILERS);
    try {
        const L = themeLabels(theme, genderOf(c.g, c.name, c.who), bimboNicks(c.name, !!opts.first));
        if (opts.persona) {
            const pg = genderOf(c.g, c.name, c.who);
            L.attitude = `Как ${gw(pg, 'он', 'она', 'твой герой')} относится к ${gw(opts.botG, 'нему', 'ней', 'персонажу')}`;
        }
        FOLD = { collapsed: opts.collapsed || {}, drag: true };
        const blocks = [];
        if (modules.mood) blocks.push(renderMood(c, L, opts));
        if (modules.impression) blocks.push(renderAttitude(c, L, { attrBlock: !!modules.attraction, persona: !!opts.persona, relOf: opts.relOf }));
        if (modules.wants) blocks.push(renderWants(c, L));
        if (modules.fears) blocks.push(renderFears(c, L));
        if (modules.dream) blocks.push(renderDream(c, L, opts));
        if (modules.traits) blocks.push(renderTraits(c, L));
        if (modules.ptype !== false) blocks.push(renderPersona(c, L, opts));
        if (modules.attraction) blocks.push(renderAttraction(c, L, opts));
        if (modules.life !== false && !shouldSkipLife(c, opts)) blocks.push(renderLife(c, L, opts));
        if (modules.chronicle) blocks.push(renderChronicle(c, L));
        if (opts.nights && !opts.npc) blocks.push(renderNights(c, !!opts.persona, L));
        if (Array.isArray(opts.rumors) && !opts.npc) blocks.push(renderRumors(opts.rumors, c.name, !!opts.persona, L));
        if (opts.memes && !opts.npc) blocks.push(renderMemes(opts.memes, L));
        // порядок блоков: свой (перетащила игрок) или обычный; хроника — в самом низу
        const order = orderOfBlocks(opts.blockOrder);
        const kindOf = h => (String(h || '').match(/class="kb-block kb-b-([a-z]+)/) || [])[1] || '';
        blocks.sort((a, b) => order.indexOf(kindOf(a)) - order.indexOf(kindOf(b)));
        const collapsed = FOLD.collapsed;
        FOLD = { collapsed: {} };
        // У главного героя нет досье с именем и «кто это» — даём маленькую строку личности,
        // чтобы и эти поля можно было поправить руками.
        const idbar = (!opts.npc && !opts.persona && opts.key) ? `
<div class="kb-idbar">
  <div class="kb-idbar-line"><span class="kb-idbar-name${nameFit(c.name)}">${esc(c.name)}</span>${editBtn('name', 'Переименовать')}</div>
  <div class="kb-idbar-who">${c.who ? ce(c.who) : '<span class="kb-muted">кто это — пока неизвестно</span>'}${editBtn('who', 'Править «кто это»')}</div>
</div>` : '';
        return `${opts.key ? buffNotes(c, opts.key) : ''}${idbar}<div class="kb-grid">${layoutBlocks(blocks, collapsed)}</div>`;
    } finally {
        SPOILERS = prevSpoilers;
    }
}

// Список НПС: встреченные — карточками, ещё не появлявшиеся — знаками вопроса.
// Плитка НПС: имя, настроение маркером, ниже приклеенный листочек «кто это»; всё на одних уровнях
function npcTile({ tag = 'button', cls = '', attrs = '', title = '', x = '', face = '', name = '', mood = '', moodMark = false, who = '', whoHtml = '', hideWhoTitle = false, born = '', action = '' }) {
    const fullWho = String(who || '').replace(/\s+/g, ' ').trim();
    const noteTitle = hideWhoTitle ? 'Спойлер — нажми на стикер, чтобы отодрать' : fullWho;
    const noteBody = whoHtml || (fullWho ? ce(fullWho) : '&nbsp;');
    return `
      <${tag}${tag === 'button' ? ' type="button"' : ''} class="kb-npc ${cls}" ${attrs} title="${esc(title)}">
        ${x}<span class="kb-npc-face-wrap">${face}</span>
        <span class="kb-npc-body">
          <span class="kb-npc-top"><span class="kb-npc-name" title="${esc(name)}">${esc(name)}</span>${born || ''}</span>
          <span class="kb-npc-mood${moodMark ? ' kb-npc-mark' : ''}">${mood ? (moodMark ? ce(mood) : `<span class="kb-hl kb-hl-main">${ce(mood)}</span>`) : '&nbsp;'}</span>
          <span class="kb-npc-note${fullWho ? '' : ' empty'}" title="${esc(noteTitle)}">${noteBody}</span>
          ${action}
        </span>
      </${tag}>`;
}

// Вкладка «Клубок»: кто в сцене и что герои чувствуют друг к другу.
// Старые impression/rel — про игрока; здесь второй слой, между самими персонажами.
function renderWeb({ state, theme, roster, persona, mains = [] }) {
    const L = themeLabels(theme, 'm');
    const chars = state.characters || {};
    const byId = {};
    for (const k of state.order || []) if (chars[k] && chars[k].id) byId[chars[k].id] = { key: k, c: chars[k] };
    const present = Array.isArray(state.graph && state.graph.scene && state.graph.scene.present) ? state.graph.scene.present : [];
    const chips = present.map(id => byId[id]).filter(Boolean)
        .map(({ key, c }) => {
            const target = persona && persona.key === key ? `me:${esc(key)}` : (mains.includes(key) ? `main:${esc(key)}` : `npc:${esc(key)}`);
            return `<button type="button" class="kb-rel-chip" data-kb-view="${target}" title="Открыть дневник: ${esc(c.name)}">${esc(c.name)}</button>`;
        }).join('');
    // Ручное добавление связи: полезно, когда модель ещё не заметила пару, а игрок знает, что она есть.
    // Сначала герои сцены, потом все остальные, кого ведёт дневник.
    const presentKeys = present.map(id => byId[id] && byId[id].key).filter(Boolean);
    const castKeys = [
        ...presentKeys,
        ...(state.order || []).filter(k => chars[k] && !chars[k].persona && chars[k].tracked !== false && !presentKeys.includes(k)),
    ];
    const castNow = castKeys.map(key => ({ key, c: chars[key] })).filter(x => x.c && !x.c.persona && x.c.tracked !== false);
    const options = sel => castNow.map(({ key, c }) => `<option value="${esc(key)}"${key === sel ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
    const kindOptions = sel => `<option value="">не задано</option>${Object.entries(RELATION_KINDS).map(([k, label]) => `<option value="${esc(k)}"${k === sel ? ' selected' : ''}>${esc(label)}</option>`).join('')}`;
    const addBox = castNow.length >= 2 ? `
  <details class="kb-rel-addbox">
    <summary>${icon('plus')} Добавить связь вручную</summary>
    <div class="kb-rel-add-row">
      <select class="kb-select kb-rel-add-from" aria-label="Кто чувствует">${options(castNow[0].key)}</select>
      <span class="kb-rel-add-arrow" aria-hidden="true">→</span>
      <select class="kb-select kb-rel-add-to" aria-label="К кому">${options(castNow[1].key)}</select>
    </div>
    <div class="kb-rel-add-row">
      <span class="kb-rel-add-cap">Кто они друг другу</span>
      <select class="kb-select kb-rel-add-kind" aria-label="Кто они друг другу">${kindOptions('')}</select>
      <button type="button" class="kb-btn kb-rel-add-go" data-kb-reladd="1">Добавить</button>
    </div>
    <small class="kb-f-hint">Связь начнётся с нуля. Шкалы и отношение можно сразу поправить в карточке: впиши число руками или выбери, кто они друг другу.</small>
  </details>` : '';
    const rows = sceneEdges(state, { skipPersona: true }).map(x => x)
        .sort((a, b) => (Math.abs(b.edge.friend || 0) + Math.abs(b.edge.romance || 0)) - (Math.abs(a.edge.friend || 0) + Math.abs(a.edge.romance || 0)));
    // Поиск и раскрытые карточки переживают перерисовку: правка шкалы или заметки не должна
    // захлопывать строку, которую игрок только что открыл.
    const q = normText(WEB_UI.q || '');
    const searchOf = ({ edge, from, to }) => normText([from.name, to.name, relationKindOf(state, edge).label].filter(Boolean).join(' '));
    const visible = row => !q || searchOf(row).includes(q);
    const openAttr = (key, def) => (WEB_UI.open.has(key) ? WEB_UI.open.get(key) : def) ? ' open' : '';
    const axis = (fromId, toId, key, label, value, manual, lo) => {
        const payload = `${esc(fromId)}|${esc(toId)}|${key}`;
        const lock = manual
            ? `<button type="button" class="kb-rel-axis-manual" data-kb-relunlock="${payload}" title="Поправлено вручную: разбор эту шкалу не меняет. Нажми, чтобы снова отдать её модели" aria-label="Снять ручную правку: ${esc(label)}">${icon('lock')}</button>`
            : '';
        return `<div class="kb-rel-axis">
            <span class="kb-rel-axis-label">${esc(label)}${lock}</span>
            <input type="number" class="kb-rel-input" data-kb-relset="${payload}" value="${Number(value) || 0}" min="${lo}" max="100" step="1" inputmode="numeric" aria-label="${esc(label)}">
        </div>`;
    };
    const card = ({ edge, from, to }) => {
        const kk = relationKindOf(state, edge);
        const pair = `${esc(from.id)}|${esc(to.id)}`;
        const num = v => Number(v) || 0;
        const mini = (cls, ic, label, v) => {
            const n = num(v);
            return `<span class="kb-rel-mini-i kb-rel-mini-${cls}" title="${esc(label)}: ${signed(n)}">${icon(ic)}<b>${esc(signed(n))}</b></span>`;
        };
        const search = [from.name, to.name, kk.label].filter(Boolean).join(' ').toLowerCase();
        return `
        <details class="kb-rel-card" data-kb-relcard data-kb-relkey="${pair}" data-kb-reltext="${esc(search)}"${visible({ edge, from, to }) ? '' : ' hidden'}${openAttr(pair, false)}>
          <summary class="kb-rel-head" title="Развернуть: шкалы, отношение и заметка">
            <span class="kb-rel-pair">${esc(from.name)} <span class="kb-rel-arrow" aria-hidden="true">→</span> ${esc(to.name)}</span>
            <span class="kb-rel-meta">
              ${kk.label ? `<span class="kb-rel-kind-chip">${esc(kk.label)}</span>` : ''}
              <span class="kb-rel-mini">${mini('friend', 'handshake', 'дружба', edge.friend)}${mini('romance', 'heart', 'романтика', edge.romance)}${mini('trust', 'shield', 'доверие', edge.trust)}</span>
            </span>
            <span class="kb-rel-chev" aria-hidden="true">${icon('chevron')}</span>
          </summary>
          <div class="kb-rel-body">
            <div class="kb-rel-kind">
              <span class="kb-rel-kind-label">Кто они друг другу</span>
              <select class="kb-select kb-rel-kind-sel" data-kb-relkind="${pair}" aria-label="Кто они друг другу">${kindOptions(kk.key)}</select>
            </div>
            ${kk.key === 'custom' ? `<input type="text" class="kb-input kb-rel-kind-text" data-kb-relkindtext="${pair}" value="${esc(kk.text)}" placeholder="например, соседи по квартире" maxlength="60" aria-label="Своё название отношения">` : ''}
            <div class="kb-rel-axes">
              ${axis(from.id, to.id, 'friend', 'дружба', edge.friend || 0, !!(edge.manualAxes && edge.manualAxes.friend), -100)}
              ${axis(from.id, to.id, 'romance', 'романтика', edge.romance || 0, !!(edge.manualAxes && edge.manualAxes.romance), 0)}
              ${axis(from.id, to.id, 'trust', 'доверие', edge.trust || 0, !!(edge.manualAxes && edge.manualAxes.trust), 0)}
            </div>
            <input type="text" class="kb-input kb-rel-note" data-kb-relnote="${pair}" value="${esc(edge.note || '')}" placeholder="заметка: что между ними" maxlength="240" aria-label="Заметка о связи">
            ${edge.why ? `<p class="kb-rel-why"><span class="kb-rel-why-cap">из разбора:</span> ${ce(edge.why)}</p>` : ''}
            <div class="kb-rel-foot"><button type="button" class="kb-mini-btn kb-btn kb-rel-del" data-kb-reldel="${pair}">${icon('trash')}<span>Удалить связь</span></button></div>
          </div>
        </details>`;
    };
    // Сначала связи внутри отмеченной сцены, потом всё остальное — дневник не теряет старые узы,
    // когда герои расходятся по разным местам.
    const presentSet = new Set(present);
    const inScene = present.length ? rows.filter(r => presentSet.has(r.from.id) && presentSet.has(r.to.id)) : rows;
    const outside = present.length ? rows.filter(r => !(presentSet.has(r.from.id) && presentSet.has(r.to.id))) : [];
    const group = (title, list, key, open = false) => {
        if (!list.length) return '';
        const shown = list.filter(visible).length;
        return `<details class="kb-rel-sec" data-kb-relkey="${esc(key)}"${shown ? '' : ' hidden'}${q ? ' open' : openAttr(key, open)}><summary class="kb-rel-sec-head"><span>${esc(title)}</span><b>${shown}</b>${icon('chevron')}</summary><div class="kb-rel-list">${list.map(card).join('')}</div></details>`;
    };
    const lists = present.length
        ? group('В сцене', inScene, 'sec:scene', true) + group('Вне сцены', outside, 'sec:outside')
        : group('Все связи', rows, 'sec:all', true);
    const shownTotal = rows.filter(visible).length;
    const tools = rows.length
        ? `<div class="kb-rel-tools">
    <label class="kb-rel-find"><span class="kb-rel-find-ico" aria-hidden="true">${icon('eye')}</span><input type="search" class="kb-input kb-rel-search" data-kb-relsearch value="${esc(WEB_UI.q || '')}" placeholder="Найти героя…" autocomplete="off" aria-label="Найти связь по имени героя"></label>
    <span class="kb-rel-tools-btns"><button type="button" class="kb-mini-btn kb-btn" data-kb-relexpand="open">Развернуть все</button><button type="button" class="kb-mini-btn kb-btn" data-kb-relexpand="close">Свернуть</button></span>
  </div>`
        : '';
    return `
<button type="button" class="kb-back" data-kb-view="${mains[0] ? `main:${esc(mains[0])}` : (persona && persona.key ? `me:${esc(persona.key)}` : 'npc')}">${icon('back')}<span>к дневнику</span></button>
<section class="kb-web">
  <div class="kb-web-head">
    <div class="kb-label">${esc(L.web || 'Клубок связей')}</div>
    <p class="kb-muted">Кто что чувствует к другим героям сцены. Это отдельный слой: отношение к тебе живёт на страницах персонажей, а связи между ними — здесь. Нажми на строку, чтобы развернуть шкалы и выбрать, кто они друг другу: семья, друзья, любовники, коллеги или своё.</p>
  </div>
  <div class="kb-web-scene">
    <span class="kb-web-scene-cap">В сцене:</span>
    ${chips || `<span class="kb-muted">ещё никого — сцена отметится после следующего разбора</span>`}
  </div>
  ${addBox}
  ${tools}
  ${lists || `<div class="kb-web-empty"><span class="kb-muted">Связи появятся, когда двое персонажей вместе что-то переживут. Пока дневник ведёт только отношение героев к тебе.</span></div>`}
  ${rows.length ? `<div class="kb-rel-noresult"${shownTotal ? ' hidden' : ''}><span class="kb-muted">Никого не нашли по этому имени.</span></div>` : ''}
</section>`;
}

export function renderNpcList({ state, npcKeys, roster, rosterBusy, avatarFor, seenOnly = [], personaName = '', personaG = 'n', clock = null, ignored = [], spoilers, spoilersOpen }) {
    const prevSpoilers = SPOILERS;
    if (spoilers !== undefined) SPOILERS = { on: !!spoilers, open: spoilersOpen || {} };
    try {
    const used = new Set();
    const cards = [];
    const heardCards = [];
    // сначала важные для сюжета, в конце — эпизодические
    const entryOf = k => (roster && roster.find ? roster.find(k) : null);
    const sorted = npcKeys.filter(k => state.characters[k]).map((k, i) => ({ k, i, w: npcWeight(state.characters[k], entryOf(k)) }))
        .sort((a, b) => b.w - a.w || a.i - b.i).map(x => x.k);
    for (const key of sorted) {
        const c = state.characters[key];
        const entry = roster && roster.find ? roster.find(key) : null;
        if (entry) used.add(entry.name);
        const who = c.whoManual ? (c.who || '') : ((entry && entry.who) || c.who || '');
        const dead = isDead(c, entry);
        if (isHearsay(c)) {
            const deadMark = dead ? '<span class="kb-dead-mark" aria-hidden="true"></span>' : '';
            const g = genderOf(c.g && c.g !== 'n' ? c.g : (entry && entry.g), c.name, c.who || '');
            const whoH = c.who || ''; // только то, что знает персона, а не лорбук
            heardCards.push(npcTile({
                cls: `met kb-npc-heard${dead ? ' kb-dead' : ''}`, attrs: `data-kb-view="npc:${esc(key)}"`,
                title: dead ? `${c.name}: нет в живых` : `${personaName || 'Твой герой'} знает ${gw(g, 'его', 'её', 'его')} только понаслышке`,
                x: `${deadMark}<span class="kb-npc-x" data-kb-npcx="${esc(key)}" role="button" tabindex="0" title="Убрать из НПС" aria-label="Убрать ${esc(c.name)} из НПС">${icon('x')}</span>`,
                face: npcBadge(badgeInfo(c, entry)), name: c.name, mood: dead ? 'нет в живых' : 'понаслышке', moodMark: true, who: whoH,
            }));
            continue;
        }
        const sid = spoilerId('npc_who', c.name);
        const hidden = isSpoilerHidden(sid);
        const hideDead = dead && hidden;
        const deadMark = dead && !hideDead ? '<span class="kb-dead-mark" aria-hidden="true"></span>' : '';
        const whoHtml = who && SPOILERS.on ? spoilerWrap(sid, ce(who), { compact: true, inline: true }) : '';
        cards.push(npcTile({
            cls: `met${dead && !hideDead ? ' kb-dead' : ''}`, attrs: `data-kb-view="npc:${esc(key)}"`,
            title: hideDead ? `Открыть: ${c.name}` : (dead ? `${c.name}: нет в живых` : `Открыть: ${c.name}`),
            x: `${deadMark}<span class="kb-npc-x" data-kb-npcx="${esc(key)}" role="button" tabindex="0" title="Убрать из НПС" aria-label="Убрать ${esc(c.name)} из НПС">${icon('x')}</span>`,
            face: `${npcBadge(badgeInfo(c, entry))}${dead && !hideDead ? '' : faceBadge(c, true)}`, name: c.name,
            mood: hideDead ? 'статус скрыт' : (dead ? 'нет в живых' : (c.mood || '')), moodMark: dead, who, whoHtml, hideWhoTitle: hidden,
            born: (!dead || hideDead) && (c.born || c.ageAt || c.ageSaid) ? tabBorn(c, clock, key) : '',
        }));
    }
    for (const e of seenOnly) {
        used.add(e.name);
        const g = genderOf(e.g, e.name, e.who);
        const tip = (e.checked
            ? gw(g, 'О нём говорили, но лично он в сцене не появлялся.', 'О ней говорили, но лично она в сцене не появлялась.', 'Об этом персонаже говорили, но лично в сцене его не было.')
            : gw(g, 'Упоминался', 'Упоминалась', 'Был упомянут') + ' в этом чате, дневник его ещё не разбирал.')
            + ' Кнопка «разобрать» заведёт карточку: характер, желания, страхи, мечта. Отношение к тебе появится после встречи в сцене.';
        const sid = spoilerId('npc_who', e.name);
        const hidden = isSpoilerHidden(sid);
        const whoHtml = e.who && SPOILERS.on ? spoilerWrap(sid, ce(e.who), { compact: true, inline: true }) : '';
        cards.push(npcTile({
            tag: 'div', cls: `seen${e.checked ? ' checked' : ''}`, title: tip,
            x: `<span class="kb-npc-x" data-kb-npcx="${esc(e.name)}" role="button" tabindex="0" title="Убрать из НПС" aria-label="Убрать ${esc(e.name)} из НПС">${icon('x')}</span>`,
            face: npcBadge(badgeInfo(e, e)), name: e.name,
            mood: e.checked ? gw(g, 'не появлялся в сцене', 'не появлялась в сцене', 'не появлялся в сцене') : 'Ещё не разобран', moodMark: true, who: e.who, whoHtml, hideWhoTitle: hidden,
            action: `<button type="button" class="kb-npc-study" data-kb-npc-study="${esc(e.name)}" title="Завести карточку: характер, желания, страхи, мечта">${icon('rotate')}<span>разобрать</span></button>`,
        }));
    }
    const ign = new Set(ignored.map(n => String(n).toLowerCase()));
    const unknown = ((roster && roster.npc) || []).filter(e => !used.has(e.name) && !npcKeys.some(k => roster.find(k) === e) && !ign.has(String(e.name).toLowerCase()));
    // знакомые по карточке и лорбуку (родня, бывшие, друзья): при включённых спойлерах — только связи персоны игрока, а не неупомянутые НПС бота
    const CLOSE_TIE = /сестр|брат|мать|мама|матер|отец|отч|пап|сын|доч|жена|муж|супруг|бывш|племян|дяд|тёт|тет|бабуш|дедуш|внук|внуч|кузен|кузин|друг|подруг|невест|жених|любим|родн|семь/i;
    const knownBefore = unknown.filter(e => e.relUser || (!SPOILERS.on && e.rel && CLOSE_TIE.test(`${e.rel} ${e.who || ''}`)));
    for (const e of knownBefore) {
        const g = genderOf(e.g, e.name, e.who);
        const tie = e.relUser ? `тебе — ${e.relUser}` : `знакомы с героем: ${e.rel}`;
        const sid = spoilerId('npc_who', e.name);
        const hidden = isSpoilerHidden(sid);
        const whoHtml = e.who && SPOILERS.on ? spoilerWrap(sid, ce(e.who), { compact: true, inline: true }) : '';
        cards.push(npcTile({
            tag: 'div', cls: 'seen known', title: `${e.name}: ${tie}. В сцене ${gw(g, 'ещё не появлялся', 'ещё не появлялась', 'ещё не появлялся')}.`,
            x: `<span class="kb-npc-x" data-kb-npcx="${esc(e.name)}" role="button" tabindex="0" title="Убрать из НПС" aria-label="Убрать ${esc(e.name)} из НПС">${icon('x')}</span>`,
            face: npcBadge(badgeInfo(e, e)), name: e.name, mood: gw(g, 'ещё не появлялся', 'ещё не появлялась', 'ещё не появлялся'), moodMark: true, who: e.who, whoHtml, hideWhoTitle: hidden,
            action: `<button type="button" class="kb-npc-study" data-kb-npc-study="${esc(e.name)}" title="Завести карточку заранее: характер, желания, страхи, мечта">${icon('rotate')}<span>разобрать</span></button>`,
        }));
    }
    const unknownTiles = unknown.filter(e => !knownBefore.includes(e)).map(() => `
      <span class="kb-npc-unknown" title="Ещё не было в сцене"><span class="kb-unknown-mark"></span></span>`).join('');
    const known = (roster && roster.npc && roster.npc.length) || 0;
    const studyLabel = known ? 'Изучить заново' : 'Изучить лорбук и карточку';
    return `
<div class="kb-npc-view">
  <div class="kb-npc-bar">
    <div class="kb-npc-bar-text">
      <span class="kb-label">Другие персонажи</span>
      <span class="kb-muted">${known ? `в лорбуке и карточке: ${known} · в дневнике: ${npcKeys.length}${seenOnly.filter(e => !e.checked).length ? ` · не разобраны: ${seenOnly.filter(e => !e.checked).length}` : ''}${seenOnly.filter(e => e.checked).length ? ` · не появлялись в сцене: ${seenOnly.filter(e => e.checked).length}` : ''}` : 'появляются здесь, когда приходят в сцену'}</span>
    </div>
    <button type="button" class="kb-study${rosterBusy ? ' busy' : ''}" data-kb-study="1"${rosterBusy ? ' disabled' : ''}>${icon(rosterBusy ? 'rotate' : 'scroll')}<span>${rosterBusy ? 'Изучаю…' : studyLabel}</span></button>
  </div>
  ${cards.length && heardCards.length ? `<div class="kb-group">${groupHead(`Знакомы лично${personaName ? ` с ${esc(personaName)}` : ''} · ${cards.length}`, 'встречались в сцене или знакомы до истории')}</div>` : ''}
  ${cards.length ? `<div class="kb-npc-grid">${cards.join('')}</div>` : (heardCards.length ? '' : unknown.length ? '<div class="kb-muted">Пока никто из них не появлялся в сцене.</div>' : '<div class="kb-empty">Пока никого. Нажми «Изучить лорбук и карточку» — и я узнаю, кто живёт в этом мире. В дневнике они появятся, когда придут в сцену.</div>')}
  ${heardCards.length ? `<div class="kb-group kb-group-heard">${groupHead(`${REL_THEME === 'vk' ? 'Возможно, вы знакомы' : 'Знает понаслышке'} · ${heardCards.length}`, `${personaName ? esc(personaName) : 'твой герой'} с ними лично не ${gw(personaG, 'встречался', 'встречалась', 'встречался')} — только ${gw(personaG, 'слышал', 'слышала', 'слышал')}: из рассказов, слухов, газет`)}<div class="kb-npc-grid">${heardCards.join('')}</div></div>` : ''}
  ${unknown.length ? `<div class="kb-group">${groupHead(`Ещё не встречались · ${unknown.length}`, 'появятся, когда придут в сцену')}<div class="kb-npc-unknowns">${unknownTiles}</div></div>` : ''}
  ${ignored.length ? `<div class="kb-group kb-group-ignored">${groupHead(`Забыты навсегда · ${ignored.length}`, 'дневник их не ведёт; стрелочка — вернуть')}<div class="kb-forget-ignored">${ignored.map(n => `<button type="button" class="kb-btn kb-forget-chip kb-unignore" data-kb-unignore="${esc(n)}" title="Вернуть: дневник снова будет замечать ${esc(n)}">${esc(n)} ${icon('undo')}</button>`).join('')}</div></div>` : ''}
</div>`;
    } finally {
        SPOILERS = prevSpoilers;
    }
}

// Подпись внизу дневника: версия, дата обновления и автор со ссылкой на телеграм-канал.
let SIGN_INFO = { version: '', updated: '' };
export function setSignInfo(version = '', updated = '') {
    SIGN_INFO = { version, updated };
}
// Внизу дневника — только маленькая подпись с версией в правом углу, чтобы подвал не закрывал записи.
function footHtml() {
    const { version, updated } = SIGN_INFO;
    return `<div class="kb-foot kb-foot-mini"><a class="kb-foot-ver" href="https://t.me/sillysloppy" target="_blank" rel="noopener" title="«Клубок»${updated ? ` · обновлено ${esc(updated)}` : ''} · от Слоппи ♥">Клубок${version ? ` v${esc(version)}` : ''}</a></div>`;
}

function signHtml() {
    const { version, updated } = SIGN_INFO;
    return `<span class="kb-foot-sign">«Клубок»${version ? ` · v${esc(version)}` : ''}${updated ? ` · ${esc(updated)}` : ''} · от <a class="kb-sign-nick" href="https://t.me/sillysloppy" target="_blank" rel="noopener" title="Телеграм-канал: t.me/sillysloppy">Слоппи ♥</a></span>`;
}

// ---------- Часы и календарь сцены ----------
// clock — готовая модель от дневника: { cal, t, draft, view, time, part, date, today, upcoming, grid, locked, busy, … }
function clockEventText(e) {
    if (e.kind === 'birthday') return `${e.name} — день рождения${e.age ? ` (${e.inDays === undefined ? '' : 'исполнится '}${e.age})` : ''}`;
    if (e.kind === 'canon' && e.who) return `${e.who}: ${e.name}`;
    if (e.kind === 'anniv') return annivText(e);
    return e.name;
}

function clockWhen(e) {
    if (e.ongoing) return `идёт, ${e.ongoing}-й день`;
    return e.inDays === 0 ? 'сегодня' : (e.inDays === 1 ? 'завтра' : `через ${e.inDaysText}`);
}

// Листок отрывного календаря: число крупно, месяц коротко
function evDateBox(e) {
    const txt = String(e.dateText || '');
    const m = txt.match(/^([\d–-]+)\s+(.+)$/);
    // значок вида даты (торт, подарок, сердце) — уголком на самом листке, чтобы справа было больше места под название
    const ico = `<span class="kb-ev-ico kb-ev-corner" aria-hidden="true">${calIcon(e.kind)}</span>`;
    if (!m) return `<span class="kb-ev-date kb-ev-date-text">${esc(txt)}${ico}</span>`;
    const mon = m[2].split(/[\s–-]+/)[0];
    return `<span class="kb-ev-date"><b>${esc(m[1])}</b><i>${esc(mon.length > 4 ? mon.slice(0, 3) + '.' : mon)}</i>${ico}</span>`;
}

const EVENT_ICON = { birthday: 'cake', canon: 'feather', holiday: 'gift', anniv: 'heart' };
// в «Аське» у каждого вида даты свой смайлик, в остальных темах — свой рисунок
const calIcon = kind => (iconStyle() === 'icq' ? pictIcon(kind) : icon(EVENT_ICON[kind] || 'gift'));

// Свой выпадающий список в стиле темы (вместо системного): key — что меняем, options — [[значение, подпись, выбрано]].
function clockPick(key, label, options, cls = '') {
    return `<details class="kb-pick ${cls}"><summary class="kb-pick-sum"><span>${esc(label)}</span>${icon('chevron')}</summary><div class="kb-pick-list">${options.map(([v, t, on]) => `<button type="button" class="kb-pick-opt${on ? ' on' : ''}" data-kb-clock="${key}:${v}">${esc(t)}</button>`).join('')}</div></details>`;
}

const pad2 = n => String(n).padStart(2, '0');

export function renderClock(clock) {
    if (!clock) return '';
    const unset = !clock.t;
    const cal = clock.cal || { type: 'greg', name: '' };
    const nowDef = new Date();
    const d = clock.draft || (cal.type === 'days' ? { d: 1, h: 12, mi: 0 } : { y: nowDef.getFullYear(), m: nowDef.getMonth() + 1, d: nowDef.getDate(), h: 12, mi: 0 });
    const today = unset ? '' : (clock.today || []).map(e => `<span class="kb-clock-tag kb-clock-${safeCls(e.kind, 'holiday')}">${calIcon(e.kind)}<span>${esc(clockEventText(e))}</span></span>`).join('');
    let grid = '';
    if (clock.grid) {
        const g = clock.grid;
        const monthOpts = (clock.monthNames || []).map((n, i) => [i + 1, n, i + 1 === g.m]);
        grid = `
    <div class="kb-cal">
      <div class="kb-cal-nav">
        <button type="button" class="kb-mini" data-kb-clock="month:-1" aria-label="Прошлый месяц">${icon('chevron', 'kb-rot90')}</button>
        <div class="kb-cal-head">
          ${clockPick('vmonth', clock.monthNames[g.m - 1] || '', monthOpts, 'kb-pick-month')}
          <span class="kb-cal-year">
            <button type="button" class="kb-cal-ystep" data-kb-clock="year:-1" aria-label="Год назад">${icon('chevron', 'kb-rot90')}</button>
            <input type="number" class="kb-cal-yin" data-kb-clock-in="vy" value="${g.y}" aria-label="Год">
            <button type="button" class="kb-cal-ystep" data-kb-clock="year:1" aria-label="Год вперёд">${icon('chevron', 'kb-rot-90')}</button>
          </span>
        </div>
        <button type="button" class="kb-mini" data-kb-clock="month:1" aria-label="Следующий месяц">${icon('chevron', 'kb-rot-90')}</button>
      </div>
      ${cal.era ? `<div class="kb-cal-era-row">${esc(cal.era)}</div>` : ''}
      <table class="kb-cal-grid">
        ${g.heads.length ? `<thead><tr>${g.heads.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : ''}
        <tbody>${g.weeks.map(w => `<tr>${w.map(c => {
            if (!c) return '<td></td>';
            const isToday = !unset && g.y === clock.t.y && g.m === clock.t.m && c.d === clock.t.d;
            const isSel = g.y === d.y && g.m === d.m && c.d === d.d;
            const kinds = new Set(c.marks.map(x => x.kind));
            const title = c.marks.map(clockEventText).join(', ');
            const cls = ['kb-cal-day', isToday ? 'kb-cal-today' : '', isSel ? 'kb-cal-sel' : '', kinds.has('holiday') ? 'kb-cal-hol' : '', kinds.has('birthday') ? 'kb-cal-bday' : '', kinds.has('canon') || kinds.has('anniv') ? 'kb-cal-canon' : ''].filter(Boolean).join(' ');
            return `<td><button type="button" class="${cls}" data-kb-clock="day:${c.d}"${title ? ` title="${esc(title)}"` : ''}><span>${c.d}</span></button></td>`;
        }).join('')}</tr>`).join('')}</tbody>
      </table>
      ${unset ? '' : '<div class="kb-cal-legend"><span class="kb-lg kb-lg-hol">праздник</span><span class="kb-lg kb-lg-canon">личная дата</span><span class="kb-lg kb-lg-bday">день рождения</span><span class="kb-lg kb-lg-today">сейчас в истории</span></div>'}
      <div class="kb-cal-doodles" aria-hidden="true"><i class="kb-dd kb-dd-a"></i><i class="kb-dd kb-dd-b"></i><i class="kb-dd kb-dd-c"></i></div>
    </div>`;
    } else if (cal.type === 'days') {
        grid = `<div class="kb-cal kb-cal-days">
      <div class="kb-clock-sub">День истории</div>
      <span class="kb-cal-year kb-cal-dayno">
        <button type="button" class="kb-cal-ystep" data-kb-clock="dday:-1" aria-label="День назад">${icon('chevron', 'kb-rot90')}</button>
        <input type="number" class="kb-cal-yin" data-kb-clock-in="dd" value="${safeNum(d.d, 1)}" min="1" aria-label="День истории">
        <button type="button" class="kb-cal-ystep" data-kb-clock="dday:1" aria-label="День вперёд">${icon('chevron', 'kb-rot-90')}</button>
      </span>
    </div>`;
    } else {
        grid = `<div class="kb-cal">
      <div class="kb-cal-nav">
        <div class="kb-cal-head">
          <span class="kb-cal-year">
            <button type="button" class="kb-cal-ystep" data-kb-clock="year:-1" aria-label="Год назад">${icon('chevron', 'kb-rot90')}</button>
            <input type="number" class="kb-cal-yin" data-kb-clock-in="vy" value="${safeNum(d.y, nowDef.getFullYear())}" aria-label="Год">
            <button type="button" class="kb-cal-ystep" data-kb-clock="year:1" aria-label="Год вперёд">${icon('chevron', 'kb-rot-90')}</button>
          </span>
        </div>
      </div>
    </div>`;
    }
    const dh = safeNum(d.h, 12);
    const dmi = safeNum(d.mi, 0);
    const hours = Array.from({ length: 24 }, (_, h) => [h, pad2(h), h === dh]);
    const mins = Array.from({ length: 12 }, (_, i) => [i * 5, pad2(i * 5), i * 5 === dmi - (dmi % 5)]);
    const changed = unset || clock.draftChanged;
    const typeToggle = `<div class="kb-clock-row kb-clock-types"><button type="button" class="kb-qopt${clock.calOpen || cal.type === 'custom' ? ' on' : ''}" data-kb-clock="cal-open" aria-expanded="${!!clock.calOpen}">Настроить календарь</button>${cal.type === 'custom' && (clock.calName || clock.typeName) ? `<span class="kb-muted">${esc(clock.calName || clock.typeName)}</span>` : ''}</div>`;
    let calEdit = '';
    if (clock.calOpen && clock.calDraft) {
        const cd = clock.calDraft;
        const months = Array.isArray(cd.months) ? cd.months : [];
        const weekdays = Array.isArray(cd.weekdays) ? cd.weekdays : [];
        calEdit = `
    <div class="kb-clock-add kb-clock-caledit">
      <div class="kb-clock-row kb-clock-calhead">
        <input type="text" class="kb-input kb-clock-calname" data-kb-clock-in="cname" maxlength="80" value="${esc(cd.name || '')}" placeholder="Название календаря" aria-label="Название календаря">
        <input type="text" class="kb-input kb-clock-calera" data-kb-clock-in="cera" maxlength="40" value="${esc(cd.era || '')}" placeholder="Эра (напр. от н.э.)" aria-label="Эра">
      </div>
      <div class="kb-clock-row kb-clock-calsec">
        <span class="kb-clock-sub">Месяцы (${safeNum(months.length, 0)})</span>
        <button type="button" class="kb-btn kb-mini-btn" data-kb-clock="cal-madd"${months.length >= 24 ? ' disabled' : ''}>${icon('plus')}<span>Месяц</span></button>
      </div>
      <div class="kb-clock-calmonths">
        ${months.map((m, i) => `
        <div class="kb-clock-row kb-clock-calrow">
          <span class="kb-muted kb-clock-calidx">${i + 1}.</span>
          <input type="text" class="kb-input" data-kb-clock-in="cm-name-${i}" maxlength="40" value="${esc(m && m.name ? m.name : '')}" placeholder="Месяц ${i + 1}" aria-label="Название месяца ${i + 1}">
          <input type="number" class="kb-input kb-clock-add-d" data-kb-clock-in="cm-days-${i}" min="1" max="99" value="${safeNum(m && m.days, 30)}" aria-label="Дней в месяце ${i + 1}" title="Дней в месяце">
          <button type="button" class="kb-mini kb-clock-x" data-kb-clock="cal-mdel:${i}"${months.length <= 1 ? ' disabled' : ''} title="Убрать месяц" aria-label="Убрать месяц">${icon('x')}</button>
        </div>`).join('')}
      </div>
      <div class="kb-clock-row kb-clock-calsec">
        <span class="kb-clock-sub">Дни недели (${safeNum(weekdays.length, 0)})</span>
        <button type="button" class="kb-btn kb-mini-btn" data-kb-clock="cal-wdadd"${weekdays.length >= 14 ? ' disabled' : ''}>${icon('plus')}<span>День</span></button>
      </div>
      <div class="kb-clock-calwds">
        ${weekdays.length ? weekdays.map((w, i) => `
        <div class="kb-clock-row kb-clock-calwd">
          <input type="text" class="kb-input" data-kb-clock-in="cwd-${i}" maxlength="30" value="${esc(w || '')}" placeholder="День ${i + 1}" aria-label="День недели ${i + 1}">
          <button type="button" class="kb-mini kb-clock-x" data-kb-clock="cal-wddel:${i}" title="Убрать день недели" aria-label="Убрать день недели">${icon('x')}</button>
        </div>`).join('') : '<span class="kb-muted">Без дней недели</span>'}
      </div>
      <div class="kb-clock-row kb-clock-calacts">
        <button type="button" class="kb-btn kb-mini-btn" data-kb-clock="cal-save">${icon('tick')}<span>Сохранить</span></button>
        <button type="button" class="kb-btn kb-mini-btn" data-kb-clock="cal-cancel">${icon('x')}<span>Отмена</span></button>
        <button type="button" class="kb-btn kb-mini-btn kb-clock-calreset" data-kb-clock="cal-reset" title="Отменить ручные правки календаря (время сцены сохранится)">${icon('back')}<span>Сбросить календарь</span></button>
      </div>
    </div>`;
    }
    // ближайшие праздники и личные даты: первые четыре видны сразу, остальные — «ещё»
    const evRow = e => `<li class="kb-clock-ev kb-ev2 kb-clock-${safeCls(e.kind, 'holiday')}${e.inDays === 0 ? ' kb-ev-now' : ''}" title="${esc([e.dateText, e.about].filter(Boolean).join(' — '))}">${evDateBox(e)}<span class="kb-ev-body"><span class="kb-ev-name"><span class="kb-ev-title">${esc(clockEventText(e))}</span></span>${e.about ? `<small>${esc(e.about)}</small>` : ''}</span><em class="kb-ev-in">${esc(clockWhen(e))}</em>${e.user && e.hi != null ? `<span class="kb-ev-acts"><button type="button" class="kb-mini kb-clock-x kb-ev-del" data-kb-clock="ev-edit:${e.hi}" title="Изменить эту дату" aria-label="Изменить">${icon('pen')}</button><button type="button" class="kb-mini kb-clock-x kb-ev-del" data-kb-clock="ev-del-i:${e.hi}" title="Убрать эту дату" aria-label="Убрать">${icon('x')}</button></span>` : (e.key ? `<button type="button" class="kb-mini kb-clock-x kb-ev-del" data-kb-clock="ev-del:${esc(encodeURIComponent(e.key))}" title="Убрать эту дату" aria-label="Убрать">${icon('x')}</button>` : '')}</li>`;
    const evAll = clock.upcoming || [];
    // справа — ближайшие; «ещё» раскрывается под календарём и часами двумя столбиками: правый продолжает список, слева добавляется
    const SHOWN = 3;
    const events = evAll.length ? `<ul class="kb-clock-events">${evAll.slice(0, SHOWN).map(evRow).join('')}</ul>${evAll.length > SHOWN ? `<button type="button" class="kb-clock-evtoggle${clock.evOpen ? ' on' : ''}" data-kb-clock="evmore" aria-expanded="${!!clock.evOpen}">${icon('chevron')}<span>${clock.evOpen ? 'Свернуть' : `Ещё ${evAll.length - SHOWN}`}</span></button>` : ''}` : '<p class="kb-muted kb-clock-noev">В ближайший год ничего не отмечено</p>';
    const evMore = evAll.length > SHOWN && clock.evOpen ? `<ul class="kb-clock-events kb-clock-evrest">${evAll.slice(SHOWN).map(evRow).join('')}</ul>` : '';
    // свои даты: список виден и без выставленного времени сцены
    const ed = clock.holEdit || null;
    const hmSel = ed ? ed.m : (Number(clock.holMonth) || 1);
    const userDates = clock.userDates || [];
    const myRow = u => `<li class="kb-clock-ev kb-ev2 kb-clock-canon" title="${esc([u.dateText, u.about].filter(Boolean).join(' — '))}">${evDateBox({ kind: 'canon', dateText: u.dateText })}<span class="kb-ev-body"><span class="kb-ev-name"><span class="kb-ev-title">${esc(clockEventText({ kind: u.who ? 'canon' : 'holiday', who: u.who, name: u.name }))}</span></span><small>${esc([u.about, u.year ? `только ${u.year}` : 'каждый год'].filter(Boolean).join(' · '))}</small></span><span class="kb-ev-acts"><button type="button" class="kb-mini kb-clock-x kb-ev-del" data-kb-clock="ev-edit:${u.idx}" title="Изменить свою дату" aria-label="Изменить">${icon('pen')}</button><button type="button" class="kb-mini kb-clock-x kb-ev-del" data-kb-clock="ev-del-i:${u.idx}" title="Убрать свою дату" aria-label="Убрать">${icon('x')}</button></span></li>`;
    const myList = userDates.length ? `<ul class="kb-clock-events kb-clock-mydates">${userDates.map(myRow).join('')}</ul>` : '';
    // даты, которые не попали в «ближайший год» (прошлый год или другой год разовой даты) — всё равно держим под рукой
    const shownOwn = new Set(evAll.filter(e => e.user && e.hi != null).map(e => e.hi));
    const myRest = userDates.filter(u => !shownOwn.has(u.idx));
    const myRestList = myRest.length ? `<div class="kb-clock-sub kb-clock-mysub">Свои даты вне ближайшего года</div><ul class="kb-clock-events kb-clock-mydates">${myRest.map(myRow).join('')}</ul>` : '';
    const dateForm = clock.addOpen ? `
        <div class="kb-clock-add">
          <input type="text" class="kb-input" data-kb-clock-in="hname" maxlength="60" value="${esc(ed ? ed.name : '')}" placeholder="Название — или «Кассиан: годовщина»" aria-label="Название даты">
          <div class="kb-clock-add-row">
            <input type="number" class="kb-input kb-clock-add-d" data-kb-clock-in="hd" min="1" max="31" value="${ed ? safeNum(ed.d, '') : ''}" placeholder="число" aria-label="Число">
            ${(clock.monthNames && clock.monthNames.length) ? `<select class="kb-input" data-kb-clock-in="hm" aria-label="Месяц">${clock.monthNames.map((n, i) => `<option value="${i + 1}"${i + 1 === hmSel ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}
            <input type="number" class="kb-input kb-clock-add-y" data-kb-clock-in="hyear" min="1" max="9999" value="${ed && ed.year ? safeNum(ed.year, '') : ''}" placeholder="год" title="Пусто — дата повторяется каждый год; с годом — только в этот год" aria-label="Год (необязательно)">
          </div>
          <input type="text" class="kb-input kb-clock-add-note" data-kb-clock-in="hnote" maxlength="120" value="${esc(ed ? ed.about : '')}" placeholder="Заметка: что за дата (необязательно)" aria-label="Заметка">
          <div class="kb-clock-add-row kb-clock-add-actions">
            <button type="button" class="kb-btn kb-mini-btn" data-kb-clock="hol-add">${icon(ed ? 'tick' : 'plus')}<span>${ed ? 'Сохранить' : 'Добавить'}</span></button>
            ${ed ? `<button type="button" class="kb-btn kb-mini-btn" data-kb-clock="add-cancel">${icon('back')}<span>Отменить</span></button>` : ''}
          </div>
          <div class="kb-muted kb-clock-add-hint">Праздник для всех — просто название. Личная дата героя — «Имя: что за дата». Год — только для разовой даты.</div>
        </div>` : '';
    const barContent = unset
        ? `
    <span class="kb-clock-ico">${icon('clock')}</span>
    <span class="kb-muted kb-clock-unset-txt">${clock.busy ? 'Определяю календарь и время по истории…' : 'Время не задано — нажми, чтобы выставить'}</span>
    <span class="kb-clock-chev">${icon('chevron')}</span>`
        : `
    <span class="kb-clock-ico">${icon('clock')}</span>
    <b class="kb-clock-time">${esc(clock.time)}</b>
    <span class="kb-clock-part">${esc(clock.part)}</span>
    ${clock.date ? `<span class="kb-clock-date">${esc(clock.date)}</span>` : ''}
    ${clock.wx ? `<span class="kb-clock-wx" title="${esc(clock.wx.title || '')}">${icon(clock.wx.icon)}<span>${esc(clock.wx.text)}</span></span>` : ''}
    ${today}

    <span class="kb-clock-chev">${icon('chevron')}</span>`;
    return `
<details class="kb-clock${unset ? ' kb-clock-unset' : ''}"${clock.open ? ' open' : ''}>
  <summary class="kb-clock-bar" title="${unset ? 'Задать дату и время сцены вручную или определить по истории' : 'Часы и календарь сцены'}">${barContent}
  </summary>
  <div class="kb-clock-pop">
    ${typeToggle}
    ${calEdit}
    <div class="kb-clock-cols">
      ${grid}
      <div class="kb-clock-side">
        <div class="kb-clock-sub">${unset ? 'Выставить время в истории' : 'Время в истории'}</div>
        ${clock.draftDate ? `<div class="kb-clock-chosen${changed ? ' kb-changed' : ''}">${esc(clock.draftDate)}</div>` : ''}
        <div class="kb-clock-row kb-clock-hm">
          ${clockPick('h', pad2(dh), hours, 'kb-pick-grid kb-pick-h')}
          <b class="kb-clock-colon">:</b>
          ${clockPick('mi', pad2(dmi), mins, 'kb-pick-grid kb-pick-mi')}
          <span class="kb-muted kb-clock-partof">${esc(clock.draftPart || '')}</span>
          <span class="kb-clock-applyrow">
            <button type="button" class="kb-btn kb-mini-btn kb-clock-apply" data-kb-clock="set"${changed ? '' : ' disabled'} title="Поставить это время и дату в истории" aria-label="Поставить">${icon('tick')}<span>Поставить</span></button>
            ${!unset && changed ? `<button type="button" class="kb-btn kb-mini-btn kb-clock-reset" data-kb-clock="reset" title="Вернуть как сейчас в истории" aria-label="Как было">${icon('back')}<span>Как было</span></button>` : ''}
          </span>
        </div>
        ${cal.type === 'days' ? '' : `
        <div class="kb-clock-sub kb-clock-evhead"><span class="kb-doodle-mark" aria-hidden="true"></span>Праздники и личные даты<button type="button" class="kb-mini kb-clock-addbtn${clock.addOpen ? ' on' : ''}" data-kb-clock="add-open" title="${clock.addOpen ? 'Свернуть' : 'Добавить свою дату'}" aria-expanded="${!!clock.addOpen}">${icon(clock.addOpen ? 'minus' : 'plus')}</button></div>
        ${dateForm}
        ${unset ? (myList || '<p class="kb-muted kb-clock-noev">Своих дат пока нет — нажми «＋», чтобы добавить.</p>') : events + myRestList}`}
        <button type="button" class="kb-btn kb-mini-btn kb-clock-redo${clock.busy ? ' busy' : ''}" data-kb-clock="detect"${clock.busy ? ' disabled' : ''} title="Заново составить календарь по карточке и лорбуку: месяцы, дни недели и праздники под сеттинг. Дата и время в истории останутся, свои праздники — тоже">${icon(clock.busy ? 'rotate' : 'dice')}<span>${clock.busy ? (unset ? 'Определяю…' : 'Составляю…') : (unset ? 'Определить по истории' : 'Пересобрать календарь')}</span></button>
      </div>
      ${evMore}
    </div>
  </div>
</details>`;
}

export function renderPanel({ state, settings, theme, view, busy, busyKind = '', dreamBusy = false, shopBusy = false, status, avatarFor, mains, npcKeys, persona = null, roster, rosterBusy, seenOnly = [], noChat = false, settingsHtml = '', books = [], picked = [], linked = [], working = false, off = [], live = null, attrMode = 'likes', attrOpen = false, attrMore = {}, mobile = false, clock = null, nextIn = 0, showcase = null, ignored = [], giftTo = 'owner', love = null, rumors = null, memes = null, nights = true, wishBusy = '', noteBusy = '', histOpen = {}, carDir = '', spoilersOpen = {}, isGroup = false, story = null }) {
    const prevSpoilers = SPOILERS;
    SPOILERS = { on: !!(settings && settings.spoilers), open: spoilersOpen || {} };
    try {
    REL_THEME = theme;
    HIST_OPEN = histOpen || {};
    CAL_NOW = clock && clock.cal ? clock.cal : null;
    MULTI_NOW = !!(roster && roster.multi);
    WISH_BUSY = wishBusy || '';
    LOVE = love;
    NEXT_IN = nextIn;
    // showcase: { got, sel, fresh } — витрина этого чата
    CASE_BTN = showcase && !noChat ? { on: view === 'showcase', fresh: showcase.fresh || 0 } : null;

    setIconTheme(theme);
    const L = themeLabels(theme, 'm');
    // дневники, записанные до «настроения как в Симс», пересчитываем при первом показе
    for (const c of Object.values((state && state.characters) || {})) if (c && !c.moodCalc && Array.isArray(c.moodlets)) settleMood(c);
    if (view === 'settings') {
        return `
<div class="kb-book">
  <div class="kb-float-close"><button type="button" class="kb-close kb-close-float" title="Закрыть дневник" aria-label="Закрыть дневник">${icon('x')}</button></div>
  <div class="kb-margin" aria-hidden="true"></div>
  ${renderHeader(settings, theme, busy, true)}
  <div class="kb-settings-head"><span class="kb-label">${esc(L.settings)}</span><button type="button" class="kb-back kb-gear">${icon('back')}<span>к дневнику</span></button></div>
  <div class="kb-body">${settingsHtml}</div>
</div>`;
    }
    if (noChat) {
        return `
<div class="kb-book">
  <div class="kb-float-close"><button type="button" class="kb-close kb-close-float" title="Закрыть дневник" aria-label="Закрыть дневник">${icon('x')}</button></div>
  <div class="kb-margin" aria-hidden="true"></div>
  ${renderHeader(settings, theme, false)}
  <div class="kb-body"><div class="kb-empty">${esc(L.noChat)}</div></div>
  ${footHtml()}
</div>`;
    }
    const opts = { manualTurns: settings.moodMode === 'manual' ? settings.moodTurns : null, dreamBusy, points: settings.points !== false, attrMode, attrOpen, attrMore, collapsed: settings.collapsed || {}, blockOrder: settings.blockOrder || null, noteBusy, clock, now: clock && clock.t ? clock.t : null };
    const showNpc = settings.showNpc !== false;
    let body;
    let current = null;
    let topStatus = '';
    let personaNote = false;
    // пока дневник ни разу не заполнялся — на всех вкладках (персонаж, НПС, твой герой) одна и та же подсказка
    const diaryEmpty = !(state.order || []).some(k => state.characters[k]);
    if (view === 'web') {
        body = renderWeb({ state, theme, roster, persona, mains });
    } else if (view === 'showcase' && showcase) {
        body = renderShowcase({ state, theme, got: showcase.got || [], sel: showcase.sel || '', fold: showcase.fold || {}, art: showcase.art !== false, artBusy: showcase.artBusy || '', view: showcase.view || 'list' });
    } else if (diaryEmpty && /^(main:|npc|me:)/.test(view)) {
        body = renderWaiting(mains[0] || '', settings, theme, roster, story);
    } else if (view === 'npc' && showNpc) {
        const pc0 = persona && state.characters[persona.key];
        body = renderNpcList({ state, npcKeys, roster, rosterBusy, avatarFor, seenOnly, personaName: (persona && persona.name) || '', personaG: genderOf(pc0 && pc0.g, (persona && persona.name) || '', ''), clock, ignored });
    } else if (view.startsWith('npc:') && showNpc && state.characters[view.slice(4)] && (isHearsay(state.characters[view.slice(4)]) || isDead(state.characters[view.slice(4)], roster && roster.find ? roster.find(view.slice(4)) : null))) {
        const key = view.slice(4);
        const c = state.characters[key];
        const entry = roster && roster.find ? roster.find(key) : null;
        current = key;
        const LL = themeLabels(theme, genderOf(c.g && c.g !== 'n' ? c.g : (entry && entry.g), c.name, (entry && entry.who) || c.who || ''));
        const hearsay0 = isHearsay(c);
        // знакомый понаслышке: «кто это» — только то, что знает персона, без лорбука
        const who = c.whoManual ? (c.who || '') : (hearsay0 ? (c.who || '') : ((entry && entry.who) || c.who || ''));
        const g = genderOf(c.g && c.g !== 'n' ? c.g : (entry && entry.g), c.name, who);
        const pName = (persona && persona.name) || 'твой герой';
        const pc0 = persona && state.characters[persona.key];
        const pg = genderOf(pc0 && pc0.g, (persona && persona.name) || '', '');
        const mainName = (mains[0] && state.characters[mains[0]] && state.characters[mains[0]].name) || mains[0] || '';
        const aliases = shownAliases(entry);
        const heard = c.heard || [];
        const dead = isDead(c, entry);
        const hearsay = isHearsay(c);
        const npcSid = spoilerId('npc_who', c.name);
        const hideDead = dead && !hearsay && isSpoilerHidden(npcSid);
        const why = hideDead
            ? `Подробности скрыты стикером «Спойлер» — отдерни его выше, если хочешь узнать.`
            : (dead
                ? `${esc(c.name)} нет в живых, поэтому настроения, желаний и отношения здесь нет — только память о ${gw(g, 'нём', 'ней', 'нём')}.`
                : `${esc(pName)} с ${gw(g, 'ним', 'ней', 'ним')} лично не ${gw(pg, 'встречался', 'встречалась', 'встречался')}, поэтому отношения к тебе здесь нет. Когда они познакомятся в сцене, дневник заведёт полную запись — или заведи её сейчас: характер, желания, страхи, мечта.`);
        const whoisInner = `
      <div class="kb-whois-text">${who ? ce(who) : `<span class="kb-muted">${hearsay ? `${esc(pName)} знает только имя` : 'Пока неизвестно'}</span>`}</div>
      ${!hearsay && entry && entry.rel && mainName ? `<div class="kb-whois-traits"><span class="kb-muted">Связь:</span> ${esc(entry.rel)} · ${esc(mainName)}</div>` : ''}`;
        body = `${roster && roster.multi && !c.dead ? `<div class="kb-multi-bar kb-multi-npc">${icon('users')}<span>Персонаж мультибота · сейчас в НПС</span><button type="button" class="kb-mini-btn kb-btn" data-kb-promote="${esc(key)}" title="Сделать ${esc(c.name)} главным героем: встанет в карусель наверху, с полным дневником">${icon('star')}<span>сделать главным</span></button></div>` : ''}
<button type="button" class="kb-back kb-back-npc" data-kb-view="npc">${icon('back')}<span>все НПС</span></button>
<section class="kb-dossier kb-dossier-tight kb-dossier-heard${dead && !hideDead ? ' kb-dead' : ''}">
  <span class="kb-tape" aria-hidden="true"></span>
  ${dead && !hideDead ? '<span class="kb-dead-mark kb-dead-mark-lg" aria-hidden="true"></span>' : ''}
  <div class="kb-dossier-face">${npcBadge(badgeInfo(c, entry), 'kb-badge-lg')}</div>
  <div class="kb-dossier-main">
    <div class="kb-npc-title${nameFit(c.name)}">${esc(c.name)}${editBtn('name', 'Переименовать')}</div>
    ${aliases.length ? `<div class="kb-npc-aka">Ещё зовут: ${esc(aliases.join(', '))}${editBtn('aliases', 'Править имена и прозвища')}</div>` : ''}
    <div class="kb-dossier-meta">${dead && !hideDead ? `<span class="kb-heard-chip kb-dead-chip">${icon('feather')}<span>нет в живых</span></span>` : ''}${hearsay ? `<span class="kb-heard-chip" title="${esc(pName)} и ${esc(c.name)} лично не встречались: ${esc(pName)} знает о ${gw(g, 'нём', 'ней', 'нём')} только по рассказам">${icon('feather')}<span>лично не знакомы — ${esc(pName)} знает понаслышке</span></span>` : ''}</div>
    <div class="kb-whois">
      <span class="kb-whois-tag">${esc(LL.whois)}${editBtn('who', 'Править «кто это»')}</span>
      ${!hearsay && who ? spoilerWrap(npcSid, whoisInner, { cls: 'kb-sp-whois' }) : whoisInner}
    </div>
  </div>
</section>
<div class="kb-grid"><section class="kb-block kb-b-heard">
  <div class="kb-block-head"><span class="kb-label">Что ${esc(pName)} о ${gw(g, 'нём', 'ней', 'нём')} знает</span></div>
  ${heard.length ? `<ul class="kb-heard-list">${heard.map((h, i) => `<li><span>${ce(h.fact)}</span>${h.from ? `<small class="kb-muted">${esc(h.from)}</small>` : ''}<button type="button" class="kb-mini kb-heard-x" data-kb-del="heard:${i}" title="Убрать: ${esc(pName)} этого не знает" aria-label="Убрать">${icon('x')}</button></li>`).join('')}</ul>` : `<p class="kb-muted">Пока только имя: подробностей ${esc(pName)} не ${gw(pg, 'слышал', 'слышала', 'слышал')}.</p>`}
  <p class="kb-muted kb-heard-note">${why}</p>
  <div class="kb-heard-acts">
    ${hearsay ? `<button type="button" class="kb-btn kb-mini-btn" data-kb-npc-study="${esc(c.name)}" title="Дневник прочитает карточку, лорбук и чат и заполнит полную запись: характер, желания, страхи, мечта. Отношение к тебе появится после встречи">${icon('feather')}<span>Заполнить ${gw(g, 'его', 'её', 'его')} дневник</span></button><button type="button" class="kb-btn kb-mini-btn" data-kb-met="${esc(key)}:1" title="${esc(pName)} и ${esc(c.name)} уже встречались — дневник станет обычным, с отношением к тебе">${icon('tick')}<span>Они знакомы лично</span></button>` : ''}
    ${dead && !hideDead ? `<button type="button" class="kb-btn kb-mini-btn" data-kb-dead="${esc(key)}:0">${icon('back')}<span>${gw(g, 'Он жив', 'Она жива', 'Жив')}</span></button>` : ''}
  </div>
</section></div>`;
    } else if (view.startsWith('npc:') && showNpc && state.characters[view.slice(4)]) {
        const key = view.slice(4);
        const c = state.characters[key];
        const entry = roster && roster.find ? roster.find(key) : null;
        current = key;
        const LL = themeLabels(theme, genderOf(c.g && c.g !== 'n' ? c.g : (entry && entry.g), c.name, (entry && entry.who) || c.who || ''));
        const who = c.whoManual ? (c.who || '') : ((entry && entry.who) || c.who || '');
        const loreTraits = (entry && entry.traits) || [];
        const aliases = shownAliases(entry);
        const whoisInner = `
      <div class="kb-whois-text">${who ? ce(who) : '<span class="kb-muted">Пока неизвестно</span>'}</div>
      ${loreTraits.length ? `<div class="kb-whois-traits"><span class="kb-muted">${esc(LL.whoisTraits)}:</span> ${esc(loreTraits.join(', '))}</div>` : ''}`;
        body = `
<button type="button" class="kb-back kb-back-npc" data-kb-view="npc">${icon('back')}<span>все НПС</span></button>
${roster && roster.multi && !c.dead ? `<div class="kb-multi-bar kb-multi-npc">${icon('users')}<span>Персонаж мультибота · сейчас в НПС</span><button type="button" class="kb-mini-btn kb-btn" data-kb-promote="${esc(key)}" title="Сделать ${esc(c.name)} главным героем: встанет в карусель наверху, с полным дневником">${icon('star')}<span>сделать главным</span></button></div>` : ''}
<section class="kb-dossier kb-dossier-tight">
  <span class="kb-tape" aria-hidden="true"></span>
  <div class="kb-dossier-face">${npcBadge(badgeInfo(c, entry), 'kb-badge-lg')}</div>
  <div class="kb-dossier-main">
    <div class="kb-npc-title${nameFit(c.name)}">${esc(c.name)}${editBtn('name', 'Переименовать')}${titleFace(c)}</div>
    ${aliases.length ? `<div class="kb-npc-aka">Ещё зовут: ${esc(aliases.join(', '))}${editBtn('aliases', 'Править имена и прозвища')}</div>` : ''}
    <div class="kb-dossier-meta">${c.mood ? `<span class="kb-dossier-mood">${esc(LL.moodLead)} <span class="kb-hl kb-hl-main">${esc(c.mood)}</span></span>` : ''}${tabBorn(c, clock, key)}</div>
    <div class="kb-whois">
      <span class="kb-whois-tag">${esc(LL.whois)}${editBtn('who', 'Править «кто это»')}${aliases.length ? '' : editBtn('aliases', 'Добавить имена и прозвища')}</span>
      ${who || loreTraits.length ? spoilerWrap(spoilerId('npc_who', c.name), whoisInner, { cls: 'kb-sp-whois' }) : whoisInner}
    </div>
    <div class="kb-dossier-acts"><button type="button" class="kb-heard-toggle" data-kb-dead="${esc(key)}:1" title="Отметить, что ${esc(c.name)} нет в живых: карточка станет серой, настроение и желания уберутся">нет в живых?</button>${persona ? `<button type="button" class="kb-heard-toggle" data-kb-met="${esc(key)}:0" title="Если ${esc(persona.name)} и ${esc(c.name)} лично не встречались — дневник оставит только то, что о ${esc(c.name)} слышно">не знакомы лично?</button>` : ''}</div>
  </div>
</section>
${renderCharacter(c, settings.modules, theme, Object.assign({ key, npc: true }, opts))}`;
    } else if (view.startsWith('me:')) {
        const key = view.slice(3);
        const pc = key && state.characters[key];
        const bot = mains[0] && state.characters[mains[0]];
        const botName = (bot && bot.name) || mains[0] || '';
        const botG = genderOf(bot && bot.g, botName, bot && bot.who);
        if (pc) {
            current = key;
            personaNote = true;
            body = `${renderCharacter(pc, settings.modules, theme, Object.assign({ key, persona: true, botName, botG, rumors, memes, nights, relOf: bot || null }, opts))}`;
            if (settings.vkMusic !== false) topStatus = vkStatus(pc);
        } else {
            body = `<div class="kb-waiting"><div class="kb-waiting-text"><p>${(() => { const pg = genderOf('n', (persona && persona.name) || '', ''); const his = gw(pg, 'его', 'её', 'его'); return `Дневник твоего героя заполнится после следующего разбора: ${his} настроение, желания, страхи, мечта, черты и то, как ${gw(pg, 'он', 'она', 'герой')} относится к ${gw(botG, 'нему', 'ней', 'персонажу')}${botName ? ` (${esc(botName)})` : ''}.`; })()} Описание персоны и её лорбук дневник прочитает при «Лорбук» и «Всё сразу».</p>${(() => {
                // персону сменили посреди истории: прежний герой игрока остаётся в дневнике обычным персонажем
                const prev = state.order.map(k => state.characters[k]).find(x => x && (x.persona || x.wasPersona) && x.name && !(persona && persona.name && String(x.name).toLowerCase() === String(persona.name).toLowerCase()));
                return prev ? `<p class="kb-muted">Похоже, ты сменила персону. ${esc(prev.name)} остаётся в дневнике обычным персонажем — среди НПС, а у новой персоны${persona && persona.name ? ` — ${esc(persona.name)} —` : ''} будет свой дневник. Вернёшься к прежней персоне — её дневник продолжится с того же места.</p>` : '';
            })()}<p class="kb-muted">Он только для тебя: на ответы бота не влияет. Выключить можно в настройках, раздел «Главное».</p></div></div>`;
        }
    } else if (view.startsWith('shop:') && state.characters[view.slice(5)]) {
        const key = view.slice(5);
        const pKey = (persona && persona.key) || null;
        body = renderShop(state.characters[key], theme, key, { shopBusy, purse: settings.points !== false ? purseOf(state) : null, personaName: (persona && persona.name) || '', personaOwned: pKey ? (state.characters[pKey].collection || []).map(x => x.title) : [], buyOne: settings.buyOne !== false });
    } else if (view.startsWith('main:') && state.characters[view.slice(5)]) {
        current = view.slice(5);
        body = renderCharacter(state.characters[current], settings.modules, theme, Object.assign({ key: current, first: current === mains[0], rumors, memes, nights }, opts));
        if (settings.vkMusic !== false) topStatus = vkStatus(state.characters[current]);
        if (roster && roster.multi) body = `<div class="kb-multi-bar">${icon('users')}<span>Главный герой мультибота</span><button type="button" class="kb-mini-btn kb-btn" data-kb-demote="${esc(current)}" title="Перенести ${esc(state.characters[current].name)} в НПС: вкладка уйдёт, дневник сохранится">в НПС</button></div>${body}`;
    } else if (view.startsWith('main:')) {
        body = renderWaiting(view.slice(5), settings, theme, roster, story);
    } else {
        body = `<div class="kb-empty">${esc(L.empty)}</div>`;
    }
    if (roster && roster.multi && roster.at && !roster.picked && /^(main:|npc)/.test(view) && !(story && story.resolved === 'gm')) body = renderMainsPick(state, roster, mains) + body;
    const shopKey = settings.points !== false
        ? (view.startsWith('shop:') ? view.slice(5) : (current && state.characters[current] && !state.characters[current].persona && mains.includes(current) ? current : (mains.find(k => state.characters[k]) || null)))
        : null;
    const wallet = settings.points !== false
        ? { current: shopKey, purse: purseOf(state), list: state.order.filter(k => state.characters[k] && !state.characters[k].persona && (mains.includes(k) || (state.characters[k].points || 0) > 0)).map(k => ({ key: k, name: state.characters[k].name, points: state.characters[k].points || 0 })) }
        : null;
    const npcInfo = showNpc ? { met: npcKeys.length, known: (roster && roster.npc && roster.npc.length) || 0 } : null;
    return `
<div class="kb-book">
  <div class="kb-float-close"><button type="button" class="kb-close kb-close-float" title="Закрыть дневник" aria-label="Закрыть дневник">${icon('x')}</button></div>
  <div class="kb-margin" aria-hidden="true"></div>
  ${renderHeader(settings, theme, busy, false, wallet, shopKey ? { key: shopKey, on: view.startsWith('shop:') } : null, mobile ? analyzeButtons(busyKind, L, books, picked, linked, working || !!busyKind, off, !!persona) : '')}
  ${ROUGH_FILTER}
  ${renderTabs({ state, mains, view, avatarFor, npc: npcInfo, busyKind, persona, labels: L, books, picked, linked, working, off, noActs: mobile, clock: clock && clock.t ? clock : null, customOrder: Array.isArray(settings.blockOrder) && settings.blockOrder.length > 0, carDir, multi: !!(roster && roster.multi), canSwitchMulti: !isGroup && !diaryEmpty && !(story && story.resolved === 'gm') })}
  <div class="kb-body${live && !live.hidden ? ' kb-live-on' : ''}">${live && !live.hidden ? renderLive(live, theme, L) : ''}${live && live.hidden ? livePeek(live) : ''}${topStatus}${renderClock(clock)}${body}</div>
  ${footHtml()}
</div>`;
    } finally {
        SPOILERS = prevSpoilers;
    }
}

// Свёрнутый листок: маленький ярлычок, по нажатию листок возвращается.
function livePeek(live) {
    const secs = Math.round((Date.now() - live.t0) / 1000);
    return `<div class="kb-live kb-live-mini"><button type="button" class="kb-live-peek" data-kb-live-show title="Вернуть листок">${icon('feather')}<span>Пишу дневник · <span class="kb-live-secs">${secs}</span> с</span><span class="kb-live-dots" aria-hidden="true"><i></i><i></i><i></i></span></button></div>`;
}

// Живой листок, пока модель пишет дневник: этап, секунды, что уже готово. За ним — размытый черновик.
// Симс: смешные подсказки на листке разбора, сменяются каждые несколько секунд (свои, в духе загрузочных экранов)
export const SIMS_TIPS = [
    'Пересчитываем бабочек в животе…',
    'Взбиваем подушки для ночных снов…',
    'Ищем, куда герой спрятал свои страхи…',
    'Подметаем крошки от недосказанностей…',
    'Совет: не оставляйте НПС одних надолго — они начинают сплетничать.',
    'Полируем кристалл настроения…',
    'Сверяем желания с семейным бюджетом…',
    'Совет: если персонаж грустит, поговорите с ним. Или подарите кота.',
    'Раскладываем эмоции по полочкам…',
    'Учим черты характера вести себя прилично…',
    'Поливаем мечту жизни…',
    'Совет: чем дольше история, тем гуще слухи.',
    'Договариваемся с совестью персонажа…',
    'Заводим часы сюжета…',
    'Распутываем любовный треугольник…',
    'Выдаём НПС их маленькие мечты…',
    'Проверяем, не пригорел ли ужин в сцене…',
    'Подбираем подарок, который точно не передарят…',
    'Совет: страхи сами не уходят — их нужно прожить.',
    'Перекладываем воспоминания из коробки в коробку…',
    'Считаем, сколько раз он на тебя посмотрел…',
    'Совет: слишком много драмы утомляет даже героев.',
    'Подкручиваем шкалу симпатии…',
    'Сушим слёзы после прошлой сцены…',
    'Генерируем неловкую паузу…',
    'Прячем дневник от любопытных НПС…',
    'Совет: лучшее время для признания — когда никто не ждёт.',
    'Будим вдохновение. Оно просило ещё пять минут…',
    'Расставляем мебель в чертогах разума…',
    'Совет: желания сбываются чаще, если их записать.',
];
export const simsTipAt = (t0, now = Date.now()) => SIMS_TIPS[(Math.floor(((Number(t0) || 0) / 1000) % SIMS_TIPS.length) + Math.floor((now - (Number(t0) || now)) / 4500)) % SIMS_TIPS.length];

const LIVE_STEPS = ['prep', 'think', 'write', 'done'];
const fmtTok = n => (Number(n) || 0).toLocaleString('ru-RU');
function renderLive(live, theme, L) {
    const prepText = { chat: 'Листаю последние сообщения', catchup: 'Листаю историю чата', lore: 'Читаю карточку и лорбуки', all: 'Читаю карточку, лорбуки и чат', roster: 'Ищу, кто живёт в этом мире', rewards: 'Дневник записан' }[live.kind] || 'Собираю, что было';
    const steps = [
        ['prep', prepText],
        ['think', live.thinking ? 'Модель размышляет' : 'Модель думает'],
        ['write', live.kind === 'roster' ? 'Модель составляет список' : (live.kind === 'rewards' ? 'Подбираю награды в лавку' : 'Модель пишет дневник')],
        ['done', 'Раскладываю по страницам'],
    ];
    const at = Math.max(0, LIVE_STEPS.indexOf(live.stage));
    const secs = Math.round((Date.now() - live.t0) / 1000);
    const delay = `style="animation-delay:-${((Date.now() - live.t0) / 1000).toFixed(2)}s"`;
    const list = steps.map(([k, text], i) => `<li class="kb-live-step${i < at ? ' done' : (i === at ? ' now' : '')}"><span class="kb-live-dot" aria-hidden="true">${i < at ? icon('tick') : ''}</span><span>${esc(text)}${i === at ? '<span class="kb-live-dots" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}</span></li>`).join('');
    // календарь и время истории узнаются параллельно с разбором — отдельной строкой
    const calStep = live.calendar ? `<li class="kb-live-step${live.calendar === 'done' ? ' done' : ' now'}"><span class="kb-live-dot" aria-hidden="true">${live.calendar === 'done' ? icon('tick') : ''}</span><span>Узнаю календарь и время истории${live.calendar === 'done' ? '' : '<span class="kb-live-dots" aria-hidden="true"><i></i><i></i><i></i></span>'}</span></li>` : '';
    const chars = (live.chars || []).map(c => `<li class="kb-live-char"><b>${esc(c.name)}</b>${c.mood ? ` <span class="kb-muted">— ${esc(c.mood)}</span>` : ''}${c.parts.length ? `<span class="kb-live-parts">${c.parts.map(p => `<span class="kb-live-part">${esc(p)}</span>`).join('')}</span>` : ''}</li>`).join('');
    return `
    <div class="kb-live" role="status" aria-live="polite">
      <div class="kb-live-card" ${delay}>
        <span class="kb-tape" aria-hidden="true"></span>
        <div class="kb-live-head">
          ${theme === 'vk' ? `<span class="kb-vk-st kb-vk-sheet kb-vk-st-${VK_LOAD.sheet}" aria-hidden="true"></span>` : ''}${theme === 'sims' ? `<span class="kb-sims-spin" ${delay} aria-hidden="true"></span>` : ''}<span class="kb-live-title">${esc(L.analyzing || 'Записываю')}</span>
          ${theme === 'icq' ? `<div class="kb-runner" aria-hidden="true"><span class="kb-runner-go" ${delay}>${smileHtml('cw', 'kb-play')}</span></div>` : ''}
          <span class="kb-live-time"><span class="kb-live-secs">${secs}</span> с</span>
          <button type="button" class="kb-mini kb-mini-stop kb-live-stop" data-kb-stop title="Остановить: модель перестанет думать и писать, дневник останется как был" aria-label="Остановить">${icon('stop')}</button>
          <button type="button" class="kb-mini kb-live-hide" data-kb-live-hide title="Свернуть листок: разбор продолжится" aria-label="Свернуть">${icon('x')}</button>
        </div>
        ${theme === 'sims' ? `<div class="kb-sims-tip" aria-hidden="true">${esc(simsTipAt(live.t0))}</div>` : ''}
        <svg class="kb-live-scribble" viewBox="0 0 220 14" preserveAspectRatio="none" aria-hidden="true"><path ${delay} d="M2 8c14-6 22 5 36 0s22-6 36 0 22 5 36 0 22-6 36 0 22 5 36 0 20-5 34 0"/></svg>
        <div class="kb-live-scroll">
          <ol class="kb-live-steps">${list}${calStep}</ol>
          ${chars ? `<ul class="kb-live-chars">${chars}</ul>` : ''}
        </div>
        ${live.est || live.len ? `<div class="kb-live-len kb-muted">${live.est ? `<span title="Примерно: русский текст — около 3 знаков на токен">Запрос ≈ ${fmtTok(live.est.prompt)} ток. · ответ до ${fmtTok(live.est.limit)}${live.est.auto ? ' (подобрано само)' : ''}</span>` : ''}${live.len ? `<span>Написано ~${Math.round(live.len / 5)} слов ≈ ${fmtTok(Math.round(live.len / 3.2))} ток.</span>` : ''}</div>` : ''}
      </div>
    </div>`;
}

// Всплывашка в стиле темы.
export function renderToast(ev, theme) {
    setIconTheme(theme);
    if (ev.type === 'achievement') {
        // в стиле темы, а цвет — по достоинству: бронза, серебро, золото
        const tier = ['bronze', 'silver', 'gold'].includes(ev.tier) ? ev.tier : 'bronze';
        return `
<div class="kb-toast-card kb-ev-achievement kb-ach-toast kb-tier-${tier}" role="status">
  <span class="kb-tape" aria-hidden="true"></span>
  <span class="kb-toast-icon kb-ach-medal">${achIcon(ev.icon)}</span>
  <div class="kb-toast-body">
    <div class="kb-toast-kicker">${esc(toastKicker(theme, 'achievement', 'Достижение!'))}</div>
    <div class="kb-toast-who">${esc(ev.text)}</div>
    ${ev.desc ? `<div class="kb-toast-text">${esc(ev.desc)}</div>` : ''}
    <div class="kb-ach-tierline">${Array.from({ length: TIER_STARS[tier] }, () => icon('star')).join('')}<span>${esc(TIER_NAMES_RU[tier])}${ev.kind && Object.hasOwn(ACH_KINDS, ev.kind) ? ` · ${esc(ACH_KINDS[ev.kind])}` : ''}</span></div>
  </div>
  <button type="button" class="kb-toast-close" aria-label="Закрыть">${icon('x')}</button>
</div>`;
    }
    const RK = { whisper: 'Шепчутся', report: 'Донесение', dialog: 'Подслушано', news: 'В газете', herald: 'Объявление', post: 'В сети', note: 'Записка' };
    const kicker = ev.type === 'rumor' && ev.rumor && RK[ev.rumor.form] ? RK[ev.rumor.form] : toastKicker(theme, ev.type, eventTitle(ev));
    return `
<div class="kb-toast-card kb-ev-${safeCls(ev.type, 'note')}" role="status">
  <span class="kb-tape" aria-hidden="true"></span>
  <span class="kb-toast-icon">${pictIcon(ev.icon || EVENT_ICONS[ev.type] || 'star')}</span>
  <div class="kb-toast-body">
    <div class="kb-toast-kicker">${esc(kicker)}</div>
    <div class="kb-toast-who">${esc(ev.who)}</div>
    ${ev.type === 'rumor' && ev.rumor && ev.rumor.form ? `<div class="kb-toast-text kb-toast-rumor">${rumorBody(ev.rumor)}</div>` : (ev.type === 'meme' && ev.meme ? `<div class="kb-toast-text kb-toast-meme">${memeBody(ev.meme)}</div>` : `<div class="kb-toast-text">${ce(eventText(ev))}</div>`)}
    ${ev.points ? `<div class="kb-toast-points">+${esc(String(ev.points))} ${icon(currencyIcon(theme))}<span>${esc(themeLabels(theme, 'm').currency || '')}</span></div>` : ''}
    ${ev.claim ? `<div class="kb-toast-points kb-toast-claim">${icon('gift')}<span>Награда ждёт в дневнике: +${esc(String(ev.claim))}</span> ${icon(currencyIcon(theme))}</div>` : ''}
  </div>
  <button type="button" class="kb-toast-close" aria-label="Закрыть">${icon('x')}</button>
</div>`;
}

// Инфоблок над чатом: одна тонкая строка в стиле темы, по нажатию — подробности.
// model: { clock, cast: [{ name, mood, face, face2, feels: [{ e, w }] , persona }], show: { time, date, weather, events, moods } }
export function renderInfobarHtml(model, theme, open = false, tab = '') {
    setIconTheme(theme);
    const { clock, cast = [], show = {}, changes = [], rumor = null, meme = null } = model || {};
    // листочек: сверху крупно время (и значки справа), ниже мелко дата, погода и праздник, ещё ниже — герои по строке
    let top = '';
    const parts = [];
    if (!(clock && clock.t) && show.clockOn !== false && (show.time !== false || show.date !== false)) {
        top = `<span class="kb-ib-time kb-ib-notime" title="Дневник пока не понял, когда идёт сцена. Время появится, когда в истории прозвучит дата или время — или задай его в дневнике, над блоками.">${icon('clock')}<em>время сцены не определено</em></span>`;
    }
    if (clock && clock.t) {
        if (show.time !== false) top = `<span class="kb-ib-time">${icon('clock')}<b>${esc(clock.time)}</b><em>${esc(clock.part)}</em></span>`;
        if (show.date !== false && clock.date) parts.push(`<span class="kb-ib-date">${esc(clock.date)}</span>`);
        if (show.weather !== false && clock.wx) parts.push(`<span class="kb-ib-wx"${clock.wx.title ? ` title="${esc(clock.wx.title)}"` : ''}>${icon(clock.wx.icon)}<span>${esc(clock.wx.text)}</span></span>`);
        if (show.events !== false && clock.today && clock.today.length) parts.push(`<span class="kb-ib-today">${calIcon(clock.today[0].kind)}<span>${esc(clockEventText(clock.today[0]))}${clock.today.length > 1 ? ` +${clock.today.length - 1}` : ''}</span></span>`);
    }
    const faces = show.moods !== false ? cast.filter(p => p.mood || p.rel).map(p => {
        const face = safeFace(p.face);
        const face2 = p.face2 ? safeFace(p.face2, '') : '';
        const style = face2 ? ` style="--face-bg2: var(--fb-${face2}); --face-ink2: var(--fi-${face2})"` : '';
        const chip = `<span class="kb-ib-who kb-face-${face}${p.persona ? ' kb-ib-me' : ''}" title="${esc(`${p.name} — ${p.mood}`)}"${style}>${faceIcon(face, '', true)}<span class="kb-ib-name">${esc(ibShortName(p.name))}</span><span class="kb-ib-mood">${esc(p.mood)}</span></span>`;
        // справа от героя — его шкалы дружбы и романтики к тебе (ноль посередине, как в дневнике)
        const mini = (cls, ic, label, v) => {
            const n = Math.max(-100, Math.min(100, Math.round(Number(v) || 0)));
            const tone = n <= -10 ? 'neg' : (n < 10 ? 'mid' : 'pos');
            return `<span class="kb-ib-rel ${cls} kb-rel-${tone}" title="${esc(`${label}: ${n > 0 ? '+' + n : n}`)}">${icon(ic)}<span class="kb-ib-rlabel">${label}</span><span class="kb-ib-rtrack"><span class="kb-ib-rfill" style="left:${n < 0 ? 50 + n / 2 : 50}%;width:${Math.abs(n) / 2}%"></span></span><b>${n > 0 ? '+' + n : (n < 0 ? '−' + -n : '0')}</b></span>`;
        };
        const rel = show.rel !== false && p.rel ? `<span class="kb-ib-rels" data-who="${esc(ibShortName(p.name))}">${p.status ? `<span class="kb-ib-rstatus">${icon('heart')}<span>${esc(p.status)}</span></span>` : ''}${mini('kb-ib-rfr', 'handshake', 'Дружба', p.rel.friend)}${mini('kb-ib-rro', 'heart', 'Романтика', p.rel.romance)}</span>` : '';
        return { chip, rel };
    }) : [];
    // слева столбиком — кто как себя чувствует, справа столбиком — шкалы; оба столбика по центру друг друга
    const relCol = faces.map(x => x.rel).filter(Boolean);
    const castHtml = faces.length ? `<span class="kb-ib-cast${relCol.length ? ' kb-ib-cast2' : ''}"><span class="kb-ib-chips">${faces.map(x => x.chip).join('')}</span>${relCol.length ? `<span class="kb-ib-relcol${relCol.length > 1 ? ' kb-ib-relmany' : ''}">${relCol.join('')}</span>` : ''}</span>` : '';
    if (!top && !parts.length && !faces.length && !rumor && !meme) return '';
    // подробности: то, что есть в дневнике, коротко — настроение уже видно в строке, здесь не повторяем
    // развёрнуто: герои вкладками, у выбранного — по строке на раздел
    const chg = show.changes !== false ? changes : [];
    const CHG = { want: 'хочет', fear: 'боится', att: 'к тебе', trait: 'черта', life: 'брак и дети' };
    const chgLi = x => `<li class="kb-ib-chg-${esc(x.kind)}${x.sign === '−' || x.sign === '✓' ? ' kb-ib-chg-off' : ''}"><b class="kb-ib-sign">${esc(x.sign)}</b><span class="kb-ib-chg-kind">${esc(x.sign === '✓' ? 'сбылось' : (x.sign === '−' && x.kind === 'fear' ? 'страх ушёл' : CHG[x.kind] || ''))}</span><span class="kb-ib-txt" title="${esc(x.text)}">${esc(x.text)}</span></li>`;
    // «новое после ответа» — у каждого героя своё, во вкладке героя
    const people = cast.map(p => ({ p, rows: ibRows(p, show), chg: chg.filter(x => x.who === ibShortName(p.name)) })).filter(x => x.rows.length || x.chg.length);
    const cur = people.find(x => x.p.key === tab) || people[0];
    const soon = show.soon !== false && show.events !== false && clock && clock.upcoming ? clock.upcoming.filter(e => e.inDays > 0).slice(0, 3) : [];
    const evs = soon.map(e => `<span class="kb-ib-ev">${calIcon(e.kind)}<b>${esc(e.dateText)}</b> ${esc(clockEventText(e))} <em>${esc(clockWhen(e))}</em></span>`).join('');
    // слух и мем к этому ответу — отдельным рядом под героями
    const world = [];
    if (rumor) world.push(`<div class="kb-ib-sec kb-ib-rumor"><span class="kb-ib-sec-cap">${icon('chat')}Слух</span><span class="kb-ib-wtxt">${rumor.source || rumor.who ? `<b>${esc(rumor.source || rumor.who)}:</b> ` : ''}${esc(rumorPlainIb(rumor))}</span></div>`);
    if (meme) world.push(`<div class="kb-ib-sec kb-ib-memesec"><span class="kb-ib-sec-cap">${icon('joy')}Мем</span><div class="kb-ib-meme kb-meme kb-mf-${esc(meme.format || 'macro')}">${memePost(meme, memeBody(meme))}</div></div>`);
    const more = people.length || evs || world.length;
    let body = '';
    if (more && open) {
        const tabs = people.map(({ p, chg: pc }) => {
            const on = cur && p.key === cur.p.key;
            return `<button type="button" class="kb-ib-tab${on ? ' on' : ''}${people.length > 1 ? '' : ' solo'}${p.persona ? ' kb-ib-tab-me' : ''}" data-kb-ib-tab="${esc(p.key)}" aria-pressed="${on}"><span>${esc(ibShortName(p.name))}</span>${pc.length ? `<i class="kb-ib-tabnew" title="Новое после ответа: ${pc.length}">${pc.length}</i>` : ''}</button>`;
        }).join('<span class="kb-ib-tabsep" aria-hidden="true"></span>');
        body = `
<div class="kb-ib-more">
  ${cur ? `<div class="kb-ib-tabs${people.length === 2 ? ' kb-ib-tabs2' : ''}">${tabs}</div>
  ${cur.rows.length ? `<dl class="kb-ib-rows">${cur.rows.join('')}</dl>` : ''}
  ${cur.chg.length ? `<div class="kb-ib-sec kb-ib-chg"><span class="kb-ib-sec-cap" title="Что изменилось у ${esc(ibShortName(cur.p.name))} в дневнике после этого ответа">${icon('sparkle')}Новое после ответа</span><ul>${cur.chg.map(chgLi).join('')}</ul></div>` : ''}` : ''}
  ${evs ? `<div class="kb-ib-sec kb-ib-soon"><span class="kb-ib-sec-cap">${icon('calendar')}Скоро</span><span class="kb-ib-evs">${evs}</span></div>` : ''}
  ${world.length ? `<div class="kb-ib-world${world.length > 1 ? ' kb-ib-world2' : ''}">${world.join('')}</div>` : ''}
  ${cur ? `<div class="kb-ib-foot"><button type="button" class="kb-ib-open" data-kb-ib-open="${esc(cur.p.key)}">подробнее в дневнике ${icon('arrowright')}</button></div>` : ''}
</div>`;
    }
    const flags = `${rumor ? `<span class="kb-ib-flag" title="После этого ответа пошёл слух — разверни">${icon('chat')}</span>` : ''}${meme ? `<span class="kb-ib-flag" title="К этому ответу есть мем — разверни">${icon('joy')}</span>` : ''}`;
    const end = chg.length || more ? `<span class="kb-ib-end">${flags}${chg.length ? `<span class="kb-ib-chgcount" title="Изменилось в дневнике после этого ответа: ${chg.length}">${icon('sparkle')}${chg.length}</span>` : ''}${more ? `<span class="kb-ib-chev">${icon('chevron')}</span>` : ''}</span>` : '';
    return `<div class="kb-ib-note${open && body ? ' kb-open' : ''}">
<div class="kb-ib-bar${open ? ' kb-open' : ''}" role="button" tabindex="0" aria-expanded="${open ? 'true' : 'false'}" title="Клубок: нажми — подробности">
  <span class="kb-ib-top">${top || '<span></span>'}${end}</span>
  ${parts.length ? `<span class="kb-ib-line">${parts.join('<span class="kb-ib-sep" aria-hidden="true"></span>')}</span>` : ''}
  ${castHtml}
</div>${body}</div>`;
}

// «пятница, 15 августа 1997» → «15 августа»
function ibDay(d) {
    return String(d || '').replace(/^[^,\d]+,\s*/, '').replace(/\s+\d{3,4}(\s*г\.?)?\s*$/, '').trim();
}

// Только то, что меняется по ходу истории (мечта, черты и вкусы — в дневнике).
// Строки раздела: подпись слева, одна запись справа в одну строку (целиком — в подсказке и в дневнике), остальные — «+N»
function ibRows(p, show) {
    const rows = [];
    const row = (cls, cap, items, lead = '', capTag = '') => {
        const list = (Array.isArray(items) ? items : [items]).map(t => String(t || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
        if (!list.length && !lead && !capTag) return;
        const extra = list.length > 1 ? `<span class="kb-ib-plus" title="${esc(list.slice(1).join('\n'))}">+${list.length - 1}</span>` : '';
        rows.push(`<div class="kb-ib-row ${cls}"><dt class="kb-ib-cap"><span>${esc(cap)}</span>${capTag}</dt>${list[0] ? `<dd class="kb-ib-val" title="${esc(list[0])}">${lead}<span class="kb-ib-txt">${esc(list[0])}</span>${extra}</dd>` : ''}</div>`);
    };
    if (show.attitude && (!p.persona || p.attCap)) row('kb-ib-r-att', p.persona ? p.attCap : 'К тебе', p.attitude, '', p.chem ? `<b class="kb-ib-chem kb-ib-chem-${esc(p.chemTone || 'mid')}">${esc(p.chem)}</b>` : '');
    if (show.wants) row('kb-ib-r-wants', 'Хочет', p.wants);
    if (show.fears) row('kb-ib-r-fears', 'Боится', p.fears);
    if (show.night && p.night) row('kb-ib-r-night', 'Сон', p.night.text, p.night.date ? `<em class="kb-ib-when">${esc(ibDay(p.night.date))}</em>` : '');
    if (show.feels && p.feels && p.feels.length) row('kb-ib-r-feels', 'Чувства', p.feels.map(f => `${f.e}${f.why ? ` — ${f.why}` : ''}`));
    if (show.dream && p.dream) row('kb-ib-r-dream', 'Мечта', p.dream);
    if (show.traits && p.traits && p.traits.length) row('kb-ib-r-traits', 'Черты', p.traits.join(', '));
    if (show.life && p.life) row('kb-ib-r-life', 'Брак и дети', p.life);
    return rows;
}

export function ibShortName(n) {
    const w = String(n || '').trim().split(/\s+/);
    return w[0] || '';
}

// Сводка событий после разбора: верхние три строки видны сразу, остальные — по «подробнее».
export function renderGroupToast(items, theme) {
    setIconTheme(theme);
    const rows = items.map((ev, i) => `<li class="kb-group-row${i >= 3 ? ' kb-group-extra' : ''}" data-kb-ev="${i}"><span class="kb-group-ic">${pictIcon(ev.icon || EVENT_ICONS[ev.type] || 'star')}</span><span class="kb-group-line"><b>${esc(ev.who || '')}</b> <em>${esc(eventTitle(ev))}</em> ${ce(eventText(ev))}</span></li>`).join('');
    const more = items.length > 3 ? items.length - 3 : 0;
    const label = `подробнее · ещё ${more}`;
    const pts = items.reduce((n, ev) => n + (Number(ev.points) || 0), 0);
    return `
<div class="kb-toast-card kb-ev-${safeCls(items[0].type, 'mood')} kb-toast-group" role="status">
  <span class="kb-tape" aria-hidden="true"></span>
  <span class="kb-toast-icon">${pictIcon(items[0].icon || EVENT_ICONS[items[0].type] || 'star')}</span>
  <div class="kb-toast-body">
    <div class="kb-toast-kicker">${esc(toastKicker(theme, 'note', 'В дневнике'))}</div>
    <div class="kb-toast-who">${items.length} ${esc(plural(items.length, 'перемена', 'перемены', 'перемен'))}</div>
    <ul class="kb-group-list">${rows}</ul>
    ${more ? `<button type="button" class="kb-group-more" data-label="${esc(label)}">${esc(label)}</button>` : ''}
    ${pts ? `<div class="kb-toast-points">+${esc(String(pts))} ${icon(currencyIcon(theme))}<span>${esc(themeLabels(theme, 'm').currency || '')}</span></div>` : ''}
  </div>
  <button type="button" class="kb-toast-close" aria-label="Закрыть">${icon('x')}</button>
</div>`;
}

// Скетчевая стрелка «сюда»: в рисованных темах — от руки, в технических — ломаная линия.
const TECH_THEMES = ['cyber', 'logbook', 'dossier', 'noir'];
function sketchArrow(theme, cls = '') {
    const tech = TECH_THEMES.includes(theme);
    // в поле слева от шагов: от подсказки загибается вверх и показывает на кнопки над ней
    if (cls.includes('kb-arrow-long')) {
        const path = tech
            ? '<path d="M31 43H9V9h24"/><path d="M28 4l6 5-6 5"/>'
            : '<path d="M31 42c-9 3-19 1-22-7-3-9 0-19 7-24 5-3 11-4 17-3"/><path d="M27 3.5c3 1.4 5.3 3 6.8 4.8-2.2 1.3-4.6 3-6.4 5"/>';
        return `<svg class="kb-sketch-arrow ${cls}" viewBox="0 0 40 48" width="40" height="48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    }
    const path = tech
        ? '<path d="M4 30h22V8"/><path d="M19 15l7-7 7 7"/>'
        : '<path d="M4 31c9 1 17-3 20-10s3-11 1-15"/><path d="M18 10c3-2 5-4 7-6 1 3 3 5 5 7"/>';
    return `<svg class="kb-sketch-arrow ${cls}" viewBox="0 0 38 36" width="38" height="36" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

// Мультибот: кто из героев карточки главный. Отмеченные — вкладками наверху, остальные — в НПС.
function renderMainsPick(state, roster, mains) {
    const picked = Array.isArray(roster.pickedMain) ? roster.pickedMain : mains;
    const isOn = n => picked.some(x => String(x).toLowerCase() === String(n).toLowerCase());
    const seen = new Set();
    const list = [];
    const add = (name, who = '') => { const k = String(name || '').toLowerCase(); if (!name || seen.has(k)) return; seen.add(k); list.push({ name, who }); };
    for (const n of roster.main || []) add(n, 'главный по карточке');
    const rank = { key: 0, major: 1, minor: 2 };
    for (const e of (roster.npc || []).slice().sort((a, b) => (rank[a.role] ?? 1) - (rank[b.role] ?? 1)).slice(0, 18)) if (!e.dead) add(e.name, e.who || '');
    for (const k of state.order || []) { const c = state.characters[k]; if (c && !c.persona) add(k, c.who || ''); }
    return `
<section class="kb-block kb-mains-pick">
  <span class="kb-tape" aria-hidden="true"></span>
  <div class="kb-mains-head">${icon('users')}<b>Кто здесь главные герои?</b></div>
  <div class="kb-muted">Это мультибот. Отметь героев, которых ведёт карточка: они будут на главной странице, остальные уйдут в НПС. Любого можно сделать главным героем и наоборот.</div>
  <div class="kb-mains-list">${list.map(x => `<button type="button" class="kb-qopt${isOn(x.name) ? ' on' : ''}" data-kb-mainpick="${esc(x.name)}" aria-pressed="${isOn(x.name)}" title="${esc(x.who)}">${isOn(x.name) ? icon('star') : ''}<span>${esc(x.name)}</span></button>`).join('')}</div>
  <div class="kb-mains-foot"><span class="kb-muted">Главных: ${picked.length}</span><button type="button" class="kb-btn kb-btn-main" data-kb-mainsave>${icon('check')}<span>Готово</span></button></div>
</section>`;
}

function quickOpt(key, value, label, on) {
    const l = String(label);
    return `<button type="button" class="kb-qopt${on ? ' on' : ''}" data-kb-quick="${esc(key)}:${esc(value)}" aria-pressed="${on}">${esc(l ? l[0].toUpperCase() + l.slice(1) : l)}</button>`;
}

// Пустой дневник: что нажать и быстрые настройки запаса прямо здесь, до первого разбора.
function renderWaiting(name, s, theme, roster, story = null) {
    const entry = roster && roster.find ? roster.find(name) : null;
    const g = genderOf(entry && entry.g, name, entry && entry.who);
    const him = gw(g, 'у него', 'у неё', 'у персонажа');
    const auto = s.budgetMode !== 'fixed';
    const caps = BUDGET_CAP_OPTIONS;
    const fixed = RESPONSE_LENGTH_OPTIONS;
    const budgetRow = auto ? tokenPick('budgetCap', s.budgetCap, caps) : tokenPick('responseLength', s.responseLength, fixed);
    const gm = !!(story && story.resolved === 'gm');
    const multi = !!(roster && roster.multi);
    const cardHint = gm
        ? 'Мир / режиссёр: карточка описывает мир, ведёт игру или просто задаёт тон, а герои появляются по ходу. Карточка не считается персонажем, твои сообщения — режиссёрские указания. НПС, которые важны, потом отметишь в дневнике.'
        : multi
            ? 'Мультибот: в карточке несколько главных героев (команда, экипаж, семья). После «Лорбука» выберешь, кто из них главный, а кто НПС, — и сможешь переносить их туда и обратно.'
            : 'Обычный бот: главный — персонаж карточки, остальные люди мира — НПС. Если в карточке целая команда героев, выбери «Мультибот». Если это мир или игра с НПС — выбери «Мир / режиссёр».';
    return `
<div class="kb-waiting">
  <div class="kb-waiting-text">
    <p>${gm ? 'Дневник ещё не заполнен. Отправь сообщение — я запишу героев, которые появятся в сцене, и их отношение друг к другу. Или нажми кнопку разбора справа сверху:' : `Дневник ещё не заполнен. Отправь сообщение, и я запишу, что ${him} на душе. Или нажми кнопку разбора справа сверху:`}</p>
    <ul class="kb-waiting-list">
      <li><b>«Чат»</b> — ${gm ? 'прочитаю историю и найду героев сцены: их характер, желания, страхи и связи;' : 'прочитаю историю и восстановлю настроение, желания, страхи и отношение к тебе;'}</li>
      <li><b>«Лорбук»</b> — разберу карточку и лорбуки: основу характера, мечту, тип личности и НПС;</li>
      <li><b>«Всё сразу»</b> — сведу и то, и другое в одну картину.</li>
    </ul>
  </div>
  <section class="kb-quick">
    <div class="kb-quick-head"><span class="kb-label">Перед первым разбором</span><span class="kb-muted">Можно настроить прямо здесь</span></div>
    <div class="kb-quick-step kb-quick-multi">
      <span class="kb-quick-num">${icon('users')}</span>
      <div class="kb-quick-body">
        <div class="kb-quick-title">Какая это карточка</div>
        <div class="kb-qrow"><button type="button" class="kb-qopt${!gm && !multi ? ' on' : ''}" data-kb-multi="0" aria-pressed="${!gm && !multi}">Обычный бот</button><button type="button" class="kb-qopt${!gm && multi ? ' on' : ''}" data-kb-multi="1" aria-pressed="${!gm && multi}">Мультибот</button><button type="button" class="kb-qopt${gm ? ' on' : ''}" data-kb-story-quick="gm" aria-pressed="${gm}">Мир / режиссёр</button></div>
        <div class="kb-quick-hint"><span>${cardHint}</span></div>
      </div>
    </div>
    <div class="kb-quick-step kb-quick-spoilers">
      <span class="kb-quick-num">${icon(s.spoilers ? 'eye_off' : 'eye')}</span>
      <div class="kb-quick-body">
        <div class="kb-quick-title">Скрывать спойлеры стикерами</div>
        <div class="kb-qrow">${quickOpt('spoilers', 'on', 'скрывать спойлеры', !!s.spoilers)}${quickOpt('spoilers', 'off', 'показывать всё', !s.spoilers)}</div>
        <div class="kb-quick-hint"><span>${s.spoilers ? 'Спойлерные места из карточки и лорбука (приписка в «Брак и дети», мечта жизни, заметки типа личности и описания НПС) будут закрыты стикером «Спойлер» — отдираешь сам, если интересно. Неупомянутые НПС не вылезают заранее. Позже меняется в настройках.' : 'Все сведения из карточки и лорбука показываются сразу. Если не хочешь случайно словить спойлер по персонажу или НПС — включи стикеры. Позже меняется в настройках.'}</span></div>
      </div>
    </div>
    <div class="kb-quick-step">
      <span class="kb-quick-num">1</span>
      <div class="kb-quick-body">
        <div class="kb-quick-title">Сколько токенов давать модели на ответ</div>
        <div class="kb-qrow">${quickOpt('budgetMode', 'auto', 'сам, по размеру сцены', auto)}${quickOpt('budgetMode', 'fixed', 'как я задам', !auto)}</div>
        <div class="kb-qrow kb-qrow-sub"><span class="kb-qlabel">${auto ? 'Потолок:' : 'На каждый ответ:'}</span>${budgetRow}</div>
        <div class="kb-quick-hint kb-hint-arrow">${sketchArrow(theme, 'kb-arrow-long')}<span>${auto ? 'Дневник сам считает, сколько нужно, и никогда не выходит за потолок. Платишь только за то, что модель написала.' : 'Каждый запрос получит ровно столько.'} Думающим моделям (Gemini 3, Claude 3.7 и новее) лучше от 16 000: часть запаса уходит на размышления. В меню — готовые значения или своё число.</span></div>
      </div>
    </div>
    <div class="kb-quick-step">
      <span class="kb-quick-num">2</span>
      <div class="kb-quick-body">
        <div class="kb-quick-title">Сколько последних сообщений читать</div>
        <div class="kb-qrow">${CONTEXT_OPTIONS.map(v => quickOpt('contextMessages', v, String(v), Number(s.contextMessages) === v)).join('')}</div>
        <div class="kb-quick-hint"><span>Больше — точнее, но дороже. Обычно хватает 6.</span></div>
      </div>
    </div>
    <div class="kb-quick-step">
      <span class="kb-quick-num">3</span>
      <div class="kb-quick-body">
        <div class="kb-quick-title">Если чат уже идёт: сколько сообщений прочитать в первый раз</div>
        <div class="kb-qrow">${CATCHUP_OPTIONS.map(v => quickOpt('catchUpMessages', v, String(v), Number(s.catchUpMessages) === v)).join('')}</div>
        <div class="kb-quick-hint"><span>Разовый запрос при первом заполнении: ≈ ${catchUpTokens(s.catchUpMessages).toLocaleString('ru-RU')} токенов. Дальше дневник читает только последние сообщения.</span></div>
      </div>
    </div>
    <div class="kb-quick-step">
      <span class="kb-quick-num">4</span>
      <div class="kb-quick-body">
        <div class="kb-quick-title">Сколько НПС вести в дневнике</div>
        <div class="kb-qrow">${[4, 8, 12, 20].map(v => quickOpt('npcLimit', v, String(v), Number(s.npcLimit ?? 12) === v)).join('')}${quickOpt('npcLimit', 99, 'все', Number(s.npcLimit) >= 99)}</div>
        <div class="kb-quick-hint"><span>${Number(s.npcLimit) >= 99 ? 'Разберу всех НПС из лорбука и чата.' : `Разберу до ${Number(s.npcLimit ?? 12)} НПС из лорбука и чата — самых важных: ключевых для сюжета и близких твоему герою, второстепенных — в последнюю очередь.`} Чем больше НПС, тем дольше думает модель и тем длиннее ответ. Если позже в чате появится кто-то из лорбука, он подтянется сам при разборе сообщения.</span></div>
      </div>
    </div>
    <div class="kb-quick-step">
      <span class="kb-quick-num">5</span>
      <div class="kb-quick-body">
        <div class="kb-quick-title">Что разбирать</div>
        <div class="kb-qrow kb-qmods">${MODULES.map(m => `<button type="button" class="kb-qopt${s.modules[m] !== false ? ' on' : ''}" data-kb-mod="${m}" aria-pressed="${s.modules[m] !== false}">${esc(MODULE_NAMES[m])}</button>`).join('')}${EXTRA_MODULES.map(([k, label]) => `<button type="button" class="kb-qopt${s[k] !== false ? ' on' : ''}" data-kb-mod-set="${k}" aria-pressed="${s[k] !== false}">${esc(label)}</button>`).join('')}</div>
        <div class="kb-quick-hint"><span>Выключенные блоки не разбираются и не тратят токены. Так и останутся выключенными, пока не включишь их в настройках.</span></div>
      </div>
    </div>
    <div class="kb-quick-step">
      <span class="kb-quick-num">6</span>
      <div class="kb-quick-body">
        <div class="kb-quick-title">Какая модель пишет дневник</div>
        <div class="kb-qrow">${quickOpt('source', 'main', 'та же, что в чате', s.source !== 'custom')}${quickOpt('source', 'custom', 'отдельная — настроить', s.source === 'custom')}</div>
        <div class="kb-qrow kb-qrow-sub"><span class="kb-qlabel">Сколько ей думать:</span>${quickOpt('thinking', 'low', 'коротко', s.thinking === 'low' || !s.thinking)}${quickOpt('thinking', 'medium', 'средне', s.thinking === 'medium')}${quickOpt('thinking', 'high', 'подольше', s.thinking === 'high')}${quickOpt('thinking', 'chat', 'как в чате', s.thinking === 'chat')}</div>
        <div class="kb-quick-hint"><span>Разбор — выписка из готового текста, долгие размышления ему не нужны. Думающие модели (Gemini 3 и 4 и похожие) иначе съедают весь запас, и запись обрывается.</span></div>
      </div>
    </div>
    <div class="kb-quick-step">
      <span class="kb-quick-num">7</span>
      <div class="kb-quick-body">
        <div class="kb-quick-title">Инфоблок в чате</div>
        <div class="kb-qrow">${quickOpt('infobar', 'on', 'добавлять', s.infobar !== false)}${quickOpt('infobar', 'off', 'не нужен', s.infobar === false)}</div>
        ${s.infobar !== false ? `<div class="kb-qrow kb-qrow-sub"><span class="kb-qlabel">Где:</span>${quickOpt('infobarWhere', 'all', 'в каждом ответе', s.infobarWhere !== 'last')}${quickOpt('infobarWhere', 'last', 'только в последнем', s.infobarWhere === 'last')}</div>` : ''}
        <div class="kb-quick-hint"><span>В начале ответа бота — тонкая плашка в стиле темы: время и дата сцены, погода, праздник, настроение героев. Только для тебя: в текст и в запрос к модели не попадает. Потом можно поменять в настройках, раздел «Инфоблок».</span></div>
      </div>
    </div>
    <div class="kb-quick-foot">
      <button type="button" class="kb-btn" data-kb-quick-open="connect">${icon('gear')}<span>Все настройки подключения</span></button>
      <span class="kb-quick-go">${sketchArrow(theme, 'kb-arrow-up')}<span>Готово? Жми «Всё сразу» справа сверху</span></span>
    </div>
  </section>
</div>`;
}

// Ошибка дневника: что случилось и что сделать — листиком в стиле темы.
export function renderErrorToast(info, theme) {
    setIconTheme(theme);
    return `
<div class="kb-toast-card kb-ev-fear_real kb-toast-error kb-err-${esc(info.kind)}" role="alert">
  <span class="kb-tape" aria-hidden="true"></span>
  <span class="kb-toast-icon">${icon('alert')}</span>
  <div class="kb-toast-body">
    <div class="kb-toast-kicker">${esc(errorKicker(theme))}${info.what ? ` · ${esc(info.what)}` : ''}</div>
    <div class="kb-toast-who">${esc(info.title)}</div>
    <div class="kb-toast-text">${esc(info.text)}</div>
    ${info.hint ? `<div class="kb-toast-hint">${icon('pointer')}<span>${esc(info.hint)}</span></div>` : ''}
    ${info.settings ? '<div class="kb-toast-link">нажми, чтобы открыть настройки</div>' : ''}
  </div>
  <button type="button" class="kb-toast-close" aria-label="Закрыть">${icon('x')}</button>
</div>`;
}

// Папка расширения — для картинок (значок ВК на плавающей кнопке)
const FAB_IMG_BASE = (() => { try { return new URL('../', import.meta.url).href; } catch { return '/scripts/extensions/third-party/inner-world/'; } })();
// Кнопка-дневничок.
export function renderFab() {
    return `
<span class="kb-fab-book" aria-hidden="true">
  <span class="kb-fab-spine"></span>
  <span class="kb-fab-cover">${icon('heart', 'kb-fab-heart')}</span>
  <img class="kb-fab-app" src="${FAB_IMG_BASE}img/vk-fab.png" alt="" draggable="false">
  <img class="kb-fab-sims" src="${FAB_IMG_BASE}icons/sims/fab.webp" alt="" draggable="false">
  <svg class="kb-fab-flower" viewBox="0 0 64 64"><g fill="#6cc24a" stroke="#2f7a1f" stroke-width="2.2"><ellipse cx="32" cy="15" rx="9" ry="13" transform="rotate(0 32 32)"/><ellipse cx="32" cy="15" rx="9" ry="13" transform="rotate(72 32 32)"/><ellipse cx="32" cy="15" rx="9" ry="13" transform="rotate(144 32 32)"/><ellipse cx="32" cy="15" rx="9" ry="13" transform="rotate(216 32 32)"/><ellipse cx="32" cy="15" rx="9" ry="13" transform="rotate(288 32 32)"/></g><circle cx="32" cy="32" r="8" fill="#ffe36b" stroke="#2f7a1f" stroke-width="2.2"/></svg>
  <span class="kb-fab-ribbon"></span>
</span>
<span class="kb-fab-dot" hidden></span>`;
}
