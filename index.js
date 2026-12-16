// «Клубок» — желания, страхи, настроение, мечта, черты и первое впечатление персонажей.
import {
    MODULES, MODEL_MODULES, MODULE_NAMES, normText, mergeSettings, emptyState, parseAnalysis, parseRelations, applyAnalysis, sameName, samePerson, swapPersona, decayState,
    buildSystemPrompt, buildUserPrompt, buildInjection, buildAttrInjection, cleanMessageText, mentioned,
    emptyRoster, parseRoster, rosterFind, rosterMentioned, rosterNames, isMain, cardMatchesChar, namesMatch, namesLookAlike, buildRosterPrompt, loreText,
    prepText, mentionedIn, catchUpTokens, CATCHUP_MSG_CHARS, CATCHUP_EXCERPTS, verifyAliases,
    mergeRoster, buildDreamPrompt, parseDream, parseDreamOptions, buildRewardsPrompt, parseRewards, buyReward, carryOwnEdits, restoreTrait, responseBudget, classifyError, looksCut, includeBodyWithThinking,
    extractJson, nameScript, parseBorn, zodiacOf, bornText, ZODIAC, ZODIAC_MID, zodiacOn, zodiacMidOn,
    plural,
    purseOf, claimWant,
    cancelReward,
    loveToAttitude, loveFor, npcWeight, isShortRecord, cleanWeather, cleanNightDream, cleanNightDreams, cleanRumor, bornFromText, ageFromText,
    eventTitle, signed, WEIGHT_NAMES, moodFaces, settleMood, guessFace, WEIGHT_TURNS, CHEM_NOW_NAMES, relStatus, seedRel, genderOf, gw,
    orientFromText, cleanPtype, cleanTemper, buildPersonaNotePrompt, parsePersonaNote,
    PTYPES, PTYPE_GROUPS, TEMPERS, ptypeGroup, applyPersonaChoice,
    achGate, memePublicGate, pickMemeAngle, pickMemeTone, pickMemeHook, cleanArt, buildArtPrompt, ACH_RATE_NAMES, buildWishesPrompt, parseWishes, buildAttractionPrompt, parseAttraction,
    toastAllowed, rumorPlain, RUMOR_FORM_NAMES, buildBuyInjection, cleanMeme, memePlain, MEME_FORMAT_NAMES, buildMemePrompt, TOKENS_MIN, TOKENS_MAX,
    sanitizeLoadedState,
    loreSectionsFor, resetBornOrientChecks, charAge, shouldSkipLife, shouldSkipAttraction,
} from './src/core.js';
import { cleanAchievement, addAchievement } from './src/showcase.js';
import {
    normCalendar, normTime, advance, findStamp, stampToTime, addMinutes, atHour, toMinutes, fmtDate, fmtTime, fmtSpan, partOfDay, seasonOf,
    upcoming, monthGrid, monthMarks, shiftMonth, monthName, monthCount, monthDays, clockInjection, buildCalendarPrompt, parseCalendarAnswer, sceneTimeFix,
    parseClockCommand, CALENDAR_TYPES, MONTHS_RU, WEEKDAYS_RU, buildCustomCalendar, dayIndex, plainForClock, buildUserHoliday, holidayDate,
} from './src/clock.js';
import { playSound, setVolume, setSilentMode } from './src/sound.js';
import { THEMES, THEME_IDS, validTheme, themeFontUrls, themeParts, icon as iconHtml } from './src/themes.js';
import { lifeEmpty, lifeText as lifeTextIb } from './src/core.js';
import { simsTipAt, renderPanel, renderToast, renderGroupToast, renderInfobarHtml, ibShortName, renderErrorToast, renderFab, renderBooksField, setSignInfo, esc, orderOfBlocks, snapshotWebUi, PTYPE_TEXT, PTYPE_TAIL, TEMPER_TEXT } from './src/render.js';
import { renderSettingsForm, applySettingChange, rangeLabel } from './src/settings-ui.js';
import { chatRequest, fetchModels, missingFields, rejectedParamsFromError, rejectedParamCacheKey, rememberRejectedParam, stripRejectedParams } from './src/api.js';
import { logInfo, logWarn, logError, clearLogs, formatLogText } from './src/logger.js';
import { migrateState, importanceRank, applyRelations, applyRelationStep, removeEdge, upsertEdge, getEdge, setRelationKind, setRelationValue, setRelationNote } from './src/graph.js';

const VERSION = '2.0.0';
const UPDATED = '15.12.2026'; // дата последнего обновления — видна внизу дневника и настроек
setSignInfo(VERSION, UPDATED);
const UI_CSS = new URL('./ui.css', import.meta.url).href;

// Новое расширение живёт в собственном namespace и не пересекается со старым «Внутренним миром».
const SETTINGS_KEY = 'klubok';
const META_KEY = 'klubok_meta';
const PROMPT_KEY = 'klubok_prompt';
const ATTR_PROMPT_KEY = 'klubok_attraction';
const CLOCK_PROMPT_KEY = 'klubok_clock';
const WORLD_PROMPT_KEY = 'klubok_world';
const BUY_PROMPT_KEY = 'klubok_shop';
const CLOCK_KEY = 'klubok_clock_state';

// Старые ключи нужны только для конфликт-гарда и импорта. В них никогда не пишем.
const LEGACY = {
    settings: 'innerWorld',
    meta: 'inner_world',
    prompt: 'inner_world',
    attrPrompt: 'inner_world_attraction',
    clockPrompt: 'inner_world_clock',
    worldPrompt: 'inner_world_world',
    buyPrompt: 'inner_world_shop',
    clock: 'inner_world_clock',
    diag: 'inner_world_diag',
    wx: 'inner_world_wx',
};
const KEEP_SNAPSHOTS = 12;
const ROSTER_V = 2;        // 2 — в списке НПС есть знакомства по предыстории (knows_main / knows_player)
const SKIP_TYPES = ['first_message', 'command', 'extension', 'impersonate', 'quiet'];

let busy = false;
let busyKind = '';         // какая кнопка разбора сейчас крутится: chat | lore | all
let legacyPause = false;   // старое «Внутренний мир» ещё включено — автоматический разбор не запускаем
let dreamBusy = false;
let wishBusy = '';   // кому сейчас придумываются новые желания и страхи
let noteBusy = '';   // 'ptype:<key>' | 'temper:<key>' — кому сейчас пишется заметка под выбранный тип/темперамент
let noteSeq = 0;   // счётчик фоновых запросов заметки, чтобы старый запрос не перетирал и не сбрасывал новый
const histOpen = {}; // раскрыты ли «прошлые сны / слухи»
let shopBusy = false;
let pending = null;
let activeAnalyze = null;
let view = '';
let viewBefore = '';      // куда вернуться из витрины
let caseSel = '';         // что выбрано на полке витрины
let giftTo = 'owner';     // кому покупать памятные вещи в лавке: владельцу лавки или персоне игрока            // 'main:<имя>' | 'npc' | 'npc:<имя>' | 'settings'
let lastView = '';
let rosterBusy = false;
let status = '';
// Живой листок поверх дневника, пока модель пишет: этап, что уже написано и черновое состояние за размытием.
let live = null;
let liveTimer = null;
// Выбор «что привлекает»: какой список пополняем и открыт ли каталог.
let attrMode = 'likes';
let attrOpen = false;
let attrMore = {};
let currentTheme = 'diary';
let currentDark = false; // тёмный вариант темы («ночь»): та же тема + класс kb-dark
// классы темы для всех окон дневника
const themeCls = () => `kb-theme-${currentTheme}${currentDark ? " kb-dark" : ""}`;
// Часы сцены: какой месяц открыт в календаре, раскрыт ли листок часов, идёт ли определение календаря.
let clockMonth = null;
let clockOpen = false;
let clockBusy = false;
let clockSetOpen = false;
let clockDraft = null;     // выбранные в листке дата и время — применяются только кнопкой «Поставить»
let clockDayPicked = '';   // день, выбранный кликом: повторный клик по нему открывает окно своей даты
// ключ даты в списке: чтобы убрать её из «Праздники и личные даты»
const evKey = e => [e.kind || '', e.who || '', e.name || '', e.m || 0, e.d || 0, e.months ? 'm' : (e.years ? 'y' : '')].join('|');
let clockCalOpen = false;
let clockCalDraft = null;
let clockEvOpen = false;
const loadedFonts = new Set();

const ctx = () => SillyTavern.getContext();

// Дневник, кнопка и всплывашки живут в отдельном «слое» (shadow DOM):
// стили и темы таверны туда не попадают, и наши стили не задевают таверну.
let uiRoot = null;

function ui() {
    if (uiRoot) return uiRoot;
    const host = document.createElement('div');
    host.id = 'kb_host';
    host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:3050;';
    document.body.appendChild(host);
    uiRoot = host.attachShadow({ mode: 'open' });
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${UI_CSS}?v=${VERSION}-${Date.now()}`;
    uiRoot.appendChild(link);
    return uiRoot;
}

function byId(id) {
    return ui().getElementById(id);
}

let settingsReady = false;

function settings() {
    const c = ctx();
    if (!settingsReady || !c.extensionSettings[SETTINGS_KEY]) {
        c.extensionSettings[SETTINGS_KEY] = mergeSettings(c.extensionSettings[SETTINGS_KEY]);
        settingsReady = true;
    }
    return c.extensionSettings[SETTINGS_KEY];
}

function saveSettings() {
    ctx().saveSettingsDebounced();
}

function clone(v) {
    return JSON.parse(JSON.stringify(v));
}

// ---------- Старое расширение: обнаружение и импорт ----------
// Новый «Клубок» живёт в своём namespace, но если старое «Внутренний мир» всё ещё включено,
// оба расширения начнут анализировать один чат и вставлять свои промпты. Поэтому:
// 1) находим старый UI/настройки; 2) предлагаем импорт; 3) не запускаем авторазбор, пока старое живо.

function legacyExtensionMounted() {
    try {
        return !!(document.getElementById('iw_fab') || document.getElementById('iw_host'));
    } catch {
        return false;
    }
}

function legacyDataAvailable() {
    try {
        const c = ctx();
        if (c.extensionSettings && c.extensionSettings[LEGACY.settings]) return true;
        if (c.chatMetadata && c.chatMetadata[LEGACY.meta]) return true;
        return (c.chat || []).some(m => m && (
            (m.extra && m.extra[LEGACY.meta])
            || ((m.swipe_info || []).some(sw => sw && sw.extra && sw.extra[LEGACY.meta]))
        ));
    } catch {
        return false;
    }
}

function newestLegacyState() {
    try {
        const c = ctx();
        const chat = c.chat || [];
        for (let i = chat.length - 1; i >= 0; i--) {
            const m = chat[i];
            const rec = m && m.extra && m.extra[LEGACY.meta];
            if (rec && rec.state) return rec.state;
            const sid = m && typeof m.swipe_id === 'number' ? m.swipe_id : 0;
            const sw = m && Array.isArray(m.swipe_info) && m.swipe_info[sid];
            const fromSwipe = sw && sw.extra && sw.extra[LEGACY.meta];
            if (fromSwipe && fromSwipe.state) return fromSwipe.state;
        }
        const meta = c.chatMetadata && c.chatMetadata[LEGACY.meta];
        return meta && meta.base ? meta.base : null;
    } catch {
        return null;
    }
}

async function importLegacyAll({ silent = false } = {}) {
    const c = ctx();
    let gotSettings = false;
    let gotState = false;
    try {
        const old = c.extensionSettings && c.extensionSettings[LEGACY.settings];
        if (old && typeof old === 'object') {
            c.extensionSettings[SETTINGS_KEY] = mergeSettings(Object.assign({}, old));
            settingsReady = true;
            saveSettings();
            gotSettings = true;
        }
    } catch (e) {
        logWarn('app', 'Не удалось импортировать старые настройки', { err: e });
    }
    try {
        const st = newestLegacyState();
        if (st) {
            chatMeta().base = clone(st);
            c.saveMetadataDebounced?.();
            gotState = true;
        }
    } catch (e) {
        logWarn('app', 'Не удалось импортировать старое состояние', { err: e });
    }
    try { syncSettingsForm(); } catch { /* форма ещё не построена */ }
    try { updateInjection(); } catch { /* без промпта */ }
    renderAll();
    if (!silent) {
        if (gotSettings || gotState) notice(`Импортировано из старого «Внутреннего мира»: ${[gotSettings ? 'настройки' : '', gotState ? 'дневник этого чата' : ''].filter(Boolean).join(', ')}.`, 'Клубок');
        else notice('Старые данные не найдены.', 'Клубок');
    }
    return gotSettings || gotState;
}

// Старый UI появляется не мгновенно — ждём немного и проверяем ещё раз.
function watchLegacyExtension() {
    const check = () => {
        if (!legacyExtensionMounted()) return false;
        legacyPause = true;
        setTimeout(async () => {
            const res = await kbDialog({
                title: 'Найдено старое расширение',
                html: `<p class="kb-modal-text">В таверне всё ещё включён старый «Внутренний мир». Пока он работает, «Клубок» не запускает автоматический разбор — иначе оба расширения будут писать в один чат и тратить токены дважды.</p><p class="kb-modal-text">Отключи старое расширение в списке расширений. Если нужно, сначала перенеси его настройки и дневник этого чата.</p>`,
                buttons: [
                    { text: 'Импортировать и продолжить', value: 'import', kind: 'main' },
                    { text: 'Позже', value: null },
                ],
            });
            if (res === 'import') {
                await importLegacyAll();
                notice('Теперь отключи старое расширение в списке расширений — и «Клубок» заработает в обычном режиме.', 'Клубок');
            }
        }, 900);
        return true;
    };
    if (check()) return;
    let tries = 0;
    const timer = setInterval(() => {
        if (check() || ++tries >= 20) clearInterval(timer);
    }, 500);
}

// ---------- НПС из лорбука и карточки ----------

function rosterKey() {
    const c = ctx();
    if (c.groupId) return 'group:' + c.groupId;
    const ch = c.characters && c.characters[c.characterId];
    return ch ? ch.avatar : '';
}

// Ростер хранится в метаданных КОНКРЕТНОГО чата (chatMeta().roster), чтобы НПС, смерти и настройки мультибота из одного чата не утекали в другой чат того же бота.
function rawRoster(create = false) {
    if (!hasChat()) return emptyRoster();
    const meta = chatMeta();
    if (meta.roster && typeof meta.roster === 'object') return meta.roster;
    const key = rosterKey();
    const legacy = !meta.rosterIsolated && key && settings().rosters && settings().rosters[key];
    const c = ctx();
    const hasMsgRec = (c.chat || []).some(m => (m && m.extra && m.extra[META_KEY]) || ((m && m.swipe_info) || []).some(sw => sw && sw.extra && sw.extra[META_KEY]));
    const hadPrevAnalysis = !!(meta.base || (meta.fp && (meta.fp.chat || meta.fp.lore)) || hasMsgRec);
    if (legacy && hadPrevAnalysis) {
        meta.roster = clone(legacy);
        meta.rosterFromLegacy = true;
        try { c.saveMetadataDebounced?.(); } catch { /* сохранится позже */ }
        return meta.roster;
    }
    if (create) {
        meta.roster = emptyRoster();
        meta.rosterIsolated = true;
        return meta.roster;
    }
    return emptyRoster();
}

function ensureIsolatedRoster() {
    if (!hasChat()) return;
    const meta = chatMeta();
    if (meta.roster && typeof meta.roster === 'object') return;
    const c = ctx();
    const hasMsgRec = (c.chat || []).some(m => (m && m.extra && m.extra[META_KEY]) || ((m && m.swipe_info) || []).some(sw => sw && sw.extra && sw.extra[META_KEY]));
    const hadPrevAnalysis = !!(meta.base || (meta.fp && (meta.fp.chat || meta.fp.lore)) || hasMsgRec);
    if (!hadPrevAnalysis && !meta.rosterIsolated) {
        meta.roster = emptyRoster();
        meta.rosterIsolated = true;
        try { c.saveMetadataDebounced?.(); } catch { /* сохранится позже */ }
    }
}

function saveChatRoster(r) {
    if (!hasChat() || !r) return;
    const meta = chatMeta();
    meta.roster = r;
    meta.rosterIsolated = true;
    try { ctx().saveMetadataDebounced?.(); } catch { /* сохранится позже */ }
}

// Если при изучении лорбука модель не вернула, кем НПС приходится героям («knows_player» / «knows_main»),
// достаём это из «кто это»: «бывший жених Евы» → для Евы «бывший жених», «лучший друг Виктора» → для Виктора «лучший друг».
const REL_TAIL = /\s(с|у|от|для|к|о|об|про|через|возле|рядом|около|при|из|на|в|по)$/i;
function relFromWho(who, name) {
    const first = String(name || '').trim().split(/\s+/)[0] || '';
    if (first.length < 3 || !who) return '';
    const stem = first.replace(/[аяьй]$/i, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[,;(]\\s*)([^,;()«»"]{2,48}?)\\s+${stem}[а-яё]{0,3}(?=$|[\\s,;.)!?])`, 'i');
    const m = String(who).match(re);
    if (!m) return '';
    const rel = m[1].trim().toLowerCase();
    if (rel.split(/\s+/).length > 5 || REL_TAIL.test(rel)) return '';
    return rel.slice(0, 40);
}
function guessRel(e) {
    if (!e || e.rel || e.relUser) return;
    const c = ctx();
    const u = relFromWho(e.who, c.name1);
    const m = relFromWho(e.who, c.name2);
    if (u) e.relUser = u;
    if (m) e.rel = m;
}

function roster() {
    const r = rawRoster();
    for (const e of r.npc || []) guessRel(e);
    return Object.assign({}, r, { find: name => rosterFind(r, name) });
}

// Открыт ли чат с персонажем или группой (на главной странице таверны — нет).
function hasChat() {
    const c = ctx();
    if (c.groupId) return true;
    const id = c.characterId;
    return id !== undefined && id !== null && id !== '' && !!(c.characters && c.characters[id]);
}

// ---------- История: кто игрок в этом чате ----------
// Режим «персона игрока» — на чат, а не глобально: в одном чате можно играть героя,
// в другом быть режиссёром (GM-мир, бот сам создаёт НПС).
function chatStory() {
    const meta = chatMeta();
    if (!meta.story || typeof meta.story !== 'object') meta.story = { mode: 'auto', playerActor: 'auto' };
    if (!meta.story.mode) meta.story.mode = 'auto';
    if (!meta.story.playerActor) meta.story.playerActor = 'auto';
    return meta.story;
}

// «auto» — вывести из карточки; иначе — что выбрал игрок.
function storyMode() {
    const m = chatStory().mode;
    if (m && m !== 'auto') return m;
    const c = ctx();
    if (c.groupId) return 'group';
    const r = roster();
    if (r && r.multi) return 'multi';
    return 'single';
}

function playerActorEnabled() {
    const p = chatStory().playerActor;
    if (p === 'on') return true;
    if (p === 'off') return false;
    if (storyMode() === 'gm') return false;
    // Старое поведение: персона ведётся, если не выключена в настройках.
    return settings().persona !== false;
}

function setChatStory(key, value) {
    if (key !== 'mode' && key !== 'playerActor') return false;
    const allowed = key === 'mode' ? ['auto', 'single', 'multi', 'group', 'gm'] : ['auto', 'on', 'off'];
    if (!allowed.includes(value)) return false;
    chatStory()[key] = value;
    ctx().saveMetadataDebounced?.();
    logInfo('story', 'Режим истории', { mode: storyMode(), playerActor: playerActorEnabled() });
    updateInjection();
    renderAll();
    return true;
}

// Главные персонажи: имя карточки, имя файла аватарки, разбор карточки и участники группы.
// Если карточку изучили и главного в ней нет (карточка-рассказчик), имя бота главным не считаем.
function mainNames() {
    const c = ctx();
    if (!hasChat()) return [];
    // Режиссёрский режим: карточка — это мир/рассказчик, а не действующий герой.
    // Главных персонажей нет, ведём только тех, кто реально действует в сцене.
    if (storyMode() === 'gm') return [];
    const r = roster();
    // мультибот: главные — те, кого выбрала игрок (или кого назвал разбор карточки); сама карточка — рассказчик
    if (r.multi && !c.groupId) {
        const picked = Array.isArray(r.pickedMain) ? r.pickedMain : (r.main || []);
        const outM = [];
        for (const n of picked) if (n && !sameName(n, c.name1) && !outM.some(x => namesMatch(x, n))) outM.push(n);
        if (outM.length) return outM;
    }
    const names = [];
    if (c.groupId) {
        names.push(...(r.main || []));
        const g = (c.groups || []).find(x => x.id === c.groupId);
        for (const av of (g && g.members) || []) {
            const ch = (c.characters || []).find(x => x.avatar === av);
            if (ch) names.push(ch.name.trim(), String(ch.avatar).replace(/\.[^.]+$/, ''));
        }
    } else {
        // обычный бот (НЕ мультибот): главный герой строго один — персонаж карточки
        // или единственный главный из r.main (если название карточки с тегом/подзаголовком вроде «Andrew  first meet»).
        const narrator = r.at && !(r.main || []).length;
        const ch = c.characters[c.characterId];
        const chName = ch ? String(ch.name || '').trim() : '';
        const chAv = ch ? String(ch.avatar || '').replace(/\.[^.]+$/, '') : '';
        const validMains = (r.main || []).filter(m => m && !sameName(m, c.name1));
        if (!narrator && ch) {
            const rosterMain = validMains.find(m => (chName && cardMatchesChar(m, chName)) || (chAv && cardMatchesChar(m, chAv)))
                || validMains[0]
                || '';
            if (rosterMain) names.push(rosterMain);
            if (chName) names.push(chName);
            if (chAv) names.push(chAv);
        } else if (validMains[0]) {
            names.push(validMains[0]);
        }
    }
    const out = [];
    for (const n of names) {
        if (n && !sameName(n, c.name1) && !out.some(x => namesMatch(x, n))) out.push(n);
    }
    return out;
}

// Главные — сверху вкладками, даже если дневник по ним ещё пуст; остальные — НПС.
// Персона игрока в дневнике: ключ её записи (если уже разобрана) и имя.
function personaKeyOf(state) {
    // Режиссёрский режим: игрок не персонаж, отдельной записи «ты» нет.
    // Прежняя запись персоны (если была) показывается как обычный персонаж.
    if (!playerActorEnabled()) return null;
    const name = ctx().name1 || '';
    const ok = k => state.characters[k];
    // запись именно текущей персоны: после смены персоны старая запись — уже не «ты», а прежний герой
    if (name) {
        return state.order.find(k => ok(k) && state.characters[k].persona && samePerson(k, name))
            || state.order.find(k => ok(k) && samePerson(k, name))
            || null;
    }
    return state.order.find(k => ok(k) && state.characters[k].persona) || null;
}

// Сколько НПС вести в дневнике (выбирается в первой настройке). 99 — все.
function npcCap() {
    const v = Number(settings().npcLimit);
    return v > 0 && v < 99 ? v : Infinity;
}
const rosterWeight = e => npcWeight(null, e) + (e && e.relUser ? 4 : 0);

function splitCast(state) {
    const c = ctx();
    const r = roster();
    const mn = mainNames();
    const pk = personaKeyOf(state);
    // ключ записи может остаться прежним после ручного переименования — смотрим и на имя на странице
    const isMainKey = k => isMain(k, mn) || !!(state.characters[k] && isMain(state.characters[k].name, mn));
    let mainsInState = state.order.filter(k => k !== pk && isMainKey(k));
    // В обычном (не мультибот) чате главный герой строго один — лишние не превращают шапку в мультибот
    if (!r.multi && !c.groupId && mainsInState.length > 1) {
        const ch = c.characters && c.characters[c.characterId];
        const chName = ch ? String(ch.name || '').trim() : '';
        const rMain = (r.main || [])[0] || '';
        const nameOf = k => (state.characters[k] && state.characters[k].name) || k;
        const best = (rMain && mainsInState.find(k => namesMatch(k, rMain) || namesMatch(nameOf(k), rMain)))
            || (chName && mainsInState.find(k => cardMatchesChar(k, chName) || cardMatchesChar(nameOf(k), chName)))
            || mainsInState[0];
        mainsInState = [best];
    }
    // пустая вкладка нужна, если главного в дневнике ещё нет (в мультиботе — для каждого недостающего главного)
    const placeholders = (r.multi || c.groupId)
        ? mn.filter(m => !mainsInState.some(k => isMain(k, [m]) || (state.characters[k] && isMain(state.characters[k].name, [m]))))
        : (mainsInState.length ? [] : mn.slice(0, 1));
    const mains = [...mainsInState, ...placeholders];
    // Страховка: если главных выбрали вручную, но раскладка их не увидела (например, карточка-рассказчик),
    // не показываем «Нет главного героя» — ведём выбранных. В режиме мира главных нет намеренно.
    const fallback = (!mains.length && storyMode() !== 'gm' && Array.isArray(r.pickedMain))
        ? r.pickedMain.filter(Boolean).slice(0, r.multi ? 8 : 1)
        : [];
    const allMains = mains.length ? mains : fallback;
    const npcKeys = state.order.filter(k => k !== pk && !mainsInState.includes(k));
    return { mains: allMains, npcKeys, mn, placeholders, personaKey: pk };
}

// Аватарка персоны игрока — из модуля персон таверны (подгружаем один раз).
let personasMod = null;
import('/scripts/personas.js').then(m => { personasMod = m; }).catch(() => {});
function personaAvatarUrl() {
    const file = personasMod && personasMod.user_avatar;
    return file ? `/thumbnail?type=persona&file=${encodeURIComponent(file)}` : '';
}

// Кто из НПС лорбука уже упоминался в этом чате (без модели, простым поиском по тексту).
// seen — упоминались; lastAt — номер последнего сообщения с упоминанием;
// pending — упоминались после последней проверки (их ещё стоит разобрать).
let historyCache = { key: '', seen: [], lastAt: {}, pending: [] };

function historySeen() {
    const c = ctx();
    const ros = roster();
    const chat = c.chat || [];
    const checked = (chatMeta().checked) || {};
    const key = `${c.getCurrentChatId ? c.getCurrentChatId() : ''}|${chat.length}|${ros.at || 0}|${JSON.stringify(checked).length}`;
    if (historyCache.key === key) return historyCache;
    const mn = mainNames();
    const candidates = (ros.npc || []).filter(e => !mn.some(m => namesMatch(m, e.name)));
    const lastAt = {};
    chat.forEach((m, i) => {
        if (isIgnoredChatMessage(m)) return;
        const prepared = prepText(m.mes);
        for (const e of candidates) {
            if (rosterNames(e).some(n => mentionedIn(n, prepared))) lastAt[e.name] = i;
        }
    });
    const seen = candidates.filter(e => lastAt[e.name] !== undefined);
    const pending = seen.filter(e => !(checked[e.name] >= lastAt[e.name]));
    historyCache = { key, seen, lastAt, pending };
    return historyCache;
}

// Отрывок вокруг первого упоминания персонажа в сообщении.
function excerptAround(text, names, radius = 350) {
    const clean = cleanMessageText(text, 100000);
    const low = clean.toLowerCase().replace(/ё/g, 'е');
    let at = -1;
    for (const n of names) {
        for (const w of normText(n).split(' ').filter(x => x.length >= 3)) {
            const stem = w.length > 4 ? w.slice(0, w.length - 2) : (w.length === 4 ? w.slice(0, 3) : w);
            const i = low.indexOf(stem);
            if (i >= 0 && (at < 0 || i < at)) at = i;
        }
    }
    if (at < 0) return clean.slice(0, radius * 2);
    const from = Math.max(0, at - radius);
    return (from > 0 ? '… ' : '') + clean.slice(from, at + radius) + (at + radius < clean.length ? ' …' : '');
}

// onlyBook — разобрать только одну выбранную книгу (доп. лорбук, книгу памяти).
// Весь текст чата — чтобы понять, какие тайны из лорбука уже прозвучали
const PHONE_ST_SYS_RE = /<!--\s*tel:(?:silent|log)\s*-->/i;
function isIgnoredChatMessage(m) {
    if (!m || m.is_system || !m.mes) return true;
    const raw = String(m.mes);
    if (PHONE_ST_SYS_RE.test(raw)) return true;
    return !raw.replace(/<!--\s*tel:[^>]*-->/gi, '').trim();
}

function chatTextAll() {
    return (ctx().chat || []).filter(m => !isIgnoredChatMessage(m)).map(m => m.mes).join('\n');
}

async function collectLoreSources(onlyBook = '') {
    const c = ctx();
    const out = [];
    const chatText = chatTextAll();
    const names = [c.name2, c.name1, ...((roster() && roster().main) || [])].filter(Boolean);
    const personaBookName = c.powerUserSettings && c.powerUserSettings.persona_description_lorebook;
    if (onlyBook) {
        try {
            const data = await c.loadWorldInfo(onlyBook);
            const text = loreText(data && data.entries, 14000, { chatText, names });
            const isPB = !!(personaBookName && onlyBook === personaBookName);
            if (text) out.push({ title: `${isPB ? 'Лорбук персоны игрока' : 'Лорбук'}: ${onlyBook}`, text, srcKind: isPB ? 'personaBook' : 'book', bookName: onlyBook });
        } catch (e) {
            console.warn('[Клубок] лорбук не прочитан', onlyBook, e);
            logWarn('lore', 'Не удалось прочитать лорбук', { book: onlyBook, err: e });
        }
        return out;
    }
    const ch = c.characters && c.characters[c.characterId];
    const off = new Set(offBooks());
    const card = off.has('__card') ? '' : cardDescription(c);
    if (card.trim()) out.push({ title: `Карточка: ${c.name2}`, text: cleanMessageText(card, 5000), srcKind: 'card' });
    const persona = !off.has('__persona') && c.powerUserSettings && c.powerUserSettings.persona_description;
    if (persona) out.push({ title: `Игрок: ${c.name1}`, text: cleanMessageText(persona, 1500), srcKind: 'persona' });

    const books = new Set();
    const charBook = ch && ch.data && ch.data.extensions && ch.data.extensions.world;
    if (charBook) books.add(charBook);
    try {
        const wi = await import('/scripts/world-info.js');
        const extra = wi.world_info && wi.world_info.charLore && ch && wi.world_info.charLore.find(e => e.name === String(ch.avatar).replace(/\.[^.]+$/, ''));
        for (const b of (extra && extra.extraBooks) || []) books.add(b);
    } catch { /* нет доступа к доп. лорбукам */ }
    if (c.chatMetadata && c.chatMetadata.world_info) books.add(c.chatMetadata.world_info);
    if (personaBookName) books.add(personaBookName);
    // снятые галочками привязанные лорбуки не читаем
    for (const b of off) books.delete(b);
    // лорбуки, отмеченные галочками для этого чата
    for (const b of pickedBooks()) books.add(b);
    const loaded = [];
    for (const name of books) {
        try {
            const data = await c.loadWorldInfo(name);
            const entries = data && data.entries;
            const list = Array.isArray(entries) ? entries : (entries && typeof entries === 'object' ? Object.values(entries) : []);
            const rawSize = list.reduce((sum, e) => sum + (e && !e.disable ? String(e.content || '').length : 0), 0);
            loaded.push({ name, entries, rawSize, isPB: !!(personaBookName && name === personaBookName) });
        } catch (e) {
            console.warn('[Клубок] лорбук не прочитан', name, e);
            logWarn('lore', 'Не удалось прочитать лорбук', { book: name, err: e });
        }
    }
    // маленькие/пустые книги отдают неиспользованный бюджет крупным лорбукам
    loaded.sort((a, b) => a.rawSize - b.rawSize);
    let remaining = Math.max(18000, loaded.length * 4000);
    const maxPerBook = loaded.length === 1 ? 14000 : 12000;
    for (let i = 0; i < loaded.length; i++) {
        const item = loaded[i];
        const left = loaded.length - i;
        const per = Math.min(maxPerBook, Math.max(3000, Math.floor(remaining / left)));
        const text = loreText(item.entries, per, { chatText, names });
        remaining = Math.max(0, remaining - text.length);
        if (text) out.push({ title: `${item.isPB ? 'Лорбук персоны игрока' : 'Лорбук'}: ${item.name}`, text, srcKind: item.isPB ? 'personaBook' : 'book', bookName: item.name });
    }
    return out;
}

function buildLoreScope(sources) {
    const hasCard = sources.some(x => x.srcKind === 'card');
    const hasPersona = sources.some(x => x.srcKind === 'persona');
    const hasPersonaBook = sources.some(x => x.srcKind === 'personaBook');
    const hasBotBooks = sources.some(x => x.srcKind === 'book');
    const hasBooks = hasBotBooks || hasPersonaBook;
    const onlyPersona = (hasPersona || hasPersonaBook) && !hasCard && !hasBotBooks;
    const onlyBot = (hasCard || hasBotBooks) && !hasPersona && !hasPersonaBook;
    return { hasCard, hasPersona, hasPersonaBook, hasBotBooks, hasBooks, onlyPersona, onlyBot, titles: sources.map(x => x.title) };
}

// Разбор карточки и лорбуков: список НПС (дополняется, а не заменяется) и сведения для главного персонажа.
// mode: 'lore' — только лорбук; 'all' — лорбук, а потом весь чат; book — доизучить одну книгу.
async function studyLore({ mode = 'lore', book = '', keepLive = false, fillGaps = false, rollbackRoster = null } = {}) {
    const c = ctx();
    const key = rosterKey();
    if (!key || !hasChat()) return notice('Сначала открой чат с персонажем.');
    if (rosterBusy || busy) return;
    const my = runId;
    const loreChatId = c.getCurrentChatId?.();
    const t0 = Date.now();
    rosterBusy = true;
    busyKind = mode === 'all' ? 'all' : 'lore';
    status = book ? `Читаю лорбук «${book}»…` : 'Читаю карточку и лорбуки…';
    setLive({ kind: 'roster', stage: 'prep', t0: Date.now(), chars: [], len: 0 });
    renderAll();
    let sources = [];
    let loreScope = null;
    let loreFp = '';
    try {
        sources = await collectLoreSources(book);
        if (my !== runId || (loreChatId && ctx().getCurrentChatId?.() !== loreChatId)) return;
        if (!sources.length) throw new Error(book ? 'в этом лорбуке нет включённых записей' : 'нечего читать: ничего не отмечено или карточка и лорбуки пустые');
        loreScope = buildLoreScope(sources);
        const curRos = rawRoster();
        const isMulti = !!(curRos && curRos.multi);
        logInfo('lore', `Старт разбора (${mode})`, {
            book: book || null,
            multi: isMulti,
            fillGaps: !!fillGaps,
            off: offBooks(),
            picked: pickedBooks(),
            sources: sources.map(x => `${x.srcKind}:${x.title}(${x.text.length})`),
            onlyPersona: loreScope.onlyPersona,
            onlyBot: loreScope.onlyBot,
        });
        // ничего не поменялось с прошлого разбора — новое не добавляем
        loreFp = hashStr(mode + '|' + sources.map(x => x.title + '\n' + x.text).join('\n'));
        const fp = chatMeta().fp || {};
        const sameLore = fp.lore === loreFp;
        const last0 = lastBotMessageId();
        const sameChat = last0 < 0 || (!!recordOf((c.chat || [])[last0]) && fp.chat === chatFp(last0));
        const needPersonaCheck = (mode === 'all' || loreScope.hasPersona || loreScope.hasPersonaBook) && missingPersona();
        if (!fillGaps && sameLore && (mode === 'lore' || sameChat) && !needPersonaCheck && currentState().order.length > 0 && curRos && (curRos.v || 0) >= ROSTER_V) {
            rosterBusy = false;
            busyKind = '';
            setLive(null);
            status = 'Ничего нового с прошлого разбора';
            logInfo('lore', 'Пропуск разбора: ничего не изменилось', { mode });
            nothingNew(mode === 'lore' ? 'карточка и лорбуки' : 'чат, карточка и лорбуки');
            renderAll();
            return;
        }
        const rosterOld = !curRos || (curRos.v || 0) < ROSTER_V;
        // Если отмечено ТОЛЬКО описание персоны без лорбуков — список НПС мира не перестраиваем
        const needRosterCall = (!sameLore || rosterOld) && (settings().showNpc !== false || !(curRos && curRos.at)) && !(loreScope.onlyPersona && !loreScope.hasPersonaBook);
        if (needRosterCall) {
            const { system, user } = buildRosterPrompt(sources, c.name1, settings().language, { multi: isMulti, botName: c.name2, onlyPersona: loreScope.onlyPersona });
            const rAsk = withBudget('roster');
            if (live) live.est = tokenEstimate(system, user, rAsk.responseLength);
            liveStage('think');
            const raw = await callModel(system, user, rAsk, text => {
                if (live && text && live.stage !== 'write') liveStage('write');
                if (live) live.len = text.length;
            });
            if (my !== runId || (loreChatId && ctx().getCurrentChatId?.() !== loreChatId)) return;
            const fresh = verifyAliases(parseRoster(raw, c.name1), sources.map(x => x.text).join('\n'));
            const old = rawRoster();
            // Защита от попадания НПС из лорбука персоны или общего лорбука без карточки в main у обычного (не мультибот) бота
            if (!isMulti) {
                if (loreScope.onlyPersona || !loreScope.hasCard) {
                    const matched = !loreScope.onlyPersona && c.name2
                        ? (fresh.main || []).find(m => m && !sameName(m, c.name1) && cardMatchesChar(m, c.name2))
                        : '';
                    for (const extraMain of fresh.main || []) {
                        if (extraMain && extraMain !== matched && !namesMatch(extraMain, matched) && !sameName(extraMain, c.name1) && !fresh.npc.some(n => namesMatch(n.name, extraMain))) {
                            fresh.npc.push({ name: extraMain, aliases: [], g: 'n', who: '', traits: [], rel: '', relUser: '', dead: false, role: 'minor' });
                        }
                    }
                    const ch0 = c.characters && c.characters[c.characterId];
                    const chName = (ch0 ? String(ch0.name || '').trim() : '') || String(c.name2 || '').trim();
                    fresh.main = matched ? [matched] : (!(old && old.at) && chName ? [chName] : []);
                } else if ((fresh.main || []).length > 1) {
                    const keep = fresh.main.find(m => c.name2 && cardMatchesChar(m, c.name2)) || fresh.main[0];
                    for (const extraMain of fresh.main) {
                        if (extraMain !== keep && !namesMatch(extraMain, keep) && !fresh.npc.some(n => namesMatch(n.name, extraMain))) {
                            fresh.npc.push({ name: extraMain, aliases: [], g: 'n', who: '', traits: [], rel: '', relUser: '', dead: false, role: 'minor' });
                        }
                    }
                    fresh.main = keep ? [keep] : [];
                }
            }
            const fullReplace = !book && !loreScope.onlyPersona && !loreScope.onlyBot;
            const merged = old && old.at ? mergeRoster(old, fresh, { multi: isMulti, replace: fullReplace }) : { main: fresh.main, npc: fresh.npc };
            const books = new Set((old && old.books) || []);
            if (book) books.add(book);
            const nextRoster = Object.assign({ main: merged.main, npc: merged.npc, at: Date.now(), books: [...books], v: ROSTER_V, persona: c.name1 || '' },
                // выбор «мультибот» и главных героев переживает повторный разбор карточки
                old && old.modeSet ? { modeSet: true } : {},
                old && old.multi ? { multi: true, pickedMain: old.pickedMain, picked: old.picked } : {});
            saveChatRoster(nextRoster);
            rememberKnowledge(sources);
            invalidateCardFillCache();
            status = `Знаю персонажей мира: ${merged.npc.length}`;
            historyCache.key = '';
            logInfo('lore', 'Ростер обновлён', { main: merged.main, npcCount: merged.npc.length, ms: Date.now() - t0 });
        } else {
            rememberKnowledge(sources);
            invalidateCardFillCache();
        }
    } catch (err) {
        if ((err && err.cancelled) || my !== runId || (loreChatId && ctx().getCurrentChatId?.() !== loreChatId)) return;
        console.error('[Клубок]', err);
        const info = classifyError(err, { raw: lastCall.raw, budget: lastCall.budget, cut: looksCut(lastCall.raw), thinking: settings().thinking });
        logError('lore', `Ошибка изучения: ${info.title}`, { err, kind: info.kind, rawLen: (lastCall.raw || '').length, budget: lastCall.budget });
        status = 'Не получилось изучить: ' + info.title;
        showError(info, { manual: true, what: 'Изучение лорбука' });
        setLive(null);
        rosterBusy = false;
        busyKind = '';
        renderAll();
        return;
    }
    if (my !== runId || (loreChatId && ctx().getCurrentChatId?.() !== loreChatId)) return;
    rosterBusy = false;
    // мультибот: модель уже знает, кто есть в мире — спрашиваем главных героев прямо сейчас, до записи дневника
    const rr = rawRoster();
    if (rr && rr.multi && !rr.picked && !c.groupId && storyMode() !== 'gm') {
        const ok = await pickMainsDialog(rr);
        if (my !== runId || (loreChatId && ctx().getCurrentChatId?.() !== loreChatId)) return;
        if (!ok && rollbackRoster) {
            saveChatRoster(rollbackRoster);
            historyCache.key = '';
            setLive(null);
            busyKind = '';
            updateInjection();
            renderAll();
            return;
        }
        historyCache.key = '';
    }
    if (live) live.stage = 'prep';
    renderAll();
    // сведения из карточки и лорбука — только по отмеченным источникам (работает и в пустом чате: пишется в chatMeta().base)
    const last = lastBotMessageId();
    const bookOnlySources = sources.filter(x => x.srcKind === 'book' || x.srcKind === 'personaBook').map(x => `[${x.title}]\n${x.text}`);
    if (fillGaps) {
        const mnNow = mainNames();
        await upgradePromotedMains(mnNow);
        if (my !== runId || (loreChatId && ctx().getCurrentChatId?.() !== loreChatId)) return;
        const curSt = currentState();
        const mods = settings().modules || {};
        const clk0 = settings().clock !== false ? clockNow() : null;
        const ageCtx0 = { clock: clk0, now: clk0 && clk0.t ? clk0.t : null };
        const missingMains = mnNow.filter(n => !(curSt.order || []).some(k => curSt.characters[k] && !curSt.characters[k].persona && namesMatch(k, n)));
        const gapMainKeys = (curSt.order || []).filter(k => curSt.characters[k] && !curSt.characters[k].persona && isMain(curSt.characters[k].name || k, mnNow) && mainGapFields(curSt.characters[k], mods, ageCtx0).length > 0);
        if (!missingMains.length && !gapMainKeys.length) {
            chatMeta().fp = Object.assign({}, chatMeta().fp, { lore: loreFp });
            ctx().saveMetadataDebounced?.();
            if (!keepLive) setLive(null);
            busyKind = '';
            updateInjection();
            syncSettingsForm();
            renderAll();
            notice(!!(rawRoster() && rawRoster().multi)
                ? 'Мультибот включён: у выбранных главных героев уже всё заполнено.'
                : 'Обычная карточка: у главного героя уже всё заполнено.');
            return;
        }
        await analyze(last, { manual: true, fromLore: bookOnlySources, loreScope, kind: 'lore', fillGaps: true, keepLive: true });
    } else {
        await analyze(last, { manual: true, fromLore: bookOnlySources, loreScope, kind: mode === 'all' ? 'all' : 'lore', keepLive: true });
    }
    if (my !== runId || (loreChatId && ctx().getCurrentChatId?.() !== loreChatId)) return;
    chatMeta().fp = Object.assign({}, chatMeta().fp, { lore: loreFp });
    invalidateCardFillCache();
    ctx().saveMetadataDebounced?.();
    if (!keepLive) setLive(null);
    busyKind = '';
    syncSettingsForm();
    renderAll();
}

// ---------- Где хранится состояние ----------
// Состояние лежит в сообщении, после которого его посчитали (mes.extra.klubok),
// поэтому свайпы и удаление сообщений сами откатывают дневник. Старые копии переезжают в метаданные чата.

function chatMeta() {
    const c = ctx();
    if (!c.chatMetadata) c.chatMetadata = {};
    if (!c.chatMetadata[META_KEY]) c.chatMetadata[META_KEY] = { base: null, counter: 0 };
    return c.chatMetadata[META_KEY];
}

// Запись дневника привязана к конкретному свайпу ответа (как скрытая отметка у ачивок):
// перегенерировал ответ — у нового свайпа записи нет, дневник берёт состояние ДО этого ответа
// и разбирает новый вариант заново; вернулся на старый свайп — возвращается и его запись.
const sanitizedStates = new WeakSet();
function ensureSafeState(st) {
    if (st && typeof st === 'object' && !sanitizedStates.has(st)) {
        sanitizeLoadedState(st);
        // Схема v2: стабильные id актёров, важность, история и «теневые» рёбра.
        // Пока только дописываем поля — промпты и вид дневника не меняются.
        try { migrateState(st); } catch (e) { logWarn('app', 'Не удалось перевести состояние в схему v2', { err: e }); }
        sanitizedStates.add(st);
    }
    return st;
}

function recordOf(mes) {
    if (!mes) return null;
    const sid = typeof mes.swipe_id === 'number' ? mes.swipe_id : 0;
    const own = mes.extra && mes.extra[META_KEY];
    if (own && own.state && (own.sid ?? 0) === sid) { ensureSafeState(own.state); return own; }
    // таверна не всегда переносит extra свайпа в сообщение — ищем запись в самом свайпе
    const sw = Array.isArray(mes.swipe_info) && mes.swipe_info[sid];
    const fromSwipe = sw && sw.extra && sw.extra[META_KEY];
    if (fromSwipe && fromSwipe.state && (fromSwipe.sid ?? 0) === sid) { ensureSafeState(fromSwipe.state); return fromSwipe; }
    return null;
}

// Ищет последнее сохранённое состояние до сообщения beforeId (не включая его).
function findHolder(beforeId) {
    const chat = ctx().chat || [];
    const from = Math.min(beforeId ?? chat.length, chat.length) - 1;
    for (let i = from; i >= 0; i--) {
        const rec = recordOf(chat[i]);
        if (rec) return { index: i, state: rec.state };
    }
    const base = ctx().chatMetadata && ctx().chatMetadata[META_KEY] && ctx().chatMetadata[META_KEY].base;
    return { index: -1, state: ensureSafeState(base) || null };
}

// Достижения текущей персоны игрока (старые, без пометки, — общие)
function myAchievements(list) {
    const me = ctx().name1 || '';
    return (Array.isArray(list) ? list : []).filter(x => !x.persona || !me || samePerson(x.persona, me));
}

function currentState(beforeId) {
    const h = findHolder(beforeId);
    const st = h.state ? clone(h.state) : emptyState();
    if (!st.order) st.order = Object.keys(st.characters || {});
    // Снимок режима истории: граф и рёбра должны знать, есть ли персона игрока.
    // Сами настройки живут в метаданных чата, а не в записи дневника.
    if (!st.story || typeof st.story !== 'object') st.story = {};
    st.story.mode = storyMode();
    st.story.playerActor = playerActorEnabled() ? 'on' : 'off';
    try { migrateState(st); } catch { /* без миграции, разбор её повторит */ }
    const playerOn = hasChat() && playerActorEnabled();
    // персону сменили (или вернулись к прежней) — отношения персонажей к игроку берутся той персоны, что сейчас
    if (playerOn) {
        const prev = swapPersona(st, ctx().name1 || '');
        // достижения без пометки — заработаны прежней персоной: помечаем их её именем
        if (prev) {
            const meta = chatMeta();
            if (Array.isArray(meta.achList) && meta.achList.some(x => !x.persona)) {
                for (const x of meta.achList) if (!x.persona) x.persona = prev;
                try { ctx().saveMetadataDebounced ? ctx().saveMetadataDebounced() : ctx().saveMetadata(); } catch { /* сохранится со следующим разбором */ }
            }
        }
    }
    return st;
}

// То же состояние, но только для чтения и без копии: инфоблок под каждым ответом перерисовывается часто,
// и полная копия дневника на каждое сообщение заметно тормозила длинные чаты. Ничего в нём не меняем!
function peekState(beforeId) {
    const h = findHolder(beforeId);
    const st = h.state || emptyState();
    return st.order ? st : { ...st, order: Object.keys(st.characters || {}) };
}

// Сколько ответов бота прошло после сообщения holderIndex (до upTo включительно).
function botRepliesBetween(holderIndex, upTo) {
    if (holderIndex < 0) return 0;
    const chat = ctx().chat || [];
    let n = 0;
    for (let i = holderIndex + 1; i <= Math.min(upTo, chat.length - 1); i++) {
        const m = chat[i];
        if (m && !m.is_user && !isIgnoredChatMessage(m)) n++;
    }
    return n;
}

// Кто действует в сцене на момент сообщения messageId — по последнему обмену репликами:
// говорящие, те, кого назвали по имени, и (в обычном чате) главный герой.
// Это тот же простой разбор, что и «только те, кто в сцене», но отдельной функцией,
// чтобы отмечать сцену в графе независимо от настройки onlyPresent.
function resolveSceneKeys(state, messageId) {
    if (!state || !Array.isArray(state.order)) return [];
    const c = ctx();
    const chat = c.chat || [];
    const ros = roster();
    const recent = [];
    for (let i = Math.min(messageId, chat.length - 1); i >= 0 && recent.length < 2; i--) {
        const m = chat[i];
        if (!isIgnoredChatMessage(m)) recent.push(m);
    }
    const text = recent.map(m => m.mes).join('\n');
    const speakers = recent.filter(m => !m.is_user).map(m => m.name);
    const mn = mainNames();
    const soleMain = !(ros && ros.multi) && !c.groupId && speakers.length > 0 && mn.length <= 1;
    const keys = [];
    for (const k of state.order) {
        const ch = state.characters && state.characters[k];
        if (!ch || ch.tracked === false) continue;
        const entry = ros.find(k);
        if (mentioned(k, text) || (entry && rosterMentioned(entry, text))) { keys.push(k); continue; }
        if (speakers.some(n => sameName(n, k) || namesMatch(n, k) || cardMatchesChar(n, k))) { keys.push(k); continue; }
        if (soleMain && (mn.some(m => sameName(m, k) || namesMatch(m, k)) || (c.name2 && cardMatchesChar(k, c.name2)))) keys.push(k);
    }
    return keys;
}

// Записать сцену в граф. state должен быть уже прогретым migrateState (id у всех есть).
function markScene(state, keys, at) {
    if (!state || !state.graph) return [];
    const ids = [];
    for (const k of keys || []) {
        const ch = state.characters && state.characters[k];
        if (ch && ch.id && !ids.includes(ch.id)) ids.push(ch.id);
    }
    state.graph.scene = { present: ids, at: Number.isInteger(at) ? at : null };
    return ids;
}

// Состояние «на сейчас»: эмоции уже постарели на прошедшие ответы.
function liveState(beforeId) {
    const h = findHolder(beforeId);
    const upTo = (beforeId ?? (ctx().chat || []).length) - 1;
    return decayState(currentState(beforeId), botRepliesBetween(h.index, upTo));
}

function writeRecord(mesId, state, targetSid = null) {
    ensureIsolatedRoster();
    const c = ctx();
    const mes = mesId >= 0 ? c.chat[mesId] : null;
    if (!mes) {
        chatMeta().base = clone(state);
        c.saveMetadataDebounced?.();
        return;
    }
    const curSid = typeof mes.swipe_id === 'number' ? mes.swipe_id : 0;
    const sid = targetSid !== null ? targetSid : curSid;
    const rec = { state: clone(state), sid, at: Date.now() };
    if (sid === curSid) {
        mes.extra = mes.extra || {};
        mes.extra[META_KEY] = rec;
    }
    if (Array.isArray(mes.swipe_info) && mes.swipe_info[sid]) {
        mes.swipe_info[sid].extra = mes.swipe_info[sid].extra || {};
        mes.swipe_info[sid].extra[META_KEY] = clone(rec);
    }
    pruneRecords();
}

function pruneChatExtras() {
    if (!hasChat()) return;
    const maxId = (ctx().chat || []).length - 1;
    const meta = chatMeta();
    let changed = false;
    if (Array.isArray(meta.rumors)) {
        const next = meta.rumors.filter(r => r && (r.mes === undefined || r.mes <= maxId));
        if (next.length !== meta.rumors.length) { meta.rumors = next; changed = true; }
    }
    if (Array.isArray(meta.memes)) {
        const next = meta.memes.filter(m => m && (m.mes === undefined || m.mes <= maxId));
        if (next.length !== meta.memes.length) { meta.memes = next; changed = true; }
    }
    if (Number.isInteger(meta.memeLast) && meta.memeLast > maxId) {
        const lastOk = (meta.memes || []).reduce((m, x) => Math.max(m, Number.isInteger(x && x.mes) ? x.mes : -1), -1);
        meta.memeLast = lastOk;
        changed = true;
    }
    if (meta.memeFrom !== undefined && Number(meta.memeFrom) > maxId) {
        delete meta.memeFrom;
        changed = true;
    }
    if (meta.checked && typeof meta.checked === 'object') {
        for (const k of Object.keys(meta.checked)) {
            if (Number(meta.checked[k]) > maxId) { delete meta.checked[k]; changed = true; }
        }
    }
    if (changed) {
        historyCache.key = '';
        ctx().saveMetadataDebounced?.();
    }
}

function pruneRecords() {
    const chat = ctx().chat || [];
    const holders = [];
    chat.forEach((m, i) => { if (m && m.extra && m.extra[META_KEY]) holders.push(i); });
    if (holders.length <= KEEP_SNAPSHOTS) return;
    const drop = holders.slice(0, holders.length - KEEP_SNAPSHOTS);
    const meta = chatMeta();
    for (const i of drop) {
        const rec = recordOf(chat[i]);
        if (rec) meta.base = rec.state;
        delete chat[i].extra[META_KEY];
        for (const sw of chat[i].swipe_info || []) {
            if (sw && sw.extra) delete sw.extra[META_KEY];
        }
    }
    ctx().saveMetadataDebounced?.();
}

function holderAnchor() {
    const h = findHolder();
    const mes = h.index >= 0 ? (ctx().chat || [])[h.index] : null;
    return { index: h.index, sid: mes ? (typeof mes.swipe_id === 'number' ? mes.swipe_id : 0) : -1 };
}

async function saveEditedState(state, anchor = null) {
    invalidateCardFillCache();
    const h = findHolder();
    if (anchor) {
        const cur = holderAnchor();
        if (cur.index !== anchor.index || cur.sid !== anchor.sid) return false;
    }
    if (h.index >= 0) {
        writeRecord(h.index, state);
        await ctx().saveChat();
    } else {
        chatMeta().base = clone(state);
        ctx().saveMetadataDebounced?.();
    }
    return true;
}

// ---------- Часы и календарь сцены ----------
// Календарь — один на чат (в данных чата). Время — у каждого ответа своё (как запись дневника у свайпа):
// перегенерировал ответ — время считается заново от прошлого, вернулся на старый свайп — вернулось и его время.

function clockRecOf(mes) {
    if (!mes) return null;
    const sid = typeof mes.swipe_id === 'number' ? mes.swipe_id : 0;
    const own = mes.extra && mes.extra[CLOCK_KEY];
    if (own && own.t && (own.sid ?? 0) === sid) return own;
    const sw = Array.isArray(mes.swipe_info) && mes.swipe_info[sid];
    const fromSwipe = sw && sw.extra && sw.extra[CLOCK_KEY];
    if (fromSwipe && fromSwipe.t && (fromSwipe.sid ?? 0) === sid) return fromSwipe;
    return null;
}

function calendarOf() {
    const m = hasChat() ? chatMeta() : null;
    return m && m.calendar ? m.calendar : null;
}

// Время до сообщения beforeId (не включая его). Если записей нет — ищем отметку времени в недавних сообщениях.
function findClock(beforeId) {
    const chat = ctx().chat || [];
    const from = Math.min(beforeId ?? chat.length, chat.length) - 1;
    for (let i = from; i >= 0; i--) {
        const rec = clockRecOf(chat[i]);
        if (rec) return { index: i, t: rec.t, rec };
    }
    const meta = hasChat() ? chatMeta() : {};
    if (meta.clockBase) return { index: -1, t: meta.clockBase, rec: null };
    // часов ещё нет: может, время написано прямо в ответах («[02:50 | 08.10.1996]»)
    const cal = calendarOf();
    for (let i = from; i >= Math.max(0, from - 40); i--) {
        const m = chat[i];
        if (!m || m.is_system || !m.mes) continue;
        const st = findStamp(m.mes, cal);
        if (!st || (!cal && !st.date)) continue;
        const t = stampToTime(cal || normCalendar({ type: 'greg' }), null, st);
        if (t) return { index: i, t, rec: null, fromStamp: true, cal: cal || normCalendar({ type: 'greg', source: 'stamp' }) };
    }
    return { index: -1, t: null, rec: null };
}

function writeClock(mesId, rec) {
    const c = ctx();
    const mes = c.chat[mesId];
    if (!mes) return;
    const sid = typeof mes.swipe_id === 'number' ? mes.swipe_id : 0;
    const r = Object.assign({ sid, at: Date.now() }, rec);
    mes.extra = mes.extra || {};
    mes.extra[CLOCK_KEY] = r;
    if (Array.isArray(mes.swipe_info) && mes.swipe_info[sid]) {
        mes.swipe_info[sid].extra = mes.swipe_info[sid].extra || {};
        mes.swipe_info[sid].extra[CLOCK_KEY] = clone(r);
    }
}

function saveChatSoon() {
    const c = ctx();
    if (typeof c.saveChatDebounced === 'function') c.saveChatDebounced();
    else c.saveChat?.();
}

// Календарь и время «на сейчас» (или до сообщения beforeId).
function clockNow(beforeId) {
    if (settings().clock === false || !hasChat()) return null;
    const h = findClock(beforeId);
    let cal = calendarOf();
    if (!cal && h.cal) cal = h.cal;
    if (!cal) return { cal: null, t: null, h };
    return { cal, t: h.t ? normTime(cal, h.t) : null, h };
}

// Свежий ответ бота: сдвигаем часы — по отметке времени в ответе, по таймскипу или на обычный шаг.
function stepClock(messageId) {
    const s = settings();
    if (s.clock === false || !hasChat()) return;
    const chat = ctx().chat || [];
    const mes = chat[messageId];
    if (!mes || mes.is_user || mes.is_system) return;
    const meta = chatMeta();
    const prev = findClock(messageId);
    let cal = meta.calendar || prev.cal || null;
    const user = [];
    for (let i = messageId - 1; i >= 0 && i > prev.index; i--) {
        const m = chat[i];
        if (!m || m.is_system) continue;
        if (!m.is_user) break;
        user.unshift(m.mes || '');
    }
    const texts = [...user, mes.mes || ''];
    // календаря ещё нет, но в ответе есть дата — значит, обычный календарь
    if (!cal) {
        const st = findStamp(mes.mes, null);
        if (!st || !st.date) return;
        cal = normCalendar({ type: 'greg', source: 'stamp' });
    }
    if (!meta.calendar) meta.calendar = cal;
    const cur = prev.t ? normTime(cal, prev.t) : null;
    // время прямо не названо — шаг по смыслу сцены; разбор потом может его поправить (scene_time)
    const res = advance(cal, cur, texts, { step: 'auto' });
    if (!res || !res.t) return;
    writeClock(messageId, { t: res.t, prev: cur, why: res.why, size: cur ? toMinutes(cal, res.t) - toMinutes(cal, cur) : 0 });
    ctx().saveMetadataDebounced?.();
}

// Для календаря и возраста: главные персонажи и персона первыми (незнакомых НПС до встречи в календарь не тащим).
function clockPeople(state) {
    // умерших не считаем: у них нет ни дня рождения в календаре, ни возраста «сейчас»
    const mains = new Set(splitCast(state || emptyState()).mains);
    const list = Object.entries((state && state.characters) || {}).filter(([k, c]) => {
        if (!c || c.dead === true) return false;
        if (!mains.has(k) && !c.persona && c.met === false) return false;
        return !!(c.born || c.ageAt || c.metOn);
    });
    list.sort((a, b) => (mains.has(b[0]) || b[1].persona ? 1 : 0) - (mains.has(a[0]) || a[1].persona ? 1 : 0));
    // «месяц / год со дня знакомства» — только между главными героями и твоим героем, у НПС не отмечаем
    return list.map(([k, c]) => ({ name: c.name, born: c.born, ageAt: c.ageAt, met: mains.has(k) ? c.metOn : undefined }));
}

// День знакомства с героем: ставим дату сцены, когда у персонажа впервые появилось впечатление
// (кроме тех, кто знаком давно — у них знакомство было до истории).
function pinMeetings(state, messageId) {
    const now = clockNow(messageId + 1);
    if (!now || !now.cal || !now.t || now.cal.type === 'days') return;
    for (const c of Object.values(state.characters || {})) {
        if (!c || c.persona || c.metOn || !c.impression || c.impression.known) continue;
        if (c.met === false) continue;
        c.metOn = { y: now.t.y, m: now.t.m, d: now.t.d };
    }
}

// Возраст, названный в карточке, привязываем к дате сцены — дальше он растёт сам.
function pinAges(state, messageId) {
    const now = clockNow(messageId + 1);
    if (!now || !now.cal || !now.t) return;
    for (const c of Object.values(state.characters || {})) {
        if (!c || !c.ageSaid || c.ageAt) continue;
        c.ageAt = Object.assign({ age: c.ageSaid }, now.cal.type === 'days' ? { d: now.t.d } : { y: now.t.y, m: now.t.m, d: now.t.d });
        delete c.ageSaid;
    }
}

function clockPromptText(beforeId) {
    const s = settings();
    if (s.clock === false) return '';
    const now = clockNow(beforeId);
    if (!now || !now.cal || !now.t) return '';
    const rec = now.h && now.h.rec;
    const chat = ctx().chat || [];
    const lastBot = beforeId === undefined ? lastBotMessageId() : beforeId - 1;
    const lastSkip = rec && now.h.index >= lastBot - 1 && (rec.why === 'skip' || rec.why === 'stamp' || rec.why === 'manual') ? Math.max(0, rec.size || 0) : 0;
    return clockInjection(now.cal, now.t, { people: clockPeople(liveState(beforeId)), lastSkip: chat.length ? lastSkip : 0 });
}

// Для дневника: модель видит часы сцены (до автоматического шага, если ответ только сдвинулся шагом) и может их поправить.
function clockForAnalysis(messageId) {
    const now = clockNow(messageId + 1);
    if (!now || !now.cal || !now.t) return '';
    const mes = messageId >= 0 ? (ctx().chat || [])[messageId] : null;
    const own = clockRecOf(mes);
    const t = own && own.why === 'step' && own.prev ? normTime(now.cal, own.prev) : now.t;
    return `${fmtDate(now.cal, t)}, ${fmtTime(t)} — ${partOfDay(t.h)}`;
}

function applySceneTime(messageId, raw) {
    if (settings().clock === false) return;
    let data = null;
    try { data = extractJson(raw); } catch { return; }
    const st = data && !Array.isArray(data) ? data.scene_time : null;
    if (!st) return;
    const meta = chatMeta();
    // «часы стоят» убрано — часы всегда идут сами
    const now = clockNow(messageId + 1);
    const cal = (now && now.cal) || normCalendar({ type: 'greg', source: 'model' });
    const cur = now && now.t ? now.t : null;
    // если в самом ответе есть отметка времени или время выставлено вручную — они главнее
    const mes = (ctx().chat || [])[messageId];
    const own = clockRecOf(mes);
    if (own && (own.why === 'stamp' || own.why === 'manual')) return;
    // если шаг уже сдвинул часы, не накладываем поверх него догадку модели без прямой цитаты (said)
    if (own && (own.why === 'step' || own.why === 'skip') && !String(st.said || '').trim()) return;
    const baseCur = own && own.why === 'step' && own.prev ? normTime(cal, own.prev) : cur;
    // последние сообщения: если дата прямо названа там, часы встают на неё даже при большом скачке
    const chat = ctx().chat || [];
    const recent = [];
    for (let i = messageId, k = 0; i >= 0 && k < 6; i--) {
        const m = chat[i];
        if (!m || m.is_system || !m.mes) continue;
        recent.push(m.mes);
        k++;
    }
    const t = sceneTimeFix(cal, baseCur, st, recent.join('\n'));
    if (!t) return;
    if (!meta.calendar) meta.calendar = cal;
    meta.timeSet = true;
    const prev = own ? own.prev : cur;
    writeClock(messageId, { t, prev, why: 'model', size: prev ? toMinutes(cal, t) - toMinutes(cal, prev) : 0 });
    ctx().saveMetadataDebounced?.();
}

// Один раз на чат: модель смотрит карточку, лорбук и сообщения и говорит, какой тут календарь и который час.
// Дата из чата: самая свежая отметка с датой в последних сообщениях (сколько читает разбор, но не меньше 6).
// Это главный источник «сейчас»: важнее карточки и лорбука.
function chatStampTime(cal, { first = false } = {}) {
    const chat = ctx().chat || [];
    const c0 = cal || normCalendar({ type: 'greg' });
    const n = Math.max(6, Number(settings().contextMessages) || 6);
    const at = i => {
        const m = chat[i];
        if (!m || m.is_system || !m.mes) return null;
        const st = findStamp(m.mes, c0);
        if (!st || !st.date) return null;
        const t = stampToTime(c0, null, st);
        return t ? { index: i, t } : null;
    };
    for (let i = chat.length - 1, k = 0; i >= 0 && k < n; i--) {
        const m = chat[i];
        if (!m || m.is_system || !m.mes) continue;
        k++;
        const r = at(i);
        if (r) return r;
    }
    // при первой настройке — ещё и первое сообщение (вступление часто начинается с даты)
    if (first) {
        const f = chat.findIndex(m => m && !m.is_system && m.mes);
        if (f >= 0) return at(f);
    }
    return null;
}

// Перед разбором: если в чате есть свежая дата, а часы показывают другое — ставим часы по чату.
// Время, которое дневник взял из карточки/лорбука или угадал, всегда уступает дате из чата.
function syncClockFromChat() {
    if (settings().clock === false || !hasChat()) return;
    let cal = calendarOf();
    const fc = chatStampTime(cal);
    if (!fc) return;
    const meta = chatMeta();
    if (!cal) {
        cal = normCalendar({ type: 'greg', source: 'stamp' });
        meta.calendar = cal;
    } else if (cal.type === 'days') return;
    const now = clockNow();
    const chat = ctx().chat || [];
    const last = chat.length - 1;
    if (last < 0) return;
    const rec = now && now.h && now.h.rec;
    const recIdx = now && now.h ? now.h.index : -1;
    const manualBase = !rec && recIdx === -1 && !!meta.clockBase && meta.calendar && meta.calendar.source === 'user';
    if (manualBase && fc.index <= 0) return;
    if (rec && rec.why === 'manual' && fc.index <= recIdx) return;
    const weak = !rec || rec.why === 'detect' || rec.why === 'base';
    const same = now && now.t && toMinutes(cal, now.t) === toMinutes(cal, fc.t);
    if (same) return;
    if (!now || !now.t || weak || fc.index >= recIdx) {
        writeClock(last, { t: fc.t, prev: (now && now.t) || null, why: 'stamp', size: 0 });
        meta.timeSet = true;
        ctx().saveMetadataDebounced?.();
    }
}

// Календаря нет — или он собран только по метке времени в сообщении / ручному старту (без страны и праздников): спросить модель один раз
function calendarNeedsModel(manual = false) {
    const m = chatMeta();
    const hasT = !!(clockNow() && clockNow().t);
    // Если пользователь вручную запустил разбор, а календаря или времени всё ещё нет — всегда даём ещё попытку
    if (!m.calendar || !hasT) return manual || !m.calendarTried || (!hasT && (m.calendarTries || 0) < 3);
    return (m.calendar.source === 'stamp' || (m.calendar.source === 'user' && m.calendar.type !== 'days')) && !m.calendarUp;
}
function markCalendarTried() {
    const m = chatMeta();
    m.calendarTries = (m.calendarTries || 0) + 1;
    if (m.calendar) m.calendarUp = true;
    else m.calendarTried = true;
}

async function detectCalendar({ manual = false, onlyCalendar = false } = {}) {
    if (clockBusy || !hasChat() || settings().clock === false) return;
    const c = ctx();
    clockBusy = true;
    renderAll();
    try {
        const chat = c.chat || [];
        const msgs = [];
        const first = chat.findIndex(m => m && !m.is_system && m.mes);
        if (first >= 0) msgs.push(`#${first} ${chat[first].name}: ${cleanMessageText(chat[first].mes, 1500)}`);
        for (let i = chat.length - 1, n = 0; i > first && n < 4; i--) {
            const m = chat[i];
            if (!m || m.is_system || !m.mes) continue;
            msgs.splice(first >= 0 ? 1 : 0, 0, `#${i} ${m.name}: ${cleanMessageText(m.mes, 1200)}`);
            n++;
        }
        let lore = [];
        try {
            const src = await collectLoreSources();
            lore = src.filter(x => /^Лорбук/.test(x.title)).map(x => `[${x.title}]\n${cleanMessageText(x.text, 5000)}`).slice(0, 3);
        } catch { /* без лорбука */ }
        const pre = chatStampTime(null, { first: true });
        const chatDate = pre ? `${String(pre.t.d).padStart(2, '0')}.${String(pre.t.m).padStart(2, '0')}.${pre.t.y}${pre.t.h !== undefined ? `, ${String(pre.t.h).padStart(2, '0')}:${String(pre.t.mi).padStart(2, '0')}` : ''}` : '';
        const { system, user } = buildCalendarPrompt({ botName: c.name2, userName: c.name1, card: cardText(c), persona: personaText(c), lore, messages: msgs, chatDate }, settings().language || 'русском');
        const calAsk = withBudget('rewards');
        const calChatId = c.getCurrentChatId?.();
        logInfo('clock', 'Определяю календарь и время сцены', { manual, onlyCalendar, budget: calAsk.responseLength });
        const raw = await callModel(system, user, calAsk);
        if (calChatId && ctx().getCurrentChatId?.() !== calChatId) return;
        const ans = parseCalendarAnswer(extractJson(raw));
        const meta = chatMeta();
        const before = findClock();
        const prevType = meta.calendar && meta.calendar.type;
        const prevSource = meta.calendar && meta.calendar.source;
        // свои праздники и даты, которые вписала игрок, при пересборке не теряем
        const mine = ((meta.calendar && meta.calendar.holidays) || []).filter(h => h && h.user);
        if (mine.length && ans.calendar && ans.calendar.type !== 'days') ans.calendar.holidays = [...(ans.calendar.holidays || []), ...mine.filter(h => !(ans.calendar.holidays || []).some(x => x.name === h.name && x.m === h.m && x.d === h.d))];
        meta.calendar = ans.calendar;
        delete meta.calendarPrev;
        // время: дата из чата — главнее всего; если часы уже идут (первый разбор был) — карточка и лорбук их не перебивают;
        // и только в новом чате без даты в сообщениях или при смене типа календаря берём то, что модель нашла в карточке и лорбуке
        const last = chat.length - 1;
        const fromChat = onlyCalendar ? null : chatStampTime(calendarOf(), { first: !before.t });
        const typeChanged = !!(prevType && ans.calendar && prevType !== ans.calendar.type);
        if (onlyCalendar && before.t) {
            // календарь уточнили (праздники, страна) — часы не трогаем
            meta.timeSet = true;
        } else if (fromChat && last >= 0) {
            writeClock(last, { t: fromChat.t, prev: before.t || null, why: 'stamp', size: 0 });
            meta.timeSet = true;
        } else if (ans.now && (!before.t || (!meta.timeSet && prevSource !== 'user') || typeChanged)) {
            if (last >= 0) writeClock(last, { t: ans.now, prev: before.t || null, why: 'detect', size: 0 });
            else meta.clockBase = ans.now;
            meta.timeSet = true;
        } else if (before.t && (meta.timeSet || before.rec)) {
            // часы уже стоят — не трогаем
            meta.timeSet = true;
        }
        clockMonth = null;
        invalidateCardFillCache();
        ctx().saveMetadataDebounced?.();
        await c.saveChat?.();
        logInfo('clock', 'Календарь определён', { type: ans.calendar && ans.calendar.type, hasNow: !!ans.now, timeSet: !!meta.timeSet });
        if (manual) notice(`Календарь: ${CALENDAR_TYPES[ans.calendar.type]}${ans.calendar.name ? ` «${ans.calendar.name}»` : ''}`);
    } catch (err) {
        if (err && err.cancelled) return;
        console.warn('[Клубок] календарь не определился', err);
        logWarn('clock', 'Календарь не определился', { err, rawLen: (lastCall.raw || '').length, budget: lastCall.budget });
        if (manual) showError(classifyError(err, { raw: lastCall.raw, budget: lastCall.budget, cut: looksCut(lastCall.raw), thinking: settings().thinking }), { manual: true, what: 'календарь' });
    } finally {
        clockBusy = false;
        updateInjection();
        renderAll();
    }
}

// Погода и время года для полоски часов. Погода устаревает через день по часам сцены.
const WX_ICON = { 'ясно': 'wx_sun', 'жара': 'wx_sun', 'облачно': 'wx_cloud', 'пасмурно': 'wx_cloud', 'дождь': 'wx_rain', 'ливень': 'wx_rain', 'гроза': 'wx_storm', 'снег': 'wx_snow', 'метель': 'wx_snow', 'мороз': 'wx_snow', 'туман': 'wx_fog', 'ветер': 'wx_wind' };
function weatherChip(cal, t, w) {
    if (settings().weather === false) return null;
    const season = seasonOf(cal, t);
    let fresh = w;
    if (w && w.day && cal.type !== 'days' && w.day.y !== undefined) {
        const a = Date.UTC(w.day.y, (w.day.m || 1) - 1, w.day.d || 1), b = Date.UTC(t.y, (t.m || 1) - 1, t.d || 1);
        if (cal.type === 'greg' && Math.abs(b - a) > 36 * 3600e3) fresh = null;
        if (cal.type !== 'greg' && (w.day.y !== t.y || w.day.m !== t.m || Math.abs((w.day.d || 0) - t.d) > 1)) fresh = null;
    }
    if (!fresh && !season) return null;
    const temp = fresh && fresh.temp !== null && fresh.temp !== undefined ? `${fresh.temp > 0 ? '+' : ''}${fresh.temp}°` : '';
    const text = [fresh ? [temp, fresh.sky].filter(Boolean).join(' ') : '', season].filter(Boolean).join(' · ');
    return { icon: (fresh && WX_ICON[fresh.sky]) || ({ 'зима': 'wx_snow', 'весна': 'wx_sprout', 'лето': 'wx_sun', 'осень': 'wx_leaf' }[season] || 'wx_cloud'), text, title: fresh && fresh.note ? fresh.note : '' };
}

function defaultDraftTime(cal) {
    if (cal && cal.type === 'days') return { d: 1, h: 12, mi: 0 };
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: 12, mi: 0 };
}

const GREG_MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function initCalDraft(cal) {
    if (cal && cal.type === 'custom' && Array.isArray(cal.months) && cal.months.length) {
        return {
            name: String(cal.name || ''),
            era: String(cal.era || ''),
            months: cal.months.map(m => ({ name: String((m && m.name) || ''), days: Number(m && m.days) || 30 })),
            weekdays: Array.isArray(cal.weekdays) ? cal.weekdays.map(w => String(w || '')) : [],
        };
    }
    return {
        name: (cal && cal.name) ? String(cal.name) : '',
        era: (cal && cal.era) ? String(cal.era) : '',
        months: MONTHS_RU.map((name, i) => ({ name, days: GREG_MONTH_DAYS[i] || 30 })),
        weekdays: WEEKDAYS_RU.slice(),
    };
}

function syncCalDraftFromDom() {
    if (!clockCalDraft) return;
    const el = panelEl();
    if (!el) return;
    const cn = el.querySelector('[data-kb-clock-in="cname"]');
    if (cn) clockCalDraft.name = String(cn.value || '');
    const ce = el.querySelector('[data-kb-clock-in="cera"]');
    if (ce) clockCalDraft.era = String(ce.value || '');
    clockCalDraft.months = (clockCalDraft.months || []).map((m, i) => {
        const ni = el.querySelector(`[data-kb-clock-in="cm-name-${i}"]`);
        const di = el.querySelector(`[data-kb-clock-in="cm-days-${i}"]`);
        return {
            name: ni ? String(ni.value || '') : (m && m.name) || '',
            days: di ? (di.value === '' ? '' : Number(di.value)) : (m && m.days) || 30,
        };
    });
    clockCalDraft.weekdays = (clockCalDraft.weekdays || []).map((w, i) => {
        const wi = el.querySelector(`[data-kb-clock-in="cwd-${i}"]`);
        return wi ? String(wi.value || '') : String(w || '');
    });
}

function clearChatClock(c) {
    const chat = (c && c.chat) || [];
    for (const m of chat) {
        if (m && m.extra) delete m.extra[CLOCK_KEY];
        for (const sw of (m && m.swipe_info) || []) if (sw && sw.extra) delete sw.extra[CLOCK_KEY];
    }
    const meta = chatMeta();
    delete meta.calendar;
    delete meta.calendarPrev;
    delete meta.clockBase;
    delete meta.timeSet;
    delete meta.calendarUp;
    delete meta.calendarTried;
    delete meta.calendarTries;
    delete meta.evHidden;
    delete meta.weather;
    delete meta.clockLocked;
    delete meta.sceneDay;
    clockDraft = null;
    clockDayPicked = '';
    clockMonth = null;
    clockCalDraft = null;
    clockCalOpen = false;
    clockEvOpen = false;
}

// Свои даты, добавленные руками: их видно и до того, как выставлено время сцены.
function userDatesOf(cal) {
    return (cal && Array.isArray(cal.holidays) ? cal.holidays : [])
        .map((h, idx) => ({ h, idx }))
        .filter(({ h }) => h && h.user && h.m && h.d)
        .map(({ h, idx }) => {
            // год задан — дата разовая, без года — повторяется каждый год
            const one = !h.rule && h.from && h.to && h.from === h.to;
            return {
                idx,
                name: h.name,
                who: h.who || '',
                m: h.m,
                d: h.d,
                year: one ? h.from : null,
                about: h.about || '',
                dateText: `${h.d} ${monthName(cal, h.m, true)}${one ? ` ${h.from}` : ''}`,
            };
        });
}

// Поля формы для окна «своя дата»: число и месяц уже стоят по выбранному дню.
// Окно отдельное, чтобы форма не занимала место в календаре.
// Править можно и дату, которую придумала модель: после правки она становится «своей»
// и не теряется при пересборке календаря.
async function holidayDialog({ idx = null, y = null, m = null, d = null } = {}) {
    if (!hasChat()) return;
    const now = clockNow();
    const meta = chatMeta();
    const cal = (now && now.cal) || normCalendar({ type: 'greg', source: 'user' });
    const months = cal.type === 'custom' && Array.isArray(cal.months) ? cal.months.map(x => x.name) : MONTHS_RU;
    const total = months.length || 12;
    const list = Array.isArray(cal.holidays) ? cal.holidays : [];
    const editing = idx !== null && idx !== undefined;
    const src = editing ? list[Number(idx)] || null : null;
    if (editing && !src) return;
    const base = normTime(cal, clockDraft || (now && now.t) || defaultDraftTime(cal));
    const fitM = v => Math.min(Math.max(Number(v) || base.m || 1, 1), total);
    const fitD = (mo, day, year) => Math.min(Math.max(Number(day) || 1, 1), monthDays(cal, Number(year) || base.y, mo));
    const oneYear = h => (h && !h.rule && h.from && h.to && h.from === h.to ? String(h.from) : '');
    // плавающая дата (Пасха, n-й день недели): в окне показываем её число в этот год
    let ruleYear = base.y;
    if (src && src.rule) {
        if (src.from && ruleYear < src.from) ruleYear = src.from;
        if (src.to && ruleYear > src.to) ruleYear = src.to;
    }
    const ruleAt = src && src.rule ? holidayDate(cal, src, ruleYear) : null;
    const srcM = ruleAt ? ruleAt.m : (src && src.m) || base.m;
    const srcD = ruleAt ? ruleAt.d : (src && src.d) || base.d;
    const yearRule = src && (src.from || src.to) && !(src.from && src.to && src.from === src.to)
        ? [src.from ? `с ${src.from}` : '', src.to ? `по ${src.to}` : ''].filter(Boolean).join(' ')
        : '';
    let pre = src
        ? {
            name: src.name || '',
            who: src.who || '',
            m: fitM(srcM),
            d: fitD(fitM(srcM), srcD, ruleYear),
            year: oneYear(src),
            about: src.about || '',
            keepRule: !!src.rule,
        }
        : {
            name: '',
            who: '',
            m: fitM(m),
            d: fitD(fitM(m), d || base.d, y || base.y),
            year: '',
            about: '',
            keepRule: false,
        };
    for (;;) {
        const monthOpts = months.map((n, i) => `<option value="${i + 1}"${i + 1 === Number(pre.m) ? ' selected' : ''}>${esc(n)}</option>`).join('');
        const ruleBox = src && src.rule
            ? `<label class="kb-modal-check"><input type="checkbox" data-kb-dlg="keepRule"${pre.keepRule ? ' checked' : ''}><span>Оставить плавающей датой — каждый год число пересчитывается само</span></label>`
            : '';
        const rangeHint = yearRule
            ? `<p class="kb-modal-text kb-muted kb-hol-hint">Годы этой даты из календаря сохранятся: ${esc(yearRule)}. Заполни «Год», если хочешь оставить её только на один год.</p>`
            : '';
        const html = `
<label class="kb-modal-field"><span class="kb-muted">Название</span><input type="text" class="kb-modal-input" data-kb-dlg="name" value="${esc(pre.name)}" maxlength="60" placeholder="День урожая" autocomplete="off"></label>
<label class="kb-modal-field"><span class="kb-muted">Чья дата — герой (необязательно)</span><input type="text" class="kb-modal-input" data-kb-dlg="who" value="${esc(pre.who)}" maxlength="40" placeholder="пусто — праздник для всех" autocomplete="off"></label>
<div class="kb-hol-row">
  <label class="kb-modal-field"><span class="kb-muted">Месяц</span><select class="kb-modal-input kb-modal-select" data-kb-dlg="month">${monthOpts}</select></label>
  <label class="kb-modal-field"><span class="kb-muted">Число</span><input type="number" class="kb-modal-input" data-kb-dlg="day" value="${esc(String(pre.d || ''))}" min="1" max="31"></label>
  <label class="kb-modal-field"><span class="kb-muted">Год</span><input type="number" class="kb-modal-input" data-kb-dlg="year" value="${esc(pre.year)}" min="1" max="9999" placeholder="каждый год" title="Пусто — дата повторяется каждый год; с годом — только в этот год"></label>
</div>
<label class="kb-modal-field"><span class="kb-muted">Заметка (необязательно)</span><input type="text" class="kb-modal-input" data-kb-dlg="about" value="${esc(pre.about)}" maxlength="120" placeholder="что это за дата" autocomplete="off"></label>
${ruleBox}
<p class="kb-modal-text kb-muted kb-hol-hint">Год можно оставить пустым — тогда дата повторяется каждый год. С годом она будет только в этот год.</p>
${rangeHint}`;
        const got = await kbDialog({
            title: src ? 'Поправить дату' : 'Своя дата в календаре',
            html, withExtra: true,
            buttons: src
                ? [{ text: 'Сохранить', value: 'ok', kind: 'main' }, { text: 'Удалить', value: 'del', kind: 'danger' }, { text: 'Отмена', value: null }]
                : [{ text: 'Добавить', value: 'ok', kind: 'main' }, { text: 'Отмена', value: null }],
            onReady: wrap => {
                const f = wrap.querySelector('[data-kb-dlg="name"]');
                if (f) setTimeout(() => { f.focus(); f.select && f.select(); }, 40);
                // пока дата плавающая, месяц и число считаются по правилу — руками их не меняем
                if (src && src.rule) {
                    const box = wrap.querySelector('[data-kb-dlg="keepRule"]');
                    const mo = wrap.querySelector('[data-kb-dlg="month"]');
                    const dy = wrap.querySelector('[data-kb-dlg="day"]');
                    const sync = () => {
                        const on = !!(box && box.checked);
                        if (mo) mo.disabled = on;
                        if (dy) dy.disabled = on;
                    };
                    if (box) box.addEventListener('change', sync);
                    sync();
                }
            },
        });
        if (!got) return;
        const fresh = chatMeta().calendar || cal;
        if (got.value === 'del') {
            const next = (Array.isArray(fresh.holidays) ? fresh.holidays : list).slice();
            next.splice(Number(idx), 1);
            meta.calendar = Object.assign({}, fresh, { holidays: next });
            ctx().saveMetadataDebounced?.();
            updateInjection();
            notice('Дата убрана из календаря');
            return renderAll();
        }
        const ex = got.extra || {};
        pre = {
            name: String(ex.name || ''),
            who: String(ex.who || ''),
            m: Number(ex.month) || pre.m,
            d: String(ex.day || ''),
            year: String(ex.year || '').trim(),
            about: String(ex.about || ''),
            keepRule: ex.keepRule === '1' || ex.keepRule === true,
        };
        const built = buildUserHoliday(cal, { name: pre.name, who: pre.who, m: pre.m, d: pre.d, year: pre.year, about: pre.about, keepRule: pre.keepRule }, src);
        if (built.error) { notice(built.error); continue; }
        const next = (Array.isArray(fresh.holidays) ? fresh.holidays : list).slice();
        if (src) next[Number(idx)] = built.h;
        else next.push(built.h);
        meta.calendar = Object.assign({}, fresh, { holidays: next });
        ctx().saveMetadataDebounced?.();
        updateInjection();
        notice(src ? 'Дата обновлена' : 'Дата добавлена в календарь');
        return renderAll();
    }
}

// Модель часов для дневника: что показать в полоске и в листке.
function clockView() {
    const s = settings();
    if (s.clock === false || !hasChat()) return null;
    const now = clockNow();
    const meta = chatMeta();
    if (!now || !now.cal || !now.t) {
        const cal = (now && now.cal) || normCalendar({ type: 'greg', source: 'user' });
        const draft = normTime(cal, clockDraft || defaultDraftTime(cal));
        const people = clockPeople(liveState());
        let grid = null;
        if (cal.type !== 'days') {
            const vm = clockMonth || { y: draft.y, m: draft.m };
            grid = monthGrid(cal, vm.y, vm.m, monthMarks(cal, vm.y, vm.m, people));
        }
        return {
            unset: true,
            cal, t: null, draft,
            draftChanged: true,
            draftDate: cal.type === 'days' ? '' : fmtDate(cal, draft),
            draftPart: partOfDay(draft.h),
            grid,
            busy: clockBusy,
            open: clockOpen,
            calOpen: clockCalOpen,
            calDraft: clockCalOpen ? (clockCalDraft || initCalDraft(cal)) : null,
            typeName: CALENDAR_TYPES[cal.type] || '',
            calName: cal.name || '',
            monthNames: cal.type === 'custom' ? cal.months.map(x => x.name) : MONTHS_RU,
            userDates: userDatesOf(cal),
            today: [],
            upcoming: [],
            holidays: [],
        };
    }
    const { cal, t } = now;
    const people = clockPeople(liveState());
    const daysWord = n => { const x = n % 100, y = n % 10; return x > 10 && x < 20 ? 'дней' : (y === 1 ? 'день' : (y >= 2 && y <= 4 ? 'дня' : 'дней')); };
    const hidden = new Set(meta.evHidden || []);
    const ev = upcoming(cal, t, people, cal.type === 'custom' ? Math.max(366, cal.months.reduce((x, m) => x + m.days, 0)) : 366)
        .filter(e => !hidden.has(evKey(e)))
        .map(e => Object.assign(e, { key: evKey(e), dateText: evDateText(cal, e), inDaysText: e.inDays >= 45 ? fmtSpan(e.inDays * 1440) : `${e.inDays} ${daysWord(e.inDays)}` }));
    const draft = normTime(cal, clockDraft || t);
    let grid = null;
    if (cal.type !== 'days') {
        const vm = clockMonth || { y: draft.y, m: draft.m };
        grid = monthGrid(cal, vm.y, vm.m, monthMarks(cal, vm.y, vm.m, people));
    }
    const holDate = h => (h.len && !h.rule ? evDateText(cal, { m: h.m, d: h.d, y: t.y, len: h.len }) : null) || (h.rule
        ? ({ easter_o: 'Пасха (правосл.)', easter_w: 'Пасха' }[h.rule] ? `${h.offset ? `${h.offset > 0 ? '+' : ''}${h.offset} дн. от Пасхи` : 'по Пасхе'}` : 'плавающая дата')
        : `${h.d} ${monthName(cal, h.m, true)}`);
    const noDaysDate = cal.type === 'days';
    return {
        cal, t, draft,
        draftChanged: toMinutes(cal, draft) !== toMinutes(cal, t),
        draftDate: noDaysDate ? '' : fmtDate(cal, draft),
        draftPart: partOfDay(draft.h),
        time: fmtTime(t),
        part: partOfDay(t.h),
        date: noDaysDate ? '' : fmtDate(cal, t),
        wx: weatherChip(cal, t, meta.weather),
        today: ev.filter(e => e.inDays === 0),
        upcoming: ev,
        grid,
        locked: false,
        busy: clockBusy,
        open: clockOpen,
        calOpen: clockCalOpen,
        calDraft: clockCalOpen ? (clockCalDraft || initCalDraft(cal)) : null,
        evOpen: clockEvOpen,
        typeName: CALENDAR_TYPES[cal.type],
        calName: cal.name || '',
        country: cal.country || '',
        why: cal.why || '',
        monthNames: cal.type === 'custom' ? cal.months.map(x => x.name) : MONTHS_RU,
        userDates: userDatesOf(cal),
        monthsText: cal.type === 'custom' ? cal.months.map(x => `${x.name} (${x.days})`).join(', ') : '',
        weekdaysText: cal.type === 'custom' && cal.weekdays ? cal.weekdays.join(', ') : '',
        // в списке — только праздники, которые уже (и ещё) отмечают в год сцены; годы появления не показываем
        holidays: (cal.holidays || []).map((h, idx) => ({ h, idx }))
            .filter(({ h }) => cal.type === 'days' || t.y === undefined || !((h.from && t.y < h.from) || (h.to && t.y > h.to)))
            .map(({ h, idx }) => ({ idx, name: h.name, kind: h.kind === 'canon' ? 'canon' : 'holiday', who: h.who, dateText: holDate(h) })),
    };
}

// Поставить время руками: пишется в последний ответ, прошлое время запоминается для «отменить».
function setClockManual(t, why = 'manual') {
    const now = clockNow();
    const cal = (now && now.cal) || normCalendar({ type: 'greg', source: 'user' });
    const meta = chatMeta();
    if (!meta.calendar) meta.calendar = cal;
    meta.timeSet = true;
    const nt = normTime(cal, t);
    const chat = ctx().chat || [];
    let last = -1;
    for (let i = chat.length - 1; i >= 0; i--) {
        if (chat[i] && !chat[i].is_system) { last = i; break; }
    }
    if (last < 0) last = chat.length - 1;
    const prev = now && now.t ? now.t : null;
    if (last >= 0) writeClock(last, { t: nt, prev, why, size: prev ? toMinutes(cal, nt) - toMinutes(cal, prev) : 0 });
    if (last <= 0) meta.clockBase = nt;
    if (why === 'manual') {
        clockOpen = false;
        notice(`Время сцены: ${cal.type === 'days' ? fmtDate(cal, nt) : fmtDate(cal, nt)}, ${fmtTime(nt)}`);
    }
    invalidateCardFillCache();
    ctx().saveMetadataDebounced?.();
    saveChatSoon();
    updateInjection();
    renderAll();
}

function clockInputs() {
    const el = panelEl();
    const v = k => { const x = el.querySelector(`[data-kb-clock-in="${k}"]`); return x ? x.value : ''; };
    return v;
}

function syncCalendarTime(nextCal, now, meta) {
    if (clockDraft) clockDraft = normTime(nextCal, clockDraft);
    if (clockMonth) {
        const clamped = normTime(nextCal, { y: clockMonth.y, m: clockMonth.m, d: 1, h: 12, mi: 0 });
        clockMonth = { y: clamped.y, m: clamped.m };
    }
    const t = now && now.t;
    if (t) {
        const nt = normTime(nextCal, t);
        const lastIdx = now && now.h ? now.h.index : -1;
        if (lastIdx >= 0) writeClock(lastIdx, { t: nt, prev: now.h.rec ? now.h.rec.prev : null, why: (now.h.rec && now.h.rec.why) || 'manual', size: 0 });
        if (meta && meta.clockBase) meta.clockBase = normTime(nextCal, meta.clockBase);
    }
}

async function onClockAction(spec) {
    const parts = spec.split(':');
    const cmd = parts[0];
    const arg = parts.slice(1).join(':');
    const meta = chatMeta();
    const now = clockNow();
    const cal = now && now.cal;
    const t = now && now.t;
    if (cmd === 'detect') return detectCalendar({ manual: true });
    const workCal = cal || normCalendar({ type: 'greg', source: 'user' });
    const baseT = t || defaultDraftTime(workCal);
    clockOpen = true;
    const draft = normTime(workCal, clockDraft || baseT);
    const view = clockMonth || { y: draft.y, m: draft.m };
    if (cmd === 'month') {
        const next = shiftMonth(workCal, view.y, view.m, Number(arg) || 0);
        clockMonth = next;
        clockDayPicked = '';
        clockDraft = Object.assign({}, draft, { y: next.y, m: next.m, d: Math.min(draft.d || 1, monthDays(workCal, next.y, next.m)) });
        return renderAll();
    }
    if (cmd === 'year') {
        const y = view.y + (Number(arg) || 0);
        clockMonth = { y, m: view.m };
        clockDayPicked = '';
        clockDraft = Object.assign({}, draft, { y, m: view.m, d: Math.min(draft.d || 1, monthDays(workCal, y, view.m)) });
        return renderAll();
    }
    if (cmd === 'vmonth') {
        const m = Number(arg) || 1;
        clockMonth = { y: view.y, m };
        clockDayPicked = '';
        clockDraft = Object.assign({}, draft, { y: view.y, m, d: Math.min(draft.d || 1, monthDays(workCal, view.y, m)) });
        return renderAll();
    }
    if (cmd === 'day') {
        // выбор дня только отмечает его — время меняется кнопкой «Поставить»;
        // повторный клик по тому же дню открывает окно своей даты
        const d = Math.min(Number(arg) || 1, monthDays(workCal, view.y, view.m));
        const key = `${view.y}:${view.m}:${d}`;
        const again = clockDayPicked === key;
        clockDayPicked = again ? '' : key;
        clockDraft = Object.assign({}, draft, { y: view.y, m: view.m, d });
        if (again) return holidayDialog({ y: view.y, m: view.m, d });
        return renderAll();
    }
    if (cmd === 'dday') { clockDraft = Object.assign({}, draft, { d: Math.max(1, draft.d + (Number(arg) || 0)) }); return renderAll(); }
    if (cmd === 'h') { clockDraft = Object.assign({}, draft, { h: Number(arg) || 0 }); return renderAll(); }
    if (cmd === 'mi') { clockDraft = Object.assign({}, draft, { mi: Number(arg) || 0 }); return renderAll(); }
    if (cmd === 'reset') { clockDraft = null; clockMonth = null; clockDayPicked = ''; return renderAll(); }
    if (cmd === 'set') {
        const v = clockInputs();
        const patched = Object.assign({}, draft);
        if (workCal.type === 'days') {
            const rawDd = Number(v('dd'));
            if (Number.isFinite(rawDd) && rawDd >= 1) patched.d = Math.floor(rawDd);
        } else {
            const rawVy = String(v('vy') || '').trim();
            if (/^-?\d{1,5}$/.test(rawVy)) {
                patched.y = Number(rawVy);
                patched.d = Math.min(patched.d || 1, monthDays(workCal, patched.y, patched.m));
            }
        }
        const nt = normTime(workCal, patched);
        clockDraft = null;
        clockMonth = null;
        clockDayPicked = '';
        return setClockManual(nt);
    }
    if (cmd === 'cal-open') {
        clockCalOpen = !clockCalOpen;
        clockCalDraft = clockCalOpen ? initCalDraft(cal || workCal) : null;
        return renderAll();
    }
    if (cmd === 'cal-cancel') {
        clockCalOpen = false;
        clockCalDraft = null;
        return renderAll();
    }
    if (cmd === 'cal-madd') {
        if (!clockCalDraft) clockCalDraft = initCalDraft(cal || workCal);
        syncCalDraftFromDom();
        if (clockCalDraft.months.length < 24) clockCalDraft.months.push({ name: `Месяц ${clockCalDraft.months.length + 1}`, days: 30 });
        return renderAll();
    }
    if (cmd === 'cal-mdel') {
        if (!clockCalDraft) clockCalDraft = initCalDraft(cal || workCal);
        syncCalDraftFromDom();
        const idx = Number(arg);
        if (clockCalDraft.months.length > 1 && idx >= 0 && idx < clockCalDraft.months.length) clockCalDraft.months.splice(idx, 1);
        return renderAll();
    }
    if (cmd === 'cal-wdadd') {
        if (!clockCalDraft) clockCalDraft = initCalDraft(cal || workCal);
        syncCalDraftFromDom();
        if (clockCalDraft.weekdays.length < 14) clockCalDraft.weekdays.push(`День ${clockCalDraft.weekdays.length + 1}`);
        return renderAll();
    }
    if (cmd === 'cal-wddel') {
        if (!clockCalDraft) clockCalDraft = initCalDraft(cal || workCal);
        syncCalDraftFromDom();
        const idx = Number(arg);
        if (idx >= 0 && idx < clockCalDraft.weekdays.length) clockCalDraft.weekdays.splice(idx, 1);
        return renderAll();
    }
    if (cmd === 'cal-save') {
        if (!clockCalDraft) clockCalDraft = initCalDraft(cal || workCal);
        syncCalDraftFromDom();
        const nextCal = buildCustomCalendar(clockCalDraft, cal || workCal);
        if (!nextCal) return notice('Добавь хотя бы один месяц с названием.');
        if (!meta.calendarPrev && cal && cal.source !== 'user') meta.calendarPrev = clone(cal);
        meta.calendar = nextCal;
        meta.calendarUp = true;
        syncCalendarTime(nextCal, now, meta);
        clockCalOpen = false;
        clockCalDraft = null;
        ctx().saveMetadataDebounced?.();
        await ctx().saveChat?.();
        updateInjection();
        notice('Календарь сохранён');
        return renderAll();
    }
    if (cmd === 'cal-reset') {
        const c = ctx();
        if (meta.calendar && meta.calendar.type === 'custom' && meta.calendar.source === 'user') {
            const prev = meta.calendarPrev ? normCalendar(clone(meta.calendarPrev)) : normCalendar({ type: 'greg', source: 'user' });
            meta.calendar = prev;
            delete meta.calendarPrev;
            if (!prev || prev.source === 'user') meta.calendarUp = false;
            syncCalendarTime(prev, now, meta);
            clockCalDraft = initCalDraft(prev);
            c.saveMetadataDebounced?.();
            await c.saveChat?.();
            updateInjection();
        } else {
            clockCalDraft = initCalDraft(cal || workCal);
        }
        notice('Изменения календаря сброшены');
        return renderAll();
    }
    // ручные даты работают и без выставленного времени сцены: календарь уже есть
    const baseCal = cal || workCal;
    if (cmd === 'add-open') { clockDayPicked = ''; return holidayDialog({ y: view.y, m: view.m, d: draft.d }); }
    if (cmd === 'ev-edit') return holidayDialog({ idx: Number(arg) });
    if (cmd === 'ev-del-i') {
        const i = Number(arg);
        const list = (baseCal.holidays || []).slice();
        const h = list[i];
        if (!h) return;
        const label = h.who ? `${h.who}: ${h.name}` : h.name;
        if (!(await confirmDelete(label, 'Дата уйдёт из календаря.'))) return;
        list.splice(i, 1);
        meta.calendar = Object.assign({}, baseCal, { holidays: list });
        ctx().saveMetadataDebounced?.();
        updateInjection();
        return renderAll();
    }
    if (!cal || !t) return;
    if (cmd === 'ev-del') {
        const key = decodeURIComponent(arg || '');
        const [kind, who, name, m, d] = key.split('|');
        const list = (cal.holidays || []).slice();
        const i = list.findIndex(h => h.name === name && Number(h.m) === Number(m) && Number(h.d) === Number(d) && (kind !== 'canon' || !who || h.who === who));
        if (!(await confirmDelete(name, i >= 0 ? 'Дата уйдёт из календаря.' : 'Дата больше не будет показываться в списке.'))) return;
        if (i >= 0 && (kind === 'holiday' || kind === 'canon')) { list.splice(i, 1); meta.calendar = Object.assign({}, cal, { holidays: list }); }
        else meta.evHidden = [...new Set([...(meta.evHidden || []), key])].slice(-200);
        ctx().saveMetadataDebounced?.();
        updateInjection();
        return renderAll();
    }
}

// ---------- Love Score: работаем в связке ----------
// Если у игрока стоит и включено расширение Love Score, отношение персонажа (и НПС группы) к игроку
// дневник берёт оттуда: показывает его счёт, сверяет с ним свою шкалу −3…+3 и не дублирует подсказку модели.
const LOVE_TYPES = { neutral: 'нейтрально', romance: 'романтика', friendship: 'дружба', family: 'семья', platonic: 'платоника', rival: 'соперничество', obsession: 'одержимость', hostile: 'ненависть' };
function loveScoreInfo() {
    try {
        const c = ctx();
        const es = c.extensionSettings || {};
        const ls = es['love-score'];
        if (!ls || ls.isEnabled === false || !ls.chatLoveData || !hasChat() || c.groupId) return null;
        const off = es.disabledExtensions || [];
        if (off.some(x => /love-score$/i.test(String(x)))) return null;
        const id = c.chatId ?? (c.chatMetadata && c.chatMetadata.chat_id);
        const d = id && ls.chatLoveData[id];
        if (!d) return null;
        const one = (name, x) => ({ name, nameEn: x.nameEn || '', score: Math.round((Number(x.score) || 0) * 10) / 10, max: Math.max(1, Number(x.maxScore) || 100), type: x.relationType || 'neutral', typeLabel: LOVE_TYPES[x.relationType || 'neutral'] || '' });
        return {
            main: one(c.name2, d),
            npcs: ls.groupMode ? (d.groupNpcs || []).filter(n => n && n.name).map(n => one(n.name, n)) : [],
        };
    } catch { return null; }
}

// Отношение к игроку по Love Score — в нашу шкалу (сам счёт Love Score не трогаем)
function syncLove(state, love) {
    if (!love || !state) return;
    for (const k of state.order || []) {
        const ch = state.characters[k];
        if (!ch || ch.persona || !ch.impression) continue;
        const l = loveFor(love, ch.name);
        if (!l) continue;
        const v = loveToAttitude(l.score, l.max);
        if ((ch.impression.nowScore ?? ch.impression.score) !== v) {
            ch.impression.nowScore = v;
            ch.attitude = (ch.attitude || []).concat([{ s: v, c: ch.cycle || 0 }]).slice(-16);
        }
        ch.loveType = l.type;
    }
}

// ---------- Подсказка основной модели ----------

// Последние сообщения чата одним текстом (без размышлений и разметки) — по ним включаются ключи.
function recentText(beforeId, n = 4) {
    const chat = ctx().chat || [];
    const out = [];
    for (let i = Math.min(beforeId ?? chat.length, chat.length) - 1; i >= 0 && out.length < n; i--) {
        const m = chat[i];
        if (isIgnoredChatMessage(m)) continue;
        out.unshift(plainForClock(m.mes));
    }
    return out.join('\n');
}

function updateInjection(beforeId) {
    const c = ctx();
    const s = settings();
    let text = '';
    if (s.enabled && s.inject && hasChat() && c.chat && c.chat.length) {
        text = buildInjection(liveState(beforeId), s.modules, c.name1, s.moodInfluence, { love: loveScoreInfo() });
    }
    c.setExtensionPrompt(PROMPT_KEY, text, 1, Number(s.injectDepth) || 0, false, 0);
    // купленное в лавке — всегда и у самого конца: это выбор игрока на следующий ответ
    let buyText = '';
    if (s.enabled && hasChat() && c.chat && c.chat.length) {
        try { buyText = buildBuyInjection(liveState(beforeId), c.name1); } catch (e) { console.warn('[Клубок] покупки', e); }
    }
    c.setExtensionPrompt(BUY_PROMPT_KEY, buyText, 1, 0, false, 0);
    // притяжение — своей подсказкой, со своей настойчивостью
    let attr = '';
    const attrHits = [];
    if (s.enabled && s.inject && s.modules.attraction !== false && s.attrInfluence !== 'none' && hasChat() && c.chat && c.chat.length) {
        attr = buildAttrInjection(liveState(beforeId), c.name1, s.attrInfluence, { mode: s.attrKeys === 'always' ? 'always' : 'keys', recent: recentText(beforeId, 4), hits: attrHits, mains: mainNames().length ? mainNames() : null });
    }
    c.setExtensionPrompt(ATTR_PROMPT_KEY, attr, 1, Number(s.attrDepth) || 4, false, 0);
    // часы сцены — у самого конца чата, чтобы модель не теряла время суток и дату
    // часы сцены модель видит всегда, пока часы включены: даже если «Влияние на ролевую» выключено
    let clockText = '';
    if (s.enabled && hasChat() && c.chat && c.chat.length) {
        try { clockText = clockPromptText(beforeId); } catch (e) { console.warn('[Клубок] часы', e); }
    }
    // сны и слухи — отдельно от часов и НЕ на глубине 0, а на ближайший 1 ответ бота,
    // чтобы модель не обсасывала один и тот же слух или сон несколько постов подряд
    let worldText = '';
    const worldDepth = Math.max(2, Number(s.injectDepth) || 2);
    if (s.enabled && s.inject && hasChat() && c.chat && c.chat.length) {
        const bound = beforeId !== undefined ? beforeId - 1 : (c.chat.length - 1);
        const worldParts = [];
        // свежий сон (строго до следующего 1 ответа бота); сны персоны — только для игрока
        if (s.dreams !== false && s.dreamInject !== false) {
            try {
                const fresh = Object.values(liveState(beforeId).characters || {}).filter(x => x && !x.persona).map(x => ({ c: x, d: (x.dreams || [])[(x.dreams || []).length - 1] }))
                    .filter(x => x.d && x.d.mes !== undefined && x.d.mes <= bound && bound - x.d.mes <= 2 && botRepliesBetween(x.d.mes, bound) === 0);
                if (fresh.length) worldParts.push(`[${fresh.map(x => `Прошлой ночью ${x.c.name} снилось: ${x.d.text}${x.d.tone ? ` (${x.d.tone} сон)` : ''}`).join('. ')}. Фоновая деталь: можно один раз мягко отразить в настроении утром; не пересказывай сон дословно и не повторяй, если уже упоминали.]`);
            } catch { /* без сна */ }
        }
        // свежий слух — только 1 самый новый и строго на ближайший 1 ответ бота
        if (s.rumors !== false && s.rumorInject !== false) {
            try {
                const rs = (chatMeta().rumors || []).filter(r => r && r.mes !== undefined && r.mes <= bound && bound - r.mes <= 2 && botRepliesBetween(r.mes, bound) === 0).slice(-1);
                if (rs.length) worldParts.push(`[Свежий слух вокруг: ${rs.map(r => { const t = rumorPlain(r); const q = r.form === 'dialog' || r.form === 'news' ? t : `«${t}»`; return `${q}${r.who || r.source ? ` (${r.form && r.form !== 'dialog' ? (RUMOR_FORM_NAMES[r.form] + ', ') : 'болтает '}${r.source || r.who})` : ''}`; }).join('; ')}. Фоновая деталь: если к месту, кто-то может один раз мимоходом отреагировать или упомянуть; если об этом уже говорили в последних сообщениях или сцена про другое — пропусти, не повторяй и не делай главным в сцене.]`);
            } catch { /* без слухов */ }
        }
        worldText = worldParts.join(' ');
    }
    c.setExtensionPrompt(CLOCK_PROMPT_KEY, clockText, 1, 0, false, 0);
    c.setExtensionPrompt(WORLD_PROMPT_KEY, worldText, 1, worldDepth, false, 0);
    lastInjected = { mood: text, attr, clock: clockText, world: worldText, shop: buyText, moodDepth: Number(s.injectDepth) || 0, attrDepth: Number(s.attrDepth) || 4, worldDepth, moodLevel: s.moodInfluence, attrLevel: s.attrInfluence, attrHits: attrHits.slice(0, 20), attrMode: s.attrKeys === 'always' ? 'always' : 'keys' };
}

// ---------- Теги влияния в чате (диагностика) ----------
// Перед ответом бота запоминаем, что расширение отдало модели; после разбора — что изменилось.
// Всё это живёт в extra сообщения и рисуется под ним; в промпт не попадает.
const DIAG_KEY = 'klubok_diag';
let lastInjected = null;
let pendingDiag = null;

function snapshotDiag() {
    if (!lastInjected) return null;
    const x = lastInjected;
    if (!x.mood && !x.attr && !x.clock && !x.world && !x.shop) return null;
    return Object.assign({ at: Date.now() }, clone(x));
}

function diagOf(mes) {
    const d = mes && mes.extra && mes.extra[DIAG_KEY];
    if (!d) return null;
    const sid = typeof mes.swipe_id === 'number' ? mes.swipe_id : 0;
    return d.sid === undefined || d.sid === sid ? d : null;
}

function writeDiag(mesId, patch) {
    const mes = (ctx().chat || [])[mesId];
    if (!mes) return;
    const sid = typeof mes.swipe_id === 'number' ? mes.swipe_id : 0;
    mes.extra = mes.extra || {};
    const cur = diagOf(mes) || { sid };
    mes.extra[DIAG_KEY] = Object.assign(cur, patch, { sid });
}

// Что изменилось после разбора: события дневника, эмоции (новые и ушедшие), отношение к игроку, часы, сны, слухи.
function diagChanges(base, state, events, extra) {
    const out = [];
    for (const ev of [...(events || []), ...(extra || [])]) {
        if (!ev) continue;
        out.push({ kind: ev.type, who: ev.who || '', text: `${eventTitle(ev)}${ev.text ? `: ${String(ev.text).slice(0, 140)}` : ''}` });
    }
    const chars = (state && state.characters) || {};
    for (const [k, c] of Object.entries(chars)) {
        if (!c) continue;
        const was = base && base.characters && base.characters[k];
        const before = new Set(((was && was.moodlets) || []).map(m => m.emotion));
        const now = new Set((c.moodlets || []).map(m => m.emotion));
        const added = (c.moodlets || []).filter(m => !before.has(m.emotion));
        const gone = [...before].filter(e => !now.has(e));
        if (added.length) out.push({ kind: 'mood_up', who: c.name, text: `новые эмоции: ${added.map(m => `${m.emotion}${m.weight ? ` (${WEIGHT_NAMES[m.weight] || m.weight})` : ''}`).join(', ')}` });
        if (gone.length) out.push({ kind: 'mood_down', who: c.name, text: `прошло: ${gone.join(', ')}` });
        if (was && was.mood !== c.mood && c.mood) out.push({ kind: 'mood', who: c.name, text: `настроение: ${was.mood || '—'} → ${c.mood}` });
        const a = was && was.impression ? (was.impression.nowScore ?? was.impression.score) : null;
        const b = c.impression ? (c.impression.nowScore ?? c.impression.score) : null;
        if (a !== null && b !== null && a !== b && !c.persona) out.push({ kind: 'attitude', who: c.name, text: `отношение к игроку: ${signed(a)} → ${signed(b)}` });
        const ca = was && was.chemNow ? was.chemNow.score : null;
        const cb = c.chemNow ? c.chemNow.score : null;
        if (ca !== null && cb !== null && ca !== cb && cb !== undefined) out.push({ kind: 'chem', who: c.name, text: `совместимость сейчас: ${signed(ca)} → ${signed(cb)}` });
    }
    // события дневника про эмоции и отношение уже есть — не дублируем одинаковые строки
    const seen = new Set();
    return out.filter(x => { const k = x.who + '|' + x.text; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 30);
}

const diagSigs = new WeakMap();
function renderDiagAll() {
    const on = settings().diag === true && hasChat();
    const chatEl = document.getElementById('chat');
    if (!chatEl) return;
    if (!on) { chatEl.querySelectorAll('.kb-diag').forEach(el => el.remove()); return; }
    const chat = ctx().chat || [];
    const cal = calendarOf();
    for (const el of chatEl.querySelectorAll('.mes[mesid]')) {
        const id = Number(el.getAttribute('mesid'));
        const mes = chat[id];
        let box = el.querySelector(':scope .kb-diag');
        const d = mes ? diagOf(mes) : null;
        const rec = mes ? clockRecOf(mes) : null;
        if (!mes || (!d && !(rec && rec.t))) { if (box) box.remove(); continue; }
        const sid = typeof mes.swipe_id === 'number' ? mes.swipe_id : 0;
        const sig = [currentTheme, id, sid, d, d && d.sent, d && d.after, d && d.after ? d.after.length : 0, rec, rec && rec.t, rec && rec.why, rec && rec.size, rec && rec.t ? cal : null];
        if (box) {
            const prev = diagSigs.get(box);
            if (prev && prev.length === sig.length && prev.every((v, i) => v === sig[i])) continue;
        }
        const html = diagHtml(mes, id);
        if (!html) { if (box) box.remove(); continue; }
        if (!box) {
            box = document.createElement('div');
            box.className = 'kb-diag';
            const anchor = el.querySelector('.mes_text');
            if (!anchor) continue;
            anchor.after(box);
        }
        box.className = `kb-diag kb-diag-${currentTheme}`;
        diagSigs.set(box, sig);
        if (box.dataset.sig !== html.length + ':' + id) {
            const open = box.querySelector('details[open]');
            box.innerHTML = html;
            if (open) box.querySelector('details') && box.querySelector('details').setAttribute('open', '');
            box.dataset.sig = html.length + ':' + id;
        }
    }
}

function diagHtml(mes, id) {
    const d = diagOf(mes);
    const rec = clockRecOf(mes);
    const chips = [];
    const chip = (kind, label, text, title = '') => chips.push(`<span class="kb-dg kb-dg-${kind}"${title ? ` title="${esc(title)}"` : ''}><i>${esc(label)}</i>${esc(text)}</span>`);
    // часы: какое время у этого сообщения и почему
    if (rec && rec.t) {
        const cal = calendarOf() || normCalendar({ type: 'greg' });
        const WHY = { stamp: 'по отметке в тексте', skip: 'по скачку времени', model: 'поправил дневник', step: 'обычный шаг', manual: 'вручную', detect: 'определил дневник', locked: 'часы на паузе', same: 'без изменений' };
        const sz = rec.size > 0 ? ` (+${fmtSpan(rec.size)})` : (rec.size < 0 ? ` (назад ${fmtSpan(-rec.size)})` : '');
        try { chip('clock', 'время', `${fmtDate(cal, normTime(cal, rec.t), { year: false })}, ${fmtTime(rec.t)}${sz}`, `${WHY[rec.why] || rec.why || ''}${rec.user ? ' · из сообщения игрока' : ''}`); } catch { /* без часов */ }
    }
    if (d && d.sent) {
        const x = d.sent;
        const LEVEL = { 1: 'очень сильно', 2: 'сильно', 4: 'обычно', 6: 'мягко', 10: 'еле заметно' };
        // по строкам подсказки «Имя: …» — один тег на персонажа: настроение, чувства, отношение и что ещё ушло модели
        const people = [];
        for (const line of String(x.mood || '').split('\n').slice(1)) {
            const m = line.match(/^([^:]{1,60}):\s*(.*)$/);
            if (!m) continue;
            const body = m[2];
            const mood = (body.match(/сейчас ([^;.]+)/) || [])[1];
            const soul = (body.match(/на душе: ([^.]+)/) || [])[1];
            const feels = soul ? soul.split('; ').map(f => f.split(' — ')[0]).slice(0, 2) : [];
            const att = (body.match(/отношение к игроку[^:]*: ([+−-]?\d+)/) || [])[1];
            const what = [/хочет:/.test(body) && 'желания', /боится:/.test(body) && 'страхи', /только что сбылось то, чего боялся/.test(body) && 'страх сбылся!', /мечта:/.test(body) && 'мечта'].filter(Boolean);
            people.push({ who: m[1], text: [mood, feels.join(', '), att !== undefined ? `отн. ${att}` : '', what.join(', ')].filter(Boolean).join(' · ') });
        }
        const LEVELW = LEVEL[x.moodDepth] || 'обычно';
        people.slice(0, 3).forEach(p => chip('mood', p.who.split(/\s+/)[0], p.text, `${p.who}: что ушло модели (настойчивость — ${LEVELW})`));
        if (people.length > 3) chip('mood', `+${people.length - 3}`, plural(people.length - 3, 'персонаж', 'персонажа', 'персонажей'), people.slice(3).map(p => `${p.who}: ${p.text}`).join('\n'));
        if (x.attr) {
            const hits = x.attrHits || [];
            if (x.attrMode === 'keys') {
                if (hits.length) hits.slice(0, 4).forEach(h => chip('attr', h.who.split(/\s+/)[0], `${h.side === 'life' ? 'брак и дети' : (h.side === 'dislike' ? 'не любит' : 'любит') + ': ' + h.tag} ← «${h.word}»`, 'тег притяжения включился по слову в последних сообщениях'));
                if (hits.length > 4) chip('attr', 'притяжение', `ещё ${hits.length - 4}`, hits.slice(4).map(h => `${h.who}: ${h.tag} ← ${h.word}`).join('\n'));
                if (!hits.length) chip('attr', 'притяжение', 'только совместимость', 'теги «нравится / не нравится» к этой сцене не подошли — модели ушла только совместимость с игроком');
            } else chip('attr', 'притяжение', `все теги · ${({ strong: 'заметно', medium: 'проскальзывает', light: 'оттенок' }[x.attrLevel] || 'есть')}`, 'что привлекает и отталкивает → модели');
        }
        for (const line of String(x.shop || '').split('\n').slice(1)) {
            const m = line.match(/^([^:]{1,60}):\s*(.*)$/);
            if (!m) continue;
            const kinds = [/В ЭТОМ ответе обязательно происходит/.test(m[2]) && 'событие', /дарит/.test(m[2]) && 'подарок', /сейчас действует/.test(m[2]) && 'эффект'].filter(Boolean);
            chip('shop', m[1].split(/\s+/)[0], `куплено: ${kinds.join(', ')}`, `${m[1]}: купленное в лавке → модели в этот ответ`);
        }
        if (/снилось:/.test(x.world || x.clock || '')) chip('night', 'сон', 'свежий — на 1 ответ', 'свежий сон → модели: может мягко отозваться в настроении утром');
        if (/слух вокруг:/i.test(x.world || '')) chip('rumor', 'слух', 'свежий — на 1 ответ', 'свежий слух → модели: мягкая фоновая деталь на ближайший ответ');
    }
    const after = d && d.after ? d.after : [];
    if (!chips.length && !after.length && !(d && d.sent)) return '';
    const tok = t => Math.round(String(t || '').length / 3.6);
    const sentTxt = d && d.sent ? [['Купленное в лавке', d.sent.shop], ['Эмоции, желания, отношение', d.sent.mood], ['Притяжение', d.sent.attr], ['Сон и слух вокруг', d.sent.world], ['Часы сцены', d.sent.clock]].filter(([, t]) => t) : [];
    const total = sentTxt.reduce((n, [, t]) => n + tok(t), 0);
    return `<div class="kb-dg-row"><b class="kb-dg-head" title="Теги влияния «Внутреннего мира» — видны только тебе">ВМ</b>${chips.join('')}${after.length ? `<span class="kb-dg kb-dg-after"><i>после разбора</i>${after.length} ${plural(after.length, 'перемена', 'перемены', 'перемен')}</span>` : ''}</div>`
        + (sentTxt.length || after.length ? `<details class="kb-dg-more"><summary>${sentTxt.length ? `что ушло модели · ≈${total} ток.` : ''}${sentTxt.length && after.length ? ' · ' : ''}${after.length ? 'что изменилось' : ''}</summary>`
            + (after.length ? `<ul class="kb-dg-after-list">${after.map(a => `<li class="kb-dg-k-${esc(a.kind)}"><b>${esc(a.who)}</b> ${esc(a.text)}</li>`).join('')}</ul>` : '')
            + sentTxt.map(([n, t]) => `<div class="kb-dg-sent"><div class="kb-dg-sent-h">${esc(n)} · ≈${tok(t)} ток.</div><pre>${esc(t)}</pre></div>`).join('')
            + '</details>' : '');
}

// ---------- Анализ ----------

function lastBotMessageId() {
    const chat = ctx().chat || [];
    for (let i = chat.length - 1; i >= 0; i--) {
        const m = chat[i];
        if (m && !m.is_user && !isIgnoredChatMessage(m)) return i;
    }
    return -1;
}

function isFreshReply(messageId, type) {
    if (SKIP_TYPES.includes(type)) return false;
    const chat = ctx().chat || [];
    const mes = chat[messageId];
    if (!mes || mes.is_user || isIgnoredChatMessage(mes)) return false;
    return chat.slice(0, messageId).some(m => m && m.is_user && !isIgnoredChatMessage(m));
}

// Из карточки дневник читает только описание персонажа, резюме личности и заметку о персонаже
// (если они заполнены). Сценарий, примеры диалогов, заметки автора, системный промпт — не трогает.
// Поля читаем напрямую: если карточка сохранена криво (поле записано массивом), берём первый
// непустой текст, а не падаем.
function cardField(v) {
    if (Array.isArray(v)) v = v.find(x => typeof x === 'string' && x.trim()) || '';
    return typeof v === 'string' ? v.trim() : '';
}

function cardDescription(c) {
    try {
        if (c.characterId === undefined || c.characterId === null) return '';
        const ch = (c.characters && c.characters[c.characterId]) || {};
        const d = ch.data || {};
        const ext = d.extensions || {};
        const parts = [
            cardField(d.description !== undefined ? d.description : ch.description),
            cardField(d.personality !== undefined ? d.personality : ch.personality),
            cardField(ext.depth_prompt && ext.depth_prompt.prompt),
        ];
        const text = [
            parts[0],
            parts[1] && `Резюме личности: ${parts[1]}`,
            parts[2] && `Заметка о персонаже: ${parts[2]}`,
        ].filter(Boolean).join('\n\n');
        return text && typeof c.substituteParams === 'function' ? c.substituteParams(text) : text;
    } catch {
        return '';
    }
}

// Если модель не взяла дату рождения, а в карточке бота, описании персоны или лорбуке она прямо написана
// («born March 14, 1961», «родился 14 марта 1961») — берём её сами.
function charCardLookup(chars, k, ros, c) {
    const ch = chars[k];
    const entry = ch && !ch.persona && ros && ros.find ? (ros.find(ch.name || k) || ros.find(k)) : null;
    const names = [ch && ch.name ? ch.name : k, k, ...((entry && entry.aliases) || [])].map(x => String(x || '').trim()).filter(Boolean);
    const others = Object.keys(chars).filter(ok => ok !== k).flatMap(ok => {
        const oc = chars[ok];
        const oe = oc && !oc.persona && ros && ros.find ? (ros.find(oc.name || ok) || ros.find(ok)) : null;
        return [oc && oc.name, ok, ...((oe && oe.aliases) || [])];
    }).filter(Boolean);
    const isBot = !!(ch && !ch.persona && c.name2 && (sameName(k, c.name2) || sameName(ch.name || '', c.name2) || cardMatchesChar(ch.name || k, c.name2)));
    return { ch, entry, names, others, isBot };
}

function fillBornFromCards(state) {
    try {
        const c = ctx();
        const chars = state.characters || {};
        const ros = roster();
        const card = cardDescription(c) || '';
        const personaDesc = (c.powerUserSettings && c.powerUserSettings.persona_description) || '';
        const lore = knowledgeEntries(6);
        const fix = (ch, text) => {
            if (!ch || !text) return;
            if (!ch.bornManual && !(ch.born && ch.born.d && ch.born.y)) {
                const b = bornFromText(text);
                if (b && !(ch.born && ch.born.d && !b.d)) {
                    ch.born = b.y || !(ch.born && ch.born.y) ? b : { ...b, y: ch.born.y };
                    delete ch.bornChecked;
                }
            }
            if (!ch.bornManual && !ch.born && !ch.ageAt && !ch.ageSaid) {
                const age = ageFromText(text);
                if (age) { ch.ageSaid = age; delete ch.bornChecked; }
            }
        };
        for (const k of Object.keys(chars)) {
            const { ch, names, others, isBot } = charCardLookup(chars, k, ros, c);
            if (!ch) continue;
            if (ch.persona) {
                if (samePerson(ch.name || k, c.name1) && personaDesc) fix(ch, personaDesc);
                if (lore.length) fix(ch, loreSectionsFor(lore, names, others));
                continue;
            }
            if (card) {
                fix(ch, loreSectionsFor(card, names, others));
                if (isBot && !(ros && ros.multi)) fix(ch, card);
            }
            if (lore.length) fix(ch, loreSectionsFor(lore, names, others));
        }
    } catch (e) { console.warn('[Клубок] дата рождения из карточки', e); }
}

// Ориентация из карточки, описания персоны и разобранного лорбука: если там прямо написано (на любом языке,
// любым словом из списка — «Orientation: bi», «гетеросексуален», «openly gay»), подтягиваем в дневник.
// Руками выбранную не трогаем. В карточке на несколько героев читаем кусок про каждого.
// Знак зодиака по дате рождения — в календаре этой истории (свои месяцы — своя раскладка знаков)
function fixZodiacs(state) {
    try {
        const n = clockNow();
        const cal = n && n.cal;
        if (!cal || cal.type !== 'custom') return;
        for (const ch of Object.values(state.characters || {})) {
            if (!ch || !ch.born || !ch.born.d || !ch.born.m) continue;
            const z = zodiacOn(cal, ch.born.d, ch.born.m);
            if (z) ch.zodiac = z;
        }
    } catch { /* без календаря */ }
}

function fillOrientFromCards(state) {
    try {
        const c = ctx();
        const chars = state.characters || {};
        const ros = roster();
        const card = cardDescription(c) || '';
        const personaDesc = (c.powerUserSettings && c.powerUserSettings.persona_description) || '';
        const lore = knowledgeEntries(6);
        const set = (ch, text) => {
            if (!ch || ch.orientManual || ch.orient || !text) return;
            const o = orientFromText(text);
            if (o) { ch.orient = o; delete ch.noOrient; delete ch.orientChecked; }
        };
        for (const k of Object.keys(chars)) {
            const { ch, names, others, isBot } = charCardLookup(chars, k, ros, c);
            if (!ch || ch.orient || ch.orientManual) continue;
            if (ch.persona) {
                if (samePerson(ch.name || k, c.name1) && personaDesc) set(ch, personaDesc);
                if (!ch.orient && lore.length) set(ch, loreSectionsFor(lore, names, others));
                continue;
            }
            // одна карточка — один герой: читаем кусок о нём, и если это единственный бот — карточку целиком
            if (card) set(ch, loreSectionsFor(card, names, others));
            if (!ch.orient && isBot && !(ros && ros.multi) && card) set(ch, card);
            if (!ch.orient && lore.length) set(ch, loreSectionsFor(lore, names, others));
        }
    } catch (e) { console.warn('[Клубок] ориентация из карточки', e); }
}

function cardText(c) {
    return cleanMessageText(cardDescription(c), 2500);
}

function personaText(c) {
    const p = c.powerUserSettings && c.powerUserSettings.persona_description;
    return cleanMessageText(p || '', 600);
}

function trackNames(s) {
    return String(s.trackList || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
}

// Остановка: каждый запуск помнит свой номер; «Стоп» меняет номер — ответ старого запроса выбрасывается,
// а запрос к своему API обрывается сразу.
let runId = 0;
let abortCtl = null;

function cancelledError() {
    const e = new Error('остановлено');
    e.cancelled = true;
    return e;
}

// Последний запрос к модели: ответ и запас — чтобы понять, почему не получилось.
let lastCall = { raw: '', budget: 0 };

// Настройки с запасом на ответ под этот разбор (см. responseBudget): «сам» — по сцене и не выше потолка.
// Примерный расход токенов: русский текст ≈ 3,2 знака на токен. Запрос считаем сами, ответ — до лимита.
function tokenEstimate(system, user, limit) {
    return { prompt: Math.round((String(system || '').length + String(user || '').length) / 3.2), limit: Number(limit) || 0, auto: settings().budgetMode !== 'fixed' };
}

let cutBoost = 0;
function withBudget(kind, counts = {}) {
    const s = settings();
    return Object.assign({}, s, { responseLength: responseBudget(s, Object.assign({ kind, model: modelName(s), boost: cutBoost }, counts)) });
}

function modelName(s) {
    if (s.source === 'custom' && s.apiKind !== 'profile') return s.apiModel || '';
    // свой профиль подключения: модель берём из профиля, а не из основного чата
    if (s.source === 'custom' && s.apiKind === 'profile' && s.profileId) {
        try {
            const c = ctx();
            const list = (c.extensionSettings && c.extensionSettings.connectionManager && c.extensionSettings.connectionManager.profiles) || [];
            const p = list.find(x => x && x.id === s.profileId);
            if (p && p.model) return String(p.model);
        } catch { /* как раньше */ }
    }
    const cc = ctx().chatCompletionSettings || {};
    const src = cc.chat_completion_source || '';
    return String(cc[`${src}_model`] || cc.custom_model || cc.model || '');
}

async function callModel(system, user, s, onText = null) {
    lastCall = { raw: '', budget: Number(s.responseLength) || 0 };
    const my = runId;
    if (!abortCtl || abortCtl.signal.aborted) abortCtl = new AbortController();
    const signal = abortCtl.signal;
    let res;
    try {
        res = await callModelRaw(system, user, s, signal, onText && s.liveView !== false ? (t, r) => { if (my === runId) onText(t, r); } : null);
    } catch (err) {
        if (my !== runId || signal.aborted) throw cancelledError();
        throw err;
    }
    if (my !== runId) throw cancelledError();
    lastCall.raw = typeof res === 'string' ? res : '';
    try { window.__klubokLast = { raw: lastCall.raw, budget: lastCall.budget, at: Date.now() }; } catch { /* нет окна */ }
    return res;
}

// Мультибот: одна карточка — несколько главных героев. Игрок сам решает, кто главный, а кто НПС.
// «Какая это карточка» — один раз на карточку, при первом нажатии «Чат», «Лорбук» или «Всё сразу»
// Был ли в этом чате хоть один разбор (запись в сообщении или свайпе, стартовое состояние).
function chatEverAnalyzed() {
    const c = ctx();
    const meta = c.chatMetadata && c.chatMetadata[META_KEY];
    if (meta && (meta.base || meta.modeAsked)) return true;
    for (const m of c.chat || []) {
        if (m && m.extra && m.extra[META_KEY]) return true;
        for (const sw of (m && m.swipe_info) || []) if (sw && sw.extra && sw.extra[META_KEY]) return true;
    }
    return false;
}

// Вопрос «какая это карточка» — только перед самым первым разбором чата (или после очистки его дневника).
// Если в чате уже был разбор — не спрашиваем никогда.
async function askCardMode() {
    if (!hasChat()) return true;
    if (chatEverAnalyzed()) return true;
    // «Обычный бот / Мультибот» выбирается на первой странице дневника («Перед первым разбором») — отдельно не спрашиваем
    const r = rawRoster(true);
    if (!r.modeSet) {
        r.modeSet = true;
        saveChatRoster(r);
    }
    chatMeta().modeAsked = true;
    return true;
}

function mainGapFields(ch, mods = {}, ageCtx = {}) {
    if (!ch || ch.persona) return [];
    const miss = [];
    if (mods.mood !== false && !ch.mood) miss.push('mood');
    if (mods.traits !== false && !(ch.traits && ch.traits.length)) miss.push('traits');
    if (mods.wants !== false && !(ch.wants && ch.wants.some(w => w.status === 'active'))) miss.push('wants');
    if (mods.fears !== false && !(ch.fears && ch.fears.some(f => f.status === 'active'))) miss.push('fears');
    if (mods.dream !== false && !ch.dream) miss.push('dream');
    if (mods.ptype !== false && !(ch.ptype && ch.temper)) miss.push('ptype');
    if (mods.attraction !== false && !ch.attrSet && !(ch.likes && ch.likes.length) && !(ch.dislikes && ch.dislikes.length) && !shouldSkipAttraction(ch, ageCtx)) miss.push('attraction');
    if (mods.life !== false && !ch.lifeSet && lifeEmpty(ch.life) && !shouldSkipLife(ch, ageCtx)) miss.push('life');
    if (mods.impression !== false && (!ch.rel || ch.rel.seeded) && !!ch.impression) miss.push('rel');
    return miss;
}

async function upgradePromotedMains(names) {
    if (!hasChat() || !Array.isArray(names) || !names.length) return;
    const st = currentState();
    let changed = false;
    for (const k of st.order || []) {
        const ch = st.characters && st.characters[k];
        if (!ch || ch.persona || ch.met !== false) continue;
        if (!names.some(n => namesMatch(n, ch.name || k))) continue;
        delete ch.met;
        delete ch.heard;
        delete ch.heardV;
        if (!ch.impression) ch.unmet = true;
        changed = true;
    }
    if (changed) await saveEditedState(st);
}

async function onMultiAction(d) {
    if (!hasChat()) return;
    // Быстрый выбор «мир / режиссёр» на первой странице дневника: это режим истории,
    // а не свойство ростера, поэтому хранится в метаданных чата.
    if (d.kbStoryQuick !== undefined) {
        if (d.kbStoryQuick !== 'gm') return;
        setChatStory('mode', 'gm');
        notice('Мир / режиссёр: карточка — это мир или ведущий, а не персонаж. Героев, которые появятся по ходу, отметишь в дневнике.');
        return;
    }
    const r = rawRoster(true);
    const cur = () => (Array.isArray(r.pickedMain) ? r.pickedMain.slice() : mainNames());
    const has = (list, n) => list.some(x => namesMatch(x, n));
    if (d.kbMulti !== undefined) {
        // «Обычный бот» и «Мультибот» снимают явный режим мира: дальше сцена определяется сама.
        if (chatStory().mode === 'gm') chatStory().mode = 'auto';
        r.multi = d.kbMulti === '1';
        r.modeSet = true;
        if (r.multi) { r.picked = false; if (!Array.isArray(r.pickedMain)) r.pickedMain = (r.main || []).slice(); }
        notice(r.multi ? (r.at ? 'Мультибот включён: отметь в плашке, кто здесь главные герои. НПС можно сделать главными и обратно.' : 'Мультибот: после разбора лорбука выбери, кто здесь главные герои. НПС можно сделать главными и обратно.') : 'Обычный бот: главный — персонаж карточки, остальные — НПС.');
    } else if (d.kbMainpick !== undefined) {
        const list = cur();
        const n = d.kbMainpick;
        r.pickedMain = has(list, n) ? list.filter(x => !namesMatch(x, n)) : list.concat(n);
    } else if (d.kbMainsave !== undefined) {
        if (!cur().length) return notice('Отметь хотя бы одного главного героя.');
        r.pickedMain = cur();
        r.picked = true;
        await upgradePromotedMains(r.pickedMain);
    } else if (d.kbPromote !== undefined) {
        const list = cur();
        if (!has(list, d.kbPromote)) list.push(d.kbPromote);
        r.pickedMain = list; r.picked = true;
        await upgradePromotedMains([d.kbPromote]);
        // остаёмся на странице того же персонажа — теперь это его страница главного героя
        if (view === 'npc:' + d.kbPromote) view = 'main:' + d.kbPromote;
        notice(`${d.kbPromote} — теперь главный герой`);
    } else if (d.kbDemote !== undefined) {
        const list = cur().filter(x => !namesMatch(x, d.kbDemote));
        if (!list.length) return notice('Должен остаться хотя бы один главный герой.');
        r.pickedMain = list; r.picked = true;
        // остаёмся на странице того же персонажа — теперь это его страница в НПС
        if (view === 'main:' + d.kbDemote || view === 'shop:' + d.kbDemote) view = 'npc:' + d.kbDemote;
        notice(`${d.kbDemote} — теперь в НПС`);
    }
    historyCache.key = '';
    saveChatRoster(r);
    updateInjection();
    renderAll();
}

function stopAnalysis(msg = '') {
    // остановили вручную — следующее нажатие «Чат», «Лорбук» или «Всё сразу» разбирает заново,
    // а не отвечает «ничего нового» (часть разбора могла успеть записаться до остановки)
    const wasRunning = busy || rosterBusy || !!live;
    try { if (wasRunning && hasChat()) { chatMeta().fp = {}; ctx().saveMetadataDebounced?.(); } } catch { /* нет чата */ }
    runId++;
    setLive(null);
    if (abortCtl) abortCtl.abort();
    abortCtl = null;
    busy = false;
    activeAnalyze = null;
    rosterBusy = false;
    dreamBusy = false;
    wishBusy = '';
    noteBusy = '';
    shopBusy = false;
    busyKind = '';
    pending = null;
    status = msg || 'Разбор остановлен';
    updateInjection();
    renderAll();
    flushBuyQueue();
}

// Поток от таверны (профиль подключения или основное подключение): генератор отдаёт текст целиком на сейчас.
async function drainStream(gen, onText) {
    let text = '';
    for await (const chunk of gen()) {
        text = (chunk && chunk.text) || text;
        onText(text, (chunk && chunk.state && chunk.state.reasoning) || '');
    }
    if (!text) throw new Error('модель вернула пустой ответ');
    return text;
}

// Основное подключение таверны (Chat Completion) — тем же запросом, но потоком.
function mainStreamRequest(c, system, user, max, stream = true) {
    const o = c.chatCompletionSettings || {};
    const think = settings().thinking;
    // свой адрес (custom) таверна шлёт как есть: «reasoning: effort» добавляем в тело запроса;
    // остальным источникам таверна сама переводит reasoning_effort в нужный вид
    const effort = think && think !== 'chat' ? think : o.reasoning_effort;
    const includeBody = o.chat_completion_source === 'custom' ? includeBodyWithThinking(o.custom_include_body, think) : o.custom_include_body;
    const num = v => (v === undefined || v === null || v === '' || isNaN(Number(v)) ? undefined : Number(v));
    return {
        stream,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        max_tokens: max,
        model: c.getChatCompletionModel ? c.getChatCompletionModel() : undefined,
        chat_completion_source: o.chat_completion_source,
        temperature: num(o.temp_openai),
        top_p: num(o.top_p_openai),
        custom_url: o.custom_url,
        custom_include_body: includeBody,
        custom_exclude_body: o.custom_exclude_body,
        custom_include_headers: o.custom_include_headers,
        custom_prompt_post_processing: o.custom_prompt_post_processing,
        reverse_proxy: o.reverse_proxy,
        proxy_password: o.proxy_password,
        reasoning_effort: effort,
        include_reasoning: !!o.show_thoughts,
        vertexai_auth_mode: o.vertexai_auth_mode,
        vertexai_region: o.vertexai_region,
        vertexai_express_project_id: o.vertexai_express_project_id,
    };
}

function stripReasoningFromIncludeBody(body) {
    const src = String(body || '');
    if (!src) return src;
    const t = src.trim();
    if (t.startsWith('{')) {
        try {
            const j = JSON.parse(t);
            if (j && typeof j === 'object' && !Array.isArray(j) && 'reasoning' in j) {
                delete j.reasoning;
                return JSON.stringify(j);
            }
        } catch { /* не JSON */ }
    }
    const out = [];
    let skipIndent = -1;
    for (const line of src.split(/\r?\n/)) {
        const m = line.match(/^(\s*)["']?reasoning["']?\s*:/);
        if (m) {
            skipIndent = m[1].length;
            continue;
        }
        if (skipIndent >= 0) {
            if (!line.trim()) continue;
            const indent = (line.match(/^(\s*)/) || ['', ''])[1].length;
            if (indent > skipIndent) continue;
            skipIndent = -1;
        }
        out.push(line);
    }
    return out.join('\n');
}

async function callModelRaw(system, user, s, signal, onText = null) {
    const c = ctx();
    const max = Number(s.responseLength) || 4000;
    let got = false;
    const watch = onText ? (t, r) => { if (t) got = true; onText(t, r); } : null;
    const isClientErr = err => {
        const st = Number(err && (err.status ?? err.statusCode));
        if (st === 400 || st === 401 || st === 403 || st === 404 || st === 422) return true;
        const msg = String((err && err.message) || err || '');
        return /^\s*(?:400|401|403|404|422)\b/.test(msg) || /\bHTTP\s+(?:400|401|403|404|422)\b/i.test(msg);
    };
    // поток не получился ещё до первого слова — тихо пробуем обычным запросом (но не на 400/401/403)
    const fallback = err => {
        if (signal.aborted || got || isClientErr(err)) throw err;
        console.warn('[Клубок] поток не получился, пишу без него', err);
    };
    if (s.source === 'custom') {
        const missing = missingFields(s);
        if (missing.length) throw new Error(`в настройках подключения не заполнено: ${missing.join(', ')}`);
        if (s.apiKind !== 'profile') {
            const f = (url, opts) => fetch(url, Object.assign({}, opts, { signal }));
            if (watch) {
                try { return await chatRequest(s, system, user, max, f, watch); } catch (err) { fallback(err); }
            }
            return await chatRequest(s, system, user, max, f);
        }
    }
    if (s.source === 'custom' && s.apiKind === 'profile' && s.profileId && c.ConnectionManagerRequestService) {
        const msgs = [{ role: 'system', content: system }, { role: 'user', content: user }];
        if (watch) {
            try {
                const res = await c.ConnectionManagerRequestService.sendRequest(s.profileId, msgs, max, { stream: true, signal, extractData: true, includePreset: true, includeInstruct: true });
                if (typeof res === 'function') return await drainStream(res, watch);
                const text = typeof res === 'string' ? res : (res && res.content) || '';
                if (text) return text;
            } catch (err) { fallback(err); }
        }
        const res = await c.ConnectionManagerRequestService.sendRequest(s.profileId, msgs, max, { stream: false, extractData: true, includePreset: true, includeInstruct: true });
        return typeof res === 'string' ? res : (res && res.content) || '';
    }
    if (c.mainApi === 'openai' && c.ChatCompletionService && c.chatCompletionSettings) {
        const o = c.chatCompletionSettings || {};
        const mainModel = c.getChatCompletionModel ? c.getChatCompletionModel() : modelName(s);
        const cacheKey = rejectedParamCacheKey({ apiKind: 'main', apiModel: mainModel }, `${o.chat_completion_source || ''}|${o.custom_url || o.reverse_proxy || ''}`);
        const applyCache = req => {
            const out = stripRejectedParams(req, cacheKey);
            const probe = stripRejectedParams({ reasoning: 1 }, cacheKey);
            if (!('reasoning' in probe)) {
                delete out.reasoning_effort;
                if (out.custom_include_body) out.custom_include_body = stripReasoningFromIncludeBody(out.custom_include_body);
            }
            return out;
        };
        const sendMain = async (stream, onChunk) => {
            let req = applyCache(mainStreamRequest(c, system, user, max, stream));
            for (let attempt = 0; attempt < 3; attempt++) {
                try {
                    const res = await c.ChatCompletionService.processRequest(req, {}, true, signal);
                    if (stream && onChunk && typeof res === 'function') return await drainStream(res, onChunk);
                    return typeof res === 'string' ? res : (res && res.content) || '';
                } catch (err) {
                    if (signal.aborted) throw err;
                    const msg = String((err && err.message) || err || '');
                    const params = rejectedParamsFromError(msg);
                    if (!params.length) throw err;
                    const next = stripRejectedParams(req, params);
                    let stripped = false;
                    for (const p of params) {
                        if (p in req && req[p] !== undefined && !(p in next)) stripped = true;
                        if (p === 'reasoning') {
                            if (req.reasoning_effort !== undefined) { delete next.reasoning_effort; stripped = true; }
                            if (next.custom_include_body) {
                                const cleaned = stripReasoningFromIncludeBody(next.custom_include_body);
                                if (cleaned !== next.custom_include_body) { next.custom_include_body = cleaned; stripped = true; }
                            }
                        }
                    }
                    if (!stripped) throw err;
                    for (const p of params) rememberRejectedParam(cacheKey, p);
                    req = next;
                }
            }
            throw new Error('Параметры запроса отклонены моделью');
        };
        // тем же запросом, что и поток, — чтобы и без потока работала настройка «сколько думать»
        if (watch) {
            try {
                const text = await sendMain(true, watch);
                if (text) return text;
            } catch (err) { fallback(err); }
        }
        try {
            const text = await sendMain(false, null);
            if (text) return text;
        } catch (err) {
            if (signal.aborted || isClientErr(err)) throw err;
            console.warn('[Клубок] запрос без потока не получился, пробую обычной генерацией', err);
        }
    }
    return await c.generateRaw({ systemPrompt: system, prompt: user, responseLength: max, trimNames: false });
}

// ---------- Живой листок ----------
function setLive(next) {
    live = next;
    if (liveTimer) clearInterval(liveTimer);
    liveTimer = null;
    // секунды на листке тикают сами, без перерисовки всего дневника
    if (live) {
        liveTimer = setInterval(() => {
            const panel = panelEl();
            if (!panel || panel.hidden || !live) return;
            const el = panel.querySelector('.kb-live-secs');
            if (el) el.textContent = String(Math.round((Date.now() - live.t0) / 1000));
            // Симс: подсказка на листке сменяется сама
            const tip = panel.querySelector('.kb-sims-tip');
            if (tip) {
                const nextTip = simsTipAt(live.t0);
                if (tip.textContent !== nextTip) { tip.textContent = nextTip; tip.classList.remove('kb-tip-in'); void tip.offsetWidth; tip.classList.add('kb-tip-in'); }
            }
        }, 1000);
    }
}

function liveStage(stage, extra = {}) {
    if (!live) return;
    Object.assign(live, { stage }, extra);
    renderPanelNow();
}

function parseLivePreview(raw, base, s, opts) {
    if (!live) return false;
    live.parsedLen = raw.length;
    live.previewAt = Date.now();
    try {
        const fresh = parseAnalysis(raw, { manualTurns: s.moodMode === 'manual' ? s.moodTurns : null });
        const ros = roster();
        const uName = ctx().name1 || '';
        const pkPrev = personaKeyOf(base);
        for (const f of fresh) {
            if (uName && samePerson(f.name, uName)) {
                f.name = pkPrev || uName;
                continue;
            }
            const entry = ros.find(f.name);
            if (entry) f.name = entry.name;
            const known = base.order.find(k => k !== pkPrev && sameName(k, f.name))
                || (() => { const mm = base.order.filter(k => k !== pkPrev && namesMatch(k, f.name)); return mm.length === 1 ? mm[0] : ''; })();
            if (known) f.name = known;
        }
        live.chars = fresh.map(f => ({
            name: f.name,
            mood: f.mood || '',
            parts: [
                f.moodlets && f.moodlets.length ? `эмоции: ${f.moodlets.length}` : '',
                f.wants && f.wants.length ? 'желания' : '',
                f.fears && f.fears.length ? 'страхи' : '',
                f.dream ? 'мечта' : '',
                f.traits && f.traits.length ? 'черты' : '',
                f.impression ? 'отношение' : '',
            ].filter(Boolean),
        }));
        if (fresh.length) live.preview = applyAnalysis(base, fresh, s.modules, opts).state;
        return true;
    } catch { /* ответ ещё слишком короткий */ }
    return false;
}

function flushLivePreview() {
    if (!live || !live.raw || live.hidden || !live.previewArgs) return;
    const el = panelEl();
    if (!el || el.hidden || live.parsedLen === live.raw.length) return;
    const { base, s, opts } = live.previewArgs;
    parseLivePreview(live.raw, base, s, opts);
}

// Что уже написано: по черновому ответу собираем строки «кто — что готово» и черновое состояние.
function livePreview(raw, base, s, opts) {
    if (!live) return;
    live.len = raw.length;
    live.raw = raw;
    live.previewArgs = { base, s, opts };
    const el = panelEl();
    if (!el || el.hidden || live.hidden) return;
    if (live.previewAt && Date.now() - live.previewAt < 900) {
        if (!live.previewPending) {
            live.previewPending = setTimeout(() => {
                if (!live) return;
                live.previewPending = null;
                live.previewAt = 0;
                if (!panelEl()?.hidden && !live.hidden) livePreview(live.raw, base, s, opts);
            }, 900);
        }
        return;
    }
    parseLivePreview(raw, base, s, opts);
    renderPanelNow();
}

async function analyze(messageId, { manual = false, catchUp = null, fromLore = null, loreScope = null, kind = 'chat', keepLive = false, study = null, force = false, fillGaps = false } = {}) {
    const s = settings();
    const c = ctx();
    if (!MODEL_MODULES.some(m => s.modules[m])) {
        if (manual) notice('Все блоки выключены — анализировать нечего.');
        return;
    }
    if (kind === 'chat' && fromLore === null && !loreScope && !fillGaps && messageId >= 0) {
        const targetMes = (c.chat || [])[messageId];
        if (targetMes && isIgnoredChatMessage(targetMes)) {
            if (manual) notice('Служебное сообщение телефона (Phone-ST) — пропускаю.');
            return;
        }
    }
    if (busy) {
        const curSid = (messageId >= 0 && c.chat && c.chat[messageId] && typeof c.chat[messageId].swipe_id === 'number') ? c.chat[messageId].swipe_id : 0;
        pending = { messageId, manual, sid: curSid, force: !!force };
        if (!manual && activeAnalyze && activeAnalyze.mesId === messageId && (curSid !== activeAnalyze.sid || force) && !activeAnalyze.manual && abortCtl) {
            try { abortCtl.abort(); } catch { /* прерываем устаревший свайп */ }
        }
        return;
    }
    const isLoreRun = !!(fromLore !== null || loreScope);
    const isLoreOnly = kind === 'lore';
    const isFillGaps = !!fillGaps;
    // самый первый разбор этой карточки (даже автоматический после ответа бота) — сначала спросить, какая это карточка
    if (!manual && !isLoreRun && !(await askCardMode())) return;
    ensureIsolatedRoster();
    const chatId = c.getCurrentChatId && c.getCurrentChatId();
    const startSid = (messageId >= 0 && c.chat && c.chat[messageId] && typeof c.chat[messageId].swipe_id === 'number') ? c.chat[messageId].swipe_id : 0;
    const my = runId;
    const t0 = Date.now();
    let raw = '';
    let budget = 0;
    busy = true;
    activeAnalyze = { mesId: messageId, sid: startSid, manual: !!manual };
    if (manual) busyKind = kind;
    status = isFillGaps ? 'Дозаполняю недостающие блоки главных героев…' : (isLoreRun ? 'Дополняю дневник по карточке и лорбуку…' : 'Пишу в дневник…');
    setLive({ kind: isLoreRun ? kind : (catchUp ? 'catchup' : 'chat'), stage: 'prep', t0: (live && live.t0) || Date.now(), chars: [], len: 0, hidden: !!(live && live.hidden) });
    // календаря у чата ещё нет — узнаём его одновременно с разбором, а не после: листок не закроется, пока всё не встанет
    let calP = null;
    if (s.clock !== false && hasChat() && calendarNeedsModel(manual) && !clockBusy) {
        markCalendarTried();
        live.calendar = 'busy';
        calP = detectCalendar({ onlyCalendar: !!(chatMeta().calendar && clockNow() && clockNow().t) }).finally(() => { if (live) { live.calendar = 'done'; renderAll(); } });
    }
    renderAll();
    try {
        const chat = c.chat;
        // эмоции стареют на число ответов бота с прошлой записи, включая этот
        const holder = isFillGaps ? findHolder() : null;
        const holderSid = holder && holder.index >= 0 && chat[holder.index] && typeof chat[holder.index].swipe_id === 'number' ? chat[holder.index].swipe_id : 0;
        const own = !isFillGaps && messageId >= 0 ? recordOf(chat[messageId]) : null;
        const base = isFillGaps
            ? currentState()
            : (messageId >= 0
                ? (isLoreOnly && own
                    ? clone(own.state)
                    : carryOwnEdits(decayState(currentState(messageId), botRepliesBetween(findHolder(messageId).index, messageId)), own && own.state, messageId))
                : carryOwnEdits(currentState(), null, -1));
        // «Догоняющий» режим: дневник заполняется впервые для уже идущей истории
        // или в истории есть НПС из лорбука, которых в дневнике ещё нет.
        const ros0 = roster();
        if (!isFillGaps && catchUp === null && (kind !== 'lore') && (manual || base.order.length === 0)) {
            const { placeholders } = splitCast(base);
            const missing = [...placeholders];
            if (s.showNpc !== false) {
                for (const e of historySeen().pending) {
                    if (!base.order.some(k => namesMatch(k, e.name) || rosterFind(ros0, k) === e)) missing.push(e.name);
                }
            }
            const userTurns = chat.slice(0, messageId + 1).filter(m => m && m.is_user).length;
            const missingOk = missing.filter(n => !isIgnored(n));
            if (missingOk.length && ((userTurns >= 1 && messageId >= 2) || manual)) {
                // сначала главные, потом НПС — по важности, сколько влезает в лимит
                const ph = new Set(placeholders);
                const have = splitCast(base).npcKeys.length;
                const room = Math.max(0, npcCap() - have);
                const npcs = missingOk.filter(n => !ph.has(n))
                    .map(n => ({ n, w: rosterWeight(rosterFind(ros0, n)) })).sort((a, b) => b.w - a.w).slice(0, room).map(x => x.n);
                catchUp = [...missingOk.filter(n => ph.has(n)), ...npcs].slice(0, 8);
                if (!catchUp.length) catchUp = null;
            }
        }
        const msgs = [];
        const catchUpCount = Math.min(40, Math.max(4, Number(s.catchUpMessages) || 12));
        const count = catchUp ? Math.max(catchUpCount, Number(s.contextMessages) || 6) : Math.max(isFillGaps ? 4 : 2, Number(s.contextMessages) || 6);
        let firstInWindow = messageId;
        // «Лорбук» разбирает только карточку и лорбуки: сообщения чата (и первое сообщение тоже) сюда не идут —
        // их читают «Чат» и «Всё сразу». При смене режима (fillGaps) читаем последние сообщения как контекст для дозаполнения.
        for (let i = messageId; (kind !== 'lore' || isFillGaps) && i >= 0 && msgs.length < count; i--) {
            const m = chat[i];
            if (isIgnoredChatMessage(m)) continue;
            // самое свежее сообщение — почти целиком: в середине длинного ответа бывают новые лица (раньше видели только начало и конец)
            msgs.unshift(`#${i} ${m.name}: ${cleanMessageText(m.mes, catchUp ? CATCHUP_MSG_CHARS : (i === messageId ? 5000 : 1500))}`);
            firstInWindow = i;
        }
        const history = [];
        if (catchUp) {
            for (const name of catchUp) {
                const entry = ros0.find(name);
                const names = entry ? rosterNames(entry) : [name];
                // эпизоды до окна — и длинные сообщения в окне, где середина могла не попасть в выдержку
                const hits = [];
                for (let i = 0; i <= messageId && hits.length < 2; i++) {
                    const m = chat[i];
                    if (isIgnoredChatMessage(m) || !names.some(n => mentioned(n, m.mes))) continue;
                    if (i < firstInWindow || cleanMessageText(m.mes, 100000).length > CATCHUP_MSG_CHARS) hits.push(i);
                }
                // одного отрывка на персонажа хватает, чтобы понять, был ли он в сцене
                for (const i of hits.slice(0, 1)) history.push(`#${i} ${chat[i].name} (про ${name}): ${excerptAround(chat[i].mes, names, 250)}`);
                if (history.length >= CATCHUP_EXCERPTS) break;
            }
        }
        const ros = roster();
        let mn = mainNames();
        const selectiveLore = kind === 'lore' && !!loreScope;
        const includeCard = loreScope ? loreScope.hasCard : !(kind !== 'chat' && offBooks().includes('__card'));
        const includePersona = (loreScope ? loreScope.hasPersona : !(kind !== 'chat' && offBooks().includes('__persona'))) && playerActorEnabled();
        const trackPersonaNow = !isFillGaps && playerActorEnabled() && !(selectiveLore && !loreScope.hasPersona && !loreScope.hasPersonaBook);
        const onlyPersonaNow = !isFillGaps && !!(selectiveLore && loreScope.onlyPersona);
        const onlyBotNow = !isFillGaps && !!(selectiveLore && loreScope.onlyBot);
        const clockNowText = !isFillGaps && kind !== 'lore' && s.clock !== false ? (syncClockFromChat(), clockForAnalysis(messageId)) : '';
        const clk = s.clock !== false ? clockNow(messageId + 1) : null;
        const ageCtx = { clock: clk, now: clk && clk.t ? clk.t : null };
        const hasLore = Boolean(knowledgeEntries(6).length) || Boolean(fromLore && fromLore.length);
        const gmNow = storyMode() === 'gm';
        const directorNow = !playerActorEnabled();
        const info = {
            botName: c.name2,
            userName: c.name1,
            card: includeCard ? cardText(c) : '',
            persona: includePersona ? personaText(c) : '',
            // в режиме мира карточка — рассказчик, а не персонаж
            trackNames: gmNow ? trackNames(s) : [c.name2, ...trackNames(s)],
            trackPersona: trackPersonaNow,
            gm: gmNow,
            director: !playerActorEnabled(),
            onlyPersona: onlyPersonaNow,
            onlyPersonaHasBooks: !!(onlyPersonaNow && loreScope.hasPersonaBook),
            prevPersonas: trackPersonaNow ? base.order.filter(k => base.characters[k] && base.characters[k].wasPersona).map(k => base.characters[k].name || k) : [],
            messages: msgs,
            mainNames: mn,
            typeHints: typeHintsFor(mn),
            studyNames: study || null,
            catchUp,
            fromLore: isLoreRun,
            hasLore,
            fillGaps: isFillGaps,
            fillMains: [],
            kind,
            loreMain: fromLore && fromLore.length
                ? fromLore.map(t => cleanMessageText(t, 12000)).slice(0, 6)
                : ((kind === 'chat' && !(base.order && base.order.length)) ? knowledgeEntries(6).map(t => cleanMessageText(t, 12000)) : []),
            history,
            knownNames: (s.showNpc === false || (selectiveLore && !loreScope.hasBooks)) ? [] : [...(ros.main || []), ...(ros.npc || []).map(e => e.name).filter(n => !isIgnored(n))].slice(0, 40),
            ignored: ignoredNames(),
            lore: [],
            clock: ageCtx.clock,
            now: ageCtx.now,
            clockNow: clockNowText,
            clockMissing: !isFillGaps && kind !== 'lore' && s.clock !== false && !clockNowText,
            achTitles: myAchievements(chatMeta().achList).filter(x => x.mes !== messageId).map(x => x.title).slice(-15),
            love: loveScoreInfo(),
            hasGifts: !isFillGaps && Object.values(base.characters || {}).some(ch => ch && (ch.buffs || []).some(b => b.kind === 'gift')),
        };
        logInfo('analyze', `Старт анализа (${kind})`, {
            mesId: messageId,
            sid: startSid,
            holderIdx: findHolder(messageId).index,
            manual,
            multi: !!ros.multi,
            mainNames: mn,
            gm: gmNow,
            director: directorNow,
            includeCard,
            includePersona,
            trackPersona: trackPersonaNow,
            onlyPersona: onlyPersonaNow,
            onlyBot: onlyBotNow,
            loreBooks: info.loreMain.length,
            msgs: msgs.length,
            source: s.source,
            apiKind: s.source === 'custom' ? s.apiKind : 'main',
            model: modelName(s),
            budgetMode: s.budgetMode,
            budgetCap: s.budgetCap,
        });
        // экономия: в запрос идут только те, кто есть в последнем обмене репликами
        const recent = [];
        for (let i = messageId; i >= 0 && recent.length < 2; i--) {
            const m = chat[i];
            if (!isIgnoredChatMessage(m)) recent.push(m);
        }
        const recentText = recent.map(m => m.mes).join('\n');
        const speakers = recent.filter(m => !m.is_user).map(m => m.name);
        const soleMain = !(ros && ros.multi) && !c.groupId && speakers.length > 0 && mn.length <= 1;
        const inScene = k => {
            const entry = ros.find(k);
            if (mentioned(k, recentText) || (entry && rosterMentioned(entry, recentText))) return true;
            if (speakers.some(n => sameName(n, k) || namesMatch(n, k) || cardMatchesChar(n, k))) return true;
            if (soleMain && (mn.some(m => sameName(m, k) || namesMatch(m, k)) || (c.name2 && cardMatchesChar(k, c.name2)))) return true;
            return false;
        };
        let present = null;
        if (s.onlyPresent && base.order.length) present = base.order.filter(k => base.characters[k] && base.characters[k].tracked !== false).filter(inScene);
        // персона игрока всегда «в сцене»: это её реплики
        const pk = trackPersonaNow ? personaKeyOf(base) : null;
        if (present && pk && !present.includes(pk)) present.push(pk);
        // Выборочный разбор ТОЛЬКО персоны: ограничиваем контекст только персоной (и её НПС, если отмечен её лорбук)
        if (onlyPersonaNow && base.order.length) {
            present = base.order.filter(k => {
                if (k === pk) return true;
                if (!loreScope.hasPersonaBook) return false;
                const entry = ros.find(k);
                return !!(entry && entry.relUser && !isMain(k, mn));
            });
        } else if (onlyBotNow && base.order.length) {
            present = (present || base.order).filter(k => k !== pk);
        }
        // НПС с пустым профилем (завели, но ни черт, ни желаний, ни страхов, ни мечты): дозаполняем основу понемногу —
        // при разборе лорбука и «всё сразу» до 6 за раз, при обычном разборе чата — по 2, самые важные первыми
        if (!isFillGaps && s.showNpc !== false && !(selectiveLore && !loreScope.hasBooks)) {
            const mods = s.modules || {};
            const hollow = k => {
                const ch = base.characters && base.characters[k];
                if (!ch || ch.persona || ch.tracked === false || ch.met === false || isShortRecord(ch) || isMain(ch.name, mainNames())) return false;
                if (onlyPersonaNow) {
                    const entry = ros.find(k);
                    if (!entry || !entry.relUser) return false;
                }
                const gaps = [mods.traits !== false && !(ch.traits || []).length, mods.wants !== false && !(ch.wants || []).some(w => w.status === 'active'),
                    mods.fears !== false && !(ch.fears || []).some(f => f.status === 'active'), mods.dream !== false && !ch.dream].filter(Boolean).length;
                return gaps >= 2;
            };
            const ROLE_W = { key: 3, major: 2, minor: 1 };
            const fill = (base.order || []).filter(k => hollow(k) && !(present && present.includes(k)) && !(catchUp && catchUp.length))
                .sort((a, b) => (ROLE_W[base.characters[b].role] || 1.5) - (ROLE_W[base.characters[a].role] || 1.5))
                .slice(0, kind === 'chat' ? 2 : 6);
            const inSceneHollow = present ? present.filter(hollow) : [];
            if (fill.length || inSceneHollow.length) {
                info.fillNpc = [...inSceneHollow, ...fill].map(k => base.characters[k].name);
                if (present) present.push(...fill);
            }
        }
        // Связи между персонажами имеют смысл, когда в сцене хотя бы двое (или карточка — мир,
        // где героев заводит рассказчик). Игрок в этот счёт не входит: к нему ведёт impression/rel.
        const relationCast = (present || base.order || []).filter(k => {
            const ch = base.characters[k];
            return ch && !ch.persona && ch.tracked !== false && ch.met !== false;
        });
        // На первом разборе записей ещё нет, поэтому считаем и тех, кого модель вот-вот заведёт:
        // главного героя карточки и НПС, названных в последней сцене.
        const hasCast = n => relationCast.some(k => sameName(k, n) || sameName(base.characters[k] && base.characters[k].name, n));
        const extraMains = (mn || []).filter(n => n && !hasCast(n) && !(c.name1 && samePerson(n, c.name1))).length;
        const npcInScene = (ros.npc || []).some(e => rosterMentioned(e, recentText));
        info.relationsOn = !isFillGaps && !isLoreOnly && s.showNpc !== false
            && (relationCast.length + extraMains + (npcInScene ? 1 : 0) >= 2 || gmNow);
        // знакомые по предыстории (друзья, бывшие, родня главного героя или игрока) — заводим им записи при разборе лорбука
        // лимит НПС: сколько ещё можно завести, самые важные — первыми
        let npcRoom = Math.max(0, npcCap() - splitCast(base).npcKeys.length - (catchUp ? catchUp.length : 0));
        const byWeight = list => [...list].sort((a, b) => rosterWeight(b) - rosterWeight(a));
        // в обычном разборе чата: знакомые персоны (её бывший, подруга, родня) — всегда, знакомые бота — если их упоминали в чате
        // при включённых спойлерах и для погибших НПС из лорбука бота — тоже только после реального упоминания в чате
        const plainChat = kind === 'chat' && !(catchUp && catchUp.length);
        const seenInChat = new Set(historySeen().seen.map(e => e.name));
        const acqEntries = [];
        if (!isFillGaps && s.showNpc !== false && !(selectiveLore && !loreScope.hasBooks)) {
            info.acquainted = [];
            for (const e of byWeight(ros.npc || [])) {
                if (npcRoom <= 0) break;
                if (!e.rel && !e.relUser) continue;
                if (onlyPersonaNow && !e.relUser) continue;
                if (onlyBotNow && !e.rel) continue;
                if ((plainChat || s.spoilers || e.dead) && !e.relUser && !seenInChat.has(e.name)) continue;
                if (isIgnored(e.name)) continue;
                if (base.order.some(k => rosterFind(ros, k) === e || namesMatch(k, e.name))) continue;
                const al = e.aliases || [], tr = e.traits || [];
                info.acquainted.push(`${e.name}${al.length ? ` (${al.join(', ')})` : ''}: ${e.who || ''}${e.rel ? `; для ${c.name2} — ${e.rel}` : ''}${e.relUser ? `; для ${c.name1} — ${e.relUser}` : ''}${e.dead ? '; нет в живых' : ''}${tr.length ? `; черты: ${tr.join(', ')}` : ''}`);
                acqEntries.push(e);
                npcRoom--;
                if (info.acquainted.length >= 8) break;
            }
        }
        // НПС из лорбука, которые впервые пришли в сцену: даём модели их описание
        if (!isFillGaps && s.showNpc !== false && !selectiveLore) {
            for (const e of byWeight(ros.npc || [])) {
                if (npcRoom <= 0) break;
                if (base.order.some(k => rosterFind(ros, k) === e)) continue;
                if (isIgnored(e.name)) continue;
                if (!rosterMentioned(e, recentText) && !(catchUp && catchUp.includes(e.name))) continue;
                info.lore.push(`${e.name}${e.aliases.length ? ` (${e.aliases.join(', ')})` : ''}: ${e.who}${e.traits.length ? `; черты: ${e.traits.join(', ')}` : ''}`);
                npcRoom--;
                if (info.lore.length >= (catchUp ? 10 : 5)) break;
            }
        }
        if (isFillGaps) {
            const mods = s.modules || {};
            const gapMainKeys = (base.order || []).filter(k => {
                const ch = base.characters && base.characters[k];
                return ch && !ch.persona && isMain(ch.name || k, mn) && mainGapFields(ch, mods, ageCtx).length > 0;
            });
            const newMains = [];
            for (const n of mn) {
                if (!n || (c.name1 && samePerson(n, c.name1))) continue;
                if ((base.order || []).some(k => base.characters[k] && !base.characters[k].persona && namesMatch(k, n))) continue;
                if (!newMains.some(x => namesMatch(x, n))) newMains.push(n);
            }
            present = gapMainKeys;
            info.fillMains = newMains;
        }
        if (npcCap() !== Infinity) info.npcRoom = Math.max(0, npcRoom);
        // погода, последний сон, слухи — чтобы модель не повторялась
        try {
            const meta = chatMeta();
            if (meta.weather) info.weatherNow = weatherText(meta.weather);
            const dreams = Object.values(base.characters || {}).flatMap(c => (c.dreams || []).map(d => Object.assign({ who: c.name }, d)))
                .sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 4);
            if (dreams.length) info.lastDream = dreams.map(ld => `${ld.who}${ld.date ? `, ${ld.date}` : ''}: ${ld.text}`).join('; ');
            // по часам сцены прошла ночь (дата сменилась с прошлого разбора) — подсказываем модели, даже если сон не описан
            try {
                const nowC = clockNow(messageId + 1);
                const lastNight = dreams.length ? dreams[0].night : '';
                if (nowC && nowC.t && nowC.cal && nowC.cal.type !== 'days') {
                    const today = JSON.stringify({ y: nowC.t.y, m: nowC.t.m, d: nowC.t.d });
                    const prevDay = chatMeta().sceneDay;
                    if (prevDay && prevDay !== today && lastNight !== today && nowC.t.h >= 4 && nowC.t.h < 14) info.nightPassed = true;
                }
            } catch { /* без подсказки */ }
            info.rumorTexts = (meta.rumors || []).slice(-6).map(r => r.text);
            info.rumorForms = (meta.rumors || []).slice(-3).map(r => RUMOR_FORM_NAMES[r.form || 'talk'] || 'сплетня');
            info.rumorEra = ((meta.rumors || []).slice().reverse().find(r => r && r.era) || {}).era || '';
            // слухи — время от времени: давно не было — пора, только что был — не надо
            {
                const lastR = (meta.rumors || []).filter(r => r && r.mes !== undefined && r.mes <= messageId).reduce((m, r) => Math.max(m, Number(r.mes) || 0), -1);
                const since = lastR < 0 ? (meta.rumorSkip ? messageId - meta.rumorSkip : messageId) : messageId - lastR;
                info.rumorDue = since >= 14 ? 'now' : (since >= 7 ? 'maybe' : 'no');
            }
            // мемы — раз в выбранное число сообщений
            {
                const memes = (meta.memes || []).filter(x => x && x.mes !== undefined && x.mes <= messageId);
                const seen = memeSeenOf(meta);
                const capLast = Number.isInteger(meta.memeLast) && meta.memeLast <= messageId ? meta.memeLast : -1;
                const lastM = Math.max(memes.reduce((m, x) => Math.max(m, Number(x.mes) || 0), -1), capLast);
                const every = Math.max(1, Number(s.memeEvery) || 6);
                // мемов ещё нет — первый пишется сразу (в том числе при самом первом разборе), дальше — раз в выбранное число сообщений
                const fromCap = meta.memeFrom !== undefined && Number(meta.memeFrom) <= messageId ? Number(meta.memeFrom) : undefined;
                const since = lastM < 0 ? (fromCap === undefined ? Infinity : messageId - fromCap) : messageId - lastM;
                info.memeEvery = every;
                info.memeDue = s.memes !== false && since >= every && !!(msgs && msgs.length);
                info.memeFirst = info.memeDue && lastM < 0;
                info.memeRecent = seen.slice(-24).map(x => x.f);
                info.memeTexts = seen.slice(-12).map(x => String(x.t || '').slice(0, 90)).filter(Boolean);
                info.memeAngle = pickMemeAngle(seen);
                info.memeTone = pickMemeTone(seen);
                info.memeHook = pickMemeHook(seen);
                if (info.memeDue) meta.memeNext = { angle: info.memeAngle, tone: info.memeTone, hook: info.memeHook };
            }
            // слухи и сны — только по ходу ролевой: при первом разборе (дневник ещё пуст) их не просим
            info.firstRun = isFillGaps || !(base.order || []).some(k => base.characters && base.characters[k]) || !(msgs && msgs.length);
            if (isFillGaps) { info.rumorDue = 'no'; info.memeDue = false; }
        } catch { /* без подсказок */ }
        const system = buildSystemPrompt(s, info);
        const user = buildUserPrompt(info, base, s.modules, present);
        const cast = present || base.order;
        const castMains = Math.max(1, cast.filter(k => isMain(k, mn)).length) + (info.fillMains ? info.fillMains.length : 0) + (trackPersonaNow ? 1 : 0);
        const castNpcs = isFillGaps || s.showNpc === false ? 0 : cast.filter(k => k !== pk && !isMain(k, mn)).length + info.lore.length + (catchUp ? catchUp.length : 0) + (info.acquainted ? info.acquainted.length : 0);
        const ask = withBudget(catchUp || fromLore ? 'all' : 'chat', { mains: castMains, npcs: castNpcs });
        budget = ask.responseLength;
        if (live) live.est = tokenEstimate(system, user, ask.responseLength);
        const previewOpts = { maxChars: Number(s.maxChars) || 4, userName: c.name1, mains: mn, noChat: !(msgs && msgs.length), mesId: messageId, points: false, persona: trackPersonaNow, rebuild: kind !== 'chat' || !!(catchUp && catchUp.length), fillOnly: isFillGaps };
        liveStage('think');
        raw = await callModel(system, user, ask, (text, think) => {
            if (!live) return;
            if (text) {
                if (live.stage !== 'write') live.stage = 'write';
                livePreview(text, base, s, previewOpts);
            } else if (think && live.stage === 'think' && !live.thinking) {
                live.thinking = true;
                renderPanelNow();
            }
        });
        liveStage('done');
        if (my !== runId || (chatId && c.getCurrentChatId && ctx().getCurrentChatId() !== chatId)) return; // чат сменился или разбор остановлен
        if (looksCut(raw)) {
            cutBoost = Math.min(TOKENS_MAX, cutBoost + 8000);
            console.warn('[Клубок] ответ модели оборвался', String(raw || '').slice(-300));
            logWarn('analyze', 'Ответ модели оборвался, увеличиваю запас для следующих запросов', { budget, cutBoost, rawLen: (raw || '').length });
            showError(classifyError(null, { cut: true, budget, thinking: settings().thinking }), { manual });
        }
        let fresh = parseAnalysis(raw, { manualTurns: s.moodMode === 'manual' ? s.moodTurns : null });
        // имена приводим к тем, что в лорбуке («Волк» → «Константин Волков»)
        // Персону игрока НИКОГДА не прогоняем через ростер НПС (иначе созвучный псевдоним НПС вроде «Даня» может переименовать «Diana»!)
        const pkBase = personaKeyOf(base);
        const userSingle = !!(c.name1 && nameScript && normText(c.name1).split(' ').filter(Boolean).length === 1);
        for (const f of fresh) {
            const fWords = normText(f.name).split(' ').filter(Boolean).length;
            // режим мира: карточка — рассказчик, а не персонаж; режиссёр — не персонаж истории
            if (gmNow && c.name2 && sameName(f.name, c.name2)) continue;
            if (directorNow && c.name1 && sameName(f.name, c.name1)) continue;
            // персонажа убрали из ведения — не возвращаем его ответом модели
            const offKey = base.order.find(k => sameName(k, f.name)
                || (base.characters[k] && sameName(base.characters[k].name, f.name)));
            if (offKey && base.characters[offKey] && base.characters[offKey].tracked === false) continue;
            const looksLikeFullNpcForSingleUser = userSingle && fWords >= 2 && (ros.find(f.name) || base.order.some(k => k !== pkBase && sameName(k, f.name)));
            if (c.name1 && (sameName(f.name, c.name1) || (samePerson(f.name, c.name1) && !looksLikeFullNpcForSingleUser))) {
                f.name = pkBase || c.name1;
                continue;
            }
            const entry = isMain(f.name, mn) ? null : ros.find(f.name);
            if (entry) f.name = entry.name;
            const known = base.order.find(k => k !== pkBase && sameName(k, f.name))
                || (() => { const mm = base.order.filter(k => k !== pkBase && namesMatch(k, f.name)); return mm.length === 1 ? mm[0] : ''; })();
            if (known) {
                // раньше записан латиницей («Lyuba»), а в лорбуке — «Люба Хмурова»: показываем имя из лорбука
                if (entry && base.characters[known] && base.characters[known].name !== entry.name && nameScript(base.characters[known].name) !== nameScript(entry.name)) base.characters[known].name = entry.name;
                f.name = known;
            }
        }
        // НПС, которого разбирали по кнопке, а модель не вернула, — заводим сами: лично ещё не встречались
        if (study) {
            // разобранный по кнопке — полная карточка, а не запись «понаслышке»: «лично не встречались» отдельно
            for (const f of fresh) {
                if (!study.some(n => namesMatch(f.name, n))) continue;
                if (f.met === false) { delete f.met; f.unmet = !f.impression; }
            }
            for (const name of study) {
                if (base.order.some(k => namesMatch(k, name)) || fresh.some(f => namesMatch(f.name, name))) continue;
                const e = ros.find ? ros.find(name) : null;
                fresh.push({ name, g: (e && e.g) || 'n', who: (e && e.who) || '', unmet: true });
            }
        }
        // знакомые персоны ещё до истории, которых модель всё равно пропустила, — заводим сами: карточка «знакомы лично»
        if (!onlyBotNow) {
            for (const e of acqEntries) {
                if (!e.relUser) continue;
                if (base.order.some(k => namesMatch(k, e.name)) || fresh.some(f => namesMatch(f.name, e.name))) continue;
                const rec = { name: e.name, g: e.g || 'n', who: e.who || '', met: true };
                if (e.dead) rec.dead = true;
                fresh.push(rec);
            }
        }
        // Жёсткий фильтр выборочного разбора: не трогаем неотмеченные источники
        if (onlyPersonaNow) {
            fresh = fresh.filter(x => {
                if (samePerson(x.name, c.name1)) return true;
                if (isMain(x.name, mn)) return false;
                return !!loreScope.hasPersonaBook;
            });
        } else if (onlyBotNow) {
            fresh = fresh.filter(x => !samePerson(x.name, c.name1));
        }
        // Запасной подбор главного для обычного бота с абстрактным названием карточки (без имени героя в заголовке и до разбора лора)
        if (!ros.multi && !c.groupId && !gmNow && !onlyPersonaNow && !(ros.at && !(ros.main || []).length)) {
            const hasMainInFresh = fresh.some(x => !(c.name1 && samePerson(x.name, c.name1)) && isMain(x.name, mn));
            const hasMainInBase = base.order.some(k => k !== pkBase && isMain(k, mn));
            if (!hasMainInFresh) {
                const nonPc = fresh.filter(x => !(c.name1 && samePerson(x.name, c.name1)));
                let pickedMain = null;
                if (s.showNpc === false || s.track === 'bot') {
                    pickedMain = nonPc.find(x => !x.role && x.met !== false) || nonPc[0] || null;
                } else if (!hasMainInBase) {
                    const cands = nonPc.filter(x => !x.role && x.met !== false && !ros.find(x.name));
                    if (cands.length === 1) pickedMain = cands[0];
                }
                if (pickedMain && pickedMain.name) {
                    if (!mn.some(m => namesMatch(m, pickedMain.name))) mn = [pickedMain.name, ...mn];
                    const rCur = rawRoster(true);
                    const chObj = c.characters && c.characters[c.characterId];
                    const chTitle = (chObj ? String(chObj.name || '').trim() : '') || String(c.name2 || '').trim();
                    if (!rCur.main || !rCur.main.length || (rCur.main.length === 1 && chTitle && sameName(rCur.main[0], chTitle))) {
                        rCur.main = [pickedMain.name];
                        saveChatRoster(rCur);
                    }
                }
            }
        }
        if (gmNow) fresh = fresh.filter(x => !(c.name2 && (sameName(x.name, c.name2) || cardMatchesChar(x.name, c.name2))));
        if (!trackPersonaNow && c.name1) fresh = fresh.filter(x => !samePerson(x.name, c.name1));
        if (isFillGaps) fresh = fresh.filter(x => isMain(x.name, mn));
        if (s.showNpc === false) fresh = fresh.filter(x => isMain(x.name, mn) || (trackPersonaNow && samePerson(x.name, c.name1)));
        if (ignoredNames().length) fresh = fresh.filter(x => isMain(x.name, mn) || samePerson(x.name, c.name1) || !isIgnored(x.name));
        if (s.track === 'bot') fresh = fresh.filter(x => isMain(x.name, mn));
        if (s.track === 'list') {
            const allowed = info.trackNames;
            fresh = fresh.filter(x => allowed.some(n => sameName(n, x.name)));
        }
        if (!fresh.length) throw new Error('Модель не вернула ни одного персонажа');
        evBatch = [];
        const { state, events: rawEvents } = applyAnalysis(base, fresh, s.modules, { maxChars: Number(s.maxChars) || 4, userName: c.name1, mains: mn, noChat: !(msgs && msgs.length), mesId: isFillGaps ? holder.index : messageId, points: !isFillGaps && s.points !== false, claimWants: !isFillGaps && s.points !== false && s.claimAuto !== true, persona: trackPersonaNow, rebuild: kind !== 'chat' || !!(catchUp && catchUp.length), force: study || null, fillOnly: isFillGaps, hasLore });
        if (isLoreRun || kind === 'all' || kind === 'lore') {
            for (const ch of Object.values(state.characters || {})) {
                if (!ch) continue;
                if (ch.bornChecked === true) ch.bornChecked = 'lore';
                if (ch.orientChecked === true) ch.orientChecked = 'lore';
            }
        }
        // дозаполненным НПС не в сцене новые желания, страхи и черты всплывашками не объявляем — это основа, а не событие
        const quiet = (info.fillNpc || []).filter(n => !(present && present.some(k => sameName(k, n)) && inScene(n)));
        const events = quiet.length ? rawEvents.filter(ev => !(ev && ev.who && quiet.some(n => sameName(n, ev.who)) && /^(want|fear|dream|trait)/.test(ev.type || ''))) : rawEvents;
        fillBornFromCards(state);
        fillOrientFromCards(state);
        fixZodiacs(state);
        // сверх лимита НПС: новых второстепенных не берём (уже записанных не трогаем)
        if (npcCap() !== Infinity) try {
            const was = new Set(base.order);
            const { npcKeys } = splitCast(state);
            const extra = npcKeys.length - npcCap();
            if (extra > 0) {
                const drop = npcKeys.filter(k => !was.has(k)).map(k => ({ k, w: npcWeight(state.characters[k], rosterFind(ros0, k)) + importanceRank(state.characters[k]) * 2 }))
                    .sort((a, b) => a.w - b.w).slice(0, extra).map(x => x.k);
                for (const k of drop) { delete state.characters[k]; state.order = state.order.filter(x => x !== k); }
            }
        } catch (e) { console.warn('[Клубок] лимит НПС', e); }
        if (info.love) try { syncLove(state, info.love); } catch (e) { console.warn('[Клубок] Love Score', e); }
        const relLog = {};
        for (const k of splitCast(state).mains) {
            const b = base.characters && base.characters[k] && base.characters[k].rel;
            const n = state.characters && state.characters[k] && state.characters[k].rel;
            if (n) relLog[k] = `${b ? `${b.friend || 0}/${b.romance || 0}` : '-'}->${n.friend || 0}/${n.romance || 0}`;
        }
        logInfo('analyze', `Анализ завершён (${kind})`, { mesId: messageId, sid: startSid, chars: fresh.map(x => x.name), rel: relLog, rawLen: (raw || '').length, budget, ms: Date.now() - t0 });
        if ((info.clockNow || info.clockMissing) && messageId >= 0) applySceneTime(messageId, raw);
        if (!isLoreOnly && info.hasGifts) try { takeGifts(raw, state); } catch (e) { console.warn('[Клубок] подарок', e); }
        if (!isLoreOnly) try { takeAchievement(raw, messageId); } catch (e) { console.warn('[Клубок] достижение', e); }
        if (!isLoreOnly) try { takeExtras(raw, state, messageId); } catch (e) { console.warn('[Клубок] погода, сны, слухи', e); }
        const targetMesId = isFillGaps ? holder.index : messageId;
        const targetSid = isFillGaps ? (holder.index >= 0 ? holderSid : null) : startSid;
        try { pinAges(state, targetMesId); } catch (e) { console.warn('[Клубок] возраст', e); }
        try { pinMeetings(state, targetMesId); } catch (e) { console.warn('[Клубок] знакомство', e); }
        // Сцена: кто действовал в последнем обмене репликами. Хранится в графе — пригодится
        // для вкладки «Сцена» и разбора отношений внутри сцены.
        if (!isLoreOnly) try {
            migrateState(state);
            // Чувства персонажей друг к другу. Пишем в граф, а не в запись игрока:
            // это двусторонний слой, который не ломает старые impression/rel.
            if (info.relationsOn) {
                const relationInput = parseRelations(raw);
                if (relationInput.length) {
                    const relEvents = applyRelations(state, relationInput, { mesId: targetMesId });
                    if (relEvents.length) logInfo('analyze', 'Связи обновлены', { pairs: relEvents.map(e => `${e.from}→${e.to}`) });
                }
            }
            const sceneKeys = resolveSceneKeys(state, targetMesId);
            const pkScene = trackPersonaNow ? personaKeyOf(state) : null;
            markScene(state, pkScene ? [pkScene, ...sceneKeys.filter(k => k !== pkScene)] : sceneKeys, targetMesId);
        } catch (e) { console.warn('[Клубок] сцена', e); }
        writeRecord(targetMesId, state, targetSid);
        invalidateCardFillCache();
        if (isLoreOnly && targetMesId === 0 && (chat || []).length <= 1) {
            chatMeta().base = clone(state);
            ctx().saveMetadataDebounced?.();
        }
        rememberTypes(state);
        // день сцены на момент разбора: по нему следующий разбор поймёт, что прошла ночь
        try {
            const nowC = clockNow(messageId + 1);
            if (!isLoreOnly && nowC && nowC.t && nowC.cal && nowC.cal.type !== 'days') chatMeta().sceneDay = JSON.stringify({ y: nowC.t.y, m: nowC.t.m, d: nowC.t.d });
        } catch { /* без дня */ }
        if (calP) {
            // ждём календарь, чтобы время встало вместе с записями
            await calP;
            if (my !== runId || (chatId && ctx().getCurrentChatId && ctx().getCurrentChatId() !== chatId)) return;
            if (info.clockNow === '' && s.clock !== false) {
                try {
                    pinAges(state, targetMesId);
                    pinMeetings(state, targetMesId);
                    writeRecord(targetMesId, state, targetSid);
                    if (isLoreOnly && targetMesId === 0 && (chat || []).length <= 1) chatMeta().base = clone(state);
                } catch { /* без возраста */ }
            }
        }
        if (messageId >= 0 && !isLoreOnly) chatMeta().fp = Object.assign({}, chatMeta().fp, { chat: chatFp(messageId) });
        {
            // кого проверили по истории, но в сцене лично не было — не перепроверяем, пока не упомянут снова;
            // в обычном разборе — те, кого упоминали в прочитанных сообщениях, тоже уже проверены
            const meta = chatMeta();
            meta.checked = meta.checked || {};
            const hs = historySeen();
            const done = new Set(catchUp || []);
            if (!isLoreOnly) for (const e of hs.pending) if ((hs.lastAt[e.name] ?? -1) >= firstInWindow && (hs.lastAt[e.name] ?? -1) <= messageId) done.add(e.name);
            if (done.size) {
                for (const name of done) meta.checked[name] = messageId;
                historyCache.key = '';
                ctx().saveMetadataDebounced?.();
            }
        }
        await ctx().saveChat();
        status = isFillGaps ? 'Недостающие блоки дозаполнены' : (isLoreOnly ? 'Дневник дополнен по карточке и лорбуку' : (catchUp ? `Дневник заполнен по истории чата (до сообщения #${messageId})` : `Обновлено после сообщения #${messageId}`));
        // сны, слухи, подарки, собранные по ходу разбора, — вместе с событиями дневника
        const extra = evBatch || [];
        evBatch = null;
        if (!catchUp && !isLoreOnly && settings().diag === true) {
            try { writeDiag(messageId, { after: diagChanges(base, state, events, extra.filter(x => x.type !== 'achievement')) }); saveChatSoon(); } catch (e) { console.warn('[Клубок] теги', e); }
        }
        if (!catchUp && !isLoreOnly) {
            if (s.toasts) flushEvents([...events, ...extra]);
            else if (s.sound !== false && events.length) playSound(events[0].type, currentTheme, events[0]);
        }
        if (events.length && !isOpen()) markFab(true);
        if (!view) view = '';
    } catch (err) {
        if (evBatch && evBatch.length) { const left = evBatch; evBatch = null; flushEvents(left); }
        evBatch = null;
        if (err && err.cancelled) return;
        console.error('[Клубок]', err);
        const info = classifyError(err, { raw, budget, cut: looksCut(raw) && /JSON|испорчен|персонаж/.test(String(err && err.message)), thinking: settings().thinking });
        logError('analyze', `Ошибка анализа (${kind}): ${info.title}`, { err, kind: info.kind, rawLen: (raw || '').length, budget, ms: Date.now() - t0 });
        status = 'Не получилось: ' + info.title;
        showError(info, { manual });
    } finally {
        if (my !== runId) return; // этот разбор остановили — флаги уже сброшены
        busy = false;
        activeAnalyze = null;
        if (live && live.previewPending) clearTimeout(live.previewPending);
        // листок не закрываем, если следом пойдёт ещё работа (награды в лавку) — он закроется в самом конце
        if (!keepLive) setLive(null);
        else if (live) { live.stage = 'done'; live.preview = null; }
        if (manual && kind === 'chat') busyKind = '';
        updateInjection();
        renderAll();
        flushBuyQueue();
        // пустые «привлекает / отталкивает» у главных — дозаполним отдельной короткой просьбой
        if (!pending && !isLoreOnly) setTimeout(() => { if (!busy && !rosterBusy) fillAttractionGaps(); }, 1500);
        if (pending) {
            const p = pending;
            pending = null;
            if ((!chatId || ctx().getCurrentChatId?.() === chatId) && (p.messageId !== messageId || p.sid !== startSid || p.manual || p.force)) analyze(p.messageId, { manual: p.manual });
        } else if (!calP && s.clock !== false && hasChat() && calendarNeedsModel()) {
            // первый разбор в чате — заодно узнаём календарь истории (один раз); календарь «по метке времени» — уточняем праздники
            markCalendarTried();
            detectCalendar({ onlyCalendar: !!(chatMeta().calendar && clockNow() && clockNow().t) });
        }
    }
}

function toastBox() {
    let box = byId('kb_toasts');
    if (!box) {
        box = document.createElement('div');
        box.id = 'kb_toasts';
        box.setAttribute('aria-live', 'polite');
        ui().appendChild(box);
    }
    box.className = `kb-toasts kb-toasts-${settings().toastPos === 'bottom' ? 'bottom' : 'top'} ${themeCls()}${settings().animations === false ? ' kb-noanim' : ''}`;
    return box;
}

// Короткое сообщение дневника — листочком в стиле темы, а не плашкой таверны (без звука)
function notice(text, who = 'Дневник') {
    showEvent({ type: 'note', who, text: String(text || '') });
}

// Смайлики «Аськи» анимируются несколько секунд (касание на телефоне, новое уведомление)
let smilePlay = null;
// после перерисовки по касанию: смайлик выбранной вкладки, открытой карточки НПС и её настроения продолжает играть
function replaySmiles(el) {
    if (!smilePlay || Date.now() > smilePlay.until) { smilePlay = null; return; }
    const left = smilePlay.until - Date.now();
    const v = smilePlay.view;
    const sel = [`[data-kb-view="${CSS.escape(v)}"]`];
    if (v.startsWith('npc:') || v.startsWith('main:') || v.startsWith('me:')) sel.push('.kb-dossier-face', '.kb-title-face', '.kb-tab.on', '.kb-tab-persona.on');
    for (const host of el.querySelectorAll(sel.join(', '))) playSmiles(host, left);
}

function playSmiles(el, ms = 3500) {
    const list = el.classList && el.classList.contains('kb-smile') ? [el] : [...el.querySelectorAll('.kb-smile')];
    for (const sm of list) {
        sm.classList.add('kb-play');
        clearTimeout(sm._kbPlay);
        sm._kbPlay = setTimeout(() => sm.classList.remove('kb-play'), ms);
    }
}

// Пока идёт разбор, события копятся здесь и после разбора показываются одним уведомлением.
let evBatch = null;

// Важность события для звука и порядка в сводке: что сильнее — то и звучит.
const EV_RANK = ['dream_done', 'fear_real', 'want_done', 'dream_change', 'trait_new', 'trait_gone', 'dream_step', 'dream_grow', 'fear_gone', 'trait_up', 'trait_down', 'impression', 'attitude', 'reward', 'night', 'rumor', 'note'];
function evRank(t) { const i = EV_RANK.indexOf(t); return i < 0 ? EV_RANK.length : i; }

// После разбора: ачивки — каждая отдельно (их редко больше одной), остальное — одним уведомлением,
// если событий больше двух; одно-два — как раньше, по отдельности.
function flushEvents(list) {
    const items = (list || []).filter(ev => ev && toastAllowed(settings(), ev.type));
    if (!items.length) return;
    if (items.length <= 2) { items.forEach((ev, i) => showEvent(ev, i * 450)); return; }
    showGroup(items);
}

function showGroup(items) {
    if (settings().popups === false) return;
    const sorted = [...items].sort((a, b) => evRank(a.type) - evRank(b.type));
    const box = toastBox();
    const wrap = document.createElement('div');
    wrap.className = 'kb-toast-wrap';
    wrap.innerHTML = renderGroupToast(sorted, currentTheme);
    let timer = null;
    const close = () => {
        if (timer) clearTimeout(timer);
        wrap.classList.add('kb-out');
        setTimeout(() => wrap.remove(), 350);
    };
    wrap.addEventListener('click', e => {
        if (e.target.closest('.kb-toast-close')) return close();
        if (e.target.closest('.kb-group-more')) {
            // раскрыли — больше не закрываем сами: человек читает
            const card = wrap.querySelector('.kb-toast-group');
            card.classList.toggle('kb-open');
            const btn = wrap.querySelector('.kb-group-more');
            btn.textContent = card.classList.contains('kb-open') ? 'свернуть' : btn.dataset.label;
            if (timer) { clearTimeout(timer); timer = null; }
            return;
        }
        const row = e.target.closest('[data-kb-ev]');
        const ev = row ? sorted[Number(row.dataset.kbEv)] : sorted[0];
        const st = currentState();
        const key = ev && st.order.find(k => sameName(k, ev.who));
        if (key) {
            const cast = splitCast(st);
            view = key === cast.personaKey ? 'me:' + key : (cast.mains.includes(key) ? 'main:' + key : 'npc:' + key);
        }
        openPanel();
        close();
    });
    box.appendChild(wrap);
    playSmiles(wrap);
    if (settings().sound !== false) playSound(sorted[0].type, currentTheme, sorted[0]);
    timer = setTimeout(close, 14000);
}

function showEvent(ev, delay = 0) {
    // всплывашки выключены: событие всё равно записано (витрина, лента), просто не показываем
    if (settings().popups === false) return;
    // этот вид всплывашек выключен в настройках (проверочные из настроек показываем всегда)
    if (!ev.force && !toastAllowed(settings(), ev.type)) return;
    // идёт разбор — копим, ачивку показываем сразу
    if (evBatch && ev.type !== 'achievement') { evBatch.push(ev); return; }
    setTimeout(() => {
        const box = toastBox();
        const wrap = document.createElement('div');
        wrap.className = 'kb-toast-wrap';
        wrap.innerHTML = renderToast(ev, currentTheme);
        const close = () => {
            wrap.classList.add('kb-out');
            setTimeout(() => wrap.remove(), 350);
        };
        wrap.addEventListener('click', e => {
            if (e.target.closest('.kb-toast-close')) return close();
            if (ev.type === 'achievement') {
                if (view !== 'showcase') { viewBefore = view; caseSel = ''; }
                view = 'showcase';
                seenAchievements();
                openPanel();
                return close();
            }
            const st = currentState();
            const key = st.order.find(k => sameName(k, ev.who));
            const cast = splitCast(st);
            if (key) view = key === cast.personaKey ? 'me:' + key : (cast.mains.includes(key) ? 'main:' + key : 'npc:' + key);
            openPanel();
            close();
        });
        box.appendChild(wrap);
        playSmiles(wrap);
        if (settings().sound !== false) playSound(ev.type === 'achievement' ? 'dream_done' : ev.type, currentTheme, ev);
        setTimeout(close, 9000);
    }, delay);
}

// Ошибка дневника — своим листиком в стиле темы и с тревожным звуком, вместо уведомления таверны.
// При автоматическом разборе одна и та же ошибка не всплывает чаще раза в 2 минуты.
const lastErrShown = {};
function showError(info, { manual = false, what = '' } = {}) {
    if (info && info.kind !== 'test') {
        logError('error', `${what ? what + ': ' : ''}${info.title || 'Ошибка'}`, { kind: info.kind, text: info.text || '' });
    }
    const now = Date.now();
    if (!manual && lastErrShown[info.kind] && now - lastErrShown[info.kind] < 120000) return;
    lastErrShown[info.kind] = now;
    const box = toastBox();
    const wrap = document.createElement('div');
    wrap.className = 'kb-toast-wrap';
    wrap.innerHTML = renderErrorToast(Object.assign({}, info, { what }), currentTheme);
    const close = () => {
        wrap.classList.add('kb-out');
        setTimeout(() => wrap.remove(), 350);
    };
    wrap.addEventListener('click', e => {
        if (e.target.closest('.kb-toast-close')) return close();
        if (info.settings) {
            sectionOpen.diary.connect = true; sectionOpen.diary['connect-g0'] = true;
            view = 'settings';
        }
        openPanel();
        close();
    });
    box.appendChild(wrap);
    if (settings().sound !== false) playSound(currentTheme && String(currentTheme).startsWith('sims') ? 'error' : 'fear_real', currentTheme);
    setTimeout(close, 15000);
}

async function onMessageReceived(messageId, type) {
    const s = settings();
    if (!s.enabled || !hasChat()) return;
    // Старое расширение ещё работает — не тратим токены и не пишем состояние дважды.
    if (legacyPause) { renderAll(); return; }
    const id = Number(messageId);
    if (!isFreshReply(id, type)) {
        renderAll();
        return;
    }
    try { stepClock(id); } catch (e) { console.warn('[Клубок] часы', e); }
    if (pendingDiag) { try { writeDiag(id, { sent: pendingDiag, after: [] }); } catch { /* без тегов */ } pendingDiag = null; }
    updateInjection();
    // режим «пока бот пишет»: дневник уже разобран в начале генерации — здесь только часы
    if (s.analyzeWhen === 'parallel') {
        renderAll();
        return;
    }
    const every = Number(s.every) || 0;
    if (every <= 0) {
        renderAll();
        return;
    }
    if (type !== 'swipe' && type !== 'regenerate') {
        const meta = chatMeta();
        meta.counter = (meta.counter || 0) + 1;
        ctx().saveMetadataDebounced?.();
        if (meta.counter % every !== 0) {
            renderAll();
            return;
        }
    }
    const my = runId;
    await analyze(id, { force: type === 'swipe' || type === 'regenerate' });
    // лавка с автообновлением подбирается заново вместе с разбором, когда подошёл её срок
    if (my === runId && settings().shopAuto && needsRewards()) {
        await autoRewards();
        if (live && !busy && !rosterBusy && !shopBusy) setLive(null);
        renderAll();
    }
}

// Через сколько ответов будет следующий автоматический разбор (0 — не показываем: каждый ответ или только по кнопке)
function nextAnalysisIn() {
    const s = settings();
    const every = Number(s.every) || 0;
    if (every <= 1 || !s.enabled || !hasChat()) return 0;
    return every - ((chatMeta().counter || 0) % every);
}

// Сообщение игрока: «прошло два дня», «наутро», отметка времени — часы сдвигаются сразу, ещё до ответа бота,
// чтобы бот писал уже в новом времени. Обычного шага за сообщение игрока нет — его даёт ответ бота.
function stepUserClock(messageId) {
    const s = settings();
    if (s.clock === false || !hasChat()) return false;
    const chat = ctx().chat || [];
    const mes = chat[messageId];
    if (!mes || !mes.is_user || isIgnoredChatMessage(mes) || clockRecOf(mes)) return false;
    const prev = findClock(messageId);
    const cal = chatMeta().calendar || prev.cal || null;
    if (!cal) return false;
    const cur = prev.t ? normTime(cal, prev.t) : null;
    if (!cur) return false;
    const res = advance(cal, cur, [mes.mes], { step: 0 });
    if (!res || !res.t || res.why === 'same') return false;
    writeClock(messageId, { t: res.t, prev: cur, why: res.why, size: toMinutes(cal, res.t) - toMinutes(cal, cur), user: true });
    ctx().saveMetadataDebounced?.();
    return true;
}

function onGenerationStarted(type, _options, dryRun) {
    if (dryRun) return;
    if (legacyPause) return;
    if (type !== 'swipe' && type !== 'regenerate' && hasChat()) {
        try {
            const chat = ctx().chat || [];
            const lastId = chat.length - 1;
            if (chat[lastId] && chat[lastId].is_user && !isIgnoredChatMessage(chat[lastId]) && stepUserClock(lastId)) saveChatSoon();
        } catch (e) { console.warn('[Клубок] часы по сообщению игрока', e); }
    }
    // При свайпе и перегенерации прячем то, что было посчитано по заменяемому ответу,
    // и очищаем extra от чужого свайпа, чтобы таверна не скопировала старую запись в новый слот.
    if (type === 'swipe' || type === 'regenerate') {
        const last = lastBotMessageId();
        const mes = last >= 0 ? (ctx().chat || [])[last] : null;
        if (mes && mes.extra) {
            const curSid = typeof mes.swipe_id === 'number' ? mes.swipe_id : 0;
            if (mes.extra[META_KEY] && (mes.extra[META_KEY].sid ?? 0) !== curSid) delete mes.extra[META_KEY];
            if (mes.extra[CLOCK_KEY] && (mes.extra[CLOCK_KEY].sid ?? 0) !== curSid) delete mes.extra[CLOCK_KEY];
        }
        updateInjection(last >= 0 ? last : undefined);
    } else {
        updateInjection();
    }
    // что именно ушло модели перед этим ответом — для тегов влияния
    pendingDiag = settings().diag === true ? snapshotDiag() : null;
    // «Пока бот пишет»: разбираем всё до последней реплики игрока параллельно с ответом бота.
    // К концу ответа дневник уже обновлён; сам ответ бота попадёт в следующий разбор.
    const s = settings();
    if (s.analyzeWhen !== 'parallel' || !s.enabled || !hasChat()) return;
    if (type && !['normal', 'continue'].includes(type)) return;
    const chat = ctx().chat || [];
    const lastId = chat.length - 1;
    const last = chat[lastId];
    if (!last || !last.is_user || isIgnoredChatMessage(last) || recordOf(last)) return;
    const every = Number(s.every) || 0;
    if (every <= 0) return;
    const meta = chatMeta();
    meta.counter = (meta.counter || 0) + 1;
    ctx().saveMetadataDebounced?.();
    if (meta.counter % every !== 0) return;
    setTimeout(() => analyze(lastId), 0);
}

// ---------- Тема ----------

function refreshTheme() {
    const parts = themeParts(validTheme(settings().theme));
    currentTheme = parts.base;
    currentDark = parts.dark;
    setVolume(settings().volume ?? 50);
    setSilentMode(false, () => settings().sound !== false); // на айфоне — только «фоновый» режим: музыку не глушим, беззвучный режим уважаем
    loadFonts(currentTheme);
    const fab = document.getElementById('kb_fab');
    if (fab) setFabTheme(fab);
}

// Меняем только класс темы: чужие классы (например, «спрятано в папку» от STFolder) не трогаем.
function setFabTheme(fab) {
    fab.classList.add('kb-fab');
    for (const cls of [...fab.classList]) if (cls.startsWith('kb-theme-') && cls !== `kb-theme-${currentTheme}`) fab.classList.remove(cls);
    fab.classList.add(`kb-theme-${currentTheme}`);
    fab.classList.toggle('kb-dark', currentDark);
    fab.classList.toggle('kb-noanim', settings().animations === false);
}

function loadFonts(theme) {
    if (loadedFonts.has(theme)) return;
    loadedFonts.add(theme);
    for (const href of themeFontUrls(theme)) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.dataset.kbFonts = theme;
        document.head.appendChild(link);
    }
}

// ---------- Дневник на экране ----------

// Фото: карточка с таким же именем — по имени карточки или имени файла аватарки,
// в том числе через имена из лорбука («Петя Зайцев» → «Пётр Зайцев.png»).
function avatarFor(name) {
    const c = ctx();
    const entry = rosterFind(rawRoster(), name);
    const names = entry ? [name, entry.name, ...entry.aliases] : [name];
    if (entry && entry.name.includes(' ')) {
        const surname = entry.name.split(' ').slice(-1)[0];
        for (const a of entry.aliases) if (!a.includes(' ') && !sameName(a, surname)) names.push(`${a} ${surname}`);
    }
    const labels = x => [x.name, String(x.avatar || '').replace(/\.[^.]+$/, '')];
    const exact = x => labels(x).some(l => names.some(n => sameName(l, n)));
    const close = x => labels(x).some(l => normText(l).split(' ').length > 1 && names.some(n => normText(n).split(' ').length > 1 && namesMatch(l, n)));
    const alike = x => labels(x).some(l => names.some(n => namesLookAlike(l, n)));
    // мультибот: у карточки одна общая картинка — не раздаём её другим персонажам, даже если выбран 1 главный из НПС
    const r = roster();
    const cur = !c.groupId && c.characterId !== undefined ? c.characters[c.characterId] : null;
    const matchesCard = cur && (cardMatchesChar(name, cur.name) || namesMatch(name, cur.name));
    if (cur && cur.avatar && isMain(name, mainNames()) && (!(r && r.multi) || (mainNames().length === 1 && matchesCard))) {
        return `/thumbnail?type=avatar&file=${encodeURIComponent(cur.avatar)}`;
    }
    const list = (c.characters || []).filter(Boolean);
    const ch = list.find(exact) || list.find(close) || list.find(alike);
    return ch && ch.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(ch.avatar)}` : '';
}

function panelEl() {
    let el = byId('kb_panel');
    if (!el) {
        el = document.createElement('div');
        el.id = 'kb_panel';
        el.className = 'kb-panel';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-label', 'Клубок');
        el.setAttribute('lang', 'ru');
        el.hidden = true;
        const toasts = byId('kb_toasts');
        if (toasts) ui().insertBefore(el, toasts);
        else ui().appendChild(el);
        el.addEventListener('click', onPanelClick);
        el.addEventListener('keydown', e => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            const sp = e.target.closest && e.target.closest('[data-kb-peel], [data-kb-repeel]');
            if (sp && sp.tagName !== 'BUTTON') { e.preventDefault(); sp.click(); }
        });
        el.addEventListener('pointerdown', onBlockDragStart);
        el.addEventListener('change', onPanelChange);
        el.addEventListener('input', onPanelInput);
        el.addEventListener('toggle', e => {
            rememberSection('diary', e.target);
            // витрина: какие разделы свёрнуты — запоминаем
            const d = e.target;
            if (d && d.matches && d.matches('details[data-kb-hist]')) histOpen[d.dataset.kbHist] = d.open;
            if (d && d.matches && d.matches('details[data-kb-tile]')) { if (d.open) caseSel = d.dataset.kbTile; else if (caseSel === d.dataset.kbTile) caseSel = ''; }
            if (d && d.matches && d.matches('details[data-kb-case]')) { const s = settings(); s.caseFold = Object.assign({}, s.caseFold || {}, { [d.dataset.kbCase]: d.open }); saveSettings(); }
            fitOpenPopup(d);
            requestAnimationFrame(() => fitOpenPopup(d));
            masonrySoon();
        }, true);
        window.addEventListener('resize', masonrySoon);
        try { document.fonts && document.fonts.ready.then(masonrySoon); } catch { /* без шрифтов */ }
        new MutationObserver(() => { if (!el.hidden && Date.now() - lastMasonryAt > 120) masonrySoon(); }).observe(el, { attributes: true, attributeFilter: ['hidden'] });
    }
    return el;
}

function isOpen() {
    const el = byId('kb_panel');
    return !!el && !el.hidden;
}

// ---------- Перетаскивание блоков за «ручку» в заголовке: порядок общий для всех страниц ----------
let blockDrag = null;
// карусель главных героев: в какую сторону листнули (для анимации ровно одной перерисовки)
let carDir = '';
let dragRenderPending = false;
function onBlockDragStart(e) {
    const grip = e.target.closest && e.target.closest('.kb-drag');
    if (!grip || (e.button !== undefined && e.button > 0)) return;
    const block = grip.closest('.kb-block');
    const grid = block && block.closest('.kb-grid');
    if (!block || !grid) return;
    e.preventDefault();
    const scroller = isPhone() ? panelEl().querySelector('.kb-book') : panelEl().querySelector('.kb-body');
    const d = blockDrag = { kind: grip.dataset.kbDrag, block, grid, x0: e.clientX, y0: e.clientY, s0: scroller ? scroller.scrollTop : 0, target: null, after: false, x: e.clientX, y: e.clientY, raf: 0 };
    block.classList.add('kb-block-dragging');
    try { grip.setPointerCapture(e.pointerId); } catch { /* старые браузеры */ }
    const clearMarks = () => grid.querySelectorAll('.kb-drop-before, .kb-drop-after').forEach(x => x.classList.remove('kb-drop-before', 'kb-drop-after', 'kb-drop-side'));
    const paint = () => {
        d.raf = 0;
        const ds = scroller ? scroller.scrollTop - d.s0 : 0;
        block.style.transform = `translate(${d.x - d.x0}px, ${d.y - d.y0 + ds}px)`;
        // цель — блок, на который наехал сам перетаскиваемый блок (больше всего перекрытия),
        // а если ни на какой не наехал — ближайший к его середине. Палец может быть где угодно на блоке.
        const me = block.getBoundingClientRect();
        const cx = me.left + me.width / 2, cy = me.top + me.height / 2;
        let tgt = null, bestOver = 0, bestDist = Infinity, near = null;
        for (const b of grid.children) {
            if (b === block || !b.classList.contains('kb-block')) continue;
            const r = b.getBoundingClientRect();
            const ox = Math.max(0, Math.min(me.right, r.right) - Math.max(me.left, r.left));
            const oy = Math.max(0, Math.min(me.bottom, r.bottom) - Math.max(me.top, r.top));
            const over = (ox * oy) / Math.max(1, Math.min(me.width * me.height, r.width * r.height));
            if (over > bestOver) { bestOver = over; tgt = b; }
            const dist = (cx - (r.left + r.width / 2)) ** 2 + (cy - (r.top + r.height / 2)) ** 2;
            if (dist < bestDist) { bestDist = dist; near = b; }
        }
        if (bestOver < 0.12) tgt = near;
        clearMarks();
        d.target = null;
        if (!tgt || tgt === block) return;
        const r = tgt.getBoundingClientRect();
        const half = r.width < grid.getBoundingClientRect().width * 0.7;
        // как в списках с перетаскиванием: наехал на блок — занимаешь его место (он сдвигается в твою сторону)
        const kids = [...grid.children];
        d.after = kids.indexOf(block) < kids.indexOf(tgt);
        d.target = tgt;
        tgt.classList.add(d.after ? 'kb-drop-after' : 'kb-drop-before');
        tgt.classList.toggle('kb-drop-side', half);
        // у краёв — листаем дневник
        if (scroller) {
            const sr = scroller.getBoundingClientRect();
            if (d.y < sr.top + 50) scroller.scrollTop -= 14;
            else if (d.y > sr.bottom - 50) scroller.scrollTop += 14;
        }
    };
    const move = ev => {
        d.x = ev.clientX;
        d.y = ev.clientY;
        if (!d.raf) d.raf = requestAnimationFrame(paint);
    };
    const up = () => {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        grip.removeEventListener('pointercancel', up);
        if (d.raf) cancelAnimationFrame(d.raf);
        clearMarks();
        block.classList.remove('kb-block-dragging');
        block.style.transform = '';
        blockDrag = null;
        const kindOf = el => ((el && el.className || '').match(/kb-b-([a-z]+)/) || [])[1] || '';
        const to = kindOf(d.target);
        if (to && to !== d.kind) {
            const order0 = orderOfBlocks(settings().blockOrder);
            const after = order0.indexOf(d.kind) < order0.indexOf(to);
            const order = order0.filter(k => k !== d.kind);
            const at = order.indexOf(to);
            order.splice(after ? at + 1 : at, 0, d.kind);
            settings().blockOrder = order;
            saveSettings();
            dragRenderPending = true;
        }
        if (dragRenderPending) { dragRenderPending = false; renderPanelNow(); }
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
}

let cardAutoFillCache = { fp: '', patches: null };
function invalidateCardFillCache() { cardAutoFillCache = { fp: '', patches: null }; }
function applyCardAutoFills(state) {
    if (!state || !state.characters) return;
    const msgId = lastBotMessageId();
    const meta = chatMeta();
    const clk = clockNow();
    const t = clk && clk.t ? `${clk.t.y || 0}-${clk.t.m || 0}-${clk.t.d || 0}` : '';
    const fp = `${ctx().getCurrentChatId?.() || ''}|${msgId}|${t}|${(meta.knowledge && meta.knowledge.at) || 0}|${(meta.fp && meta.fp.lore) || ''}|${(meta.fp && meta.fp.chat) || ''}|${pickedBooks().join(',')}|${offBooks().join(',')}|${(state.order || []).join(',')}`;
    if (cardAutoFillCache.fp === fp && cardAutoFillCache.patches) {
        for (const [k, patch] of Object.entries(cardAutoFillCache.patches)) {
            const ch = state.characters[k];
            if (ch && patch) Object.assign(ch, patch);
        }
        return;
    }
    const before = {};
    for (const k of state.order || []) {
        const ch = state.characters[k];
        if (!ch) continue;
        const snap = {};
        for (const key of Object.keys(ch)) {
            const v = ch[key];
            if (v === null || v === undefined || typeof v !== 'object') snap[key] = v;
        }
        before[k] = snap;
    }
    fillBornFromCards(state);
    pinAges(state, msgId);
    fillOrientFromCards(state);
    fixZodiacs(state);
    const patches = {};
    for (const k of state.order || []) {
        const ch = state.characters[k];
        const b = before[k];
        if (!ch || !b) continue;
        const p = {};
        for (const key of Object.keys(ch)) {
            const v = ch[key];
            if ((v === null || v === undefined || typeof v !== 'object') && v !== b[key]) p[key] = v;
        }
        if (Object.keys(p).length) patches[k] = p;
    }
    cardAutoFillCache = { fp, patches };
}

function renderPanelNow() {
    const el = panelEl();
    if (el.hidden) return;
    // пока блок тащат — не перерисовываем (иначе он выскочит из-под пальца); догоним после
    if (blockDrag) { dragRenderPending = true; return; }
    const s = settings();
    if (!hasChat() && view !== 'settings') {
        el.className = `kb-panel ${themeCls()}${s.animations === false ? ' kb-noanim' : ''}`;
        el.lang = 'ru';
        el.innerHTML = renderPanel({ state: emptyState(), settings: s, theme: currentTheme, view: '', busy: false, status: '', mains: [], npcKeys: [], roster: null, noChat: true });
        watchHead(el);
        return;
    }
    const state = (live && live.preview) || liveState();
    // дата рождения, возраст и ориентация из карточки видны сразу, даже до следующего разбора (запишутся при нём)
    if (!(live && live.preview)) applyCardAutoFills(state);
    const { mains, npcKeys, personaKey } = splitCast(state);
    const showNpc = s.showNpc !== false;
    const personaOn = playerActorEnabled() && hasChat();
    const persona = personaOn ? { key: personaKey, name: ctx().name1 || 'Ты', avatar: personaAvatarUrl() } : null;
    // страница персоны — только текущей: после смены персоны старая запись открывается как НПС
    if (personaOn && view.startsWith('me:') && view !== 'me:' + (personaKey || '')) {
        const was = view.slice(3);
        view = was && npcKeys.includes(was) && showNpc ? 'npc:' + was : 'me:' + (personaKey || '');
    }
    const valid = view === 'settings' || view === 'showcase' || view === 'web'
        || (personaOn && view === 'me:' + (personaKey || ''))
        || (view.startsWith('main:') && mains.includes(view.slice(5)))
        || (view.startsWith('shop:') && !!state.characters[view.slice(5)])
        || (showNpc && view === 'npc')
        || (showNpc && view.startsWith('npc:') && npcKeys.includes(view.slice(4)));
    if (!valid) view = mains.length ? 'main:' + mains[0] : (showNpc ? 'npc' : '');
    el.className = `kb-panel ${themeCls()}${s.animations === false ? ' kb-noanim' : ''}`;
    const keepScroll = readScroll(el);
    // анимированные стикеры ВК при загрузке: переносим живые узлы в новую разметку, иначе анимация начиналась бы заново при каждой перерисовке
    const keepStickers = [...el.querySelectorAll('.kb-vk-st')];
    // раздел «Связи»: запомнить раскрытые карточки и строку поиска до перерисовки
    snapshotWebUi(el);
    const hs = showNpc ? historySeen() : { seen: [], pending: [] };
    const seenOnly = hs.seen.filter(e => !isIgnored(e.name))
        .filter(e => !npcKeys.some(k => namesMatch(k, e.name) || rosterFind(roster(), k) === e))
        .map(e => Object.assign({}, e, { checked: !hs.pending.includes(e) }));
    el.innerHTML = renderPanel({ state, settings: s, theme: currentTheme, view, busy, busyKind, dreamBusy, shopBusy, status, avatarFor, mains, npcKeys, persona, roster: roster(), rosterBusy, seenOnly, settingsHtml: view === 'settings' ? settingsFormHtml('diary') : '', books: worldNames, picked: pickedBooks(), linked: linkedBooks, off: offBooks(), live, attrMode, attrOpen, attrMore, working: busy || rosterBusy || dreamBusy || shopBusy || !!wishBusy, wishBusy: wishBusy && wishBusy === viewKey() ? wishBusy : '', noteBusy, mobile: isPhone(), clock: safeClockView(), nextIn: nextAnalysisIn(), showcase: showcaseModel(), ignored: hasChat() ? ignoredNames() : [], giftTo, love: loveScoreInfo(), rumors: hasChat() && settings().rumors !== false ? (chatMeta().rumors || []) : null, memes: hasChat() && settings().memes !== false ? { list: chatMeta().memes || [], rerolling: [...memeRerolling], every: Math.max(1, Number(settings().memeEvery) || 6) } : null, nights: settings().dreams !== false, histOpen, carDir, spoilersOpen: hasChat() ? (chatMeta().spoilersOpen || {}) : {}, isGroup: !!ctx().groupId, story: hasChat() ? { mode: chatStory().mode, resolved: storyMode() } : null });
    carDir = '';
    for (const n of el.querySelectorAll('.kb-vk-st')) {
        const i = keepStickers.findIndex(o => o.className === n.className);
        if (i >= 0) { n.replaceWith(keepStickers[i]); keepStickers.splice(i, 1); }
    }
    masonry(el);
    writeScroll(el, keepScroll);
    replaySmiles(el);
    watchHead(el);
}

// Телефон: плавающий крестик показываем, только когда шапка с настройками уехала вверх
let headObs = null;
function watchHead(el) {
    if (headObs) { headObs.disconnect(); headObs = null; }
    const head = el && el.querySelector('.kb-head');
    if (!head || typeof IntersectionObserver === 'undefined') { if (el) el.classList.remove('kb-head-gone'); return; }
    headObs = new IntersectionObserver(es => {
        for (const e of es) el.classList.toggle('kb-head-gone', !e.isIntersecting);
    }, { threshold: 0 });
    headObs.observe(head);
}

// Блоки дневника «кирпичиком»: у каждого высота в мелких рядах сетки, короткие встают под короткими —
// без пустых провалов рядом с высокими соседями. Блоки остаются на своих местах в DOM (перетаскивание работает).
const MASONRY_ROW = 4;
const MASONRY_GAP = 16;
// Эти блоки всегда стоят рядом, в одном ряду (вторым вытягивается по высоте первого)
const MASONRY_PAIRS = [['mood', 'impression'], ['wants', 'fears']];
let lastMasonryAt = 0;
function masonry(el) {
    if (!el) return;
    lastMasonryAt = Date.now();
    for (const grid of el.querySelectorAll('.kb-grid')) {
        const kids = [...grid.children].filter(k => k.classList.contains('kb-block'));
        const reset = () => { grid.classList.remove('kb-masonry'); for (const k of kids) { k.style.gridRowStart = ''; k.style.gridRowEnd = ''; k.style.gridColumn = ''; k.style.minHeight = ''; } };
        if (isPhone() || kids.length < 3 || !grid.getClientRects().length || grid.getBoundingClientRect().width < 500) { reset(); continue; }
        reset();
        grid.classList.add('kb-masonry');
        const kind = k => (k.className.match(/kb-b-([a-z]+)/) || [])[1] || '';
        // высоту меряем уже на ширине одной колонки: на всю ширину блок ниже, и потом текст вылезал бы за рамку
        const rows = k => { if (k.style.gridColumn !== '1 / -1') k.style.gridColumn = k.style.gridColumn || '1'; return Math.max(1, Math.ceil((k.offsetHeight + MASONRY_GAP) / MASONRY_ROW)); };
        const col = [1, 1]; // следующая свободная строка в каждой колонке
        for (let i = 0; i < kids.length; i++) {
            const k = kids[i];
            // широкие блоки (во всю ширину по стилю темы или одиночки) так и остаются широкими
            const cs = getComputedStyle(k);
            const stackable = ['life', 'nights', 'rumors', 'memes'].includes(kind(k)) && !k.classList.contains('kb-collapsed');
            const solo = !stackable && (k.classList.contains('kb-solo') || cs.gridColumnEnd === '-1' || /span\s*2/.test(cs.gridColumnEnd) || cs.gridColumnStart === 'span 2');
            if (solo) {
                const at = Math.max(col[0], col[1]);
                k.style.gridColumn = '1 / -1';
                k.style.gridRowEnd = '';
                k.style.gridRowStart = at;
                k.style.gridRowEnd = `span ${rows(k)}`;
                col[0] = col[1] = at + rows(k);
                continue;
            }
            const next = kids[i + 1];
            const paired = next && !next.classList.contains('kb-solo') && MASONRY_PAIRS.some(([x, y]) => (kind(k) === x && kind(next) === y) || (kind(k) === y && kind(next) === x));
            if (paired) {
                const at = Math.max(col[0], col[1]);
                const span = Math.max(rows(k), rows(next));
                [k, next].forEach((b, c) => {
                    b.style.gridColumn = String(c + 1);
                    b.style.gridRowStart = at;
                    b.style.gridRowEnd = `span ${span}`;
                    // «Отношение к тебе» держит свою высоту и не тянется за «Настроением»
                    if (kind(b) !== 'impression' && kind(b) !== 'mood') b.style.minHeight = `${span * MASONRY_ROW - MASONRY_GAP}px`;
                });
                col[0] = col[1] = at + span;
                i++;
                continue;
            }
            // подряд идущие «свободные» блоки (семья, сны, слухи, мемы) раскладываем по колонкам так,
            // чтобы колонки вышли как можно ровнее — без пустоты сбоку
            const run = [k];
            while (i + run.length < kids.length) {
                const n = kids[i + run.length];
                if (!['life', 'nights', 'rumors', 'memes'].includes(kind(n)) || n.classList.contains('kb-collapsed')) break;
                run.push(n);
            }
            if (run.length >= 2 && run.length <= 8 && run.every(b => ['life', 'nights', 'rumors', 'memes'].includes(kind(b)) && !b.classList.contains('kb-collapsed'))) {
                const h = run.map(rows);
                let best = null;
                for (let mask = 0; mask < (1 << run.length); mask++) {
                    const t = [col[0], col[1]];
                    for (let j = 0; j < run.length; j++) t[(mask >> j) & 1] += h[j];
                    const score = Math.max(t[0], t[1]) * 1000 + Math.abs(t[0] - t[1]);
                    if (!best || score < best.score) best = { mask, score };
                }
                for (let j = 0; j < run.length; j++) {
                    const c = (best.mask >> j) & 1;
                    run[j].style.gridColumn = String(c + 1);
                    run[j].style.gridRowStart = col[c];
                    run[j].style.gridRowEnd = `span ${h[j]}`;
                    col[c] += h[j];
                }
                i += run.length - 1;
                continue;
            }
            const c = col[0] <= col[1] ? 0 : 1;
            const r = rows(k);
            k.style.gridColumn = String(c + 1);
            k.style.gridRowStart = col[c];
            k.style.gridRowEnd = `span ${r}`;
            col[c] += r;
        }
        // если содержимое блока потом выросло (картинка, шрифт, новая запись) — раскладываем заново
        if (typeof ResizeObserver === 'function') {
            if (!grid._kbRO) grid._kbRO = new ResizeObserver(list => { if (list.some(e => e.target.isConnected && Math.abs(e.target.offsetHeight - (Number(e.target.dataset.kbH) || 0)) > 4)) masonrySoon(); });
            for (const k of kids) { k.dataset.kbH = String(k.offsetHeight); grid._kbRO.observe(k); }
        }
    }
}
let masonryTimer = null;
function masonrySoon() {
    clearTimeout(masonryTimer);
    masonryTimer = setTimeout(() => { const el = panelEl(); if (el && !el.hidden) masonry(el); }, 60);
}

// ---------- Витрина: достижения истории ----------
// Полученные хранятся в метаданных чата: { id: { at, scene } }. Новые всплывают уведомлением.
function showcaseModel() {
    if (!hasChat()) return null;
    const meta = chatMeta();
    const s = settings();
    return { got: myAchievements(meta.achList), sel: caseSel, fresh: (meta.achNew || []).length, fold: s.caseFold || {}, art: s.caseArt !== false, artBusy, view: ['grid', 'cards'].includes(s.caseView) ? 'grid' : 'list' };
}

// ---------- Картинки памятных вещей ----------
let artBusy = '';
// очередь сам-рисования: купил несколько вещей подряд — рисуются по очереди, а не только первая
let artQueue = [];
function nextArt() {
    while (artQueue.length && !artBusy) {
        const q = artQueue.shift();
        const ch = currentState().characters[q.key];
        if (!ch) continue;
        let idx = -1;
        if (q.buff) { idx = (ch.buffs || []).findIndex(b => b && b.kind === 'gift' && b.title === q.title && !b.art); if (idx >= 0) idx = 'b' + idx; }
        else { const list = ch.collection || []; for (let j = list.length - 1; j >= 0; j--) if (list[j] && list[j].title === q.title && !list[j].art) { idx = j; break; } }
        if (idx === -1) continue;
        drawItemArt(q.key, idx, { quiet: true });
        return;
    }
}
async function drawItemArt(key, i, { quiet = false } = {}) {
    if (settings().caseArt === false) return;
    const st0 = currentState();
    const ch0 = st0.characters[key];
    // подарок, который ещё не вручён, живёт в buffs: номер вида «b3»
    const isBuff = typeof i === 'string' && i.startsWith('b');
    const bi = isBuff ? Number(i.slice(1)) : -1;
    const item0 = ch0 && (isBuff ? (ch0.buffs || [])[bi] : (ch0.collection || [])[i]);
    if (!item0) return;
    if (artBusy) {
        // рисуется другая вещь: сам-рисование ставим в очередь, нажатие кнопки — просто ждёт своей очереди тоже
        if (!artQueue.some(q => q.key === key && q.title === item0.title)) artQueue.push({ key, title: item0.title, buff: isBuff });
        return;
    }
    const my = runId;
    const artChatId = ctx().getCurrentChatId?.();
    artBusy = `${key}:${i}`;
    renderAll();
    try {
        const story = (ctx().chat || []).filter(m => m && !m.is_system).slice(-4).map(m => `${m.name}: ${cleanMessageText(m.mes || '', 500)}`).join('\n');
        const { system, user } = buildArtPrompt(item0, ch0.name, story, settings().language);
        const raw = await callModel(system, user, withBudget('art'));
        if (artChatId && ctx().getCurrentChatId?.() !== artChatId) return;
        const svg = cleanArt(raw, `${Date.now().toString(36)}${i}`);
        if (!svg) throw new Error('модель не прислала картинку');
        const st = currentState();
        const ch = st.characters[key];
        const item = ch && (isBuff ? (ch.buffs || [])[bi] : (ch.collection || [])[i]);
        if (!item || item.title !== item0.title) return;
        item.art = svg;
        await saveEditedState(st);
    } catch (err) {
        if (err && err.cancelled) return;
        console.warn('[Клубок] картинка вещи', err);
        if (!quiet) notice('Картинка не нарисовалась — попробуй ещё раз');
    } finally {
        if (my === runId || artBusy) { artBusy = ''; renderAll(); }
        if (my === runId) setTimeout(nextArt, 200); else artQueue = [];
    }
}
// «Нарисовать все»: по очереди, по одной просьбе на вещь; остановить можно кнопкой стоп
async function drawAllArt(which = 'items') {
    const fits = x => (which === 'gifts' ? !!x.gift : !x.gift);
    if (artBusy || settings().caseArt === false) return;
    const my = runId;
    const st = currentState();
    const todo = [];
    for (const k of st.order || []) (st.characters[k] && st.characters[k].collection || []).forEach((x, i) => { if (fits(x) && !x.art) todo.push([k, i]); });
    if (which === 'gifts') for (const k of st.order || []) (st.characters[k] && st.characters[k].buffs || []).forEach((b, bi) => { if (b && b.kind === 'gift' && !b.art) todo.push([k, 'b' + bi]); });
    // рисуем только ненарисованные; перерисовать — кнопкой у самой вещи
    if (!todo.length) return notice('Всё уже нарисовано. Перерисовать можно кнопкой у самой вещи.');
    let n = 0;
    for (const [k, i] of todo) {
        if (my !== runId) break;
        await drawItemArt(k, i, { quiet: true });
        { const cc = currentState().characters[k]; const it = cc && (String(i).startsWith('b') ? (cc.buffs || [])[Number(String(i).slice(1))] : (cc.collection || [])[i]); if (it && it.art) n++; }
    }
    if (todo.length) notice(n === todo.length ? `Нарисовано: ${n}` : `Нарисовано ${n} из ${todo.length} — остальные можно дорисовать ещё раз`);
}

// после покупки или подарка: рисуем новую вещь сами, если так выбрано в настройках
// (иначе — только по кнопке «нарисовать» у самой вещи)
function artAuto(kind) {
    const s = settings();
    if (s.caseArt === false) return false;
    return s.artAuto !== false;
}
function drawNewItem(target, kind = 'item', delay = 300) {
    if (!artAuto(kind) || !target || !Array.isArray(target.collection)) return;
    const title = (target.collection[target.collection.length - 1] || {}).title;
    const name = target.name;
    setTimeout(() => {
        // ищем вещь заново: к этому времени дневник мог уже переписать запись
        const st = currentState();
        const key = Object.keys(st.characters).find(k => st.characters[k] && st.characters[k].name === name);
        const list = key && st.characters[key].collection || [];
        let i = -1;
        for (let j = list.length - 1; j >= 0; j--) if (list[j] && list[j].title === title) { i = j; break; }
        if (i >= 0 && !list[i].art) drawItemArt(key, i, { quiet: true });
    }, delay);
}

function seenAchievements() {
    const meta = chatMeta();
    if (meta.achNew && meta.achNew.length) {
        meta.achNew = [];
        ctx().saveMetadataDebounced?.();
    }
}

// Подарок вручён: снимаем листочек «подарит», кладём вещь в коллекцию персоны (или дарителя, если персона выключена)
function takeGifts(raw, state) {
    let data = null;
    try { data = extractJson(raw); } catch { return; }
    const list = data && !Array.isArray(data) && Array.isArray(data.gift_given) ? data.gift_given : [];
    if (!list.length) return;
    const norm = t => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    const pk = splitCast(state).personaKey;
    const pc = pk && state.characters[pk];
    const uName = ctx().name1 || 'игрока';
    for (const g of list) {
        const gTitle = norm(g && g.title);
        if (!gTitle) continue;
        const gWho = g && g.who ? String(g.who) : '';
        const order = state.order || [];
        const candidates = gWho
            ? [
                ...order.filter(k => { const c = state.characters[k]; return c && (sameName(c.name, gWho) || namesMatch(c.name, gWho)); }),
                ...order.filter(k => { const c = state.characters[k]; return c && !sameName(c.name, gWho) && !namesMatch(c.name, gWho); }),
            ]
            : order;
        for (const k of candidates) {
            const ch = state.characters[k];
            const b = ch && (ch.buffs || []).find(x => x.kind === 'gift' && (norm(x.title) === gTitle || gTitle.includes(norm(x.title)) || norm(x.title).includes(gTitle)));
            if (!b) continue;
            ch.buffs = ch.buffs.filter(x => x !== b);
            ch.shop = (ch.shop || []).filter(r => r.id !== b.id && norm(r.title) !== norm(b.title));
            if (pc) {
                pc.collection = (pc.collection || []).concat([Object.assign({ title: b.title, icon: b.icon, desc: `Подарок от ${ch.name}${g.how ? `: ${String(g.how).slice(0, 140)}` : ''}`, got: Date.now(), gift: true }, b.art ? { art: b.art } : {})]).slice(-30);
                if (!b.art) drawNewItem(pc, 'gift', 6000);
            } else {
                ch.collection = (ch.collection || []).concat([Object.assign({ title: b.title, icon: b.icon, desc: `Подарок для ${uName}${g.how ? `: ${String(g.how).slice(0, 140)}` : ''}`, got: Date.now(), gift: true }, b.art ? { art: b.art } : {})]).slice(-30);
            }
            showEvent({ type: 'reward', who: ch.name, text: `«${b.title}» — подарено${pc ? `, теперь в коллекции ${pc.name}` : ''}`, icon: b.icon }, 300);
            break;
        }
    }
}

// Достижение из ответа модели — на полку витрины и всплывающим листочком
// Погода, сон, слух — то, что модель вернула рядом с characters
function weatherText(w) {
    if (!w) return '';
    return [w.sky, w.temp !== null && w.temp !== undefined ? `${w.temp > 0 ? '+' : ''}${w.temp}°` : '', w.note].filter(Boolean).join(', ');
}
function takeExtras(raw, state, messageId) {
    let data = null;
    try { data = extractJson(raw); } catch { return; }
    if (!data || Array.isArray(data)) return;
    const s = settings();
    const meta = chatMeta();
    const now = clockNow(messageId + 1);
    const day = now && now.cal && now.t && now.cal.type !== 'days' ? { y: now.t.y, m: now.t.m, d: now.t.d } : (now && now.t ? { d: now.t.d } : null);
    const dateText = now && now.cal && now.t ? fmtDate(now.cal, now.t) : '';
    let changed = false;
    const w = s.weather !== false && cleanWeather(data.weather);
    if (w) {
        meta.weather = Object.assign(w, { day });
        changed = true;
        // погода этого сообщения — для инфоблока в чате (у старых сообщений своя погода)
        const mes = (ctx().chat || [])[messageId];
        if (mes) { mes.extra = mes.extra || {}; mes.extra[WX_KEY] = clone(meta.weather); }
    }
    // сны: по одному на каждого, кто спал; за одну ночь (одну дату сцены) у героя — один сон
    const dreams = s.dreams !== false ? cleanNightDreams(data.night_dream) : [];
    const night = day ? JSON.stringify(day) : '';
    let delay = 900;
    for (const nd of dreams) {
        const key = Object.keys(state.characters || {}).find(k => sameName(k, nd.who) || sameName(state.characters[k].name, nd.who) || namesMatch(state.characters[k].name, nd.who));
        const c = key && state.characters[key];
        if (!c) continue;
        if (c.persona && !playerActorEnabled()) continue;
        const list = c.dreams || [];
        const last = list[list.length - 1];
        if (last && (last.text === nd.text || (night && last.night === night))) continue;
        const rec = Object.assign(nd, { date: dateText, night, at: Date.now(), mes: messageId });
        delete rec.who;
        c.dreams = [...list, rec].slice(-8);
        showEvent({ type: 'night', who: c.name, text: nd.text, icon: 'moon' }, delay);
        delay += 600;
    }
    const r = s.rumors !== false && cleanRumor(data.rumor);
    if (r && !(meta.rumors || []).some(x => x.text === r.text)) {
        meta.rumors = [...(meta.rumors || []), Object.assign(r, { date: dateText, mes: messageId, at: Date.now() })].slice(-12);
        changed = true;
        showEvent({ type: 'rumor', who: r.who || r.source || 'Слухи', text: r.text, icon: 'chat', rumor: r, plain: r.form === 'dialog' || r.form === 'news' ? rumorPlain(r) : '' }, 1200);
    }
    const mm = s.memes !== false && memePublicGate(cleanMeme(data.meme), memeSeenOf(meta).map(x => ({ public: x.p })));
    if (mm && !memeSeenOf(meta).some(x => x.t === memePlain(mm))) {
        const rec = Object.assign(mm, { date: dateText, mes: messageId, at: Date.now(), angle: (meta.memeNext || {}).angle, tone: (meta.memeNext || {}).tone, hook: (meta.memeNext || {}).hook });
        setMeme(meta, rec);
        changed = true;
        // без всплывашки: мем виден в блоке «Мемы» и, если включено, в инфоблоке этого ответа; картинка — только по кнопке
    }
    if (changed) ctx().saveMetadataDebounced?.();
}

// ---------- Мемы: один на чат, «Другой мем» и «Сгенерировать мем» ----------
// Что уже было (формат, текст, заход, тон) — чтобы не повторяться; сами старые мемы не храним
function memeSeenOf(meta) {
    if (!Array.isArray(meta.memeSeen)) meta.memeSeen = (meta.memes || []).slice(-40).map(m => ({ f: m.format, t: memePlain(m), a: m.angle || '', tone: m.tone || '', h: m.hook || '', p: m.public ? 1 : 0 }));
    return meta.memeSeen.map(x => ({ f: x.f, t: x.t, angle: x.a, tone: x.tone, hook: x.h || '', p: x.p ? 'да' : '' }));
}
function setMeme(meta, rec) {
    memeSeenOf(meta);
    meta.memeSeen = [...meta.memeSeen, { f: rec.format, t: String(memePlain(rec) || '').slice(0, 160), a: rec.angle || '', tone: rec.tone || '', h: rec.hook || '', p: rec.public ? 1 : 0 }].slice(-40);
    meta.memes = [rec];
    if (Number.isInteger(rec.mes)) meta.memeLast = Math.max(Number.isInteger(meta.memeLast) ? meta.memeLast : -1, rec.mes);
}
const memeRerolling = new Set();
// «Другой мем»: отдельная короткая просьба к модели дневника — новый мем к той же сцене на месте старого
// «Другой мем» (at — какой заменить) и «Сгенерировать мем» (at = 'new' — новый по последней сцене):
// отдельная короткая просьба к модели дневника
async function rerollMeme(at) {
    if (!hasChat() || memeRerolling.has(at)) return;
    const fresh = at === 'new';
    const chatId = ctx().getCurrentChatId?.();
    const list0 = chatMeta().memes || [];
    const m0 = fresh ? null : list0.find(x => x.at === at);
    if (!fresh && !m0) return;
    const lastBot = lastBotMessageId();
    if (fresh && lastBot < 0) return notice('В чате ещё нет сцены — мем пока не из чего придумать.');
    memeRerolling.add(at);
    renderAll();
    try {
        const c = ctx();
        const chat = c.chat || [];
        const upto = m0 && Number.isInteger(m0.mes) && m0.mes >= 0 ? Math.min(m0.mes, chat.length - 1) : (lastBot >= 0 ? lastBot : chat.length - 1);
        const msgs = [];
        // побольше истории — чтобы «другой мем» мог взять другой момент, а не тот же самый
        for (let i = upto; i >= 0 && msgs.length < 12; i--) {
            const m = chat[i];
            if (!m || m.is_system || !m.mes) continue;
            msgs.unshift(`${m.name}: ${cleanMessageText(m.mes, msgs.length < 4 ? 1200 : 600)}`);
        }
        const st = currentState();
        const cast = (st.order || []).slice(0, 6).map(k => st.characters[k]).filter(Boolean).map(ch => `${ch.name}${ch.persona ? ' (персонаж игрока)' : ''}${ch.mood ? ` — ${ch.mood}` : ''}`);
        const seen = memeSeenOf(chatMeta());
        const angle = pickMemeAngle(seen), tone = pickMemeTone(seen), hook = pickMemeHook(seen);
        const { system, user } = buildMemePrompt({ messages: msgs, cast, recent: seen.slice(-24).map(x => x.f), texts: seen.slice(-12).map(x => String(x.t || '').slice(0, 90)).filter(Boolean), was: m0 ? memePlain(m0) : '', angle, tone, hook }, settings().language || 'русском');
        const raw = await callModel(system, user, withBudget('rewards'));
        const data = extractJson(raw);
        const mm = cleanMeme((data && data.meme) || data);
        if (!mm) throw new Error('модель не прислала мем');
        if (ctx().getCurrentChatId?.() !== chatId) return;
        const meta = chatMeta();
        memePublicGate(mm, memeSeenOf(meta).map(x => ({ public: x.p })));
        // мем всегда один: новый встаёт на место прежнего
        const now = clockNow(upto + 1);
        const date = m0 ? m0.date : (now && now.cal && now.t ? fmtDate(now.cal, now.t) : '');
        setMeme(meta, Object.assign(mm, { date, mes: m0 ? m0.mes : upto, at: Date.now(), angle, tone, hook }));
        ctx().saveMetadataDebounced?.();
        renderInfobar();
    } catch (err) {
        if (err && err.cancelled) return;
        console.warn('[Клубок] мем', err);
        notice(`${fresh ? 'Мем' : 'Другой мем'} не получился: ${String(err && err.message || err).slice(0, 160)}`);
    } finally {
        memeRerolling.delete(at);
        renderAll();
    }
}
function takeAchievement(raw, messageId) {
    if (settings().achievements === false) return;
    let data = null;
    try { data = extractJson(raw); } catch { return; }
    const a = cleanAchievement(data && !Array.isArray(data) ? data.achievement : null);
    if (!a) return;
    const meta = chatMeta();
    // подарок вручён — ачивка всегда; остальное — по частоте из настроек
    const giftMoment = !!(data && Array.isArray(data.gift_given) && data.gift_given.length);
    if (!giftMoment && !achGate(a, meta.achList, messageId, settings())) return;
    const now = clockNow(messageId + 1);
    const scene = now && now.cal && now.t ? fmtDate(now.cal, now.t) : '';
    const { list, added } = addAchievement(meta.achList, a, { mes: messageId, scene, persona: ctx().name1 || '' });
    meta.achList = list;
    if (!added) return;
    meta.achNew = [...(meta.achNew || []).filter(id => list.some(x => x.id === id)), added.id].slice(-30);
    ctx().saveMetadataDebounced?.();
    showEvent({ type: 'achievement', who: 'Витрина', text: added.title, desc: added.desc, icon: added.icon, tier: added.tier, kind: added.kind }, 600);
}

function safeClockView() {
    try { return clockView(); } catch (e) { console.warn('[Клубок] часы', e); return null; }
}

// ---------- Инфоблок внутри чата ----------
// В начале каждого ответа бота — тонкая плашка в стиле темы: время, дата, погода, праздник и настроения
// на момент ЭТОГО сообщения. У каждой плашки свой теневой DOM со стилями дневника; в текст сообщения
// и в запрос к модели она не попадает.
const ibOpen = new Set();
const ibTab = new Map(); // какой герой открыт в развёрнутом инфоблоке
const WEIGHT_RANK_IB = { deep: 3, medium: 2, light: 1 };
const WX_KEY = 'klubok_wx';

// Погода на момент сообщения: ближайшая записанная до него (или общая погода чата).
function weatherAt(id) {
    const chat = ctx().chat || [];
    for (let i = id; i >= 0 && i > id - 60; i--) {
        const w = chat[i] && chat[i].extra && chat[i].extra[WX_KEY];
        if (w) return w;
    }
    return chatMeta().weather || null;
}

function infobarModelFor(id) {
    const s = settings();
    const chat = ctx().chat || [];
    let clock = null;
    if (s.clock !== false) {
        try {
            const now = clockNow(id + 1);
            if (now && now.cal && now.t) {
                const { cal, t } = now;
                const st0 = peekState(id + 1);
                const people = clockPeople(st0);
                const daysWord = n => { const x = n % 100, y = n % 10; return x > 10 && x < 20 ? 'дней' : (y === 1 ? 'день' : (y >= 2 && y <= 4 ? 'дня' : 'дней')); };
                const ev = upcoming(cal, t, people, 14).map(e => Object.assign(e, { dateText: evDateText(cal, e), inDaysText: `${e.inDays} ${daysWord(e.inDays)}` }));
                clock = { t, time: fmtTime(t), part: partOfDay(t.h), date: cal.type === 'days' ? '' : fmtDate(cal, t), wx: weatherChip(cal, t, weatherAt(id)), today: ev.filter(e => e.inDays === 0), upcoming: ev };
            }
        } catch (e) { console.warn('[Клубок] инфоблок: часы', e); }
    }
    const cast = [];
    const spoilersOpen = hasChat() ? (chatMeta().spoilersOpen || {}) : {};
    try {
        const st = peekState(id + 1);
        const { mains, personaKey } = splitCast(st);
        const live = arr => (arr || []).filter(x => x && x.text && (!x.status || x.status === 'active'));
        for (const k of [...mains, personaKey].filter(Boolean)) {
            const c = st.characters[k];
            if (!c) continue;
            const persona = !!c.persona || k === personaKey;
            const [face, face2] = c.mood ? moodFaces(c) : ['neutral', null];
            const byWeight = [...(c.moodlets || [])].sort((a, b) => (WEIGHT_RANK_IB[b.weight] || 2) - (WEIGHT_RANK_IB[a.weight] || 2));
            const wants = live(c.wants).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)).slice(0, 2).map(w => w.text);
            const fears = live(c.fears).sort((a, b) => (b.strength || 1) - (a.strength || 1)).slice(0, 2).map(f => f.text);
            const imp = c.impression || {};
            const now = c.chemNow ? c.chemNow.score : null;
            const attitude = imp.now || imp.why || imp.label || '';
            // у твоего героя — как он(а) относится к персонажу: «К нему» / «К ней»
            const bot = mains[0] && st.characters[mains[0]];
            const attCap = persona && bot ? `К ${gw(genderOf(bot.g, bot.name, bot.who), 'нему', 'ней', 'нему')}` : '';
            const chem = !persona && now !== null && CHEM_NOW_NAMES[now] ? CHEM_NOW_NAMES[now] : '';
            const night = (c.dreams || [])[(c.dreams || []).length - 1];
            const dreamHidden = s.spoilers && !persona && !spoilersOpen[`dream:${String(k).trim().toLowerCase()}`];
            cast.push({
                key: k, name: c.name, mood: c.mood || '', face, face2, persona,
                feels: byWeight.slice(0, 3).map(m => ({ e: m.emotion, w: m.weight, why: m.why || '' })),
                status: !persona ? relStatus(c.rel || seedRel(c), !!c.impression).label : '',
                rel: !persona && c.impression && !c.unmet ? (c.rel || seedRel(c)) : null,
                wants, fears,
                attitude, attCap, chem, chemTone: now > 0 ? 'pos' : (now < 0 ? 'neg' : 'mid'),
                night: night && night.text ? { text: night.text, date: night.date || '' } : null,
                dream: c.dream && c.dream.title ? (dreamHidden ? 'Спойлер — открой в дневнике' : c.dream.title) : '',
                traits: (c.traits || []).filter(t => t && t.name && t.kind !== 'gone').slice(0, 4).map(t => t.name),
                life: c.life ? lifeTextIb(c.life) : '',
            });
        }
    } catch (e) { console.warn('[Клубок] инфоблок: герои', e); }
    // что изменилось в дневнике после этого ответа (сравнение с записью до него)
    const changes = [];
    try {
        const st = peekState(id + 1);
        const was = peekState(id);
        if (st !== was && st.order) {
            const { mains, personaKey } = splitCast(st);
            const txt = arr => new Map((arr || []).filter(x => x && x.text).map(x => [x.text, x.status || 'active']));
            for (const k of [...mains, personaKey].filter(Boolean)) {
                const c = st.characters[k];
                const o = was.characters && was.characters[k];
                if (!c || !o) continue;
                const who = ibShortName(c.name);
                const nw = txt(c.wants), ow = txt(o.wants);
                for (const [t, stt] of nw) {
                    if (!ow.has(t) && stt === 'active') changes.push({ who, kind: 'want', sign: '+', text: t });
                    else if (ow.get(t) === 'active' && stt === 'done') changes.push({ who, kind: 'want', sign: '✓', text: t });
                }
                const nf = txt(c.fears), of = txt(o.fears);
                for (const [t, stt] of nf) {
                    if (!of.has(t) && stt === 'active') changes.push({ who, kind: 'fear', sign: '+', text: t });
                    else if (of.get(t) === 'active' && stt === 'gone') changes.push({ who, kind: 'fear', sign: '−', text: t });
                }
                const ni = c.impression || {}, oi = o.impression || {};
                if (!c.persona && ni.now && ni.now !== oi.now && ((ni.nowScore ?? ni.score) !== (oi.nowScore ?? oi.score))) changes.push({ who, kind: 'att', sign: '~', text: ni.now });
                const ot = new Set((o.traits || []).map(t => t && t.name));
                for (const t of c.traits || []) if (t && t.name && !ot.has(t.name) && t.kind !== 'gone') changes.push({ who, kind: 'trait', sign: '+', text: t.name });
                if ((c.lifeLog || []).length > (o.lifeLog || []).length) changes.push({ who, kind: 'life', sign: '~', text: (c.lifeLog[c.lifeLog.length - 1] || {}).why || 'взгляды на брак и детей' });
            }
        }
    } catch (e) { console.warn('[Клубок] инфоблок: изменения', e); }
    const show = { time: s.ibTime, date: s.ibDate, weather: s.ibWeather && s.weather !== false, events: s.ibEvents, moods: s.ibMoods };
    for (const f of ['Wants', 'Fears', 'Attitude', 'Night', 'Soon', 'Feels', 'Dream', 'Traits', 'Life', 'Rumor', 'Meme']) show[f.toLowerCase()] = !!s['ib' + f];
    if (s.modules && s.modules.dream === false) show.dream = false;
    if (s.modules && s.modules.traits === false) show.traits = false;
    if (s.modules && s.modules.life === false) show.life = false;
    if (s.rumors === false) show.rumor = false;
    if (s.memes === false) show.meme = false;
    // слух и мем, которые появились именно после этого ответа
    let rumor = null, meme = null;
    try {
        const meta = hasChat() ? chatMeta() : {};
        if (show.rumor) rumor = (meta.rumors || []).slice().reverse().find(r => r && r.mes === id) || null;
        if (show.meme) meme = (meta.memes || []).slice().reverse().find(m => m && m.mes === id) || null;
    } catch { /* без слухов и мемов */ }
    if (s.dreams === false) show.night = false;
    show.clockOn = s.clock !== false;
    show.changes = s.ibChanges !== false;
    show.rel = s.ibRel !== false && s.ibMoods !== false;
    return { clock, cast: cast.slice(0, 4), show, changes: changes.slice(0, 8), rumor, meme };
}

// Разобрать одного НПС по кнопке: карточка заводится, даже если лично в сцене его ещё не было
async function studyNpc(name) {
    if (busy) return notice('Дневник уже пишет — подожди немного.');
    const id = lastBotMessageId();
    if (id < 0) return notice('В чате ещё нет ответа персонажа.');
    if (settings().sound !== false) playSound('write', currentTheme);
    await analyze(id, { manual: true, kind: 'chat', catchUp: [name], study: [name] });
    if (live && !busy && !rosterBusy && !shopBusy) setLive(null);
    renderAll();
}

// Дата события: однодневное — «9 мая», многодневное — «7–13 марта» или «28 дек. – 3 янв.»
function evDateText(cal, e) {
    if (!e.len || e.len < 2) return `${e.d} ${monthName(cal, e.m, true)}`;
    let y = e.y ?? 2000, m = e.m, d = e.d + e.len - 1;
    while (d > monthDays(cal, y, m)) { d -= monthDays(cal, y, m); m += 1; if (m > monthCount(cal)) { m = 1; y += 1; } }
    return m === e.m ? `${e.d}–${d} ${monthName(cal, e.m, true)}` : `${e.d} ${monthName(cal, e.m, true)} – ${d} ${monthName(cal, m, true)}`;
}

// Тип личности и темперамент запоминаются по имени в пределах карточки бота: повторный разбор той же карточки даёт тот же тип
function rememberTypes(state) {
    try {
        const s = settings();
        const cache = s.typeCache && typeof s.typeCache === 'object' ? s.typeCache : {};
        const rk = rosterKey();
        let changed = false;
        for (const k of state.order || []) {
            const c = state.characters[k];
            if (!c || c.persona || !c.ptype) continue;
            const tkey = rk ? `${rk}|${c.name}` : c.name;
            const cur = cache[tkey];
            if (!cur || cur.ptype !== c.ptype || cur.temper !== c.temper) {
                cache[tkey] = { ptype: c.ptype, temper: c.temper || '', at: Date.now() };
                changed = true;
            }
        }
        const names = Object.keys(cache);
        if (names.length > 300) names.sort((a, b) => (cache[a].at || 0) - (cache[b].at || 0)).slice(0, names.length - 300).forEach(n => delete cache[n]);
        if (changed) { s.typeCache = cache; saveSettings(); }
    } catch (e) { console.warn('[Клубок] типы личности', e); }
}

function typeHintsFor(names) {
    const cache = settings().typeCache || {};
    const rk = rosterKey();
    const out = {};
    const st = currentState();
    const want = new Set([...(names || []), ...((st && st.order) || []).map(k => st.characters[k] && st.characters[k].name).filter(Boolean), ...((roster().npc || []).map(e => e.name))]);
    for (const n of want) {
        const v = rk ? cache[`${rk}|${n}`] : cache[n];
        if (v) out[n] = { ptype: v.ptype, temper: v.temper };
    }
    return Object.keys(out).length ? out : null;
}

// Открыть дневник на странице героя (из инфоблока)
function openDiaryAt(key) {
    const st = currentState();
    const k = st.order.find(x => x === key) || st.order.find(x => sameName(x, key));
    if (k) {
        const cast = splitCast(st);
        view = k === cast.personaKey ? 'me:' + k : (cast.mains.includes(k) ? 'main:' + k : 'npc:' + k);
    }
    openPanel();
}

let sharedUiSheet = null;
let sharedUiSheetPromise = null;
const pendingInfobarRoots = new Set();
function getSharedUiSheet() {
    if (sharedUiSheet) return sharedUiSheet;
    if (sharedUiSheetPromise || typeof CSSStyleSheet === 'undefined' || !('replace' in CSSStyleSheet.prototype)) return null;
    sharedUiSheetPromise = fetch(`${UI_CSS}?v=${VERSION}`).then(r => (r.ok ? r.text() : '')).then(css => {
        if (!css) return null;
        const sheet = new CSSStyleSheet();
        return sheet.replace(css).then(() => {
            sharedUiSheet = sheet;
            for (const root of pendingInfobarRoots) {
                try {
                    if (!root.host || !root.host.isConnected) continue;
                    if ('adoptedStyleSheets' in root) {
                        root.adoptedStyleSheets = [sheet];
                        root.querySelector('link[rel="stylesheet"]')?.remove();
                    }
                } catch { /* оставляем link */ }
            }
            pendingInfobarRoots.clear();
            return sheet;
        });
    }).catch(() => { sharedUiSheetPromise = null; return null; });
    return null;
}

const ibSigs = new WeakMap();
function renderInfobar() {
    const s = settings();
    const chatEl = document.getElementById('chat');
    if (!chatEl) return;
    document.getElementById('kb_infobar')?.remove(); // старая плашка над чатом
    const on = s.enabled && s.infobar !== false && hasChat();
    if (!on) { chatEl.querySelectorAll('.kb-ib-host').forEach(el => el.remove()); return; }
    const chat = ctx().chat || [];
    const lastBot = lastBotMessageId();
    // общая часть подписи: если у сообщения не поменялись ни записи дневника до него, ни часы, ни настройки —
    // его инфоблок не пересчитываем (на длинном чате это сотни лишних проходов при каждой подгрузке)
    const ibSet = Object.keys(s).filter(k => /^ib|^clock$|^infobar|^animations$|^weather$|^dreams$|^rumors$|^memes$|^spoilers$/.test(k)).map(k => `${k}=${s[k]}`).join(',');
    const modSig = JSON.stringify(s.modules || {});
    const meta = chatMeta();
    const spSig = s.spoilers ? JSON.stringify(meta.spoilersOpen || {}) : '';
    const common = `${currentTheme}|${currentDark ? 1 : 0}|${ibSet}|${modSig}|${spSig}|${mainNames().join(',')}|${ctx().name1 || ''}`;
    const cal = calendarOf();
    const lastOnly = s.infobarWhere === 'last';
    let targets;
    if (lastOnly) {
        for (const oldHost of chatEl.querySelectorAll('.kb-ib-host')) {
            const mEl = oldHost.closest('.mes');
            const mid = mEl ? Number(mEl.getAttribute('mesid')) : -1;
            if (mid !== lastBot || !chat[mid] || chat[mid].is_user || isIgnoredChatMessage(chat[mid])) {
                if (oldHost.shadowRoot) pendingInfobarRoots.delete(oldHost.shadowRoot);
                oldHost.remove();
            }
        }
        const lastEl = lastBot >= 0 ? chatEl.querySelector(`.mes[mesid="${lastBot}"]`) : null;
        targets = lastEl ? [lastEl] : [];
    } else {
        targets = [...chatEl.querySelectorAll('.mes[mesid]')];
    }
    if (!targets.length) return;
    let batchHolders = null;
    let batchClocks = null;
    let batchWx = null;
    if (targets.length > 1) {
        batchHolders = new Array(chat.length + 1);
        let curH = { index: -1, state: ensureSafeState(meta.base) || null };
        batchHolders[0] = curH;
        const clockOn = s.clock !== false;
        batchClocks = clockOn ? new Array(chat.length + 1) : null;
        batchWx = clockOn ? new Array(chat.length) : null;
        let curC = meta.clockBase ? { index: -1, t: meta.clockBase, rec: null } : null;
        if (batchClocks) batchClocks[0] = curC;
        let curWx = null;
        let curWxIdx = -1;
        const baseWx = meta.weather || null;
        for (let i = 0; i < chat.length; i++) {
            const m = chat[i];
            const rec = recordOf(m);
            if (rec) curH = { index: i, state: rec.state };
            batchHolders[i + 1] = curH;
            if (clockOn) {
                const crec = clockRecOf(m);
                if (crec) curC = { index: i, t: crec.t, rec: crec };
                batchClocks[i + 1] = curC;
                const w = m && m.extra && m.extra[WX_KEY];
                if (w) { curWx = w; curWxIdx = i; }
                batchWx[i] = (curWx && i - curWxIdx < 60) ? curWx : baseWx;
            }
        }
    }
    const rumorByMes = new Map();
    for (const r of meta.rumors || []) {
        if (!r || r.mes === undefined) continue;
        const list = rumorByMes.get(r.mes) || [];
        list.push(r.at || r.text);
        rumorByMes.set(r.mes, list);
    }
    const memeByMes = new Map();
    for (const m of meta.memes || []) {
        if (!m || m.mes === undefined) continue;
        const list = memeByMes.get(m.mes) || [];
        list.push(m.at || m.format);
        memeByMes.set(m.mes, list);
    }
    for (const el of targets) {
        const id = Number(el.getAttribute('mesid'));
        const mes = chat[id];
        let host = el.querySelector(':scope .kb-ib-host');
        const want = mes && !mes.is_user && !isIgnoredChatMessage(mes) && (!lastOnly || id === lastBot);
        if (!want) {
            if (host) {
                if (host.shadowRoot) pendingInfobarRoots.delete(host.shadowRoot);
                host.remove();
            }
            continue;
        }
        const anchor = el.querySelector('.mes_text');
        if (!anchor) continue;
        if (!host) {
            host = document.createElement('div');
            host.className = 'kb-ib-host';
            const root = host.attachShadow({ mode: 'open' });
            const sheet = getSharedUiSheet();
            if (sheet && 'adoptedStyleSheets' in root) {
                root.adoptedStyleSheets = [sheet];
            } else {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = `${UI_CSS}?v=${VERSION}`;
                root.appendChild(link);
                if ('adoptedStyleSheets' in root) pendingInfobarRoots.add(root);
            }
            const wrap = document.createElement('div');
            wrap.className = 'kb-ib-wrap';
            root.appendChild(wrap);
            const toggle = e => {
                if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
                const tabEl = e.composedPath().find(n => n.dataset && n.dataset.kbIbTab);
                if (tabEl) {
                    e.preventDefault();
                    e.stopPropagation();
                    const mid = Number(host.closest('.mes')?.getAttribute('mesid'));
                    ibTab.set(mid, tabEl.dataset.kbIbTab);
                    renderInfobar();
                    return;
                }
                const go = e.composedPath().find(n => n.dataset && n.dataset.kbIbOpen);
                if (go) {
                    e.preventDefault();
                    e.stopPropagation();
                    openDiaryAt(go.dataset.kbIbOpen);
                    return;
                }
                if (!e.composedPath().some(n => n.classList && n.classList.contains('kb-ib-bar'))) return;
                e.preventDefault();
                e.stopPropagation();
                const mid = Number(host.closest('.mes')?.getAttribute('mesid'));
                if (ibOpen.has(mid)) ibOpen.delete(mid); else ibOpen.add(mid);
                renderInfobar();
            };
            wrap.addEventListener('click', toggle);
            wrap.addEventListener('keydown', toggle);
        }
        if (host.nextElementSibling !== anchor) anchor.before(host);
        const ck = s.clock !== false ? ((batchClocks && batchClocks[id + 1]) || findClock(id + 1)) : null;
        const hNext = (batchHolders && batchHolders[id + 1]) || findHolder(id + 1);
        const hCur = (batchHolders && batchHolders[id]) || findHolder(id);
        const wx = s.clock !== false ? (batchWx ? batchWx[id] : weatherAt(id)) : null;
        const rumorSig = (rumorByMes.get(id) || []).join(',');
        const memeSig = (memeByMes.get(id) || []).join(',');
        const sig = [common, ibOpen.has(id), ibTab.get(id) || '', hNext.state, hCur.state,
            ck && (ck.rec || JSON.stringify(ck.t)), cal, wx, rumorSig, memeSig];
        const old = ibSigs.get(host);
        if (old && old.length === sig.length && old.every((v, i) => v === sig[i])) continue;
        ibSigs.set(host, sig);
        const html = renderInfobarHtml(infobarModelFor(id), currentTheme, ibOpen.has(id), ibTab.get(id) || '');
        const wrap = host.shadowRoot.querySelector('.kb-ib-wrap');
        wrap.className = `kb-ib-wrap kb-ib-in ${themeCls()}${s.animations === false ? ' kb-noanim' : ''}`;
        host.hidden = !html;
        if (wrap.dataset.html !== html) {
            wrap.innerHTML = html;
            wrap.dataset.html = html;
        }
    }
}

// Телефон: кнопки разбора переезжают в шапку. Перерисовываем, когда экран переходит через границу (поворот, окно).
const PHONE_QUERY = typeof matchMedia === 'function' ? matchMedia('(max-width: 760px)') : null;
function isPhone() {
    return !!(PHONE_QUERY && PHONE_QUERY.matches);
}
if (PHONE_QUERY) {
    const onPhoneChange = () => { if (panelEl() && !panelEl().hidden) renderPanelNow(); };
    if (PHONE_QUERY.addEventListener) PHONE_QUERY.addEventListener('change', onPhoneChange);
    else if (PHONE_QUERY.addListener) PHONE_QUERY.addListener(onPhoneChange);
}

// На компьютере листается тело дневника, на телефоне — вся страница дневника целиком: запоминаем обе прокрутки.
// Живой листок тоже листается: если читатель был внизу списка (или только открыл), держим его на последних строках.
function readScroll(el) {
    const lv = el?.querySelector('.kb-live-scroll');
    return {
        body: el?.querySelector('.kb-body')?.scrollTop || 0,
        book: el?.querySelector('.kb-book')?.scrollTop || 0,
        live: lv ? lv.scrollTop : null,
        liveEnd: lv ? lv.scrollTop + lv.clientHeight >= lv.scrollHeight - 12 : true,
    };
}

function writeScroll(el, keep) {
    const body = el?.querySelector('.kb-body');
    const book = el?.querySelector('.kb-book');
    if (body) body.scrollTop = keep.body;
    if (book) book.scrollTop = keep.book;
    fitLiveCard(el);
    const lv = el?.querySelector('.kb-live-scroll');
    if (lv) lv.scrollTop = keep.liveEnd !== false || keep.live == null ? lv.scrollHeight : keep.live;
}

// Листок не выше видимой части дневника: всё, что не влезло, листается внутри него.
function fitLiveCard(el) {
    const card = el?.querySelector('.kb-live-card');
    const body = el?.querySelector('.kb-body');
    const book = el?.querySelector('.kb-book');
    if (!card || !body || !book) return;
    const top = card.getBoundingClientRect().top;
    const bottom = Math.min(body.getBoundingClientRect().bottom, book.getBoundingClientRect().bottom);
    const lim = Math.round(bottom - top - 14);
    if (lim > 160) card.style.maxHeight = lim + 'px';
}

function renderAll() {
    const fab = document.getElementById('kb_fab');
    if (fab) fab.classList.toggle('kb-noanim', settings().animations === false);
    renderPanelNow();
    try { renderDiagAll(); } catch (e) { console.warn('[Клубок] теги', e); }
    try { renderInfobar(); } catch (e) { console.warn('[Клубок] инфоблок', e); }
}

async function openPanel() {
    refreshTheme();
    markFab(false);
    panelEl().hidden = false;
    raiseLayer(true);
    flushLivePreview();
    renderPanelNow();
    fitPanel();
}

// Телефон: дневник ровно по экрану. Таверна и темы иногда ставят transform на <html> или страница
// шире экрана — тогда «fixed» считается не от экрана, и дневник уезжает вправо. Меряем и сдвигаем назад.
function fitPanel() {
    const el = panelEl();
    if (!el) return;
    el.style.left = ''; el.style.width = ''; el.style.right = '';
    if (!isPhone() || el.hidden) return;
    const vw = Math.round(Math.min(window.innerWidth || 9999, document.documentElement.clientWidth || 9999));
    el.style.width = vw + 'px';
    el.style.right = 'auto';
    el.style.left = '0px';
    // где он оказался на самом деле — и сдвигаем так, чтобы левый край совпал с краем экрана
    const dx = Math.round(el.getBoundingClientRect().left);
    if (Math.abs(dx) > 1) el.style.left = (-dx) + 'px';
}

// Выпадающие окна в шапке и часах (валюта, звук, лорбуки, месяц/часы/минуты) никогда не уезжают за края экрана или книги.
function fitOpenPopup(d) {
    if (!d || !d.matches || !d.matches('details.kb-wallet, details.kb-vol, details.kb-books, details.kb-pick')) return;
    const menu = d.querySelector(':scope > .kb-wallet-info, :scope > .kb-wallet-list, :scope > .kb-vol-menu, :scope > .kb-books-menu, :scope > .kb-pick-list');
    if (!menu) return;
    menu.style.transform = '';
    menu.style.maxWidth = '';
    if (!d.open) return;
    const vw = Math.min(window.innerWidth || 9999, document.documentElement.clientWidth || 9999);
    const book = panelEl()?.querySelector('.kb-book');
    const br = book ? book.getBoundingClientRect() : { left: 0, right: vw };
    const minL = Math.max(8, br.left + 6);
    const maxR = Math.min(vw - 8, br.right - 6);
    const maxW = Math.max(160, Math.floor(maxR - minL));
    if (menu.getBoundingClientRect().width > maxW) menu.style.maxWidth = maxW + 'px';
    const r = menu.getBoundingClientRect();
    let dx = 0;
    if (r.right > maxR) dx -= (r.right - maxR);
    if (r.left + dx < minL) dx += (minL - (r.left + dx));
    if (Math.abs(dx) > 0.5) menu.style.transform = `translateX(${Math.round(dx)}px)`;
}

window.addEventListener('resize', () => {
    fitPanel();
    const el = panelEl();
    if (el && !el.hidden) {
        for (const d of el.querySelectorAll('details[open]')) fitOpenPopup(d);
    }
});


function closePanel() {
    panelEl().hidden = true;
    raiseLayer(false);
}

// Открытый дневник — поверх плавающих кнопок и окошек других расширений (у некоторых слой 10000 и выше).
// Всплывающие окна таверны (подтверждения) живут в верхнем слое браузера и остаются над дневником.
// Своё окно в стиле темы дневника — вместо всплывашек таверны.
// buttons: [{ text, value, kind: 'main' | 'danger' | '' }]; input — подпись и значение поля; Esc и клик мимо — отмена (null).
// Подтверждение перед любым удалением в дневнике
async function confirmDelete(what, note = '') {
    const ok = await kbDialog({ title: 'Точно удалить?', html: `<p class="kb-modal-text">${what ? `«${esc(String(what).slice(0, 120))}» пропадёт из дневника.` : 'Запись пропадёт из дневника.'}${note ? ` ${esc(note)}` : ''}</p>`, buttons: [{ text: 'Удалить', value: true, kind: 'danger' }, { text: 'Отмена', value: null }] });
    return !!ok;
}

function kbDialog({ title = '', text = '', html = '', input = null, withExtra = false, buttons = [{ text: 'Хорошо', value: true, kind: 'main' }, { text: 'Отмена', value: null }], onReady = null } = {}) {
    return new Promise(resolve => {
        const root = ui();
        const wrap = document.createElement('div');
        wrap.className = `kb-modal ${themeCls()}${settings().animations === false ? ' kb-noanim' : ''}`;
        wrap.innerHTML = `
<div class="kb-modal-back"></div>
<div class="kb-modal-paper"><span class="kb-tape" aria-hidden="true"></span><div class="kb-modal-card kb-block" role="dialog" aria-modal="true" aria-label="${esc(title)}">
  ${title ? `<div class="kb-modal-title kb-label">${esc(title)}</div>` : ''}
  ${text ? `<p class="kb-modal-text">${esc(text)}</p>` : ''}${html}
  ${input ? `<label class="kb-modal-field${input.inline ? ' kb-modal-field-inline' : ''}"><span class="kb-muted">${esc(input.label || '')}</span><input type="text" class="kb-modal-input" value="${esc(input.value || '')}" placeholder="${esc(input.placeholder || '')}" autocomplete="off"></label>` : ''}
  <div class="kb-modal-btns">${buttons.map((b, i) => `<button type="button" class="kb-btn kb-modal-btn${b.kind ? ' kb-modal-' + b.kind : ''}" data-i="${i}">${esc(b.text)}</button>`).join('')}</div>
</div></div>`;
        const panelOpen = isOpen();
        raiseLayer(true);
        root.appendChild(wrap);
        // если на <html>/<body> в мобильной теме стоит transform — fixed считается не от экрана: выравниваем по реальному viewport
        const rWrap = wrap.getBoundingClientRect();
        const vw = Math.round(Math.min(window.innerWidth || 9999, document.documentElement.clientWidth || 9999));
        const vh = Math.round(window.innerHeight || document.documentElement.clientHeight || 0);
        if (vh && (rWrap.height < vh - 8 || Math.abs(rWrap.top) > 1 || Math.abs(rWrap.left) > 1)) {
            wrap.style.width = vw + 'px';
            wrap.style.height = vh + 'px';
            wrap.style.maxHeight = vh + 'px';
            const r2 = wrap.getBoundingClientRect();
            if (Math.abs(r2.left) > 1) wrap.style.left = (-Math.round(r2.left)) + 'px';
            if (Math.abs(r2.top) > 1) wrap.style.top = (-Math.round(r2.top)) + 'px';
        }
        const field = wrap.querySelector('input.kb-modal-input');
        const done = v => {
            document.removeEventListener('keydown', onKey, true);
            wrap.remove();
            if (!panelOpen && !isOpen()) raiseLayer(false);
            resolve(v);
        };
        const pick = i => {
            const b = buttons[i];
            if (!b) return done(null);
            const extra = {};
            for (const x of wrap.querySelectorAll('[data-kb-dlg]')) extra[x.dataset.kbDlg] = x.type === 'checkbox' ? (x.checked ? '1' : '') : x.value;
            done((input || withExtra) ? (b.value === null || b.value === undefined ? null : { value: b.value, input: field ? field.value : '', extra }) : b.value);
        };
        const onKey = ev => {
            if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); done(null); }
            const at = ev.composedPath()[0];
            // Enter отправляет окно, но не мешает переносить строки в многострочных полях
            if (ev.key === 'Enter' && field && wrap.contains(at) && at && at.tagName !== 'TEXTAREA') { ev.preventDefault(); pick(buttons.findIndex(b => b.kind === 'main')); }
        };
        document.addEventListener('keydown', onKey, true);
        wrap.addEventListener('click', ev => {
            const b = ev.target.closest('.kb-modal-btn');
            if (b) return pick(Number(b.dataset.i));
            if (ev.target.classList.contains('kb-modal-back')) done(null);
        });
        if (typeof onReady === 'function') try { onReady(wrap, field); } catch { /* без доп. полей */ }
        setTimeout(() => (field || wrap.querySelector('.kb-modal-main') || wrap.querySelector('.kb-modal-btn')).focus(), 30);
    });
}

// Мультибот, первый разбор: всплывашка «Кто здесь главные герои?» посреди разбора — после списка персонажей,
// до записи дневника. Отмеченные встанут каруселью на главной, остальные — в НПС (поменять можно потом).
async function pickMainsDialog(r) {
    const nm = x => (x && typeof x === 'object' ? x.name : x) || '';
    const st = currentState();
    const uName = ctx().name1 || '';
    const stNames = (st.order || [])
        .filter(k => st.characters[k] && !st.characters[k].persona && !st.characters[k].dead && !(uName && samePerson(k, uName)))
        .map(k => (st.characters[k] && st.characters[k].name) || k);
    const names = [];
    for (const n of [...(r.main || []).map(nm), ...stNames, ...(r.npc || []).map(nm)]) {
        if (n && !(uName && samePerson(n, uName)) && !names.some(x => namesMatch(x, n))) names.push(n);
    }
    if (!names.length) {
        notice('Пока нет персонажей для выбора — нажми «Лорбук» или «Всё сразу».');
        return false;
    }
    const pre = (Array.isArray(r.pickedMain) && r.pickedMain.length ? r.pickedMain : (r.main || []).map(nm)).filter(Boolean);
    const sel = new Set(pre);
    const html = `<p class="kb-modal-text">Это мультибот. Отметь героев, которых ведёт карточка: они будут на главной странице, остальные уйдут в НПС. Любого можно сделать главным героем и наоборот.</p>
<div class="kb-mainpick" role="group" aria-label="Главные герои">${names.map(n => `<button type="button" class="kb-mainpick-chip${sel.has(n) ? ' on' : ''}" data-n="${esc(n)}" aria-pressed="${sel.has(n)}">${esc(n)}</button>`).join('')}</div>`;
    const res = await kbDialog({
        title: 'Кто здесь главные герои?', html,
        buttons: [{ text: 'Готово', value: 'ok', kind: 'main' }, { text: 'Отмена', value: null }],
        onReady: w => w.querySelector('.kb-mainpick').addEventListener('click', e => {
            const b = e.target.closest('[data-n]');
            if (!b) return;
            const on = !b.classList.contains('on');
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', String(on));
            if (on) sel.add(b.dataset.n); else sel.delete(b.dataset.n);
        }),
    });
    if (res === null) return false;
    r.pickedMain = sel.size ? names.filter(n => sel.has(n)) : (pre.length ? pre : names.slice(0, 1));
    r.picked = true;
    historyCache.key = '';
    saveChatRoster(r);
    await upgradePromotedMains(r.pickedMain);
    const sp = splitCast(currentState());
    if (sp.mains.length && (!view || (view.startsWith('main:') && !sp.mains.includes(view.slice(5))) || (view.startsWith('npc:') && sp.mains.includes(view.slice(4))))) {
        view = 'main:' + sp.mains[0];
    }
    updateInjection();
    renderAll();
    notice(`Главные герои: ${r.pickedMain.join(', ')}. Остальные — в НПС.`);
    return true;
}

function raiseLayer(on) {
    const host = document.getElementById('kb_host');
    if (host) {
        host.style.setProperty('z-index', on ? '2147483150' : '3050', 'important');
        host.dataset.kbOpen = on ? '1' : '0';
    }
}

function togglePanel() {
    if (isOpen()) closePanel();
    else openPanel();
}

// В настройках на кнопке списка лорбуков — «Отмечено: N из M»; обновляем на месте.
function updateBooksCount(el) {
    const wrap = el.closest('.kb-books-wide');
    const text = wrap && wrap.querySelector('.kb-books-field-text');
    if (!text) return;
    const all = wrap.querySelectorAll('.kb-book-opt').length;
    const on = wrap.querySelectorAll('.kb-book-opt.on').length;
    text.textContent = `Отмечено: ${on} из ${all}`;
}

// Карандаш по бумаге — на всех кнопках, которые заново что-то пишут: разбор, мечта, НПС, лавка.
function writeSound() {
    if (settings().sound !== false) playSound('write', currentTheme);
}

async function onPanelClick(e) {
    // всплывающие меню (кошелёк, звук, лорбуки) закрываются, если нажать мимо них
    for (const d of panelEl().querySelectorAll('details.kb-wallet[open], details.kb-vol[open], details.kb-books[open], details.kb-clock[open], details.kb-pick[open]')) {
        if (d.contains(e.target)) continue;
        d.open = false;
        if (d.classList.contains('kb-clock')) { clockOpen = false; clockDraft = null; clockMonth = null; }
    }
    // свернуть / развернуть блок: стрелка или заголовок; свёрнутый — кликом в любом его месте
    // сворачивается только кнопкой «−/+» (заголовок занят ручкой перетаскивания)
    const fold = e.target.closest('button[data-kb-fold]');
    if (fold) {
        const s0 = settings();
        const k = fold.dataset.kbFold;
        s0.collapsed = Object.assign({}, s0.collapsed, { [k]: !(s0.collapsed && s0.collapsed[k]) });
        if (!s0.collapsed[k]) delete s0.collapsed[k];
        saveSettings();
        return renderAll();
    }
    const attrSum = e.target.closest('summary.kb-attr-add');
    if (attrSum) attrOpen = !attrSum.parentElement.open;
    // листок часов и раздел «Календарь» помнят, раскрыты ли они, между перерисовками
    const clockSum = e.target.closest('summary.kb-clock-bar');
    if (clockSum) clockOpen = !clockSum.parentElement.open;
    const calSum = e.target.closest('.kb-clock-cal > summary');
    if (calSum) clockCalOpen = !calSum.parentElement.open;
    // день рождения, тип личности, темперамент и стикер «Спойлер» — своя кнопка внутри карточки, карточку при этом не открываем
    const bornTag = e.target.closest('[data-kb-born], [data-kb-ptype], [data-kb-temper], [data-kb-npcx], [data-kb-cheat], [data-kb-peel], [data-kb-repeel]');
    const t = bornTag && bornTag.tagName !== 'BUTTON' ? bornTag : e.target.closest('button');
    if (bornTag) { e.preventDefault(); e.stopPropagation(); }
    if (!t) return;
    const s = settings();
    if (t.dataset.kbPeel) {
        const id = t.dataset.kbPeel;
        const meta = chatMeta();
        meta.spoilersOpen = Object.assign({}, meta.spoilersOpen, { [id]: true });
        ctx().saveMetadataDebounced?.();
        const box = t.closest('.kb-spoiler');
        if (box && s.animations !== false) {
            box.classList.add('kb-peeling');
            setTimeout(() => { renderPanelNow(); renderInfobar(); }, 260);
            return;
        }
        renderPanelNow();
        renderInfobar();
        return;
    }
    if (t.dataset.kbRepeel) {
        const id = t.dataset.kbRepeel;
        const meta = chatMeta();
        if (meta.spoilersOpen) {
            const next = Object.assign({}, meta.spoilersOpen);
            delete next[id];
            meta.spoilersOpen = next;
            ctx().saveMetadataDebounced?.();
        }
        renderPanelNow();
        renderInfobar();
        return;
    }
    if (t.classList.contains('kb-close')) return closePanel();
    if (t.classList.contains('kb-gear')) {
        view = view === 'settings' ? lastView || '' : (lastView = view, 'settings');
        return renderPanelNow();
    }
    if (t.dataset.kbAction) return onSettingsAction(t.dataset.kbAction, t);
    if (t.dataset.kbLang) return setLanguage(t.dataset.kbLang);
    if (t.classList.contains('kb-anim')) {
        s.animations = s.animations === false;
        saveSettings();
        syncSettingsForm();
        return renderAll();
    }
    if (t.classList.contains('kb-popups')) {
        s.popups = s.popups === false;
        s.toasts = s.popups;
        saveSettings();
        syncSettingsForm();
        t.classList.toggle('off', !s.popups);
        t.setAttribute('aria-pressed', String(s.popups));
        t.innerHTML = `${iconHtml(s.popups ? 'bell' : 'bell_off')}<span>${s.popups ? 'Всплывашки включены' : 'Всплывашки выключены'}</span>`;
        if (s.popups) showEvent({ type: 'note', who: 'Дневник', text: 'Всплывающие уведомления снова включены.' });
        return;
    }
    if (t.classList.contains('kb-sound')) {
        s.sound = s.sound === false;
        saveSettings();
        if (s.sound) playSound('trait_up', currentTheme);
        syncSettingsForm();
        // меню громкости не закрываем: обновляем его на месте
        const vol = t.closest('.kb-vol');
        if (vol && view !== 'settings') {
            vol.classList.toggle('off', !s.sound);
            t.classList.toggle('off', !s.sound);
            t.setAttribute('aria-pressed', String(s.sound));
            t.innerHTML = `${iconHtml(s.sound ? 'sound' : 'mute')}<span>${s.sound ? 'Звук включён' : 'Звук выключен'}</span>`;
            const sum = vol.querySelector('summary');
            if (sum) sum.innerHTML = iconHtml(s.sound ? 'sound' : 'mute');
            const range = vol.querySelector('[data-kb-volume]');
            if (range) range.disabled = !s.sound;
            return;
        }
        return renderAll();
    }
    if (t.dataset.kbOrderReset !== undefined) {
        settings().blockOrder = null;
        saveSettings();
        notice('Блоки вернулись на свои места');
        return renderAll();
    }
    if (t.dataset.kbStop !== undefined) return stopAnalysis(t.dataset.kbStop === 'dream' ? 'Остановлено: мечта осталась прежней' : t.dataset.kbStop === 'wishes' ? 'Остановлено: желания и страхи остались прежними' : '');
    if (t.dataset.kbAttr) return onAttrAction(t.dataset.kbAttr, t);
    if (t.dataset.kbEdit) return onEditField(t.dataset.kbEdit);
    if (t.dataset.kbRelexpand !== undefined) {
        const web = t.closest('.kb-web');
        if (web) for (const d of web.querySelectorAll('details.kb-rel-card, details.kb-rel-sec')) d.open = t.dataset.kbRelexpand === 'open';
        return;
    }
    if (t.dataset.kbRelstep) return onRelationStep(t.dataset.kbRelstep);
    if (t.dataset.kbReldel) return onRelationDelete(t.dataset.kbReldel);
    if (t.dataset.kbRelunlock) return onRelationUnlock(t.dataset.kbRelunlock);
    if (t.dataset.kbReladd !== undefined) return onRelationAdd(t);
    if (t.dataset.kbLifePin) return onLifeEdit(null, null);
    if (t.dataset.kbLifeUnlock) return onLifeEdit('unlock:' + t.dataset.kbLifeUnlock, null);
    if (t.dataset.kbVkmusic) {
        settings().vkMusic = false;
        saveSettings();
        notice('Песня скрыта. Вернуть — в настройках, раздел «Оформление»');
        return renderAll();
    }
    if (t.dataset.kbNpcStudy) return studyNpc(t.dataset.kbNpcStudy);
    if (t.dataset.kbLiveHide !== undefined) {
        if (live) live.hidden = true;
        return renderPanelNow();
    }
    if (t.dataset.kbLiveShow !== undefined) {
        if (live) { live.hidden = false; flushLivePreview(); }
        return renderPanelNow();
    }
    if (t.dataset.kbSkipBook) {
        if (!hasChat()) return notice('Сначала открой чат с персонажем.');
        const on = toggleOffBook(t.dataset.kbSkipBook);
        t.classList.toggle('on', on);
        t.setAttribute('aria-pressed', String(on));
        updateBooksCount(t);
        return;
    }
    if (t.dataset.kbPickBook) {
        if (!hasChat()) return notice('Сначала открой чат с персонажем.');
        // галочка ставится на месте, меню не закрывается
        const on = togglePickedBook(t.dataset.kbPickBook);
        t.classList.toggle('on', on);
        t.setAttribute('aria-pressed', String(on));
        const menu = t.closest('.kb-books-menu');
        const n = menu ? menu.querySelectorAll('.kb-book-opt.on:not(.linked)').length : 0;
        const cnt = menu && menu.querySelector('.kb-books-count');
        if (cnt) cnt.textContent = n ? `ещё отмечено: ${n}` : '';
        updateBooksCount(t);
        return;
    }
    if (t.dataset.kbPickMain) {
        if (!hasChat() || ctx().groupId) return;
        if (storyMode() === 'gm') return notice('В режиме мира главного героя нет: карточка — рассказчик. Отмечай важных героев в дневнике.', 'Клубок');
        if (busy || rosterBusy) return notice('Дождись окончания текущего разбора');
        const r = rawRoster(true);
        const prevMulti = !!r.multi;
        const prevModeSet = r.modeSet;
        const prevPicked = r.picked;
        const prevPickedMain = Array.isArray(r.pickedMain) ? r.pickedMain.slice() : undefined;
        r.multi = true;
        r.modeSet = true;
        r.picked = false;
        saveChatRoster(r);
        historyCache.key = '';
        const ok = await pickMainsDialog(r);
        if (!ok) {
            r.multi = prevMulti;
            if (prevModeSet === undefined) delete r.modeSet; else r.modeSet = prevModeSet;
            if (prevPicked === undefined) delete r.picked; else r.picked = prevPicked;
            if (prevPickedMain === undefined) delete r.pickedMain; else r.pickedMain = prevPickedMain;
            saveChatRoster(r);
            historyCache.key = '';
            renderAll();
        }
        return;
    }
    if (t.dataset.kbMultiToggle) {
        if (!hasChat() || ctx().groupId) return;
        if (busy || rosterBusy) return notice('Дождись окончания текущего разбора');
        const r = rawRoster(true);
        if (!r.multi) {
            const choice = await kbDialog({
                title: 'Превратить эту карточку в мультибота?',
                text: 'В мультиботе можно выбрать сразу несколько главных героев — их карточки встанут наверху, остальные останутся в НПС. Уже записанная информация о персонажах сохранится — допишутся только недостающие блоки у новых главных героев (потом любого всегда можно перенести из НПС в главные и обратно).',
                buttons: [
                    { text: 'Превратить в мультибота', value: 'reanalyze', kind: 'main' },
                    { text: 'Отмена', value: null },
                ],
            });
            if (!choice) return;
            const prevRoster = clone(r);
            r.multi = true;
            r.modeSet = true;
            r.picked = false;
            r.v = 0;
            delete r.pickedMain;
            saveChatRoster(r);
            const meta = chatMeta();
            if (meta.fp) delete meta.fp.lore;
            ctx().saveMetadataDebounced?.();
            historyCache.key = '';
            renderAll();
            const my = runId;
            await studyLore({ mode: 'lore', fillGaps: true, rollbackRoster: prevRoster, keepLive: true });
            if (my === runId && rawRoster().multi) await autoRewards();
            if (live && !busy && !rosterBusy && !shopBusy) setLive(null);
            renderAll();
            return;
        }
        const choice = await kbDialog({
            title: 'Вернуть в обычную карточку?',
            text: 'В обычной карточке главный герой один — персонаж карточки, остальные перейдут в НПС. Уже записанная информация сохранится — допишутся только недостающие блоки, если чего-то не хватало.',
            buttons: [
                { text: 'Вернуть в обычную', value: 'single_reanalyze', kind: 'main' },
                { text: 'Отмена', value: null },
            ],
        });
        if (!choice) return;
        r.multi = false;
        r.modeSet = true;
        delete r.pickedMain;
        delete r.picked;
        r.v = 0;
        r.main = [];
        const meta = chatMeta();
        if (meta.fp) delete meta.fp.lore;
        ctx().saveMetadataDebounced?.();
        historyCache.key = '';
        saveChatRoster(r);
        const sp = splitCast(currentState());
        if (view.startsWith('main:') && !sp.mains.includes(view.slice(5))) view = sp.mains.length ? 'main:' + sp.mains[0] : 'npc';
        updateInjection();
        renderAll();
        const my = runId;
        await studyLore({ mode: 'lore', fillGaps: true, keepLive: true });
        if (my === runId) await autoRewards();
        if (live && !busy && !rosterBusy && !shopBusy) setLive(null);
        renderAll();
        return;
    }
    if (t.dataset.kbMulti !== undefined || t.dataset.kbStoryQuick !== undefined || t.dataset.kbMainpick !== undefined || t.dataset.kbMainsave !== undefined || t.dataset.kbPromote !== undefined || t.dataset.kbDemote !== undefined) {
        return onMultiAction(t.dataset);
    }
    if (t.dataset.kbAnalyze) {
        if (!hasChat()) return notice('Сначала открой чат с персонажем.');
        const menu = t.closest('details');
        if (menu) menu.open = false;
        const kind = t.dataset.kbAnalyze;
        // первая генерация для этой карточки — сначала спрашиваем: обычный бот или мультибот
        if (!(await askCardMode())) return;
        if (kind === 'chat') {
            const id0 = lastBotMessageId();
            if (id0 >= 0 && recordOf(ctx().chat[id0]) && (chatMeta().fp || {}).chat === chatFp(id0) && !missingPersona() && !(settings().showNpc !== false && historySeen().pending.length)) return nothingNew('сообщения чата');
        }
        // карандаш «пишет» один раз — только на нажатие кнопки, не на автообновления
        if (!busy && s.sound !== false) playSound('write', currentTheme);
        if (kind === 'chat') {
            const id = lastBotMessageId();
            if (id < 0) return notice('В чате ещё нет ответа персонажа.');
            const my = runId;
            const more = needsRewards();
            await analyze(id, { manual: true, kind: 'chat', keepLive: more });
            if (my === runId) await autoRewards();
            if (live && !busy && !rosterBusy && !shopBusy) setLive(null);
            renderAll();
            return;
        }
        const my = runId;
        await studyLore({ mode: kind, keepLive: true });
        if (my === runId) await autoRewards();
        if (live && !busy && !rosterBusy && !shopBusy) setLive(null);
        renderAll();
        return;
    }
    if (t.dataset.kbTheme) {
        s.theme = t.dataset.kbTheme;
        saveSettings();
        refreshTheme();
        syncSettingsForm();
        return renderAll();
    }
    if (t.dataset.kbWishes) {
        if (!wishBusy) writeSound();
        return regenWishes();
    }
    if (t.dataset.kbDreamPick !== undefined) {
        if (dreamBusy) return;
        return pickNewDream(viewKey(), Number(t.dataset.kbDreamPick));
    }
    if (t.dataset.kbDream) {
        if (t.dataset.kbDream === 'regen' && !dreamBusy) writeSound();
        return onDreamAction(t.dataset.kbDream);
    }
    if (t.dataset.kbShop) {
        if (!shopBusy) writeSound();
        return regenShop();
    }
    if (t.dataset.kbWantPin !== undefined) return toggleWantPin(Number(t.dataset.kbWantPin));
    if (t.dataset.kbShopPin) return toggleShopPin(t.dataset.kbShopPin);
    if (t.dataset.kbWantClaimAll !== undefined) return claimAllWantRewards();
    if (t.dataset.kbWantClaim !== undefined) return claimWantReward(Number(t.dataset.kbWantClaim));
    if (t.dataset.kbFearCross !== undefined) return crossFear(Number(t.dataset.kbFearCross));
    if (t.dataset.kbTrait) return onTraitAction(t.dataset.kbTrait);
    if (t.dataset.kbCheat) return enterCheat();
    if (t.dataset.kbBuy) return buy(t.dataset.kbBuy);
    if (t.dataset.kbGiftto) { giftTo = t.dataset.kbGiftto; return renderPanelNow(); }
    if (t.dataset.kbUnbuy) {
        const i = t.dataset.kbUnbuy.indexOf(':');
        const key = t.dataset.kbUnbuy.slice(0, i), id = t.dataset.kbUnbuy.slice(i + 1);
        const st = currentState();
        const ch = st.characters[key];
        const back = cancelReward(ch, id, st);
        if (back === null) return;
        await saveEditedState(st);
        updateInjection();
        notice(`«${(ch && ch.name) || ''}»: отменено, вернулось ${back} ${plural(back, 'монета', 'монеты', 'монет')}.`);
        return renderAll();
    }
    if (t.dataset.kbModSet) {
        // сны, слухи, мемы, погода — переключаются из «Что вести в дневнике»
        const k = t.dataset.kbModSet;
        s[k] = s[k] === false;
        saveSettings();
        syncSettingsForm();
        updateInjection();
        return renderAll();
    }
    if (t.dataset.kbTk) {
        const k = t.dataset.kbTk;
        s.toastKinds = Object.assign({}, s.toastKinds);
        if (s.toastKinds[k] === false) delete s.toastKinds[k]; else s.toastKinds[k] = false;
        saveSettings();
        syncSettingsForm();
        return renderAll();
    }
    if (t.dataset.kbMod) {
        const m = t.dataset.kbMod;
        s.modules[m] = s.modules[m] === false;
        saveSettings();
        syncSettingsForm();
        updateInjection();
        return renderAll();
    }
    if (t.dataset.kbView) {
        carDir = t.dataset.kbCardir || '';
        const next = t.dataset.kbView === 'back' ? (viewBefore || '') : t.dataset.kbView;
        if (next === 'showcase' && view !== 'showcase') { viewBefore = view; caseSel = ''; seenAchievements(); }
        view = next;
        writeScroll(panelEl(), { body: 0, book: 0 });
        return renderPanelNow();
    }
    if (t.dataset.kbStudy) {
        if (!(await askCardMode())) return;
        if (!rosterBusy && !busy) writeSound();
        return studyLore({ mode: 'lore' });
    }
    if (t.dataset.kbTok) {
        // токены: готовое значение из меню
        const i = t.dataset.kbTok.indexOf(':');
        setTokens(t.dataset.kbTok.slice(0, i), t.dataset.kbTok.slice(i + 1));
        return;
    }
    if (t.dataset.kbQuick) return onQuickSetting(t.dataset.kbQuick);
    if (t.dataset.kbQuickOpen) return openSettingsAt(t.dataset.kbQuickOpen);
    if (t.dataset.kbCaseview) {
        settings().caseView = t.dataset.kbCaseview === 'grid' ? 'grid' : 'list';
        saveSettings();
        return renderPanelNow();
    }
    if (t.dataset.kbArtAll) return drawAllArt(t.dataset.kbArtAll);
    if (t.dataset.kbMemeDel) {
        const at = Number(t.dataset.kbMemeDel);
        const meta = chatMeta();
        const m = (meta.memes || []).find(x => x.at === at);
        if (!m || !(await confirmDelete(memePlain(m) || 'мем'))) return;
        meta.memes = (meta.memes || []).filter(x => x !== m);
        ctx().saveMetadataDebounced?.();
        return renderAll();
    }
    if (t.dataset.kbMemeAgain) return rerollMeme(t.dataset.kbMemeAgain === 'new' ? 'new' : Number(t.dataset.kbMemeAgain));
    if (t.dataset.kbRumorDel) {
        const id = decodeURIComponent(t.dataset.kbRumorDel);
        const meta = chatMeta();
        const r = (meta.rumors || []).find(x => String(x.at || x.text) === id);
        if (!r || !(await confirmDelete(r.text))) return;
        meta.rumors = (meta.rumors || []).filter(x => x !== r);
        ctx().saveMetadataDebounced?.();
        updateInjection();
        return renderAll();
    }
    if (t.dataset.kbArt) {
        const at = t.dataset.kbArt.lastIndexOf(':');
        const k = t.dataset.kbArt.slice(0, at), i = t.dataset.kbArt.slice(at + 1);
        drawItemArt(k, i.startsWith('b') ? i : Number(i));
        return;
    }
    if (t.dataset.kbAchdel) {
        const meta = chatMeta();
        const a0 = (meta.achList || []).find(x => x.id === t.dataset.kbAchdel);
        if (!(await confirmDelete(a0 && a0.title, 'Достижение уйдёт с витрины.'))) return;
        meta.achList = (meta.achList || []).filter(x => x.id !== t.dataset.kbAchdel);
        ctx().saveMetadataDebounced?.();
        caseSel = '';
        return renderPanelNow();
    }
    if (t.dataset.kbCase) {
        caseSel = caseSel === t.dataset.kbCase ? '' : t.dataset.kbCase;
        return renderPanelNow();
    }
    if (t.dataset.kbClock === 'evmore') {
        e.preventDefault();
        clockEvOpen = !clockEvOpen;
        return renderPanelNow();
    }
    if (t.dataset.kbClock) {
        e.preventDefault();
        return onClockAction(t.dataset.kbClock);
    }
    if (t.dataset.kbPtype || t.dataset.kbTemper) {
        const isPtype = !!t.dataset.kbPtype;
        const kind = isPtype ? 'ptype' : 'temper';
        const key = isPtype ? t.dataset.kbPtype : t.dataset.kbTemper;
        const state = currentState();
        const ch = state.characters[key];
        if (!ch) return;
        const g = genderOf(ch.g, ch.name, ch.who);
        const byG = (pair, gg) => (Array.isArray(pair) ? pair[gg === 'f' ? 1 : 0] : pair || '');
        const capW = w => (w ? w.charAt(0).toUpperCase() + w.slice(1) : '');
        const autoObj = ch[`${kind}Auto`];
        const autoVal = autoObj && autoObj.value ? autoObj.value : (!ch[`${kind}Manual`] && ch[kind] ? ch[kind] : '');
        const curVal = ch[kind] || '';
        const autoLabel = autoObj && autoObj.value
            ? `— авто (вернуть: ${isPtype ? autoObj.value : capW(TEMPERS[autoObj.value] || autoObj.value)}) —`
            : (!ch[`${kind}Manual`] && curVal
                ? `— авто (сейчас: ${isPtype ? curVal : capW(TEMPERS[curVal] || curVal)}) —`
                : '— авто (определит после разбора) —');
        let selHtml = '';
        if (isPtype) {
            const groups = ['analyst', 'diplomat', 'sentinel', 'explorer'];
            const bare = curVal && curVal.length === 4 && PTYPES[curVal] ? `<option value="${esc(curVal)}" selected>${esc(curVal)} · ${esc(PTYPES[curVal])}</option>` : '';
            const grpOpts = groups.map(gr => {
                const codes = Object.keys(PTYPES).filter(cd => ptypeGroup(cd) === gr);
                return `<optgroup label="${esc(PTYPE_GROUPS[gr])}">${codes.map(cd =>
                    `<option value="${cd}-A"${curVal === `${cd}-A` ? ' selected' : ''}>${cd}-A · ${esc(PTYPES[cd])} (${byG(PTYPE_TAIL.A, g)[0]})</option>`
                    + `<option value="${cd}-T"${curVal === `${cd}-T` ? ' selected' : ''}>${cd}-T · ${esc(PTYPES[cd])} (${byG(PTYPE_TAIL.T, g)[0]})</option>`
                ).join('')}</optgroup>`;
            }).join('');
            selHtml = `<label class="kb-modal-field"><span class="kb-muted">Тип личности (16 типов)</span><select class="kb-modal-input kb-modal-select" data-kb-dlg="ptype"><option value=""${!curVal ? ' selected' : ''}>${esc(autoLabel)}</option>${bare}${grpOpts}</select></label><p class="kb-modal-preview kb-muted" data-kb-preview></p>`;
        } else {
            const tmOpts = Object.entries(TEMPERS).map(([k, v]) => `<option value="${k}"${curVal === k ? ' selected' : ''}>${esc(capW(v))}</option>`).join('');
            selHtml = `<label class="kb-modal-field"><span class="kb-muted">Темперамент</span><select class="kb-modal-input kb-modal-select" data-kb-dlg="temper"><option value=""${!curVal ? ' selected' : ''}>${esc(autoLabel)}</option>${tmOpts}</select></label><p class="kb-modal-preview kb-muted" data-kb-preview></p>`;
        }
        const previewFor = v => {
            if (!v) {
                if (autoVal) {
                    const avName = isPtype ? `${autoVal}${PTYPES[autoVal.slice(0, 4)] ? ' · ' + PTYPES[autoVal.slice(0, 4)] : ''}` : capW(TEMPERS[autoVal] || autoVal);
                    return `Авто: сразу вернётся прежнее значение (${avName}) вместе с личной заметкой.`;
                }
                if (!ch[`${kind}Manual`] && curVal) {
                    const curName = isPtype ? `${curVal}${PTYPES[curVal.slice(0, 4)] ? ' · ' + PTYPES[curVal.slice(0, 4)] : ''}` : capW(TEMPERS[curVal] || curVal);
                    return `Авто: сейчас выбрано (${curName}), при следующем разборе дневник сможет его уточнить.`;
                }
                return 'Авто: сейчас пусто, дневник определит значение сам после следующего разбора или ответа.';
            }
            if (isPtype) {
                const cd = v.slice(0, 4);
                const tl = v.length > 5 ? v.slice(5) : '';
                const baseTxt = byG(PTYPE_TEXT[cd], g);
                const tlPair = tl && PTYPE_TAIL[tl] ? byG(PTYPE_TAIL[tl], g) : null;
                return `${baseTxt}${tlPair ? ` ${capW(tlPair[0])}: ${tlPair[1]}.` : ''}`;
            }
            return byG(TEMPER_TEXT[v], g);
        };
        const got = await kbDialog({
            title: `${isPtype ? 'Тип личности' : 'Темперамент'}: ${ch.name}`,
            text: `Выбери ${isPtype ? 'тип личности' : 'темперамент'} из списка — описание подстроится под персонажа, а модель больше не будет его менять.`,
            html: selHtml,
            withExtra: true,
            buttons: [{ text: 'Сохранить', value: 'ok', kind: 'main' }, { text: 'Отмена', value: null }],
            onReady: wrap => {
                const sel = wrap.querySelector(`[data-kb-dlg="${kind}"]`);
                const prevEl = wrap.querySelector('[data-kb-preview]');
                if (!sel || !prevEl) return;
                const syncPrev = () => { prevEl.textContent = previewFor(sel.value); };
                syncPrev();
                sel.addEventListener('change', syncPrev);
                setTimeout(() => sel.focus(), 35);
            },
        });
        if (!got || got.value !== 'ok') return;
        const chosen = (got.extra && got.extra[kind]) || '';
        if (!ch[`${kind}Manual`] && (!chosen || chosen === curVal)) return;
        const res = applyPersonaChoice(ch, kind, chosen);
        if (!res.changed) return;
        if (!res.needNote && noteBusy === `${kind}:${key}`) {
            noteSeq++;
            noteBusy = '';
        }
        await saveEditedState(state);
        rememberTypes(state);
        renderAll();
        if (res.needNote) refreshPersonaNote(key, kind, res.value);
        return;
    }
    if (t.dataset.kbBorn) {
        const key = t.dataset.kbBorn;
        const state = currentState();
        const ch = state.characters[key];
        if (!ch) return;
        const c0 = ctx();
        const p2 = n => String(n).padStart(2, '0');
        const cur = ch.born ? (ch.born.d && ch.born.m ? `${p2(ch.born.d)}.${p2(ch.born.m)}${ch.born.y ? '.' + ch.born.y : ''}` : String(ch.born.y || '')) : '';
        const calNow = (() => { try { const n = clockNow(); return n && n.cal ? n.cal : null; } catch { return null; } })();
        const zOf = (d, m) => zodiacOn(calNow, d, m);
        const zNow = ch.zodiac || (ch.born && ch.born.d && ch.born.m ? zOf(ch.born.d, ch.born.m) : '');
        const zSel = `<label class="kb-modal-field"><span class="kb-muted">Знак зодиака — если точной даты нет, дата встанет примерно, по середине знака</span><select class="kb-modal-input kb-modal-select" data-kb-dlg="zodiac"><option value="">— по дате —</option>${Object.entries(ZODIAC).map(([k, z]) => `<option value="${k}"${k === zNow ? ' selected' : ''}>${z.glyph} ${esc(z.name)}</option>`).join('')}</select></label>`;
        const got = await kbDialog({ title: `День рождения: ${ch.name}`, text: 'Дата — 20.08.1969, просто 20.08 или только год рождения — 1969. Или возраст на сегодня по часам сцены — например 27, дальше он будет расти сам. Оставь пустым, чтобы убрать.', html: zSel, input: { label: 'Дата или возраст', value: cur, placeholder: '20.08.1969' }, buttons: [{ text: 'Сохранить', value: 'ok', kind: 'main' }, { text: 'Отмена', value: null }],
            onReady: (wrap, field) => {
                // выбрала знак — дата подстраивается: середина знака, год сохраняется
                const sel = wrap.querySelector('[data-kb-dlg="zodiac"]');
                if (!sel || !field) return;
                sel.addEventListener('change', () => {
                    const mid = zodiacMidOn(calNow, sel.value);
                    if (!mid) return;
                    const b = parseBorn(field.value.trim()) || {};
                    if (b.d && b.m && zOf(b.d, b.m) === sel.value) return;
                    const y = b.y || (/^\d{3,4}$/.test(field.value.trim()) ? field.value.trim() : '');
                    field.value = `${p2(mid.d)}.${p2(mid.m)}${y ? '.' + y : ''}`;
                    field.dataset.approx = '1';
                });
                field.addEventListener('input', () => { delete field.dataset.approx; });
            } });
        const val = got ? got.input : null;
        const pickedZ = got && got.extra ? got.extra.zodiac : '';
        if (val === null || val === undefined || val === false) return;
        const txt = String(val).trim();
        const ageOnly = txt.match(/^(\d{1,3})\s*(год|года|лет|г\.?)?$/i);
        if (ageOnly) {
            // возраст вручную: привязываем к дате сцены, дальше он растёт по часам; год рождения из лорбука больше не главный
            const now = clockNow();
            const age = Number(ageOnly[1]);
            if (now && now.cal && now.t) {
                ch.ageAt = Object.assign({ age }, now.cal.type === 'days' ? { d: now.t.d } : { y: now.t.y, m: now.t.m, d: now.t.d });
                delete ch.ageSaid;
            } else {
                // часов сцены ещё нет — запоминаем возраст как есть; к дате он привяжется, когда появятся часы
                delete ch.ageAt;
                ch.ageSaid = age;
            }
            if (ch.born && ch.born.y) { ch.born = Object.assign({}, ch.born); delete ch.born.y; }
            ch.bornManual = true;
            await saveEditedState(state);
            updateInjection();
            notice(`${ch.name}: ${age} ${plural(age, 'год', 'года', 'лет')}${now && now.cal && now.t ? ' — дальше по часам сцены' : ''}`);
            return renderAll();
        }
        if (!txt && pickedZ && zodiacMidOn(calNow, pickedZ)) {
            const mz = zodiacMidOn(calNow, pickedZ);
            ch.born = { d: mz.d, m: mz.m, approx: true };
            ch.zodiac = pickedZ;
        } else if (!txt) {
            delete ch.born;
            delete ch.ageAt;
        } else {
            let b = parseBorn(txt);
            if (!b) return notice('Не поняла дату. Пример: 20.08.1969, 20.08 или 1969');
            // знак выбран, а даты нет или она из другого знака — ставим примерную дату по знаку
            const midZ = pickedZ ? zodiacMidOn(calNow, pickedZ) : null;
            if (midZ && (!(b.d && b.m) || zOf(b.d, b.m) !== pickedZ)) {
                b = Object.assign({}, b, { d: midZ.d, m: midZ.m, approx: true });
            } else if (midZ && b.d === midZ.d && b.m === midZ.m) b.approx = true; // дата — подставленная по знаку
            ch.born = b;
            if (b.d && b.m) ch.zodiac = zOf(b.d, b.m) || ch.zodiac;
        }
        ch.bornManual = true;
        await saveEditedState(state);
        updateInjection();
        notice(ch.born ? `${ch.name}: ${bornText(ch.born, calNow)}` : `${ch.name}: дата рождения убрана`);
        return renderAll();
    }
    if (t.dataset.kbDead) {
        // игрок сам отмечает: персонажа нет в живых — или он всё-таки жив
        const i = t.dataset.kbDead.lastIndexOf(':');
        const key = t.dataset.kbDead.slice(0, i), dead = t.dataset.kbDead.slice(i + 1) === '1';
        const state = currentState();
        const ch = state.characters[key];
        if (!ch) return;
        ch.dead = dead;
        ch.deadManual = true;
        if (dead) for (const k of ['mood', 'moodSaid', 'faceSaid', 'face', 'moodlets', 'moodCalc', 'moodKey']) delete ch[k];
        await saveEditedState(state);
        updateInjection();
        notice(dead ? `${ch.name}: нет в живых` : `${ch.name}: снова среди живых — заполнится при следующем разборе`);
        return renderAll();
    }
    if (t.dataset.kbMet) {
        // игрок сам поправляет: знакомы лично или только понаслышке
        const i = t.dataset.kbMet.lastIndexOf(':');
        const key = t.dataset.kbMet.slice(0, i), met = t.dataset.kbMet.slice(i + 1) === '1';
        const state = currentState();
        const ch = state.characters[key];
        if (!ch) return;
        ch.met = met;
        ch.metManual = true;
        await saveEditedState(state);
        updateInjection();
        notice(met ? `${ch.name}: знакомы лично — заполнится при следующем разборе` : `${ch.name}: только понаслышке`);
        return renderAll();
    }
    if (t.dataset.kbDel) {
        const [kind, idx] = t.dataset.kbDel.split(':');
        const state = currentState();
        const key = view.includes(':') ? view.slice(view.indexOf(':') + 1) : null;
        const ch = key && state.characters[key];
        if (!ch || !Array.isArray(ch[kind])) return;
        const item = ch[kind][Number(idx)];
        const what = item && (typeof item === 'string' ? item : (item.emotion || item.text || item.name || item.fact || item.title || ''));
        if (!(await confirmDelete(what))) return;
        // убранный факт «что знает персона» модель больше не вернёт
        if (kind === 'heard' && ch.heard[Number(idx)]) ch.heardOff = [...(ch.heardOff || []), ch.heard[Number(idx)].fact].slice(-20);
        ch[kind].splice(Number(idx), 1);
        if (kind === 'moodlets') settleMood(ch);
        markEdited(ch, kind);
        await saveEditedState(state);
        updateInjection();
        return renderAll();
    }
    if (t.dataset.kbNpcx || t.dataset.kbForget) {
        // убрать персонажа: разобранного — из дневника, неразобранного — из списка НПС / ростера.
        // Одинаково из списка НПС и из настроек «Этот чат»; экран, где был игрок, не меняется.
        const key = t.dataset.kbNpcx || t.dataset.kbForget;
        const state = currentState();
        const ch = state.characters[key];
        if (!ch) {
            // Неразобранный НПС из ростера (карточки/лорбука)
            const rObj = rawRoster();
            const entry = rObj && (rObj.npc || []).find(e => sameName(e.name, key));
            const name = (entry && entry.name) || key;
            if (!entry) return;
            const res = await kbDialog({
                title: `Убрать ${name} из списка НПС?`,
                html: `<p class="kb-modal-text"><b>Скрыть в этом чате</b> — ${esc(name)} уйдёт в «Забыты навсегда» и больше не будет показываться здесь (можно вернуть внизу списка НПС).</p><p class="kb-modal-text"><b>Удалить из ростера</b> — убрать ${esc(name)} из изученного списка лорбука целиком (полезно, если модель выдумала лишнее имя или неправильную фамилию).</p>`,
                buttons: [{ text: 'Скрыть в этом чате', value: 1, kind: 'main' }, { text: 'Удалить из ростера', value: 2, kind: 'danger' }, { text: 'Отмена', value: null }],
            });
            if (res !== 1 && res !== 2) return;
            const meta = chatMeta();
            if (res === 1) meta.ignored = [...ignoredNames().filter(n => !sameName(n, name)), name];
            if (res === 2 && rObj && Array.isArray(rObj.npc)) {
                rObj.npc = rObj.npc.filter(e => !sameName(e.name, name));
                saveChatRoster(rObj);
            }
            historyCache.key = '';
            meta.fp = {};
            ctx().saveMetadataDebounced?.();
            syncSettingsForm();
            logInfo('npc', res === 2 ? `Неразобранный НПС удалён из ростера: ${name}` : `Неразобранный НПС скрыт в чате: ${name}`);
            notice(res === 2 ? `${name}: удалён из списка лорбука` : `${name}: скрыт в этом чате`);
            return renderAll();
        }
        const res = await kbDialog({ title: `Убрать ${ch.name} из дневника?`, html: `<p class="kb-modal-text"><b>Только сейчас</b> — запись пропадёт, но если ${esc(ch.name)} снова появится в сцене, она заведётся заново.</p><p class="kb-modal-text"><b>Навсегда</b> — в этом чате ${esc(ch.name)} больше не попадёт ни в записи, ни в списки. Вернуть можно внизу списка НПС или в настройках, раздел «Этот чат», — с чистого листа.</p>`, buttons: [{ text: 'Только сейчас', value: 1, kind: 'main' }, { text: 'Навсегда', value: 2, kind: 'danger' }, { text: 'Отмена', value: null }] });
        if (res !== 1 && res !== 2) return;
        delete state.characters[key];
        state.order = state.order.filter(k => k !== key);
        if (res === 2) {
            const meta = chatMeta();
            meta.ignored = [...ignoredNames().filter(n => !sameName(n, ch.name)), ch.name];
        }
        // после удаления следующий разбор не должен решить, что ничего нового нет
        chatMeta().fp = {};
        if (view === 'npc:' + key || view === key) view = view.startsWith('npc') ? 'npc' : '';
        await saveEditedState(state);
        ctx().saveMetadataDebounced?.();
        updateInjection();
        syncSettingsForm();
        notice(res === 2 ? `${ch.name}: забыт навсегда` : `${ch.name}: убран, вернётся, если снова придёт в сцену`);
        return renderAll();
    }
    if (t.dataset.kbUnignore) {
        const name = t.dataset.kbUnignore;
        chatMeta().ignored = ignoredNames().filter(n => !sameName(n, name));
        ctx().saveMetadataDebounced?.();
        syncSettingsForm();
        notice(`${name}: дневник снова будет его замечать`);
        return renderAll();
    }
}

// НПС, которых игрок попросил забыть навсегда: дневник их больше не ведёт и не показывает
function ignoredNames() {
    const list = chatMeta().ignored;
    return Array.isArray(list) ? list : [];
}
function isIgnored(name) {
    return ignoredNames().some(n => sameName(n, name) || namesMatch(n, name));
}

// Ключ персонажа, чья страница открыта.
function viewKey() {
    return view.includes(':') ? view.slice(view.indexOf(':') + 1) : null;
}

function analysisInfo(n = 6) {
    const c = ctx();
    const chat = c.chat || [];
    const msgs = [];
    for (let i = chat.length - 1; i >= 0 && msgs.length < n; i--) {
        const m = chat[i];
        if (m && !m.is_system && m.mes) msgs.unshift(`#${i} ${m.name}: ${cleanMessageText(m.mes, 1200)}`);
    }
    return { botName: c.name2, userName: c.name1, card: cardText(c), messages: msgs, loreMain: [], gm: storyMode() === 'gm', director: !playerActorEnabled() };
}

// Отпечатки: что было на входе прошлого разбора. Совпал — значит, нового ничего, модель не зовём.
function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36) + ':' + str.length;
}

function chatFp(id) {
    const chat = ctx().chat || [];
    const m = chat[id];
    if (!m) return '';
    let userText = '';
    for (let i = id - 1; i >= 0; i--) {
        if (chat[i] && chat[i].is_user) { userText = chat[i].mes || ''; break; }
    }
    return hashStr(`${id}|${m.swipe_id ?? 0}|${m.mes}|${userText}|${JSON.stringify(settings().modules)}`);
}

// У кого из главных ещё нет типа личности, темперамента или «подробнее» к чертам — такой разбор не считаем пустым.
function missingPersona() {
    if (!hasChat()) return false;
    const st = currentState();
    // главного героя нет в дневнике (его забыли или дневник очистили) — разбирать есть что
    if (mainNames().some(n => !st.order.some(k => namesMatch(k, n)))) return true;
    // дневника текущей персоны ещё нет (первый разбор её пропустил или персону сменили) — тоже есть что разбирать
    if (playerActorEnabled() && ctx().name1 && !personaKeyOf(st) && (ctx().chat || []).some(m => m && m.is_user)) return true;
    if (!settings().modules.traits) return false;
    return splitCast(st).mains.some(k => {
        const ch = st.characters[k];
        return ch && (!ch.ptype || !ch.temper || (ch.traits || []).some(t => t.kind !== 'gone' && !t.about));
    });
}

// Ответ обрезан: JSON не закрыт (кончились токены, часто у думающих моделей).
function nothingNew(what) {
    notice(`Ничего нового: ${what} не менялись с прошлого разбора. Мечту и награды можно придумать заново — кубиком у мечты и в магазине.`);
    // но если у главных пусто «что привлекает / отталкивает» — дозаполним
    fillAttractionGaps();
}

// Сведения из карточки и лорбуков запоминаются после разбора кнопками «Лорбук» / «Всё сразу».
// Мечта и награды придумываются заново по ним, а не перечитывают лорбуки каждый раз.
function resetChatBornOrientChecks() {
    if (!hasChat()) return;
    const meta = chatMeta();
    if (meta.base) resetBornOrientChecks(meta.base);
    const h = findHolder();
    if (h.state && h.state !== meta.base) resetBornOrientChecks(h.state);
    if (h.index >= 0) {
        const mes = (ctx().chat || [])[h.index];
        const sid = mes && typeof mes.swipe_id === 'number' ? mes.swipe_id : 0;
        const sw = mes && Array.isArray(mes.swipe_info) && mes.swipe_info[sid];
        const swSt = sw && sw.extra && sw.extra[META_KEY] && sw.extra[META_KEY].state;
        if (swSt && swSt !== h.state) resetBornOrientChecks(swSt);
    }
}

function rememberKnowledge(sources) {
    if (!hasChat() || !sources || !sources.length) return;
    const lore = sources.map(x => `[${x.title}]\n${cleanMessageText(x.text, 10000)}`).slice(0, 6);
    const prev = chatMeta().knowledge && chatMeta().knowledge.lore;
    const changed = !prev || JSON.stringify(prev) !== JSON.stringify(lore);
    chatMeta().knowledge = { at: Date.now(), lore };
    if (changed) { resetChatBornOrientChecks(); invalidateCardFillCache(); }
    ctx().saveMetadataDebounced?.();
}

function knowledgeLore(limit = 3) {
    const k = hasChat() ? chatMeta().knowledge : null;
    return k && Array.isArray(k.lore) ? k.lore.filter(t => !t.startsWith('[Карточка')).slice(0, limit) : null;
}

function knowledgeEntries(limit = 6) {
    return knowledgeLore(limit) || [];
}

// Лавке пора обновиться: её нет вовсе, или включено автообновление и прошло нужное число сообщений.
function shopStale(ch) {
    if (!ch) return true;
    if (!(ch.shop && ch.shop.length)) return true;
    if (!settings().shopAuto) return false;
    const every = Math.max(1, Number(settings().shopEvery) || 10);
    const now = (ctx().chat || []).length;
    return now - (Number(ch.shopMes) || 0) >= every;
}

function needsRewards() {
    if (settings().points === false || !hasChat()) return false;
    const st = currentState();
    return splitCast(st).mains.some(k => shopStale(st.characters[k]));
}

// Награды подбираются сами после разбора — тем главным, у кого лавки ещё нет или ей пора обновиться.
async function autoRewards() {
    if (settings().points === false || !hasChat()) return;
    const st = currentState();
    for (const key of splitCast(st).mains) {
        if (!shopStale(st.characters[key])) continue;
        await regenShop(key, { quiet: true });
    }
}

async function onDreamAction(action) {
    const key = viewKey();
    const state = currentState();
    const ch = key && state.characters[key];
    if (!ch) return;
    if (action === 'pin') {
        if (!ch.dream) return;
        ch.dream.pinned = !ch.dream.pinned;
        await saveEditedState(state);
        return renderAll();
    }
    if (action === 'choose' && !dreamBusy) return chooseNewDream(key);
    if (action === 'regen' && !dreamBusy) {
        if (ch.dream && ch.dream.pinned) return;
        const my = runId;
        const dreamChatId = ctx().getCurrentChatId?.();
        dreamBusy = key; // крутится только кнопка этого персонажа
        renderAll();
        try {
            const info = await dreamInfo(key, ch, state);
            const { system, user } = buildDreamPrompt(info, ch, settings().language);
            const raw = await callModel(system, user, withBudget('dream'));
            if (my !== runId || (dreamChatId && ctx().getCurrentChatId?.() !== dreamChatId)) return;
            const dream = parseDream(raw);
            const st = currentState();
            const c2 = st.characters[key];
            if (!c2) return;
            const prev = c2.dream;
            c2.dream = Object.assign(dream, { pinned: false, manual: true, history: prev ? ((prev.history || []).concat([{ title: prev.title, plus: prev.plus || '' }])).slice(-4) : [] });
            c2.dreamChangedAt = c2.cycle || 0;
            c2.log = [{ type: 'dream_change', text: `«${dream.title}» — придумана заново`, m: null }].concat(c2.log || []).slice(0, 40);
            await saveEditedState(st);
            updateInjection();
            if (settings().sound !== false) playSound('dream_change', currentTheme);
        } catch (err) {
            if (err && err.cancelled) return;
            console.error('[Клубок]', err);
            showError(classifyError(err, { raw: lastCall.raw, budget: lastCall.budget, cut: looksCut(lastCall.raw), thinking: settings().thinking }), { manual: true, what: 'Мечта не придумалась' });
        } finally {
            if (my === runId) {
                dreamBusy = false;
                renderAll();
            }
        }
    }
}

// Сведения для мечты: карточка или описание персоны, лорбук (или досье конкретного НПС/героя), последние сообщения
async function dreamInfo(key, ch, state) {
    const info = analysisInfo(8);
    const c0 = ctx();
    const isPersona = key === personaKeyOf(state);
    if (isPersona) {
        // мечта персоны игрока — по её описанию и её лорбуку, а не по карточке персонажа
        const pdesc = c0.powerUserSettings && c0.powerUserSettings.persona_description;
        const pbook = c0.powerUserSettings && c0.powerUserSettings.persona_description_lorebook;
        info.persona = true;
        info.card = cleanMessageText(pdesc || '', 4000);
        info.botName = ch.name || c0.name1;
        info.userName = c0.name2;
        const lore = pbook ? await collectLoreSources().catch(() => []) : [];
        info.loreMain = lore.filter(x => x.title === `Лорбук: ${pbook}`).map(x => `[${x.title}]\n${cleanMessageText(x.text, 4000)}`).slice(0, 1);
        return info;
    }
    const isCardOwner = !!(c0.name2 && (sameName(ch.name, c0.name2) || cardMatchesChar(ch.name, c0.name2)));
    let loreEntries = knowledgeEntries(6);
    if (!loreEntries.length) {
        const lore = await collectLoreSources().catch(() => []);
        loreEntries = lore.filter(x => x.srcKind === 'book' || x.srcKind === 'personaBook').map(x => `[${x.title}]\n${cleanMessageText(x.text, 4000)}`).slice(0, 6);
    }
    if (isCardOwner) {
        info.isCardOwner = true;
        info.loreMain = loreEntries.slice(0, 3);
        return info;
    }
    const ros = roster();
    const { entry, names, others } = charCardLookup(Object.assign({}, (state && state.characters) || {}, { [key]: ch }), key, ros, c0);
    const clk = settings().clock !== false ? clockNow() : null;
    const age = charAge(ch, { clock: clk, now: clk && clk.t ? clk.t : null });
    const cardSnippet = cleanMessageText(loreSectionsFor(cardDescription(c0) || cardText(c0), names, others), 2500);
    const loreSnippet = cleanMessageText(loreSectionsFor(loreEntries, names, others), 3000);
    info.isCardOwner = false;
    info.card = '';
    info.botName = ch.name || c0.name2;
    info.dossier = {
        who: (entry && entry.who) || ch.who || '',
        ...(age !== null ? { age } : {}),
        ...(entry && entry.rel ? { rel: entry.rel } : {}),
        ...(entry && entry.relUser ? { relUser: entry.relUser } : {}),
        ...(entry && Array.isArray(entry.traits) && entry.traits.length ? { loreTraits: entry.traits } : {}),
        ...(cardSnippet ? { cardSnippet } : {}),
        ...(loreSnippet ? { loreSnippet } : {}),
    };
    info.loreMain = [];
    return info;
}
// Мечта исполнена: модель предлагает 4 новые, игрок выбирает
async function chooseNewDream(key) {
    const state = currentState();
    const ch = state.characters[key];
    if (!ch || !ch.dream) return;
    const my = runId;
    const dreamChatId = ctx().getCurrentChatId?.();
    dreamBusy = key;
    renderAll();
    try {
        const info = await dreamInfo(key, ch, state);
        info.choices = 4;
        const { system, user } = buildDreamPrompt(info, ch, settings().language);
        const raw = await callModel(system, user, withBudget('dream'));
        if (my !== runId || (dreamChatId && ctx().getCurrentChatId?.() !== dreamChatId)) return;
        const opts = parseDreamOptions(raw);
        const st = currentState();
        const c2 = st.characters[key];
        if (!c2) return;
        c2.dreamOptions = opts;
        await saveEditedState(st);
    } catch (err) {
        if (err && err.cancelled) return;
        console.error('[Клубок]', err);
        showError(classifyError(err, { raw: lastCall.raw, budget: lastCall.budget, cut: looksCut(lastCall.raw), thinking: settings().thinking }), { manual: true, what: 'Новые мечты не придумались' });
    } finally {
        if (my === runId) { dreamBusy = false; renderAll(); }
    }
}
async function pickNewDream(key, i) {
    const st = currentState();
    const c2 = st.characters[key];
    const o = c2 && (c2.dreamOptions || [])[i];
    if (!o) return;
    const prev = c2.dream;
    c2.dream = { title: o.title, plus: o.plus || '', steps: o.steps.map(s => ({ text: s.text, done: false })), pinned: false, manual: true, history: prev ? ((prev.history || []).concat([{ title: prev.title, plus: prev.plus || '', done: true }])).slice(-4) : [] };
    delete c2.dreamOptions;
    c2.dreamChangedAt = c2.cycle || 0;
    c2.log = [{ type: 'dream_change', text: `Новая мечта: «${o.title}»`, m: null }].concat(c2.log || []).slice(0, 40);
    await saveEditedState(st);
    updateInjection();
    if (settings().sound !== false) playSound('dream_change', currentTheme);
    renderAll();
}

// Разбор не дал «что привлекает / отталкивает» главным героям и персоне — одна короткая просьба, чтобы заполнить.
// Один раз на героя (attrAsked), чтобы не дёргать модель снова, если она опять промолчит.
let attrFilling = false;
async function fillAttractionGaps() {
    const s = settings();
    if (attrFilling || busy || !hasChat() || s.modules.attraction === false) return;
    const st0 = currentState();
    const { mains, personaKey } = splitCast(st0);
    const clk = s.clock !== false ? clockNow() : null;
    const ageCtx = { clock: clk, now: clk && clk.t ? clk.t : null };
    const keys = mains.concat(playerActorEnabled() && personaKey ? [personaKey] : []).filter(k => {
        const c = st0.characters[k];
        return c && !c.attrSet && !c.attrAsked && !c.dead && !((c.likes || []).length || (c.dislikes || []).length) && !shouldSkipAttraction(c, ageCtx);
    });
    if (!keys.length) return;
    attrFilling = true;
    const my = runId;
    const attrChatId = ctx().getCurrentChatId?.();
    const anchor = holderAnchor();
    try {
        const info = analysisInfo(6);
        const c0 = ctx();
        info.personaText = cleanMessageText((c0.powerUserSettings && c0.powerUserSettings.persona_description) || '', 2000);
        const cached = knowledgeLore(3);
        if (cached) info.loreMain = cached;
        const { system, user } = buildAttractionPrompt(info, keys.map(k => st0.characters[k]), s.language);
        const raw = await callModel(system, user, withBudget('wishes'));
        if (my !== runId || (attrChatId && ctx().getCurrentChatId?.() !== attrChatId)) return;
        const got = parseAttraction(raw);
        const st = currentState();
        for (const k of keys) {
            const c = st.characters[k];
            if (!c) continue;
            c.attrAsked = true;
            const g = got.find(x => sameName(x.name, c.name) || namesMatch(x.name, c.name));
            if (g && !((c.likes || []).length || (c.dislikes || []).length)) { c.likes = g.likes || []; c.dislikes = g.dislikes || []; }
        }
        if (await saveEditedState(st, anchor)) {
            updateInjection();
            renderAll();
        }
    } catch (err) {
        console.warn('[Клубок] что привлекает', err);
    } finally { attrFilling = false; }
}

// После выбора MBTI или темперамента вручную: короткий фоновый запрос, чтобы подогнать личную заметку под персонажа.
async function refreshPersonaNote(key, kind, chosenVal) {
    if (!hasChat() || busy || rosterBusy) return;
    const my = runId;
    const myNote = ++noteSeq;
    const noteChatId = ctx().getCurrentChatId?.();
    const s = settings();
    const anchor = holderAnchor();
    const st0 = currentState();
    const ch0 = st0.characters[key];
    if (!ch0 || !ch0[`${kind}Manual`] || ch0[kind] !== chosenVal) return;
    noteBusy = `${kind}:${key}`;
    renderAll();
    try {
        const c0 = ctx();
        const info = analysisInfo(6);
        info.persona = cleanMessageText((c0.powerUserSettings && c0.powerUserSettings.persona_description) || '', 2000);
        const { system, user } = buildPersonaNotePrompt(ch0, kind, info, s.language);
        const raw = await callModel(system, user, withBudget('wishes'));
        if (my !== runId || myNote !== noteSeq || (noteChatId && ctx().getCurrentChatId?.() !== noteChatId)) return;
        const note = parsePersonaNote(raw);
        if (!note) return;
        const st = currentState();
        const ch = st.characters[key];
        if (!ch || !ch[`${kind}Manual`] || ch[kind] !== chosenVal) return;
        ch[`${kind}Note`] = note;
        await saveEditedState(st, anchor);
    } catch (err) {
        console.warn('[Клубок] заметка к типу личности', err);
    } finally {
        if (my === runId && myNote === noteSeq) { noteBusy = ''; renderAll(); }
    }
}

// Желания и страхи заново — как кнопка у мечты. Закреплённые желания остаются.
async function regenWishes() {
    const key = viewKey();
    const state = currentState();
    const ch = key && state.characters[key];
    if (!ch || wishBusy) return;
    const my = runId;
    const wishChatId = ctx().getCurrentChatId?.();
    const anchor = holderAnchor();
    wishBusy = key;
    renderAll();
    try {
        const info = analysisInfo(6);
        const c0 = ctx();
        if (key === personaKeyOf(state)) {
            const pdesc = c0.powerUserSettings && c0.powerUserSettings.persona_description;
            info.persona = true;
            info.card = cleanMessageText(pdesc || '', 4000);
            info.botName = ch.name || c0.name1;
            info.userName = c0.name2;
        } else {
            const cached = knowledgeLore(3);
            if (cached) info.loreMain = cached;
        }
        const { system, user } = buildWishesPrompt(info, ch, settings().language);
        const raw = await callModel(system, user, withBudget('wishes'));
        if (my !== runId || (wishChatId && ctx().getCurrentChatId?.() !== wishChatId)) return;
        const fresh = parseWishes(raw);
        const st = currentState();
        const c2 = st.characters[key];
        if (!c2) return;
        const keep = (c2.wants || []).filter(w => (w.pinned && w.status === 'active') || (w.status === 'done' && w.unclaimed));
        const same = (a, b) => String(a).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') === String(b).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
        c2.wants = keep.concat(fresh.wants.filter(w => !keep.some(k => same(k.text, w.text)))).slice(0, 3);
        if (fresh.fears.length) c2.fears = fresh.fears.slice(0, 3);
        c2.log = [{ type: 'note', text: 'желания и страхи придуманы заново', m: null }].concat(c2.log || []).slice(0, 40);
        if (await saveEditedState(st, anchor)) updateInjection();
    } catch (err) {
        if (err && err.cancelled) return;
        console.error('[Клубок]', err);
        showError(classifyError(err, { raw: lastCall.raw, budget: lastCall.budget, cut: looksCut(lastCall.raw), thinking: settings().thinking }), { manual: true, what: 'Желания и страхи не придумались' });
    } finally {
        if (my === runId) { wishBusy = ''; renderAll(); }
    }
}

async function regenShop(forKey = null, { quiet = false } = {}) {
    const key = forKey || viewKey();
    if (!key || shopBusy) return;
    const ch = currentState().characters[key];
    if (!ch) return;
    const my = runId;
    const shopChatId = ctx().getCurrentChatId?.();
    const anchor = holderAnchor();
    shopBusy = true;
    if (quiet) {
        status = `Подбираю награды: ${ch.name}…`;
        // листок разбора остаётся и показывает, что идёт ещё подбор наград
        if (live) Object.assign(live, { kind: 'rewards', stage: 'think', chars: [], len: 0, est: null });
    }
    renderAll();
    try {
        const info = analysisInfo(4);
        info.loreMain = knowledgeLore(2) || [];
        info.style = (THEMES[currentTheme] && THEMES[currentTheme].name) || '';
        if (ch.persona) info.persona = cleanMessageText(personaText(ctx()), 1500);
        else info.personaText = cleanMessageText(personaText(ctx()), 800);
        const { system, user } = buildRewardsPrompt(info, ch, settings().language);
        const raw = await callModel(system, user, withBudget('rewards'));
        if (shopChatId && ctx().getCurrentChatId?.() !== shopChatId) return;
        const rewards = parseRewards(raw);
        if (!rewards.length) throw new Error('модель не вернула наград');
        const st = currentState();
        if (!st.characters[key]) return;
        // закреплённые награды остаются; новых того же вида — на столько же меньше, чтобы лавка не разрасталась
        const kept = (st.characters[key].shop || []).filter(r => r && r.pinned);
        const keptTitles = new Set(kept.map(r => String(r.title || '').toLowerCase()));
        const room = {};
        for (const r of kept) room[r.kind] = (room[r.kind] || 0) + 1;
        const fresh = rewards.filter(r => {
            if (keptTitles.has(String(r.title || '').toLowerCase())) return false;
            if (room[r.kind] > 0) { room[r.kind]--; return false; }
            return true;
        });
        st.characters[key].shop = [...kept, ...fresh];
        st.characters[key].shopMes = (ctx().chat || []).length; // от этого сообщения считаем автообновление
        await saveEditedState(st, anchor);
    } catch (err) {
        if (err && err.cancelled) return;
        console.error('[Клубок]', err);
        if (!quiet) showError(classifyError(err, { raw: lastCall.raw, budget: lastCall.budget, cut: looksCut(lastCall.raw), thinking: settings().thinking }), { manual: true, what: 'Награды не подобрались' });
    } finally {
        if (my === runId) {
            shopBusy = false;
            renderAll();
        }
    }
}

// ---------- Ручная правка записей персонажа ----------
// Одно поле окна правки: обычный ввод, длинный текст или выбор из списка.
function modalField(name, label, value, opts = {}) {
    const v = value == null ? '' : String(value);
    const cap = `<span class="kb-muted">${esc(label)}</span>`;
    if (opts.type === 'select') {
        const optsHtml = (opts.options || []).map(o => `<option value="${esc(o.value)}"${String(o.value) === v ? ' selected' : ''}>${esc(o.label)}</option>`).join('');
        return `<label class="kb-modal-field">${cap}<select class="kb-modal-input kb-modal-select" data-kb-dlg="${esc(name)}">${optsHtml}</select></label>`;
    }
    if (opts.type === 'area') {
        return `<label class="kb-modal-field">${cap}<textarea class="kb-modal-input kb-modal-area" data-kb-dlg="${esc(name)}" rows="${opts.rows || 4}" placeholder="${esc(opts.placeholder || '')}">${esc(v)}</textarea></label>`;
    }
    return `<label class="kb-modal-field">${cap}<input type="text" class="kb-modal-input" data-kb-dlg="${esc(name)}" value="${esc(v)}" placeholder="${esc(opts.placeholder || '')}" autocomplete="off"></label>`;
}

async function askEdit(title, text, fields) {
    const got = await kbDialog({
        title, text, html: fields.join(''), withExtra: true,
        buttons: [{ text: 'Сохранить', value: 'ok', kind: 'main' }, { text: 'Отмена', value: null }],
        onReady: wrap => setTimeout(() => { const f = wrap.querySelector('[data-kb-dlg]'); if (f) f.focus(); }, 40),
    });
    return got && got.value === 'ok' ? (got.extra || {}) : null;
}

// Имя героя меняется только на странице: ключ записи, связи и история остаются прежними.
function syncRosterName(oldName, newName) {
    if (!hasChat()) return;
    const r = rawRoster();
    const fix = n => (typeof n === 'string' && sameName(n, oldName) ? newName : n);
    const fixEntry = e => {
        if (!e) return e;
        if (typeof e === 'string') return fix(e);
        return e.name && sameName(e.name, oldName) ? Object.assign({}, e, { name: newName }) : e;
    };
    r.main = (r.main || []).map(fixEntry);
    r.npc = (r.npc || []).map(fixEntry);
    if (Array.isArray(r.pickedMain)) r.pickedMain = r.pickedMain.map(fixEntry);
    saveChatRoster(r);
}

function syncRosterWho(name, who) {
    if (!hasChat()) return;
    const r = rawRoster();
    const entry = [...(r.npc || []), ...(r.main || [])]
        .find(e => e && e.name && (sameName(e.name, name) || namesMatch(e.name, name)));
    if (!entry || typeof entry !== 'object') return;
    if (who) entry.who = who; else delete entry.who;
    saveChatRoster(r);
}

async function onEditField(spec) {
    const [field, idxRaw] = String(spec || '').split(':');
    const idx = Number(idxRaw);
    const key = viewKey();
    const st = currentState();
    const ch = key && st.characters[key];
    if (!ch || !field) return;

    if (field === 'name') {
        const ex = await askEdit(`Имя: ${ch.name}`, 'Новое имя появится в дневнике, шапке и списке НПС. Связи, история и записи останутся прежними.', [modalField('name', 'Имя', ch.name, { placeholder: 'Как зовут героя' })]);
        if (!ex) return;
        const newName = String(ex.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (!newName) return notice('Имя не может быть пустым.', 'Клубок');
        if (sameName(newName, ch.name)) return;
        const clash = st.order.some(k => k !== key && st.characters[k] && sameName(st.characters[k].name, newName));
        if (clash) return notice(`В дневнике уже есть ${newName}. Дай другое имя.`, 'Клубок');
        const oldName = ch.name;
        ch.name = newName;
        if (oldName && !sameName(oldName, newName)) ch.aliases = [...new Set([...(ch.aliases || []), oldName])].slice(-8);
        syncRosterName(oldName, newName);
        await saveEditedState(st);
        updateInjection();
        notice(`${oldName} → ${newName}`, 'Клубок');
        return renderAll();
    }

    if (field === 'who') {
        const ex = await askEdit(`Кто это: ${ch.name}`, 'Коротко: роль, занятие, кем приходится героям. Это поле больше не перепишут карточка и лорбук. Оставь пустым, чтобы снова доверить модели.', [modalField('who', 'Кто это', ch.who || '', { type: 'area', rows: 4, placeholder: 'например, экономка Роберта, знает дом лучше хозяина' })]);
        if (!ex) return;
        const who = String(ex.who || '').replace(/\s+/g, ' ').trim().slice(0, 600);
        if (who) { ch.who = who; ch.whoManual = true; }
        else { delete ch.who; delete ch.whoManual; }
        syncRosterWho(ch.name, who);
        await saveEditedState(st);
        updateInjection();
        notice(who ? `${ch.name}: «кто это» обновлено` : `${ch.name}: поле очищено — модель заполнит сама`, 'Клубок');
        return renderAll();
    }

    if (field === 'aliases') {
        const ex = await askEdit(`Имена и прозвища: ${ch.name}`, 'Через запятую: как героя ещё зовут в чате — имя, фамилия, прозвище, обращение.', [modalField('aliases', 'Ещё зовут', (ch.aliases || []).join(', '), { placeholder: 'Виктор, Витя, Громов' })]);
        if (!ex) return;
        ch.aliases = String(ex.aliases || '').split(/[,;]/).map(s => s.trim()).filter(Boolean).slice(0, 8);
        ch.aliasesManual = true;
        const r = rawRoster();
        if (hasChat()) {
            const entry = (r.npc || []).find(e => e && e.name && (sameName(e.name, ch.name) || namesMatch(e.name, ch.name)));
            if (entry) { entry.aliases = ch.aliases.slice(); entry.aliasesChecked = true; saveChatRoster(r); }
        }
        await saveEditedState(st);
        updateInjection();
        return renderAll();
    }

    if (field === 'mood') {
        const ex = await askEdit(`Настроение: ${ch.name}`, 'Одно-два слова, как продолжение фразы «Сейчас он…»: встревожена, не в духе, воодушевлён. Оставь пустым, чтобы модель снова считала настроение по эмоциям.', [modalField('mood', 'Настроение', ch.mood || '', { placeholder: 'например, встревожена' })]);
        if (!ex) return;
        const mood = String(ex.mood || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (mood) {
            ch.mood = mood;
            ch.moodSaid = mood;
            ch.moodManual = true;
            const face = guessFace(mood);
            ch.face = face;
            ch.faceSaid = face;
        } else {
            delete ch.mood;
            delete ch.moodSaid;
            delete ch.moodManual;
            settleMood(ch);
        }
        await saveEditedState(st);
        updateInjection();
        return renderAll();
    }

    if (field === 'moodlet') {
        const old = idx >= 0 && ch.moodlets ? ch.moodlets[idx] : null;
        if (idx >= 0 && !old) return;
        const m = old || { emotion: '', feel: '', why: '', weight: 'medium', tone: 'mid' };
        const ex = await askEdit(old ? `Эмоция: ${ch.name}` : `Новая эмоция: ${ch.name}`, 'Чувство, как оно ощущается и что его вызвало. Это правит карточку «Знак дня».', [
            modalField('emotion', 'Чувство', m.emotion, { placeholder: 'тревога, нежность, обида' }),
            modalField('feel', 'Как ощущается', m.feel, { placeholder: 'внутри теплеет, сжимается в груди' }),
            modalField('why', 'Из-за чего', m.why, { placeholder: 'что именно это вызвало' }),
            modalField('weight', 'Сила', m.weight || 'medium', { type: 'select', options: [{ value: 'light', label: 'слабая' }, { value: 'medium', label: 'заметная' }, { value: 'deep', label: 'сильная' }] }),
            modalField('tone', 'Окраска', m.tone || 'mid', { type: 'select', options: [{ value: 'good', label: 'приятная' }, { value: 'mid', label: 'нейтральная' }, { value: 'bad', label: 'тяжёлая' }] }),
        ]);
        if (!ex) return;
        const emotion = String(ex.emotion || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        if (!emotion) return notice('Назови чувство — без него эмоция не нужна.', 'Клубок');
        const weight = ['light', 'medium', 'deep'].includes(ex.weight) ? ex.weight : 'medium';
        const tone = ['good', 'mid', 'bad'].includes(ex.tone) ? ex.tone : 'mid';
        const face = guessFace(emotion, tone);
        const item = Object.assign({}, old || {}, {
            emotion, feel: String(ex.feel || '').trim().slice(0, 140), why: String(ex.why || '').trim().slice(0, 160),
            weight, tone, face, manual: true,
            left: old && old.left != null ? old.left : WEIGHT_TURNS[weight][1],
        });
        if (!item.feel && !item.why) item.why = 'записано вручную';
        ch.moodlets = Array.isArray(ch.moodlets) ? ch.moodlets.slice() : [];
        if (idx >= 0) ch.moodlets[idx] = item; else ch.moodlets.push(item);
        markEdited(ch, 'moodlets');
        if (!ch.moodManual) settleMood(ch);
        await saveEditedState(st);
        updateInjection();
        return renderAll();
    }

    if (field === 'want') {
        const old = idx >= 0 && ch.wants ? ch.wants[idx] : null;
        if (idx >= 0 && !old) return;
        const w = old || { text: '', status: 'active' };
        const ex = await askEdit(old ? `Желание: ${ch.name}` : `Новое желание: ${ch.name}`, 'Карточка «Карты желаний»: чего хочет сам герой. Исполненное и отпущенное отмечается здесь же.', [
            modalField('text', 'Желание', w.text, { type: 'area', rows: 2, placeholder: 'чего хочет герой' }),
            modalField('status', 'Состояние', w.status || 'active', { type: 'select', options: [{ value: 'active', label: 'хочет' }, { value: 'done', label: 'исполнилось' }, { value: 'dropped', label: 'уже неважно' }] }),
        ]);
        if (!ex) return;
        const text = String(ex.text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
        if (!text) return notice('Желание не может быть пустым.', 'Клубок');
        const status = ['active', 'done', 'dropped'].includes(ex.status) ? ex.status : 'active';
        const item = Object.assign({}, old || {}, { text, status });
        if (status !== 'active' && old && old.status === 'active') item.closedAt = ch.cycle;
        ch.wants = Array.isArray(ch.wants) ? ch.wants.slice() : [];
        if (idx >= 0) ch.wants[idx] = item; else ch.wants.push(item);
        markEdited(ch, 'wants');
        await saveEditedState(st);
        updateInjection();
        return renderAll();
    }

    if (field === 'fear') {
        const old = idx >= 0 && ch.fears ? ch.fears[idx] : null;
        if (idx >= 0 && !old) return;
        const f = old || { text: '', level: '', strength: 2, status: 'active' };
        const ex = await askEdit(old ? `Страх: ${ch.name}` : `Новый страх: ${ch.name}`, 'Карточка «Тени расклада»: чего боится герой и насколько сильно.', [
            modalField('text', 'Страх', f.text, { type: 'area', rows: 2, placeholder: 'чего боится герой' }),
            modalField('level', 'Слово', f.level || '', { placeholder: 'тревожит, пугает, в ужасе' }),
            modalField('strength', 'Сила', String(f.strength || 2), { type: 'select', options: [{ value: '1', label: 'слабый' }, { value: '2', label: 'сильный' }, { value: '3', label: 'очень сильный' }] }),
            modalField('status', 'Состояние', f.status || 'active', { type: 'select', options: [{ value: 'active', label: 'боится' }, { value: 'realized', label: 'сбылся' }, { value: 'gone', label: 'прошёл' }] }),
        ]);
        if (!ex) return;
        const text = String(ex.text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
        if (!text) return notice('Страх не может быть пустым.', 'Клубок');
        const strength = [1, 2, 3].includes(Number(ex.strength)) ? Number(ex.strength) : 2;
        const status = ['active', 'realized', 'gone'].includes(ex.status) ? ex.status : 'active';
        const item = Object.assign({}, old || {}, { text, level: String(ex.level || '').trim().slice(0, 30), strength, status });
        if (status !== 'active' && old && old.status === 'active') item.closedAt = ch.cycle;
        ch.fears = Array.isArray(ch.fears) ? ch.fears.slice() : [];
        if (idx >= 0) ch.fears[idx] = item; else ch.fears.push(item);
        markEdited(ch, 'fears');
        await saveEditedState(st);
        updateInjection();
        return renderAll();
    }

    if (field === 'trait') {
        const old = idx >= 0 && ch.traits ? ch.traits[idx] : null;
        if (idx >= 0 && !old) return;
        const t = old || { name: '', about: '', kind: 'base' };
        const ex = await askEdit(old ? `Черта: ${ch.name}` : `Новая черта: ${ch.name}`, 'Как в карточке «Черты характера»: название и пояснение, откуда она.', [
            modalField('name', 'Черта', t.name, { placeholder: 'например, недоверчивая' }),
            modalField('about', 'Подробнее', t.about || '', { type: 'area', rows: 3, placeholder: 'что это значит для героя' }),
            modalField('kind', 'Вид', t.kind || 'base', { type: 'select', options: [{ value: 'base', label: 'основная' }, { value: 'new', label: 'приобретённая' }, { value: 'up', label: 'усилилась' }, { value: 'down', label: 'слабеет' }, { value: 'gone', label: 'ушла' }] }),
        ]);
        if (!ex) return;
        const name = String(ex.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        if (!name) return notice('У черты должно быть название.', 'Клубок');
        const kind = ['base', 'new', 'up', 'down', 'gone'].includes(ex.kind) ? ex.kind : 'base';
        const item = Object.assign({}, old || {}, { name, about: String(ex.about || '').trim().slice(0, 320), kind });
        if (kind === 'gone' && !item.left) item.left = 2;
        ch.traits = Array.isArray(ch.traits) ? ch.traits.slice() : [];
        if (idx >= 0) ch.traits[idx] = item; else ch.traits.push(item);
        markEdited(ch, 'traits');
        await saveEditedState(st);
        updateInjection();
        return renderAll();
    }

    if (field === 'dream') {
        const d = ch.dream || { title: '', plus: '', steps: [] };
        const stepsText = (d.steps || []).map(s => `${s.done ? '[x] ' : ''}${s.text}`).join('\n');
        const ex = await askEdit(`Мечта: ${ch.name}`, 'Название мечты, уточнение и этапы — по одному в строке. Выполненный этап помечай «[x]» в начале строки. Правка закрепляет мечту.', [
            modalField('title', 'Мечта', d.title || '', { placeholder: 'например, открыть свою мастерскую' }),
            modalField('plus', 'Уточнение', d.plus || '', { placeholder: 'необязательно: что именно' }),
            modalField('steps', 'Этапы', stepsText, { type: 'area', rows: 5, placeholder: 'первый шаг\n[x] уже сделанный шаг\nследующий шаг' }),
        ]);
        if (!ex) return;
        const title = String(ex.title || '').replace(/\s+/g, ' ').trim().slice(0, 120);
        if (!title) return notice('У мечты должно быть название.', 'Клубок');
        const oldSteps = d.steps || [];
        const steps = String(ex.steps || '').split('\n').map(line => {
            let raw = line.trim();
            if (!raw) return null;
            const done = /^\[x\]\s*/i.test(raw) || /^✔\s*/.test(raw);
            raw = raw.replace(/^\[[ x]\]\s*/i, '').replace(/^✔\s*/, '').trim();
            if (!raw) return null;
            const prev = oldSteps.find(s => normText(s.text) === normText(raw));
            return { text: raw.slice(0, 120), done: done || !!(prev && prev.done) };
        }).filter(Boolean).slice(0, 7);
        ch.dream = Object.assign({}, d, { title, plus: String(ex.plus || '').trim().slice(0, 120), steps, manual: true });
        await saveEditedState(st);
        updateInjection();
        return renderAll();
    }
}

// «Что привлекает»: убрать тег, переключить список, добавить из каталога или своё.
async function onAttrAction(spec, btn) {
    const [act, list, ...rest] = spec.split(':');
    if (act === 'more') {
        attrMore = Object.assign({}, attrMore, { [list]: !attrMore[list] });
        return renderAll();
    }
    if (act === 'mode') {
        attrMode = list === 'dislikes' ? 'dislikes' : 'likes';
        attrOpen = true;
        return renderAll();
    }
    const key = viewKey();
    const st = currentState();
    const ch = key && st.characters[key];
    if (!ch || !['likes', 'dislikes'].includes(list)) return;
    const arr = (ch[list] = Array.isArray(ch[list]) ? ch[list] : []);
    const other = list === 'likes' ? 'dislikes' : 'likes';
    if (act === 'del') {
        if (!(await confirmDelete(arr[Number(rest[0])]))) return;
        arr.splice(Number(rest[0]), 1);
    } else {
        let tag = act === 'own' ? String((btn.closest('.kb-attr-own') && btn.closest('.kb-attr-own').querySelector('.kb-attr-input') || {}).value || '') : rest.join(':');
        tag = tag.trim().replace(/\s+/g, ' ').slice(0, 40).toLowerCase();
        if (!tag) return;
        const at = arr.findIndex(x => x.toLowerCase() === tag);
        if (at >= 0 && act === 'toggle') arr.splice(at, 1);
        else if (at < 0) {
            arr.push(tag);
            // один и тот же тег не может и привлекать, и отталкивать
            if (Array.isArray(ch[other])) ch[other] = ch[other].filter(x => x.toLowerCase() !== tag);
        }
        attrOpen = true;
    }
    ch.attrSet = true;
    markEdited(ch, 'likes');
    markEdited(ch, 'dislikes');
    await saveEditedState(st);
    renderAll();
}

// Брак и дети: правка игрока закрепляет взгляды (field null — вернуть модели)
async function onLifeEdit(field, value) {
    const key = viewKey();
    const st = currentState();
    const ch = key && st.characters[key];
    if (!ch) return;
    if (field === null) {
        if (ch.lifeSet) delete ch.lifeSet;
        else ch.lifeSet = true;
    }
    else if (String(field).startsWith('unlock:')) {
        // снять замок с одного пункта — модель снова ведёт его сама
        const f = String(field).slice(7);
        if (ch.lifeLock) { delete ch.lifeLock[f]; if (!Object.keys(ch.lifeLock).length) delete ch.lifeLock; }
    }
    else {
        const life = Object.assign({ marry: '', kids: '', own: '', when: '', count: 0, why: '' }, ch.life);
        life[field] = field === 'count' ? (Number(value) || 0) : String(value || '');
        ch.life = life;
        // закрепляется только то, что поменяли руками; «не ясно» — отдать пункт модели
        ch.lifeLock = Object.assign({}, ch.lifeLock);
        if (life[field]) ch.lifeLock[field] = true; else delete ch.lifeLock[field];
        if (!Object.keys(ch.lifeLock).length) delete ch.lifeLock;
    }
    await saveEditedState(st);
    renderAll();
}

// Отметка «игрок правил этот блок руками» — при повторном разборе того же ответа правка не потеряется.
function markEdited(ch, field) {
    ch.edited = Object.assign({}, ch.edited, { [field]: findHolder().index });
}

// Черты: закрепить (модель не изменит) и перенести приобретённую в постоянные.
async function onTraitAction(spec) {
    const [act, idx] = spec.split(':');
    const key = viewKey();
    const st = currentState();
    const ch = key && st.characters[key];
    const tr = ch && ch.traits && ch.traits[Number(idx)];
    if (!tr) return;
    if (act === 'back') restoreTrait(tr);
    if (act === 'keep') {
        tr.kind = 'base';
        tr.kept = true;
    }
    markEdited(ch, 'traits');
    await saveEditedState(st);
    updateInjection();
    renderAll();
}

// Закрепить желание: не изменится и не пропадёт, пока не исполнится (как в «Симс»).
async function claimWantReward(i) {
    const key = viewKey();
    const st = currentState();
    const ch = key && st.characters[key];
    const text = ch && ch.wants && ch.wants[i] ? ch.wants[i].text : '';
    const got = claimWant(st, key, i);
    if (!got) return;
    await saveEditedState(st);
    updateInjection();
    renderAll();
    showEvent({ type: 'reward', who: ch.name, text: `«${text}» — награда получена: +${got.toLocaleString('ru-RU')}`, icon: 'coin' });
}

// Закрепить награду в лавке: не уходит при «Подобрать заново» и автообновлении
async function toggleShopPin(id) {
    const key = viewKey();
    const st = currentState();
    const ch = key && st.characters[key];
    const r = ch && (ch.shop || []).find(x => x.id === id);
    if (!r) return;
    r.pinned = !r.pinned;
    await saveEditedState(st);
    renderAll();
}

// Все несобранные награды за желания — одной кнопкой
async function claimAllWantRewards() {
    const key = viewKey();
    const st = currentState();
    const ch = key && st.characters[key];
    if (!ch || !ch.wants) return;
    let got = 0, n = 0;
    for (let i = ch.wants.length - 1; i >= 0; i--) {
        const w = ch.wants[i];
        if (!w || w.status !== 'done' || !w.unclaimed) continue;
        const g = claimWant(st, key, i);
        if (g) { got += g; n++; }
    }
    if (!n) return;
    await saveEditedState(st);
    updateInjection();
    renderAll();
    showEvent({ type: 'reward', who: ch.name, text: `Награды за ${n} ${plural(n, 'желание', 'желания', 'желаний')} получены: +${got.toLocaleString('ru-RU')}`, icon: 'coin' });
}

// Сбывшийся или прошедший страх вычёркивается рукой — как желание, только без награды
async function crossFear(i) {
    const key = viewKey();
    const st = currentState();
    const ch = key && st.characters[key];
    const f = ch && ch.fears && ch.fears[i];
    if (!f || f.status === 'active') return;
    ch.fears.splice(i, 1);
    ch.fearsCrossed = [...(ch.fearsCrossed || []), f.text].slice(-20);
    markEdited(ch, 'fears');
    await saveEditedState(st);
    updateInjection();
    renderAll();
    showEvent({ type: 'fear_gone', who: ch.name, text: f.text, icon: f.status === 'realized' ? 'ghost' : 'sun' });
}

async function toggleWantPin(i) {
    const key = viewKey();
    const st = currentState();
    const ch = key && st.characters[key];
    const w = ch && ch.wants && ch.wants[i];
    if (!w || w.status !== 'active') return;
    w.pinned = !w.pinned;
    markEdited(ch, 'wants');
    await saveEditedState(st);
    updateInjection();
    renderAll();
}

// Секрет для тех, кто помнит «Симс»: консоль открывается по нажатию на большую монетку в кошельке.
// Подсказок нет. motherlode — +50 000, kaching — +1 000. За первый чит — ачивка.
const CHEATS = { motherlode: 50000, kaching: 1000 };
const CHEAT_LINES = [
    'Ctrl + Shift + C. Ты ведь знаешь, что вводить. Все мы помним «Симс» — и лестницу в бассейн тоже.',
];
async function enterCheat() {
    if (!hasChat()) return;
    for (const d of panelEl().querySelectorAll('details.kb-wallet[open]')) d.open = false;
    const got = await kbDialog({ title: 'Консоль', text: CHEAT_LINES[Math.floor(Math.random() * CHEAT_LINES.length)], input: { label: '>', inline: true, value: '', placeholder: '' }, buttons: [{ text: 'Ввести', value: 'ok', kind: 'main' }, { text: 'Закрыть', value: null }] });
    if (!got) return;
    const code = String(got.input || '').toLowerCase().replace(/[^a-z]/g, '');
    const add = CHEATS[code];
    if (!add) return notice('Ничего не произошло. Может, опечатка?', 'Консоль');
    const st = currentState();
    st.purse = purseOf(st) + add;
    await saveEditedState(st);
    showEvent({ type: 'reward', who: 'Консоль', text: `+${add.toLocaleString('ru-RU')} — теперь в кошельке ${st.purse.toLocaleString('ru-RU')}`, icon: 'coin' });
    // первый чит в этом чате — позорная ачивка
    const meta = chatMeta();
    if (!meta.cheated) {
        meta.cheated = true;
        const now = clockNow();
        const { list, added } = addAchievement(meta.achList, { title: 'Читер поганый', desc: 'Ввести чит-код и надеяться, что никто не заметит. Мы заметили.', icon: 'guilt', tier: 'bronze', kind: 'funny' }, { scene: now && now.cal && now.t ? fmtDate(now.cal, now.t) : '', persona: ctx().name1 || '' });
        meta.achList = list;
        if (added) {
            meta.achNew = [...(meta.achNew || []), added.id].slice(-30);
            showEvent({ type: 'achievement', who: 'Витрина', text: added.title, desc: added.desc, icon: added.icon, tier: added.tier, kind: added.kind }, 1400);
        }
        ctx().saveMetadataDebounced?.();
    }
    renderAll();
}

// Покупки, сделанные, пока дневник пишет запись: разбор взял состояние до покупки и иначе затёр бы её.
// Копим и проводим сразу, как только запись готова.
let buyQueue = [];
function flushBuyQueue() {
    if (busy || !buyQueue.length) return;
    const q = buyQueue; buyQueue = [];
    const chatNow = ctx().getCurrentChatId?.();
    (async () => { for (const b of q) if (b.chat === chatNow) await buy(b.id, b.key, true); })();
}

async function buy(id, keyArg = null, queued = false) {
    const key = keyArg || viewKey();
    if (busy && key) {
        buyQueue.push({ id, key, chat: ctx().getCurrentChatId?.() });
        notice('Дневник как раз дописывает запись — покупка пройдёт через пару секунд, как только он закончит');
        return;
    }
    const st = currentState();
    const ch = key && st.characters[key];
    if (!ch) return;
    const reward = (ch.shop || []).find(r => r.id === id);
    // вещица «для тебя» ложится в коллекцию персоны игрока (если её дневник ведётся)
    const pk = reward && reward.forUser ? splitCast(st).personaKey : null;
    const target = pk && st.characters[pk] ? st.characters[pk] : ch;
    if (reward && reward.forUser && target !== ch) {
        const have = purseOf(st);
        if (have < reward.cost) return notice('не хватает монет');
        st.purse = have - reward.cost;
        target.collection = (target.collection || []).concat([{ title: reward.title, icon: reward.icon, desc: reward.desc, got: Date.now() }]).slice(-30);
        ch.shop = (ch.shop || []).filter(r => r.id !== reward.id);
        await saveEditedState(st);
        showEvent({ type: 'reward', who: target.name, text: `«${reward.title}» — в твоей коллекции, загляни на витрину`, icon: reward.icon });
        renderAll();
        return drawNewItem(target);
    }
    const lag = botRepliesBetween(findHolder().index, (ctx().chat || []).length - 1);
    if (lag > 0 && Array.isArray(target.buffs)) {
        target.buffs = target.buffs.filter(b => !b || b.kind === 'gift' || (b.left ?? 1) > lag);
    }
    const err = buyReward(target, reward, st, settings().buyOne !== false);
    if (err) return notice(err);
    // эффект считается от покупки: если последние ответы ещё не разобраны, их не вычитаем из срока —
    // иначе событие на «следующий ответ» пропадало бы, не дойдя до модели
    if (reward.kind !== 'collect') {
        const b = (target.buffs || []).find(x => x && x.id === reward.id);
        if (b && lag > 0 && b.kind !== 'gift') b.left = (b.left ?? 1) + lag;
    }
    await saveEditedState(st);
    updateInjection();
    const persName = ctx().name1 || 'тебе';
    if (reward.kind === 'collect') drawNewItem(target);
    // подарок рисуется сразу, пока ждёт вручения; при вручении картинка переходит на витрину
    if (reward.kind === 'gift' && artAuto('gift')) {
        const gi = (target.buffs || []).findIndex(b => b && b.kind === 'gift' && b.id === reward.id);
        if (gi >= 0) setTimeout(() => drawItemArt(key, 'b' + gi, { quiet: true }), 300);
    }
    showEvent({ type: 'reward', who: target.name, text: reward.kind === 'collect' ? `«${reward.title}» — в коллекции, загляни на витрину` : reward.kind === 'gift' ? `«${reward.title}» — ${target.name} подарит это ${persName} в ближайшей сцене` : `«${reward.title}» — ${reward.kind === 'event' ? 'случится в следующем ответе' : `действует ${reward.turns} ${plural(reward.turns, 'ответ', 'ответа', 'ответов')}`}`, icon: reward.icon });
    renderAll();
}

function setLanguage(lang) {
    const s = settings();
    if (s.language === lang) return;
    s.language = lang;
    saveSettings();
    syncSettingsForm();
    renderAll();
}

// Ползунок громкости: двигаешь — громкость меняется сразу, отпустил — слышно, как звучит.
function onPanelInput(e) {
    const el = e.target;
    // Поиск по связям — без перерисовки: прячем карточки на месте, чтобы поле не теряло фокус.
    if (el && el.matches && el.matches('[data-kb-relsearch]')) {
        const web = el.closest('.kb-web');
        if (!web) return;
        const q = normText(el.value || '');
        let shown = 0;
        for (const card of web.querySelectorAll('[data-kb-relcard]')) {
            const hit = !q || normText(card.dataset.kbReltext || '').includes(q);
            card.hidden = !hit;
            if (hit) shown++;
        }
        for (const sec of web.querySelectorAll('.kb-rel-sec')) {
            const n = [...sec.querySelectorAll('[data-kb-relcard]')].filter(x => !x.hidden).length;
            sec.hidden = n === 0;
            const b = sec.querySelector('.kb-rel-sec-head b');
            if (b) b.textContent = String(n);
            if (q && n) sec.open = true;
        }
        const none = web.querySelector('.kb-rel-noresult');
        if (none) none.hidden = shown > 0 || !q;
        return;
    }
    const clkIn = el && el.dataset && el.dataset.kbClockIn;
    if (clkIn && (clkIn === 'cname' || clkIn === 'cera' || /^cm-(?:name|days)-\d+$/.test(clkIn) || /^cwd-\d+$/.test(clkIn))) {
        const now = clockNow();
        const workCal = (now && now.cal) || normCalendar({ type: 'greg', source: 'user' });
        if (!clockCalDraft) clockCalDraft = initCalDraft(workCal);
        if (clkIn === 'cname') clockCalDraft.name = String(el.value || '');
        else if (clkIn === 'cera') clockCalDraft.era = String(el.value || '');
        else if (clkIn.startsWith('cm-name-')) {
            const idx = Number(clkIn.slice(8));
            if (clockCalDraft.months[idx]) clockCalDraft.months[idx].name = String(el.value || '');
        } else if (clkIn.startsWith('cm-days-')) {
            const idx = Number(clkIn.slice(8));
            if (clockCalDraft.months[idx]) clockCalDraft.months[idx].days = el.value === '' ? '' : Number(el.value);
        } else if (clkIn.startsWith('cwd-')) {
            const idx = Number(clkIn.slice(4));
            if (idx >= 0 && idx < clockCalDraft.weekdays.length) clockCalDraft.weekdays[idx] = String(el.value || '');
        }
        return;
    }
    if (el && el.matches && el.matches('[data-kb-clock-in="vy"], [data-kb-clock-in="dd"]')) {
        const now = clockNow();
        const workCal = (now && now.cal) || normCalendar({ type: 'greg', source: 'user' });
        const draft = normTime(workCal, clockDraft || (now && now.t) || defaultDraftTime(workCal));
        const raw = String(el.value || '').trim();
        if (el.matches('[data-kb-clock-in="vy"]')) {
            if (!/^-?\d{1,5}$/.test(raw)) return;
            const y = Number(raw);
            const view = clockMonth || { y: draft.y, m: draft.m };
            clockMonth = { y, m: view.m };
            clockDraft = Object.assign({}, draft, { y, m: view.m, d: Math.min(draft.d || 1, monthDays(workCal, y, view.m)) });
        } else {
            const d = Number(raw);
            if (!Number.isFinite(d) || d < 1) return;
            clockDraft = Object.assign({}, draft, { d: Math.floor(d) });
        }
        clockOpen = true;
        const box = el.closest('.kb-clock-pop');
        if (box) {
            const chosen = box.querySelector('.kb-clock-chosen');
            if (chosen && workCal.type !== 'days') {
                chosen.textContent = fmtDate(workCal, clockDraft);
                chosen.classList.add('kb-changed');
            }
            const applyBtn = box.querySelector('.kb-clock-apply');
            if (applyBtn) applyBtn.disabled = false;
        }
        return;
    }
    // ползунки со словами (частота ачивок): подпись меняется сразу
    if (el && el.matches && el.matches('[data-kb-fmt]')) {
        const out = el.closest('label') && el.closest('label').querySelector('.kb-range-val');
        if (out) out.textContent = rangeLabel(el.dataset.kbFmt, el.value);
        return;
    }
    if (!el || !(el.matches('[data-kb-volume]') || el.dataset.kbSet === 'volume')) return;
    const v = Number(el.value) || 0;
    settings().volume = v;
    setVolume(v);
    const box = el.closest('.kb-vol-menu, label');
    const out = box && box.querySelector('.kb-range-val');
    if (out) out.textContent = v + '%';
}

function setTokens(key, raw) {
    if (key !== 'budgetCap' && key !== 'responseLength') return;
    const v = Math.round(Number(String(raw).replace(/[^\d]/g, '')));
    if (!Number.isFinite(v) || v <= 0) return notice('Впиши число токенов, например 20000.');
    const s = settings();
    s[key] = Math.max(key === 'budgetCap' ? 2000 : TOKENS_MIN, Math.min(TOKENS_MAX, v));
    saveSettings();
    syncSettingsForm();
    renderAll();
}

// Ручная правка связи между персонажами (вкладка «Связи»).
async function onRelationStep(payload) {
    const [from, to, axis, delta] = String(payload || '').split('|');
    if (!from || !to || !axis) return false;
    const st = currentState();
    if (!applyRelationStep(st, from, to, axis, Number(delta) || 0)) return false;
    const ok = await saveEditedState(st);
    if (ok) { updateInjection(); renderAll(); }
    return ok;
}

async function onRelationSet(payload, raw) {
    const [from, to, axis] = String(payload || '').split('|');
    if (!from || !to || !axis) return false;
    const value = Number(raw);
    if (!Number.isFinite(value)) return false;
    const st = currentState();
    if (!setRelationValue(st, from, to, axis, value)) return false;
    const ok = await saveEditedState(st);
    if (ok) { updateInjection(); renderAll(); }
    return ok;
}

async function onRelationNote(payload, raw) {
    const [from, to] = String(payload || '').split('|');
    if (!from || !to) return false;
    const st = currentState();
    if (!setRelationNote(st, from, to, raw)) return false;
    const ok = await saveEditedState(st);
    if (ok) { updateInjection(); renderAll(); }
    return ok;
}

async function onRelationKind(payload, kind, text = '') {
    const [from, to] = String(payload || '').split('|');
    if (!from || !to) return false;
    const st = currentState();
    if (!setRelationKind(st, from, to, kind, text)) return false;
    const ok = await saveEditedState(st);
    if (ok) { updateInjection(); renderAll(); }
    return ok;
}

async function onRelationDelete(payload) {
    const [from, to] = String(payload || '').split('|');
    if (!from || !to) return false;
    const st = currentState();
    if (!removeEdge(st, from, to)) return false;
    const ok = await saveEditedState(st);
    if (ok) { updateInjection(); renderAll(); }
    return ok;
}

async function onRelationAdd(btn) {
    const box = btn && btn.closest ? btn.closest('.kb-rel-addbox') : null;
    const from = box && box.querySelector('.kb-rel-add-from')?.value;
    const to = box && box.querySelector('.kb-rel-add-to')?.value;
    const kind = box && box.querySelector('.kb-rel-add-kind')?.value;
    if (!from || !to) return false;
    if (from === to) return notice('Для связи нужны два разных героя.', 'Клубок');
    const st = currentState();
    if (!upsertEdge(st, from, to, {})) return false;
    if (kind) setRelationKind(st, from, to, kind);
    const ok = await saveEditedState(st);
    if (ok) { updateInjection(); renderAll(); }
    return ok;
}

async function onRelationUnlock(payload) {
    const [from, to, axis] = String(payload || '').split('|');
    if (!from || !to || !axis) return false;
    const st = currentState();
    const e = getEdge(st, from, to);
    if (!e || !e.manualAxes || !e.manualAxes[axis]) return false;
    delete e.manualAxes[axis];
    if (!Object.keys(e.manualAxes).length) delete e.manualAxes;
    const ok = await saveEditedState(st);
    if (ok) { updateInjection(); renderAll(); }
    return ok;
}

async function onPanelChange(e) {
    const el = e.target;
    if (el && el.matches && el.matches('[data-kb-relstep]')) return onRelationStep(el.dataset.kbRelstep);
    if (el && el.matches && el.matches('[data-kb-relset]')) return onRelationSet(el.dataset.kbRelset, el.value);
    if (el && el.matches && el.matches('[data-kb-relnote]')) return onRelationNote(el.dataset.kbRelnote, el.value);
    if (el && el.matches && el.matches('[data-kb-relkind]')) return onRelationKind(el.dataset.kbRelkind, el.value);
    if (el && el.matches && el.matches('[data-kb-relkindtext]')) return onRelationKind(el.dataset.kbRelkindtext, 'custom', el.value);
    if (el && el.matches && el.matches('[data-kb-reldel]')) return onRelationDelete(el.dataset.kbReldel);
    if (el && el.matches && el.matches('[data-kb-life]')) return onLifeEdit(el.dataset.kbLife, el.value);
    if (el && el.matches && el.matches('[data-kb-orient]')) {
        const state = currentState();
        const ch = state.characters[el.dataset.kbOrient];
        if (!ch) return;
        if (el.value) ch.orient = el.value; else delete ch.orient;
        ch.orientManual = true;
        await saveEditedState(state);
        return renderAll();
    }
    if (el && el.matches && el.matches('[data-kb-clock-in="vy"]')) {
        const now = clockNow();
        const workCal = (now && now.cal) || normCalendar({ type: 'greg', source: 'user' });
        const draft = normTime(workCal, clockDraft || (now && now.t) || defaultDraftTime(workCal));
        const view = clockMonth || { y: draft.y, m: draft.m };
        const raw = String(el.value || '').trim();
        const y = /^-?\d{1,5}$/.test(raw) ? Number(raw) : view.y;
        clockMonth = { y, m: view.m };
        clockDraft = Object.assign({}, draft, { y, m: view.m, d: Math.min(draft.d || 1, monthDays(workCal, y, view.m)) });
        clockOpen = true;
        return;
    }
    if (el && el.matches && el.matches('[data-kb-clock-in="dd"]')) {
        const now = clockNow();
        const workCal = (now && now.cal) || normCalendar({ type: 'days', source: 'user' });
        const draft = normTime(workCal, clockDraft || (now && now.t) || defaultDraftTime(workCal));
        clockDraft = Object.assign({}, draft, { d: Math.max(1, Math.floor(Number(el.value) || 1)) });
        clockOpen = true;
        return;
    }
    if (el && el.matches && el.matches('[data-kb-tok-in]')) {
        if (String(el.value).trim()) setTokens(el.dataset.kbTokIn, el.value);
        return;
    }
    if (el && el.matches && el.matches('[data-kb-volume]')) {
        settings().volume = Number(el.value) || 0;
        setVolume(settings().volume);
        saveSettings();
        playSound('want_done', currentTheme);
        syncSettingsForm();
        return;
    }
    if (el.closest && el.closest('.kb-form')) {
        const keep = readScroll(panelEl());
        await onSettingsChanged(el);
        writeScroll(panelEl(), keep);
    }
}

// ---------- Кнопки и настройки ----------

// Плавающая кнопка: перетаскивается, место запоминается (в долях экрана, чтобы не терялась при смене размера окна).
function placeFab(btn) {
    const pos = settings().fabPos || { x: 0.92, y: 0.7 };
    const w = btn.offsetWidth || 52;
    const h = btn.offsetHeight || 52;
    const x = Math.min(Math.max(pos.x * window.innerWidth - w / 2, 4), window.innerWidth - w - 4);
    const y = Math.min(Math.max(pos.y * window.innerHeight - h / 2, 4), window.innerHeight - h - 4);
    btn.style.left = `${x}px`;
    btn.style.top = `${y}px`;
}

// Кнопка живёт прямо на странице (не в изолированном слое): так её видят и умеют копировать
// расширения-«папки» вроде STFolder, которые собирают плавающие кнопки в одну.
// Стили у неё в style.css и привязаны к id — темы таверны их не перебивают.
function addFab() {
    let btn = document.getElementById('kb_fab');
    const s = settings();
    if (!s.fab) {
        if (btn) btn.remove();
        return;
    }
    if (btn) return;
    btn = document.createElement('button');
    btn.id = 'kb_fab';
    btn.type = 'button';
    btn.title = 'Клубок (можно перетащить)';
    btn.setAttribute('aria-label', 'Клубок');
    btn.innerHTML = renderFab();
    document.body.appendChild(btn);
    setFabTheme(btn);
    placeFab(btn);

    // Перетаскивание: двигаем через transform раз в кадр — на телефоне так не лагает;
    // настоящие left/top выставляем один раз, когда палец отпустили.
    let drag = null;
    let frame = 0;
    let lastToggle = 0;
    const paint = () => {
        frame = 0;
        if (!drag) return;
        btn.style.transform = `translate3d(${drag.x - drag.bx}px, ${drag.y - drag.by}px, 0)`;
    };
    btn.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, bx: btn.offsetLeft, by: btn.offsetTop, x: btn.offsetLeft, y: btn.offsetTop, w: btn.offsetWidth, h: btn.offsetHeight, moved: false };
        btn.setPointerCapture(e.pointerId);
    });
    btn.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        if (!drag.moved && Math.hypot(dx, dy) < 6) return;
        if (!drag.moved) btn.classList.add('kb-dragging');
        drag.moved = true;
        drag.x = Math.min(Math.max(drag.bx + dx, 4), window.innerWidth - drag.w - 4);
        drag.y = Math.min(Math.max(drag.by + dy, 4), window.innerHeight - drag.h - 4);
        if (!frame) frame = requestAnimationFrame(paint);
    });
    const end = e => {
        if (!drag || e.pointerId !== drag.id) return;
        const moved = drag.moved;
        const fin = drag;
        drag = null;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        btn.classList.remove('kb-dragging');
        if (moved) {
            lastToggle = Date.now(); // после перетаскивания браузер шлёт click — его не считаем нажатием
            btn.style.transform = '';
            btn.style.left = `${fin.x}px`;
            btn.style.top = `${fin.y}px`;
            settings().fabPos = {
                x: (btn.offsetLeft + btn.offsetWidth / 2) / window.innerWidth,
                y: (btn.offsetTop + btn.offsetHeight / 2) / window.innerHeight,
            };
            saveSettings();
        } else if (e.type === 'pointerup') {
            lastToggle = Date.now();
            togglePanel();
        }
    };
    // Нажатие, пересланное без pointer-событий (например, из папки другого расширения), — только click.
    btn.addEventListener('click', () => {
        if (Date.now() - lastToggle < 400) return;
        lastToggle = Date.now();
        togglePanel();
    });
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    // Enter и пробел на <button> сами дают click — отдельный обработчик клавиш не нужен.
    window.addEventListener('resize', () => {
        const b = document.getElementById('kb_fab');
        if (b) placeFab(b);
    });
}

// Точка на кнопке: что-то случилось, а дневник закрыт.
function markFab(on) {
    const dot = document.querySelector('#kb_fab .kb-fab-dot');
    if (dot) dot.hidden = !on;
}

function addButtons() {
    addFab();
    const menu = document.getElementById('extensionsMenu');
    if (menu && !document.getElementById('kb_menu_item')) {
        const item = document.createElement('div');
        item.id = 'kb_menu_item';
        item.className = 'list-group-item flex-container flexGap5 interactable';
        item.tabIndex = 0;
        item.innerHTML = '<div class="fa-solid fa-book-open extensionsMenuExtensionButton"></div>💭 Клубок';
        item.addEventListener('click', openPanel);
        menu.appendChild(item);
    }
    syncMenuItem();
}

// Пункт в меню расширений (волшебная палочка у поля ввода) — только когда плавающая кнопка выключена.
function syncMenuItem() {
    const item = document.getElementById('kb_menu_item');
    if (item) item.style.display = settings().fab ? 'none' : '';
}

function profileList() {
    const c = ctx();
    try {
        const list = c.ConnectionManagerRequestService ? c.ConnectionManagerRequestService.getSupportedProfiles() : [];
        return list.map(p => [p.id, p.name]);
    } catch {
        return [];
    }
}

// Какие разделы формы раскрыты — запоминаем, чтобы после перерисовки (проверка подключения,
// выбор модели) ничего не схлопывалось.
const sectionOpen = { st: {}, diary: {} };

function rememberSection(variant, el) {
    if (el && el.matches && el.matches('details[data-kb-sec]')) sectionOpen[variant][el.dataset.kbSec] = el.open;
}

let apiStatus = '';
let worldNames = [];

async function loadWorldNames() {
    try {
        const wi = await import('/scripts/world-info.js');
        worldNames = Array.isArray(wi.world_names) ? wi.world_names.slice() : [];
    } catch {
        worldNames = [];
    }
    await loadLinkedBooks();
}

// Отмеченные галочками лорбуки — свои у каждого чата. Пока ничего не отмечали — те, что уже изучались.
function pickedBooks() {
    if (!hasChat()) return [];
    const meta = chatMeta();
    if (Array.isArray(meta.books)) return meta.books.filter(b => worldNames.includes(b));
    return studiedBooks();
}

function togglePickedBook(name) {
    const meta = chatMeta();
    const list = new Set(pickedBooks());
    if (list.has(name)) list.delete(name);
    else { list.add(name); resetChatBornOrientChecks(); }
    meta.books = [...list];
    invalidateCardFillCache();
    ctx().saveMetadataDebounced?.();
    return list.has(name);
}

// Лорбуки, которые привязаны к персонажу, чату или персоне: отмечены сами, но их можно снять галочкой.
let linkedBooks = [];

async function loadLinkedBooks() {
    const c = ctx();
    const out = new Map();
    try {
        const ch = c.characters && c.characters[c.characterId];
        const charBook = ch && ch.data && ch.data.extensions && ch.data.extensions.world;
        if (charBook) out.set(charBook, 'char');
        const wi = await import('/scripts/world-info.js');
        const extra = wi.world_info && wi.world_info.charLore && ch && wi.world_info.charLore.find(e => e.name === String(ch.avatar).replace(/\.[^.]+$/, ''));
        for (const b of (extra && extra.extraBooks) || []) if (!out.has(b)) out.set(b, 'char');
        if (c.chatMetadata && c.chatMetadata.world_info && !out.has(c.chatMetadata.world_info)) out.set(c.chatMetadata.world_info, 'chat');
        const personaBook = c.powerUserSettings && c.powerUserSettings.persona_description_lorebook;
        if (personaBook && !out.has(personaBook)) out.set(personaBook, 'persona');
    } catch { /* без привязанных */ }
    linkedBooks = [...out].map(([name, from]) => ({ name, from }));
}

// Что из «отмеченного само» игрок снял в этом чате: '__card', '__persona' или имя привязанного лорбука.
function offBooks() {
    if (!hasChat()) return [];
    const off = chatMeta().off;
    return Array.isArray(off) ? off : [];
}

function toggleOffBook(key) {
    const meta = chatMeta();
    const list = new Set(offBooks());
    if (list.has(key)) { list.delete(key); resetChatBornOrientChecks(); }
    else list.add(key);
    meta.off = [...list];
    invalidateCardFillCache();
    ctx().saveMetadataDebounced?.();
    logInfo('books', `Переключён источник: ${key}`, { enabled: !list.has(key), off: meta.off });
    return !list.has(key); // true — снова отмечено
}

function studiedBooks() {
    const r = rawRoster();
    return (r && r.books) || [];
}

const IMPORTANCE_LABELS = { key: 'ключевой', major: 'важный', minor: 'эпизодический', extra: 'фон' };

// Ручное ведение состава: важность и «вести / не вести». Нужно для сцен,
// где героев много, а модель должна держать в голове только значимых.
function castFieldHtml(st) {
    const rows = (st.order || []).filter(k => st.characters[k]).map(k => {
        const c = st.characters[k];
        const imp = IMPORTANCE_LABELS[c.importance] ? c.importance : 'minor';
        const opts = Object.entries(IMPORTANCE_LABELS).map(([v, label]) => `<option value="${v}"${imp === v ? ' selected' : ''}>${label}</option>`).join('');
        const on = c.tracked !== false;
        return `<div class="kb-cast-row${on ? '' : ' kb-cast-off'}">
            <span class="kb-cast-name" title="${esc(c.name)}">${esc(c.name)}${c.persona ? ' <small class="kb-muted">(ты)</small>' : ''}${c.pinned ? ' <span class="kb-cast-pin" title="Закреплено вручную">★</span>' : ''}</span>
            <select class="kb-select" data-kb-importance="${esc(k)}" title="Насколько персонаж важен">${opts}</select>
            <label class="kb-cast-track" title="Вести этого персонажа в дневнике"><input type="checkbox" data-kb-track="${esc(k)}"${on ? ' checked' : ''}><span>вести</span></label>
        </div>`;
    }).join('');
    return rows || '<div class="kb-muted">Пока никого — дневник заполнится после первого разбора.</div>';
}

function settingsFormHtml(variant) {
    const s = settings();
    const booksHtml = variant === 'diary' && hasChat()
        ? renderBooksField({ books: worldNames, picked: pickedBooks(), linked: linkedBooks, off: offBooks(), busy: busy || rosterBusy, hasPersona: playerActorEnabled() })
        : '';
    let forgetHtml = '';
    let castHtml = '';
    if (variant === 'diary' && hasChat()) {
        const st = currentState();
        forgetHtml = (st.order || []).filter(k => st.characters[k]).map(k => `<button type="button" class="kb-btn kb-forget-chip" data-kb-forget="${esc(k)}" title="Забыть ${esc(st.characters[k].name)}">${esc(st.characters[k].name)} <span aria-hidden="true">×</span></button>`).join('');
        const ign = ignoredNames();
        if (ign.length) forgetHtml += `<div class="kb-forget-ignored"><span class="kb-muted">Забыты навсегда:</span> ${ign.map(n => `<button type="button" class="kb-btn kb-forget-chip kb-unignore" data-kb-unignore="${esc(n)}" title="Вернуть: дневник снова будет замечать ${esc(n)}">${esc(n)} <span aria-hidden="true">↺</span></button>`).join('')}</div>`;
        castHtml = castFieldHtml(st);
    }
    const story = variant === 'diary' && hasChat()
        ? { mode: chatStory().mode, playerActor: chatStory().playerActor, resolved: storyMode(), playerOn: playerActorEnabled() }
        : null;
    return renderSettingsForm(s, { variant, profiles: profileList(), apiStatus, books: worldNames, studied: studiedBooks(), open: sectionOpen[variant], booksHtml, forgetHtml, castHtml, story, version: VERSION, updated: UPDATED });
}

function refreshForms() {
    syncSettingsForm();
    if (view === 'settings') renderPanelNow();
}

// Блок в панели расширений таверны.
function settingsHtml() {
    return `
<div class="kb-settings">
  <div class="inline-drawer">
    <div class="inline-drawer-toggle inline-drawer-header">
      <b class="kb-drawer-title"><span class="kb-dt-spark" aria-hidden="true">✦</span><span class="kb-dt-main">Клубок</span><svg class="kb-dt-ico" viewBox="0 0 40 32" aria-hidden="true"><defs><linearGradient id="kbDtGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c77dff"/><stop offset=".55" stop-color="#ff6fae"/><stop offset="1" stop-color="#ffa46b"/></linearGradient></defs><path d="M11 22.5c-4.6 0-8-3-8-6.9 0-3.6 2.9-6.4 6.6-6.8C10.7 5 14.3 2.6 18.6 2.6c3.7 0 6.9 1.8 8.4 4.6 4.6-.2 8.4 3.2 8.4 7.4 0 4.4-3.8 7.9-8.6 7.9z" fill="url(#kbDtGrad)" opacity=".22"/><path d="M11 22.5c-4.6 0-8-3-8-6.9 0-3.6 2.9-6.4 6.6-6.8C10.7 5 14.3 2.6 18.6 2.6c3.7 0 6.9 1.8 8.4 4.6 4.6-.2 8.4 3.2 8.4 7.4 0 4.4-3.8 7.9-8.6 7.9z" fill="none" stroke="url(#kbDtGrad)" stroke-width="2.2" stroke-linejoin="round"/><path d="M19.4 18.4c-3.1-2.1-5-3.8-5-6 0-1.5 1.1-2.6 2.5-2.6.9 0 1.8.5 2.5 1.4.7-.9 1.6-1.4 2.5-1.4 1.4 0 2.5 1.1 2.5 2.6 0 2.2-1.9 3.9-5 6z" fill="url(#kbDtGrad)"/><circle cx="8" cy="26.5" r="2.2" fill="url(#kbDtGrad)"/><circle cx="4" cy="30" r="1.3" fill="url(#kbDtGrad)"/></svg></b>
      <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
    </div>
    <div class="inline-drawer-content">
      <div class="kb-settings-intro">
        <span>Дневник персонажей и их связей: настроение, желания, страхи, мечта, черты и отношения.</span>
        <button type="button" class="menu_button" id="kb_set_open"><i class="fa-solid fa-book-open"></i> Открыть дневник</button>
      </div>
      <div class="kb-settings-form">${settingsFormHtml('st')}</div>
    </div>
  </div>
</div>`;
}

function syncSettingsForm() {
    const holder = document.querySelector('.kb-settings-form');
    if (!holder) return;
    holder.innerHTML = settingsFormHtml('st');
}

// Быстрые настройки на пустом дневнике: запас на ответ, сколько читать, какая модель.
const QUICK_KEYS = { budgetMode: ['auto', 'fixed'], budgetCap: null, responseLength: null, contextMessages: null, catchUpMessages: null, npcLimit: null, source: ['main', 'custom'], thinking: ['low', 'medium', 'high', 'chat'], infobar: ['on', 'off'], infobarWhere: ['all', 'last'], spoilers: ['on', 'off'] };
function onQuickSetting(spec) {
    const i = spec.indexOf(':');
    const key = spec.slice(0, i);
    const raw = spec.slice(i + 1);
    if (!(key in QUICK_KEYS)) return;
    const allowed = QUICK_KEYS[key];
    if (allowed && !allowed.includes(raw)) return;
    let value = allowed ? raw : Number(raw);
    if (!allowed && !(value > 0)) return;
    if (key === 'infobar' || key === 'spoilers') value = raw === 'on';
    const s = settings();
    s[key] = value;
    saveSettings();
    syncSettingsForm();
    if (key === 'source' && value === 'custom') return openSettingsAt('connect');
    renderPanelNow();
    if (key === 'infobar' || key === 'infobarWhere' || key === 'spoilers') renderInfobar();
}

function openSettingsAt(section) {
    sectionOpen.diary[section] = true;
    if (section === 'connect') sectionOpen.diary['connect-g0'] = true;
    view = 'settings';
    openPanel();
}

// Ручная правка состава: важность и «вести / не вести». Пишется в текущую запись дневника.
async function applyCastChange(el) {
    const impKey = el.dataset.kbImportance;
    const trkKey = el.dataset.kbTrack;
    const key = impKey || trkKey;
    if (!key) return false;
    const st = currentState();
    const c = st.characters[key];
    if (!c) return false;
    if (impKey) {
        if (!IMPORTANCE_LABELS[el.value]) return false;
        c.importance = el.value;
        c.importanceSource = 'manual';
        c.pinned = true;
    }
    if (trkKey) c.tracked = !!el.checked;
    const ok = await saveEditedState(st);
    if (ok) {
        updateInjection();
        renderAll();
    }
    return ok;
}

// Общий обработчик изменений — и для таверны, и для дневника.
async function onSettingsChanged(el) {
    const s = settings();
    if (el && el.dataset && (el.dataset.kbImportance || el.dataset.kbTrack)) {
        return applyCastChange(el);
    }
    if (el && el.dataset && el.dataset.kbStory) {
        const ok = setChatStory(el.dataset.kbStory, el.value);
        if (ok) syncSettingsForm();
        return ok;
    }
    const before = `${s.apiKind}|${s.apiEndpoint}`;
    if (!applySettingChange(s, el)) return false;
    if (el.dataset.kbSet === 'volume') {
        setVolume(s.volume);
        if (s.sound !== false) playSound('want_done', currentTheme);
    }
    if (`${s.apiKind}|${s.apiEndpoint}` !== before) {
        s.apiModels = [];
        s.apiModel = '';
        apiStatus = '';
    }
    saveSettings();
    refreshTheme();
    addFab();
    syncMenuItem();
    updateInjection();
    syncSettingsForm();
    renderAll();
    return true;
}

async function onSettingsAction(action, el) {
    const s = settings();
    if (action === 'importLegacy') {
        if (!legacyDataAvailable()) {
            notice('Старые данные «Внутреннего мира» не найдены: ни настроек, ни дневника в этом чате.', 'Клубок');
            return;
        }
        const ok = await kbDialog({
            title: 'Импорт из старого расширения',
            html: '<p class="kb-modal-text">Перенести настройки и дневник текущего чата из старого «Внутреннего мира»? Старые данные останутся на месте.</p>',
            buttons: [{ text: 'Импортировать', value: true, kind: 'main' }, { text: 'Отмена', value: null }],
        });
        if (!ok) return;
        await importLegacyAll();
        return refreshForms();
    }
    if (action === 'loadModels') {
        apiStatus = 'Загружаю список моделей…';
        refreshForms();
        try {
            if (s.apiKind !== 'gemini' && s.apiKind !== 'openrouter' && !s.apiEndpoint) throw new Error('сначала укажи адрес API');
            if (!s.apiKey && s.apiKind !== 'openai') throw new Error('сначала вставь ключ');
            s.apiModels = await fetchModels(s);
            if (!s.apiModel && s.apiModels.length) s.apiModel = s.apiModels[0];
            saveSettings();
            apiStatus = `Моделей найдено: ${s.apiModels.length}. Выбери нужную в списке.`;
        } catch (err) {
            apiStatus = 'Не загрузилось: ' + (err && err.message ? err.message : err);
        }
        return refreshForms();
    }
    if (action === 'testApi') {
        apiStatus = 'Проверяю…';
        refreshForms();
        try {
            const text = await callModel('Ответь одним словом.', 'Скажи «работает».', withBudget('test'));
            apiStatus = `✓ Работает. Модель ответила: «${String(text).trim().slice(0, 60)}»`;
        } catch (err) {
            apiStatus = '✗ Не работает: ' + (err && err.message ? err.message : err);
        }
        return refreshForms();
    }
    if (action === 'studyBook') {
        const form = el && el.closest('.kb-form');
        const sel = form && form.querySelector('select[data-kb-book]');
        const book = sel ? sel.value : '';
        if (!busy && settings().sound !== false) playSound('write', currentTheme);
        await studyLore({ mode: 'lore', book });
        return;
    }
    if (action === 'study') {
        await studyLore({ mode: 'lore' });
        openPanel();
    } else if (action === 'downloadLog') {
        const meta = safeLogMeta();
        const text = formatLogText(meta);
        const now = new Date();
        const p = n => String(n).padStart(2, '0');
        const fname = `klubok-log-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}_${p(now.getHours())}-${p(now.getMinutes())}.txt`;
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fname;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1000);
        notice('Лог скачан: ' + fname);
    } else if (action === 'copyLog') {
        const text = formatLogText(safeLogMeta());
        try {
            await navigator.clipboard.writeText(text);
            notice('Лог скопирован в буфер обмена');
        } catch {
            notice('Не удалось скопировать — воспользуйся кнопкой «Скачать лог»');
        }
    } else if (action === 'clearLog') {
        clearLogs();
        notice('Лог очищен');
        refreshForms();
    } else if (action === 'reset') {
        await resetChat();
    } else if (action === 'resetSettings') {
        await resetAllSettings();
    }
}

function safeLogMeta() {
    const s = settings();
    const r = hasChat() ? roster() : null;
    return {
        version: VERSION,
        updated: UPDATED,
        source: s.source,
        apiKind: s.source === 'custom' ? s.apiKind : 'main',
        model: modelName(s),
        budgetMode: s.budgetMode,
        budgetCap: s.budgetCap,
        responseLength: s.responseLength,
        thinking: s.thinking,
        showNpc: s.showNpc !== false,
        persona: s.persona !== false,
        multi: !!(r && r.multi),
        theme: s.theme,
        offBooks: hasChat() ? offBooks() : [],
        pickedBooks: hasChat() ? pickedBooks() : [],
    };
}

function addSettings() {
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!host || document.querySelector('.kb-settings')) return;
    host.insertAdjacentHTML('beforeend', settingsHtml());
    // шрифты для названия расширения в списке расширений таверны и общие для всех тем (записки слухов, мемы) — локально, без запросов к Google
    if (!document.querySelector('link[data-kb-title-font]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = new URL('./fonts/common.css', import.meta.url).href;
        link.dataset.kbTitleFont = '1';
        document.head.appendChild(link);
    }
    const root = host.querySelector('.kb-settings');
    root.addEventListener('change', e => onSettingsChanged(e.target));
    root.addEventListener('input', onPanelInput);
    root.addEventListener('toggle', e => rememberSection('st', e.target), true);
    root.addEventListener('click', e => {
        const b = e.target.closest('[data-kb-action]');
        if (b) onSettingsAction(b.dataset.kbAction, b);
        const l = e.target.closest('[data-kb-lang]');
        if (l) setLanguage(l.dataset.kbLang);
    });
    root.querySelector('#kb_set_open').addEventListener('click', openPanel);
}

// Все настройки — к начальным, как при установке. Записи дневников живут в чатах и не трогаются;
// изученные лорбуки и найденные НПС (rosters) — тоже записи, их оставляем.
async function resetAllSettings() {
    const c = ctx();
    const ok = await kbDialog({ title: 'Сбросить все настройки?', text: 'Тема, звуки, подключение и ключ API вернутся как были при установке. Записи дневников в чатах останутся.', buttons: [{ text: 'Сбросить', value: true, kind: 'danger' }, { text: 'Отмена', value: null }] });
    if (!ok) return;
    const old = settings();
    const fresh = mergeSettings({});
    fresh.rosters = old.rosters || {}; // изученные лорбуки и НПС — это записи, а не настройки
    for (const k of Object.keys(old)) delete old[k];
    Object.assign(old, fresh);
    saveSettings();
    refreshTheme();
    addFab();
    syncMenuItem();
    setVolume(old.volume ?? 50);
    status = 'Настройки сброшены';
    syncSettingsForm();
    updateInjection();
    renderAll();
}

async function resetChat() {
    const c = ctx();
    if (!hasChat()) return;
    const choice = await kbDialog({
        title: 'Очистить дневник этого чата?',
        text: 'Сообщения чата не пострадают. Можешь оставить настроенный календарь или сбросить всё целиком.',
        buttons: [
            { text: 'Очистить всё (и календарь)', value: 'all', kind: 'danger' },
            { text: 'Только записи (календарь оставить)', value: 'diary', kind: 'main' },
            { text: 'Отмена', value: null },
        ],
    });
    if (choice !== 'all' && choice !== 'diary') return;
    for (const m of c.chat || []) {
        if (m && m.extra) delete m.extra[META_KEY];
        for (const sw of (m && m.swipe_info) || []) if (sw && sw.extra) delete sw.extra[META_KEY];
    }
    if (choice === 'all') {
        clearChatClock(c);
        c.chatMetadata[META_KEY] = { base: null, counter: 0 };
    } else {
        c.chatMetadata[META_KEY] = { base: null, counter: 0, calendar: (c.chatMetadata[META_KEY] || {}).calendar };
    }
    invalidateCardFillCache();
    await c.saveChat();
    c.saveMetadataDebounced?.();
    view = '';
    status = choice === 'all' ? 'Дневник и календарь очищены' : 'Дневник очищен';
    updateInjection();
    renderAll();
}

function registerCommands() {
    try {
        const { SlashCommandParser, SlashCommand } = ctx();
        if (!SlashCommandParser || !SlashCommand) return;
        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'klubok',
            callback: async () => { await openPanel(); return ''; },
            helpString: 'Открыть дневник «Клубок».',
        }));
        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'klubok-update',
            callback: async () => {
                const id = lastBotMessageId();
                if (id >= 0) await analyze(id, { manual: true });
                return '';
            },
            helpString: 'Обновить «Клубок» по последнему ответу.',
        }));
        const timeCmd = {
            callback: async (_args, value) => {
                const now = clockNow();
                const arg = String(value || '').trim();
                if (!arg) {
                    if (!now || !now.cal || !now.t) { notice('Часы сцены ещё не заведены: открой дневник и поставь время.'); return ''; }
                    return `${fmtDate(now.cal, now.t)}, ${fmtTime(now.t)}`;
                }
                const cal = (now && now.cal) || normCalendar({ type: 'greg', source: 'user' });
                const nt = parseClockCommand(cal, now && now.t, arg);
                if (!nt) { notice('Не поняла время. Примеры: +2ч, +3д, 14:30, 1996-10-08, утро.'); return ''; }
                setClockManual(nt);
                return `${fmtDate(cal, nt)}, ${fmtTime(nt)}`;
            },
            helpString: 'Часы сцены «Внутреннего мира»: /время +2ч, /время +3д, /время 14:30, /время 1996-10-08, /время утро. Без аргумента — показать время.',
        };
        SlashCommandParser.addCommandObject(SlashCommand.fromProps(Object.assign({ name: 'время', aliases: ['kb-time'] }, timeCmd)));
    } catch (e) {
        console.warn('[Клубок] команды не добавлены', e);
    }
}

async function onChatChanged() {
    runId++;
    if (abortCtl) abortCtl.abort();
    abortCtl = null;
    pending = null;
    busy = false;
    activeAnalyze = null;
    rosterBusy = false;
    dreamBusy = false;
    shopBusy = false;
    wishBusy = '';
    noteBusy = '';
    busyKind = '';
    clockBusy = false;
    attrFilling = false;
    setLive(null);
    historyCache.key = '';
    invalidateCardFillCache();
    view = '';
    status = '';
    clockMonth = null;
    clockOpen = false;
    clockSetOpen = false;
    clockCalOpen = false;
    clockCalDraft = null;
    clockDraft = null;
    await loadWorldNames();
    syncSettingsForm();
    refreshTheme();
    updateInjection();
    renderAll();
}

function init() {
    logInfo('app', 'Расширение загружено', { version: VERSION, updated: UPDATED });
    const c = ctx();
    const ev = c.eventTypes || c.event_types;
    settings();
    addButtons();
    addSettings();
    registerCommands();
    c.eventSource.on(ev.MESSAGE_RECEIVED, onMessageReceived);
    c.eventSource.on(ev.GENERATION_STARTED, onGenerationStarted);
    c.eventSource.on(ev.CHAT_CHANGED, onChatChanged);
    c.eventSource.on(ev.MESSAGE_SWIPED, mesId => {
        const id = Number(mesId);
        if (busy && activeAnalyze && activeAnalyze.mesId === id && !activeAnalyze.manual && abortCtl) {
            const mes = (ctx().chat || [])[id];
            const curSid = mes && typeof mes.swipe_id === 'number' ? mes.swipe_id : 0;
            if (curSid !== activeAnalyze.sid && recordOf(mes)) {
                try { abortCtl.abort(); } catch { /* прерываем устаревший свайп */ }
            }
        }
        updateInjection();
        renderAll();
    });
    c.eventSource.on(ev.MESSAGE_DELETED, () => { pruneChatExtras(); updateInjection(); renderAll(); });
    // теги влияния и инфоблок живут рядом с сообщениями: перерисовываем, когда таверна дорисовала чат
    // таверна шлёт событие на каждое дорисованное сообщение (при подгрузке истории — десятки подряд):
    // собираем их в одну перерисовку, иначе на длинном чате прокрутка вверх подлагивает
    let chatBitsTimer = 0;
    const redrawChatBits = () => {
        clearTimeout(chatBitsTimer);
        chatBitsTimer = setTimeout(() => { try { renderDiagAll(); renderInfobar(); } catch { /* без тегов */ } }, 80);
    };
    for (const name of ['CHARACTER_MESSAGE_RENDERED', 'USER_MESSAGE_RENDERED', 'MORE_MESSAGES_LOADED', 'MESSAGE_EDITED', 'MESSAGE_UPDATED', 'CHAT_LOADED']) {
        if (ev[name]) c.eventSource.on(ev[name], redrawChatBits);
    }
    document.querySelectorAll('#chat .kb-badge').forEach(b => b.remove());
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) closePanel(); });
    // «Аська» на телефоне: наведения нет, поэтому смайлик оживает от касания
    // (дневник живёт в теневом DOM — настоящий элемент под пальцем берём из composedPath)
    document.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse') return;
        const t0 = (e.composedPath && e.composedPath()[0]) || e.target;
        if (!t0 || !t0.closest) return;
        const host = t0.closest('.kb-smile, .kb-npc, .kb-tab, .kb-npc-sticker, .kb-feel, .kb-toast-card, .kb-mood-word, .kb-dossier-face, .kb-panel li');
        if (!host) return;
        playSmiles(host);
        // нажали на вкладку или карточку НПС — страница сейчас перерисуется: оживим смайлик и на новой
        const v = host.closest('[data-kb-view]');
        if (v) smilePlay = { view: v.dataset.kbView, until: Date.now() + 3500 };
    }, { passive: true, capture: true });
    onChatChanged();
    watchLegacyExtension();
}

jQuery(() => {
    try {
        init();
    } catch (e) {
        console.error('[Клубок] не запустилось', e);
        logError('app', 'Ошибка запуска расширения', { err: e });
    }
});
