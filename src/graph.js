// Клубок: актёры и направленные связи между ними.
//
// Старый дневник хранил отношение каждого персонажа к игроку (impression/rel/chem).
// Здесь появляется второй слой: кто с кем в сцене и что они чувствуют друг к другу.
// Формат специально «теневой»: на этапе 0 он только читает старые данные и дописывает
// стабильные id/важность/рёбра, но не меняет ни промпты, ни вид дневника.
//
// Правило: id актёра назначается один раз и дальше не меняется. Имя — лишь подпись,
// поэтому переименование персонажа не рвёт связи.

export const GRAPH_VERSION = 2;

const TRANSLIT = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i',
    к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
    х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

export function actorSlug(name) {
    const src = String(name || '').toLowerCase();
    let out = '';
    for (const ch of src) out += Object.hasOwn(TRANSLIT, ch) ? TRANSLIT[ch] : ch;
    out = out.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
    return out || 'actor';
}

export function actorId(name) {
    return 'a_' + actorSlug(name);
}

export function emptyGraph() {
    return {
        edges: {},
        bonds: {},
        scene: { present: [], at: null },
    };
}

function clamp(v, lo, hi, def = 0) {
    const n = Number(v);
    if (!Number.isFinite(n)) return def;
    return Math.min(hi, Math.max(lo, Math.round(n)));
}

function validState(state) {
    return !!(state && typeof state === 'object' && state.characters && typeof state.characters === 'object');
}

// Ищет запись персонажа по id, имени или алиасу.
export function findActor(state, name) {
    if (!validState(state) || name === undefined || name === null || name === '') return null;
    const needle = String(name).trim().toLowerCase();
    const chars = state.characters;
    for (const key of Object.keys(chars)) {
        const c = chars[key];
        if (!c) continue;
        if (c.id && String(c.id).toLowerCase() === needle) return { key, char: c };
    }
    for (const key of Object.keys(chars)) {
        const c = chars[key];
        if (!c) continue;
        if (String(key).toLowerCase() === needle) return { key, char: c };
        if (String(c.name || '').toLowerCase() === needle) return { key, char: c };
        if (Array.isArray(c.aliases) && c.aliases.some(a => String(a).toLowerCase() === needle)) return { key, char: c };
    }
    return null;
}

function nextFreeId(used, name) {
    const base = actorId(name);
    let id = base;
    let n = 2;
    while (used.has(id)) id = `${base}_${n++}`;
    used.add(id);
    return id;
}

// Миграция к схеме v2. Идемпотентна: повторный вызов ничего не ломает и не создаёт
// второй набор рёбер. Возвращает тот же объект (мутирует), чтобы её можно было
// вызывать прямо на загруженном состоянии.
export function migrateState(state, opts = {}) {
    if (!validState(state)) return state;
    state.v = GRAPH_VERSION;

    const chars = state.characters;
    if (!Array.isArray(state.order)) state.order = Object.keys(chars);

    // 1. Стабильные id и пользовательские поля актёра.
    const used = new Set();
    for (const c of Object.values(chars)) if (c && c.id) used.add(c.id);
    for (const key of state.order) {
        const c = chars[key];
        if (!c || typeof c !== 'object') continue;
        if (!c.id) c.id = nextFreeId(used, c.name || key);
        if (!Array.isArray(c.aliases)) c.aliases = [];
        if (!c.kind) c.kind = 'person';
        if (!c.importance) {
            c.importance = c.role === 'key' || c.role === 'major' ? c.role : (c.persona ? 'major' : 'minor');
        }
        if (!c.importanceSource) c.importanceSource = 'model';
        if (typeof c.pinned !== 'boolean') c.pinned = false;
        if (typeof c.tracked !== 'boolean') c.tracked = true;
        if (!c.manual || typeof c.manual !== 'object') c.manual = {};
    }

    // 2. История: есть ли персонаж игрока и какая это карточка.
    if (!state.story || typeof state.story !== 'object') state.story = {};
    const story = state.story;
    const persona = state.order.map(k => chars[k]).find(c => c && c.persona) || null;
    story.mode = opts.mode || story.mode || 'single';
    if (opts.playerActor === 'on' || opts.playerActor === 'off') story.playerActor = opts.playerActor;
    if (story.playerActor !== 'on' && story.playerActor !== 'off') story.playerActor = 'on';
    if (persona) {
        story.personaId = persona.id;
    } else {
        // Персоны нет — это легальное состояние, а не «сломанная» ссылка.
        story.personaId = null;
    }

    // 3. Граф.
    if (!state.graph || typeof state.graph !== 'object') state.graph = emptyGraph();
    const g = state.graph;
    if (!g.edges || typeof g.edges !== 'object') g.edges = {};
    if (!g.bonds || typeof g.bonds !== 'object') g.bonds = {};
    if (!g.scene || typeof g.scene !== 'object') g.scene = { present: [], at: null };
    if (!Array.isArray(g.scene.present)) g.scene.present = [];
    if (typeof g.seeded !== 'boolean') g.seeded = false;

    // 4. Один раз переносим старые «отношения к игроку» в рёбра персона → игрок.
    // Дальше рёбра ведёт уже новый код, и миграция не должна их перезаписывать.
    if (!g.seeded && persona && persona.id) {
        for (const key of state.order) {
            const c = chars[key];
            if (!c || c === persona || c.persona) continue;
            const rel = c.rel && typeof c.rel === 'object' ? c.rel : null;
            const impression = c.impression || '';
            const attitude = c.attitude || '';
            const chem = c.chem || null;
            if (!rel && !impression && !attitude && !chem) continue;
            const id = `${c.id}>${persona.id}`;
            g.edges[id] = {
                from: c.id,
                to: persona.id,
                friend: clamp(rel && rel.friend, -100, 100, 0),
                romance: clamp(rel && rel.romance, 0, 100, 0),
                trust: 0,
                chem: chem || null,
                visibility: 'private',
                manualAxes: {},
                history: [],
                legacy: { impression, attitude },
                updatedAt: null,
            };
        }
        g.seeded = true;
    }
    // Пока персоны в истории не было, сеять рёбра не из чего: оставляем флаг снятым,
    // чтобы первое же появление персоны перенесло старые «отношения к игроку» в граф.
    if (persona && persona.id) g.seeded = true;

    return state;
}

// Сводка для отладки и будущей вкладки «Клубок». Ничего не меняет.
export function graphSummary(state) {
    if (!validState(state) || !state.graph) return { actors: 0, edges: 0, bonds: 0, present: 0, playerActor: 'off' };
    const edges = state.graph.edges || {};
    return {
        actors: Object.keys(state.characters).length,
        edges: Object.keys(edges).length,
        bonds: Object.keys(state.graph.bonds || {}).length,
        present: Array.isArray(state.graph.scene && state.graph.scene.present) ? state.graph.scene.present.length : 0,
        playerActor: (state.story && state.story.playerActor) || 'off',
    };
}

function edgeKey(fromId, toId) {
    return `${fromId}>${toId}`;
}

// Создаёт или дополняет ребро A → B. Удобно и для будущего ручного редактора.
// patch может содержать friend/romance/trust/visibility/history и т.п.
export function upsertEdge(state, fromName, toName, patch = {}) {
    if (!validState(state)) return null;
    migrateState(state);
    const a = findActor(state, fromName);
    const b = findActor(state, toName);
    if (!a || !b || a.char === b.char) return null;
    const id = edgeKey(a.char.id, b.char.id);
    const prev = state.graph.edges[id] || {
        from: a.char.id,
        to: b.char.id,
        friend: 0,
        romance: 0,
        trust: 0,
        chem: null,
        visibility: 'private',
        manualAxes: {},
        history: [],
        updatedAt: null,
    };
    const next = Object.assign({}, prev, patch);
    next.from = a.char.id;
    next.to = b.char.id;
    for (const k of ['friend', 'romance', 'trust']) {
        if (k in patch) next[k] = clamp(patch[k], k === 'friend' ? -100 : 0, 100, prev[k] || 0);
    }
    if (!Array.isArray(next.history)) next.history = [];
    if (!next.manualAxes || typeof next.manualAxes !== 'object') next.manualAxes = {};
    state.graph.edges[id] = next;
    return next;
}

export function getEdge(state, fromName, toName) {
    if (!validState(state) || !state.graph || !state.graph.edges) return null;
    const a = findActor(state, fromName);
    const b = findActor(state, toName);
    if (!a || !b) return null;
    return state.graph.edges[edgeKey(a.char.id, b.char.id)] || null;
}

// Слияние дублей: «Ева» + «Eva». Переносит алиасы и все рёбра на целевую запись.
export function mergeActors(state, fromName, intoName) {
    if (!validState(state)) return false;
    migrateState(state);
    const src = findActor(state, fromName);
    const dst = findActor(state, intoName);
    if (!src || !dst || src.key === dst.key) return false;
    const srcId = src.char.id;
    const dstId = dst.char.id;
    const aliases = new Set([...(dst.char.aliases || []), src.char.name, ...(src.char.aliases || [])].filter(Boolean));
    aliases.delete(dst.char.name);
    dst.char.aliases = [...aliases];
    const g = state.graph;
    for (const [k, e] of Object.entries(g.edges)) {
        if (!e || typeof e !== 'object') continue;
        if (e.from === srcId) e.from = dstId;
        if (e.to === srcId) e.to = dstId;
        if (e.from === e.to) { delete g.edges[k]; continue; }
        const nk = edgeKey(e.from, e.to);
        if (nk !== k) { delete g.edges[k]; g.edges[nk] = e; }
    }
    for (const [k, b] of Object.entries(g.bonds || {})) {
        if (!b || typeof b !== 'object') continue;
        const parts = String(k).split('|');
        if (parts.includes(srcId)) {
            delete g.bonds[k];
            g.bonds[parts.map(p => (p === srcId ? dstId : p)).join('|')] = b;
        }
    }
    delete state.characters[src.key];
    state.order = state.order.filter(k => k !== src.key);
    if (state.story && state.story.personaId === srcId) state.story.personaId = dstId;
    return true;
}
