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

// Явные отношения — то, что игрок видит как «кто они друг другу», а не только шкалы.
// Ключ хранится в ребре, подпись — общая для показа, промпта и выпадающего списка.
export const RELATION_KINDS = {
    family: 'семья',
    spouse: 'супруги',
    friends: 'друзья',
    best: 'лучшие друзья',
    lovers: 'любовники',
    crush: 'влюблённость',
    exes: 'бывшие',
    colleagues: 'коллеги',
    mentor: 'наставник и ученик',
    rivals: 'соперники',
    enemies: 'враги',
    neighbors: 'соседи',
    acquaintances: 'знакомые',
    custom: 'своё',
};

export function storyOf(state) {
    if (!state || typeof state !== 'object') return { mode: 'single', playerActor: 'on', personaId: null };
    if (!state.story || typeof state.story !== 'object') state.story = {};
    const st = state.story;
    if (!st.mode) st.mode = 'single';
    if (st.playerActor !== 'on' && st.playerActor !== 'off') st.playerActor = 'on';
    if (!('personaId' in st)) st.personaId = null;
    return st;
}

export function playerActorOn(state) {
    return storyOf(state).playerActor !== 'off';
}

// Важность актёра: key — сюжетный, major — заметный, minor — эпизодический,
// extra — массовка/фон (в дневник попадает, но модель его не ведёт).
export const IMPORTANCE_RANK = { key: 3, major: 2, minor: 1, extra: 0 };

export function importanceRank(c) {
    if (!c) return 0;
    return IMPORTANCE_RANK[c.importance] ?? 1;
}

// tracked: false — игрок убрал персонажа из ведения. Его данные остаются,
// но он не идёт в промпты и анализ. pinned: true — важность закреплена вручную.
export function isTracked(c) {
    return !!c && c.tracked !== false;
}

export function setStory(state, patch = {}) {
    if (!state || typeof state !== 'object') return null;
    const st = storyOf(state);
    if (patch.mode) st.mode = patch.mode;
    if (patch.playerActor === 'on' || patch.playerActor === 'off') st.playerActor = patch.playerActor;
    if (patch.personaId !== undefined) st.personaId = patch.personaId;
    if (st.playerActor === 'off') st.personaId = null;
    return st;
}

// Кто сейчас в сцене: список id актёров. Пустой список — «сцена не отмечена».
export function sceneOf(state) {
    if (!state || typeof state !== 'object') return { present: [], at: null };
    if (!state.graph || typeof state.graph !== 'object') state.graph = emptyGraph();
    if (!state.graph.scene || typeof state.graph.scene !== 'object') state.graph.scene = { present: [], at: null };
    if (!Array.isArray(state.graph.scene.present)) state.graph.scene.present = [];
    return state.graph.scene;
}

// Отметить сцену по именам/ключам. Возвращает список id, которые удалось разрешить.
export function setScene(state, names, at = null) {
    if (!validState(state)) return [];
    migrateState(state);
    const ids = [];
    for (const n of names || []) {
        const found = findActor(state, n);
        if (found && found.char.id && !ids.includes(found.char.id)) ids.push(found.char.id);
    }
    const sc = sceneOf(state);
    sc.present = ids;
    sc.at = at;
    return ids;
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
        // Ручную важность не трогаем. Модель может поднять её вслед за ролью в сюжете:
        // «ключевой» НПС не должен навсегда остаться эпизодическим.
        if (c.importanceSource !== 'manual' && !c.pinned && (c.role === 'key' || c.role === 'major')
            && (IMPORTANCE_RANK[c.role] || 0) > (IMPORTANCE_RANK[c.importance] || 0)) {
            c.importance = c.role;
        }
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
    if (story.playerActor === 'off') {
        // Игрок — режиссёр, персона игрока не ведётся: указатель на неё не нужен.
        story.personaId = null;
    } else if (persona) {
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
    if (!g.seeded && story.playerActor !== 'off' && persona && persona.id) {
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
    if (persona && persona.id && story.playerActor !== 'off') g.seeded = true;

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
    const isNew = !state.graph.edges[id];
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
    // Новая встречная стрелка наследует явное отношение пары, чтобы «семья» не терялась.
    if (isNew && !next.kind) {
        const rev = state.graph.edges[edgeKey(b.char.id, a.char.id)];
        if (rev && rev.kind) {
            next.kind = rev.kind;
            if (rev.kindText) next.kindText = rev.kindText;
        }
    }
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

// Явная подпись связи: «семья», «друзья», «любовники»… Может быть задана на одном
// направлении, а показываться и на встречном — для этого смотрим обратное ребро.
export function relationKindOf(state, edge) {
    if (!edge) return { key: '', text: '', label: '' };
    let key = edge.kind || '';
    let text = edge.kindText || '';
    if (!key && validState(state) && state.graph && state.graph.edges) {
        const rev = state.graph.edges[edgeKey(edge.to, edge.from)];
        if (rev) {
            key = rev.kind || '';
            text = rev.kindText || '';
        }
    }
    const label = key === 'custom' ? (text || 'своё') : (RELATION_KINDS[key] || '');
    return { key, text, label };
}

// Ручная установка явного отношения. Зеркалим на встречное ребро, если оно уже есть:
// «они семья» — свойство пары, а не одной стрелки.
export function setRelationKind(state, fromName, toName, kind, text = '') {
    if (!validState(state)) return null;
    migrateState(state);
    const a = findActor(state, fromName);
    const b = findActor(state, toName);
    if (!a || !b || a.char === b.char) return null;
    const key = String(kind || '').trim().slice(0, 32);
    const label = key === 'custom' ? String(text || '').trim().slice(0, 60) : '';
    const edge = upsertEdge(state, a.char.id, b.char.id, {});
    if (!edge) return null;
    if (key) {
        edge.kind = key;
        if (key === 'custom') edge.kindText = label; else delete edge.kindText;
    } else {
        delete edge.kind;
        delete edge.kindText;
    }
    const rev = state.graph.edges[edgeKey(b.char.id, a.char.id)];
    if (rev) {
        if (key) {
            rev.kind = key;
            if (key === 'custom') rev.kindText = label; else delete rev.kindText;
        } else {
            delete rev.kind;
            delete rev.kindText;
        }
    }
    return edge;
}

// Ручной ввод абсолютного значения шкалы (вместо многократных − / +).
export function setRelationValue(state, fromName, toName, axis, value) {
    if (!validState(state) || !['friend', 'romance', 'trust'].includes(axis)) return null;
    migrateState(state);
    const a = findActor(state, fromName);
    const b = findActor(state, toName);
    if (!a || !b || a.char === b.char) return null;
    const edge = upsertEdge(state, a.char.id, b.char.id, {});
    if (!edge) return null;
    const lo = axis === 'friend' ? -100 : 0;
    edge[axis] = clamp(value, lo, 100, Number(edge[axis]) || 0);
    edge.manualAxes = Object.assign({}, edge.manualAxes || {}, { [axis]: true });
    return edge;
}

// Личная заметка игрока о связи. Модель её не перезаписывает: её текст живёт в note,
// а why остаётся описанием от разбора.
export function setRelationNote(state, fromName, toName, text) {
    if (!validState(state)) return null;
    migrateState(state);
    const a = findActor(state, fromName);
    const b = findActor(state, toName);
    if (!a || !b || a.char === b.char) return null;
    const edge = upsertEdge(state, a.char.id, b.char.id, {});
    if (!edge) return null;
    const note = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 240);
    if (note) edge.note = note; else delete edge.note;
    return edge;
}

// Нормализовать шаг чувства: друг/романтика/доверие. friend — от -100, остальные от 0.
export function applyRelationStep(state, fromName, toName, axis, delta, opts = {}) {
    if (!validState(state) || !['friend', 'romance', 'trust'].includes(axis)) return null;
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
    const lo = axis === 'friend' ? -100 : 0;
    const cur = Number(prev[axis]) || 0;
    const next = Object.assign({}, prev, {
        [axis]: clamp(cur + (Number(delta) || 0), lo, 100, cur),
        updatedAt: Number.isInteger(opts.mesId) ? opts.mesId : (prev.updatedAt ?? null),
    });
    if (opts.why) next.why = String(opts.why).slice(0, 240);
    next.manualAxes = Object.assign({}, next.manualAxes || {}, { [axis]: true });
    state.graph.edges[id] = next;
    return next;
}

// Применить отношения, которые вернула модель:
// [{ from, to, df, dr, dt, why }] или абсолютные friend/romance/trust.
// df/dr/dt — шаг чувства к текущему значению, поэтому отношения не переписываются с нуля.
export function applyRelations(state, list, opts = {}) {
    if (!validState(state)) return [];
    migrateState(state);
    const done = [];
    for (const r of Array.isArray(list) ? list : []) {
        if (!r || !r.from || !r.to) continue;
        const a = findActor(state, r.from);
        const b = findActor(state, r.to);
        if (!a || !b || a.char === b.char) continue;
        // отношение к игроку ведут impression/rel, граф — только связи между персонажами
        if (a.char.persona || b.char.persona) continue;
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
        const next = Object.assign({}, prev);
        let changed = false;
        const manual = next.manualAxes || {};
        const axes = [['friend', 'df', -100], ['romance', 'dr', 0], ['trust', 'dt', 0]];
        for (const [axis, dk, lo] of axes) {
            // Ручную правку модели не откатывают: шкала закреплена, пока игрок не снимет замок.
            if (manual[axis] && !opts.force) continue;
            const d = Number(r[dk]);
            const abs = Number(r[axis]);
            if (Number.isFinite(d) && d !== 0) {
                next[axis] = clamp((Number(next[axis]) || 0) + d, lo, 100, Number(next[axis]) || 0);
                changed = true;
            } else if (Number.isFinite(abs)) {
                next[axis] = clamp(abs, lo, 100, Number(next[axis]) || 0);
                changed = true;
            }
        }
        if (r.why) { next.why = String(r.why).slice(0, 240); changed = true; }
        if (r.visibility === 'public' || r.visibility === 'private') { next.visibility = r.visibility; changed = true; }
        if (!changed) continue;
        next.updatedAt = Number.isInteger(opts.mesId) ? opts.mesId : (prev.updatedAt ?? null);
        state.graph.edges[id] = next;
        done.push({ id, from: a.char.name, to: b.char.name });
    }
    return done;
}

// Связи внутри отмеченной сцены (или все, если сцена пустая). Для подсказки модели и вкладки «Клубок».
export function sceneEdges(state, opts = {}) {
    if (!validState(state) || !state.graph || !state.graph.edges) return [];
    const chars = state.characters;
    const byId = {};
    for (const key of Object.keys(chars)) {
        const c = chars[key];
        if (c && c.id) byId[c.id] = { key, c };
    }
    const present = Array.isArray(state.graph.scene && state.graph.scene.present) ? state.graph.scene.present : [];
    const only = opts.onlyPresent && present.length ? new Set(present) : null;
    const out = [];
    for (const [id, e] of Object.entries(state.graph.edges)) {
        if (!e || typeof e !== 'object') continue;
        const a = byId[e.from];
        const b = byId[e.to];
        if (!a || !b) continue;
        if (only && (!only.has(e.from) || !only.has(e.to))) continue;
        if (opts.skipPersona && (a.c.persona || b.c.persona)) continue;
        if (!isTracked(a.c) || !isTracked(b.c)) continue;
        out.push({ id, edge: e, from: a.c, to: b.c, fromKey: a.key, toKey: b.key });
    }
    return out;
}

// Удалить ребро по направлению (ручной редактор).
export function removeEdge(state, fromName, toName) {
    if (!validState(state) || !state.graph) return false;
    const a = findActor(state, fromName);
    const b = findActor(state, toName);
    if (!a || !b) return false;
    const id = edgeKey(a.char.id, b.char.id);
    if (!state.graph.edges[id]) return false;
    delete state.graph.edges[id];
    return true;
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
