import assert from 'node:assert/strict';
import {
    GRAPH_VERSION, actorId, emptyGraph, migrateState, graphSummary,
    findActor, upsertEdge, getEdge, mergeActors,
    storyOf, setStory, playerActorOn, sceneOf, setScene, importanceRank, isTracked,
    applyRelations, applyRelationStep, removeEdge, sceneEdges,
    RELATION_KINDS, relationKindOf, setRelationKind, setRelationValue, setRelationNote,
} from '../src/graph.js';
import { emptyState, buildInjection, compactState, buildSystemPrompt, parseRelations, settleMood, mergeDream } from '../src/core.js';
import { renderPanel } from '../src/render.js';

let passed = 0;
function test(name, fn) {
    try {
        fn();
    } catch (e) {
        console.error('ПРОВАЛ:', name);
        throw e;
    }
    passed++;
}

function legacyState() {
    const st = emptyState();
    st.characters['Анна'] = {
        name: 'Анна',
        role: 'key',
        impression: 'настороженно',
        attitude: 'держит дистанцию',
        rel: { friend: 35, romance: 0 },
        chem: 'neutral',
    };
    st.characters['Марк'] = {
        name: 'Марк',
        role: 'minor',
        impression: 'дружелюбно',
        rel: { friend: 60, romance: 20 },
    };
    st.characters['Ты'] = { name: 'Ты', persona: true };
    st.order = ['Ты', 'Анна', 'Марк'];
    return st;
}

test('id актёра стабилен и не зависит от регистра/пробелов', () => {
    assert.equal(actorId('Анна'), 'a_anna');
    assert.equal(actorId('  Anna  '), 'a_anna');
    assert.equal(actorId('Ева-Мария'), 'a_eva_mariya');
});

test('миграция дописывает схему v2, не трогая старые поля', () => {
    const st = legacyState();
    migrateState(st);
    assert.equal(st.v, GRAPH_VERSION);
    assert.equal(st.story.mode, 'single');
    assert.equal(st.story.playerActor, 'on');
    assert.equal(st.story.personaId, st.characters['Ты'].id);
    assert.equal(st.characters['Анна'].rel.friend, 35);
    assert.equal(st.characters['Анна'].impression, 'настороженно');
    assert.equal(st.characters['Анна'].kind, 'person');
    assert.equal(st.characters['Анна'].importance, 'key');
    assert.equal(st.characters['Марк'].importance, 'minor');
    assert.equal(st.characters['Ты'].importance, 'major');
});

test('рёбра персона → игрок переносятся один раз', () => {
    const st = legacyState();
    migrateState(st);
    const id = st.characters['Ты'].id;
    const anna = st.characters['Анна'].id;
    const edge = st.graph.edges[`${anna}>${id}`];
    assert.ok(edge, 'ребро Анна → Ты есть');
    assert.equal(edge.friend, 35);
    assert.equal(edge.romance, 0);
    assert.equal(edge.legacy.impression, 'настороженно');
    assert.equal(edge.visibility, 'private');

    // Повторная миграция не должна затирать ручные правки
    edge.friend = 10;
    migrateState(st);
    assert.equal(st.graph.edges[`${anna}>${id}`].friend, 10);
    assert.equal(Object.keys(st.graph.edges).length, 2);
});

test('findActor ищет по id, имени и алиасу', () => {
    const st = legacyState();
    migrateState(st);
    const anna = st.characters['Анна'];
    anna.aliases = ['Аня'];
    assert.equal(findActor(st, anna.id).key, 'Анна');
    assert.equal(findActor(st, 'Анна').key, 'Анна');
    assert.equal(findActor(st, 'аня').key, 'Анна');
    assert.equal(findActor(st, 'нет такой'), null);
});

test('upsertEdge создаёт и обновляет направленное ребро', () => {
    const st = legacyState();
    migrateState(st);
    const e = upsertEdge(st, 'Анна', 'Марк', { friend: 20, romance: 5 });
    assert.ok(e);
    assert.equal(getEdge(st, 'Анна', 'Марк').friend, 20);
    assert.equal(getEdge(st, 'Марк', 'Анна'), null, 'обратное ребро не создаётся само');
    upsertEdge(st, 'Анна', 'Марк', { friend: 150, trust: -20 });
    assert.equal(getEdge(st, 'Анна', 'Марк').friend, 100);
    assert.equal(getEdge(st, 'Анна', 'Марк').trust, 0);
});

test('mergeActors переносит алиасы и рёбра', () => {
    const st = legacyState();
    migrateState(st);
    st.characters['Ева'] = { name: 'Ева' };
    st.characters['Eva'] = { name: 'Eva' };
    st.order.push('Ева', 'Eva');
    migrateState(st);
    upsertEdge(st, 'Eva', 'Анна', { friend: 40 });
    const before = graphSummary(st).edges;
    assert.equal(mergeActors(st, 'Eva', 'Ева'), true);
    assert.equal(st.characters['Eva'], undefined);
    assert.ok(st.characters['Ева'].aliases.includes('Eva'));
    assert.equal(graphSummary(st).edges, before);
    assert.ok(getEdge(st, 'Ева', 'Анна'));
});

test('состояние без персоны остаётся легальным', () => {
    const st = emptyState();
    st.characters['Мир'] = { name: 'Мир' };
    st.order = ['Мир'];
    migrateState(st, { mode: 'gm' });
    assert.equal(st.story.mode, 'gm');
    assert.equal(st.story.personaId, null);
    // Персоны ещё не было — рёбра не сеем, чтобы перенести их при её появлении.
    assert.equal(st.graph.seeded, false);
    assert.equal(Object.keys(st.graph.edges).length, 0);
    assert.deepEqual(graphSummary(st), { actors: 1, edges: 0, bonds: 0, present: 0, playerActor: 'on' });
});

test('emptyGraph не разделяет объекты между состояниями', () => {
    const a = emptyGraph();
    const b = emptyGraph();
    a.edges.x = 1;
    assert.equal(b.edges.x, undefined);
});

test('режиссёрский режим не заводит персону и не сеет рёбра', () => {
    const st = legacyState();
    migrateState(st, { playerActor: 'off' });
    assert.equal(st.story.playerActor, 'off');
    assert.equal(st.story.personaId, null);
    assert.equal(st.graph.seeded, false);
    assert.equal(Object.keys(st.graph.edges).length, 0);
    assert.equal(playerActorOn(st), false);
});

test('storyOf и setStory нормализуют режим', () => {
    const st = emptyState();
    setStory(st, { mode: 'gm', playerActor: 'off', personaId: 'x' });
    assert.equal(st.story.mode, 'gm');
    assert.equal(st.story.playerActor, 'off');
    assert.equal(st.story.personaId, null, 'без персоны указатель не нужен');
    setStory(st, { playerActor: 'on' });
    assert.equal(playerActorOn(st), true);
    assert.equal(storyOf(st).mode, 'gm', 'режим не сбрасывается');
});

test('setScene отмечает присутствующих по именам', () => {
    const st = legacyState();
    migrateState(st);
    const ids = setScene(st, ['Анна', 'Ты', 'нет такой'], 7);
    assert.deepEqual(ids, [st.characters['Анна'].id, st.characters['Ты'].id]);
    assert.equal(st.graph.scene.present.length, 2);
    assert.equal(sceneOf(st).at, 7);
    setScene(st, [], 8);
    assert.deepEqual(sceneOf(st).present, []);
    assert.equal(sceneOf(st).at, 8);
});

test('важность и tracked читаются из актёра', () => {
    assert.equal(importanceRank({ importance: 'key' }), 3);
    assert.equal(importanceRank({ importance: 'major' }), 2);
    assert.equal(importanceRank({ importance: 'extra' }), 0);
    assert.equal(importanceRank({}), 1);
    assert.equal(isTracked({}), true);
    assert.equal(isTracked({ tracked: false }), false);
});

test('модель поднимает важность вслед за ролью, ручную — не трогает', () => {
    const st = legacyState();
    migrateState(st);
    assert.equal(st.characters['Марк'].importance, 'minor');
    st.characters['Марк'].role = 'key';
    migrateState(st);
    assert.equal(st.characters['Марк'].importance, 'key');
    st.characters['Марк'].importance = 'minor';
    st.characters['Марк'].importanceSource = 'manual';
    st.characters['Марк'].pinned = true;
    migrateState(st);
    assert.equal(st.characters['Марк'].importance, 'minor', 'ручную важность миграция не перебивает');
});

test('untracked персонаж не попадает в промпты', () => {
    const st = emptyState();
    st.characters['Анна'] = { name: 'Анна', mood: 'рада', tracked: false };
    st.characters['Марк'] = { name: 'Марк', mood: 'зол' };
    st.order = ['Анна', 'Марк'];
    const inj = buildInjection(st, { mood: true }, 'Ты');
    assert.ok(!inj.includes('Анна'));
    assert.ok(inj.includes('Марк'));
    const comp = compactState(st, { mood: true }, null);
    assert.ok(!comp.includes('Анна'));
    assert.ok(comp.includes('Марк'));
});

test('промпт мира/режиссёра исключает карточку и игрока из персонажей', () => {
    const settings = {
        modules: { mood: true, wants: true, fears: true, dream: true, traits: true, ptype: true, impression: true, attraction: false, life: true },
        maxChars: 4, language: 'русском', showNpc: true,
    };
    const sys = buildSystemPrompt(settings, {
        botName: 'Мир', userName: 'Режиссёр', mainNames: [], trackNames: [],
        trackPersona: false, gm: true, director: true, messages: ['#1 Мир: сцена'],
    });
    assert.ok(sys.includes('карточка — это мир, рассказчик или режиссёр'));
    assert.ok(sys.includes('режиссёр истории'));
    assert.ok(!sys.includes('impression — первое впечатление'), 'в режиссёрском режиме не спрашиваем отношение к игроку');
    assert.ok(!sys.includes('"impression"'), 'в шаблоне ответа нет impression');
});

test('applyRelations копит шаги чувств и не затирает рёбра', () => {
    const st = legacyState();
    migrateState(st);
    const done = applyRelations(st, [
        { from: 'Анна', to: 'Марк', df: 2, dr: 1, dt: 1, why: 'Анна прикрыла его' },
        { from: 'Марк', to: 'Анна', df: 1 },
        { from: 'Анна', to: 'Анна', df: 5 },
    ], { mesId: 4 });
    assert.equal(done.length, 2);
    const e = getEdge(st, 'Анна', 'Марк');
    assert.equal(e.friend, 2);
    assert.equal(e.romance, 1);
    assert.equal(e.trust, 1);
    assert.equal(e.why, 'Анна прикрыла его');
    assert.equal(e.updatedAt, 4);
    applyRelations(st, [{ from: 'Анна', to: 'Марк', df: 3, dt: -2 }], { mesId: 5 });
    const e2 = getEdge(st, 'Анна', 'Марк');
    assert.equal(e2.friend, 5);
    assert.equal(e2.trust, 0, 'доверие не уходит ниже нуля');
});

test('applyRelationStep ручной шаг помечает ось как ручную', () => {
    const st = legacyState();
    migrateState(st);
    const e = applyRelationStep(st, 'Анна', 'Марк', 'friend', 5, { why: 'игрок поправил' });
    assert.equal(e.friend, 5);
    assert.equal(e.manualAxes.friend, true);
    assert.equal(e.why, 'игрок поправил');
    assert.equal(applyRelationStep(st, 'Анна', 'Марк', 'romance', -5).romance, 0);
    assert.equal(removeEdge(st, 'Анна', 'Марк'), true);
    assert.equal(getEdge(st, 'Анна', 'Марк'), null);
    assert.equal(removeEdge(st, 'Анна', 'Марк'), false);
});

test('модель не откатывает шкалу, которую игрок поправил руками', () => {
    const st = legacyState();
    migrateState(st);
    applyRelationStep(st, 'Анна', 'Марк', 'friend', 5);
    applyRelations(st, [{ from: 'Анна', to: 'Марк', df: -10, dt: 3 }], { mesId: 9 });
    const e = getEdge(st, 'Анна', 'Марк');
    assert.equal(e.friend, 5, 'ручная дружба осталась');
    assert.equal(e.trust, 3, 'незакреплённая ось меняется как обычно');
    applyRelations(st, [{ from: 'Анна', to: 'Марк', df: -10 }], { mesId: 10, force: true });
    assert.equal(getEdge(st, 'Анна', 'Марк').friend, -5, 'force снимает защиту');
});

test('sceneEdges фильтрует по сцене и персоне', () => {
    const st = legacyState();
    migrateState(st);
    upsertEdge(st, 'Анна', 'Марк', { friend: 10 });
    setScene(st, ['Анна', 'Марк'], 3);
    const inScene = sceneEdges(st, { onlyPresent: true });
    assert.equal(inScene.length, 1);
    assert.equal(inScene[0].from.name, 'Анна');
    setScene(st, ['Анна'], 4);
    assert.equal(sceneEdges(st, { onlyPresent: true }).length, 0, 'Марка нет в сцене');
    assert.equal(sceneEdges(st).length, 3, 'без фильтра видны все рёбра, включая старые к игроку');
    assert.equal(sceneEdges(st, { skipPersona: true }).length, 1);
    // к игроку рёбра не считаются связями между персонажами
    upsertEdge(st, 'Анна', 'Ты', { friend: 30 });
    assert.equal(sceneEdges(st, { skipPersona: true }).length, 1);
});

test('parseRelations понимает шаги и абсолютные значения', () => {
    const raw = JSON.stringify({ characters: [], relations: [
        { from: 'Анна', to: 'Марк', df: 2.5, dr: 1, why: '  помогла  ' },
        { from: 'Марк', to: 'Анна', friend: 40, trust: -3 },
        { from: 'Анна', to: 'Анна', df: 5 },
        { from: '', to: 'Марк', df: 1 },
        { from: 'Анна', to: 'Марк' },
        { from: 'Анна', to: 'Олег', friend: null, df: '' },
    ] });
    const rel = parseRelations(raw);
    assert.equal(rel.length, 2);
    assert.equal(rel[0].from, 'Анна');
    assert.equal(rel[0].df, 2.5);
    assert.equal(rel[0].why, 'помогла');
    assert.equal(rel[1].friend, 40);
    assert.equal(rel[1].trust, -3);
    assert.deepEqual(parseRelations('нет json'), []);
});

test('промпт просит отношения между персонажами только когда relationsOn', () => {
    const settings = {
        modules: { mood: true, wants: true, fears: true, dream: true, traits: true, ptype: true, impression: true, attraction: false, life: true },
        maxChars: 4, language: 'русском', showNpc: true,
    };
    const baseCtx = {
        botName: 'Бот', userName: 'Ты', mainNames: ['Бот'], trackNames: ['Анна'],
        trackPersona: true, messages: ['#1 Бот: привет'],
    };
    const off = buildSystemPrompt(settings, baseCtx);
    assert.ok(!off.includes('relations — чувства персонажей'));
    const on = buildSystemPrompt(settings, Object.assign({}, baseCtx, { relationsOn: true }));
    assert.ok(on.includes('relations — чувства персонажей'));
    assert.ok(on.includes('"relations"'), 'в шаблоне ответа есть relations');
});

test('buildInjection показывает связи между персонажами', () => {
    const st = emptyState();
    st.characters['Анна'] = { name: 'Анна', mood: 'спокойна' };
    st.characters['Марк'] = { name: 'Марк', mood: 'зол' };
    st.order = ['Анна', 'Марк'];
    applyRelations(st, [{ from: 'Анна', to: 'Марк', friend: 35, why: 'спасла его' }]);
    setRelationKind(st, 'Анна', 'Марк', 'family');
    const inj = buildInjection(st, { mood: true, impression: true }, 'Ты');
    assert.ok(inj.includes('Связи между персонажами'));
    assert.ok(inj.includes('Анна → Марк'));
    assert.ok(inj.includes('спасла его'));
    assert.ok(inj.includes('они семья'), 'явное отношение попадает в подсказку');
});

test('связи: ручной ввод шкал, явное отношение и заметка', () => {
    const st = emptyState();
    st.characters['Анна'] = { name: 'Анна', id: 'a_anna' };
    st.characters['Марк'] = { name: 'Марк', id: 'a_mark' };
    st.order = ['Анна', 'Марк'];
    setRelationValue(st, 'Анна', 'Марк', 'friend', 27);
    setRelationValue(st, 'Анна', 'Марк', 'romance', 42);
    setRelationNote(st, 'Анна', 'Марк', 'живут вместе');
    setRelationKind(st, 'Анна', 'Марк', 'family');
    const e = getEdge(st, 'Анна', 'Марк');
    assert.equal(e.friend, 27);
    assert.equal(e.romance, 42);
    assert.equal(e.note, 'живут вместе');
    assert.ok(e.manualAxes.friend && e.manualAxes.romance, 'ручные шкалы закреплены');
    assert.equal(relationKindOf(st, e).label, RELATION_KINDS.family);
    // явное отношение — свойство пары: появляется и на встречном ребре
    upsertEdge(st, 'Марк', 'Анна', {});
    assert.equal(getEdge(st, 'Марк', 'Анна').kind, 'family');
    // своё название и очистка
    setRelationKind(st, 'Анна', 'Марк', 'custom', 'соседи по квартире');
    assert.equal(relationKindOf(st, getEdge(st, 'Анна', 'Марк')).label, 'соседи по квартире');
    setRelationKind(st, 'Анна', 'Марк', '');
    assert.equal(relationKindOf(st, getEdge(st, 'Анна', 'Марк')).label, '');
    // разбор не откатывает ручную шкалу
    setRelationKind(st, 'Анна', 'Марк', 'friends');
    applyRelations(st, [{ from: 'Анна', to: 'Марк', dr: 10 }]);
    assert.equal(getEdge(st, 'Анна', 'Марк').romance, 42);
    assert.equal(getEdge(st, 'Анна', 'Марк').kind, 'friends', 'разбор не стирает явное отношение');
});

test('без модуля impression связи не просим и в шаблон не кладём', () => {
    const settings = {
        modules: { mood: true, wants: true, fears: true, dream: true, traits: true, ptype: true, impression: false, attraction: false, life: true },
        maxChars: 4, language: 'русском', showNpc: true,
    };
    const sys = buildSystemPrompt(settings, {
        botName: 'Бот', userName: 'Ты', mainNames: ['Бот'], trackNames: ['Анна'],
        trackPersona: true, messages: ['#1 Бот: привет'], relationsOn: true,
    });
    assert.ok(!sys.includes('relations — чувства персонажей'));
    assert.ok(!sys.includes('"relations"'));
});

test('вкладка «Связи» делит узы на сцену и остальных', () => {
    const st = emptyState();
    st.characters['Анна'] = { name: 'Анна', id: 'a_anna', mood: 'рада' };
    st.characters['Марк'] = { name: 'Марк', id: 'a_mark', mood: 'зол' };
    st.characters['Олег'] = { name: 'Олег', id: 'a_oleg', mood: 'ровно' };
    st.order = ['Анна', 'Марк', 'Олег'];
    applyRelations(st, [
        { from: 'Анна', to: 'Марк', friend: 10, why: 'спасла' },
        { from: 'Марк', to: 'Олег', friend: -5 },
    ]);
    st.graph.scene.present = ['a_anna', 'a_mark'];
    applyRelationStep(st, 'Анна', 'Марк', 'friend', 5);
    setRelationKind(st, 'Анна', 'Марк', 'friends');
    const html = renderPanel({ state: st, settings: { modules: {} }, theme: 'paper', view: 'web', busy: false, mains: ['Анна'], npcKeys: ['Марк', 'Олег'], roster: null });
    assert.ok(html.includes('kb-web'));
    assert.ok(html.includes('В сцене'));
    assert.ok(html.includes('Вне сцены'));
    assert.ok(html.includes('data-kb-relset'), 'шкалы редактируются вводом');
    assert.ok(html.includes('data-kb-relkind'), 'можно выбрать, кто они друг другу');
    assert.ok(html.includes('data-kb-relnote'), 'есть заметка о связи');
    assert.ok(html.includes('data-kb-reldel'));
    assert.ok(html.includes('data-kb-relunlock'), 'ручная шкала показывает замок');
    assert.ok(html.includes('data-kb-relsearch'), 'связи можно искать по имени');
    assert.ok(html.includes('data-kb-relexpand'), 'все карточки раскрываются одной кнопкой');
    assert.ok(html.includes('class="kb-rel-sec"'), 'связи сгруппированы');
    assert.ok(html.includes('kb-rel-mini'), 'шкалы видны в свёрнутой строке');
});

test('дневник даёт править вручную имя, «кто это» и все блоки персонажа', () => {
    const st = emptyState();
    st.characters['Марк'] = {
        name: 'Марк', id: 'a_mark', who: 'друг Анны', mood: 'зол',
        moodlets: [{ emotion: 'гнев', why: 'предали', weight: 'medium', tone: 'bad', left: 3 }],
        wants: [{ text: 'вернуть доверие', status: 'active' }],
        fears: [{ text: 'остаться один', status: 'active', strength: 2 }],
        traits: [{ name: 'гордый', kind: 'base' }],
        dream: { title: 'свой дом', steps: [{ text: 'накопить', done: false }] },
    };
    st.order = ['Марк'];
    const mods = { mood: true, impression: true, wants: true, fears: true, dream: true, traits: true, ptype: true, attraction: true, life: true, chronicle: true };
    const html = renderPanel({ state: st, settings: { modules: mods }, theme: 'paper', view: 'npc:Марк', busy: false, mains: [], npcKeys: ['Марк'], roster: null });
    for (const f of ['name', 'who', 'mood', 'moodlet:0', 'want:0', 'fear:0', 'trait:0', 'dream']) {
        assert.ok(html.includes(`data-kb-edit="${f}"`), `правится поле ${f}`);
    }
    const main = renderPanel({ state: st, settings: { modules: mods }, theme: 'paper', view: 'main:Марк', busy: false, mains: ['Марк'], npcKeys: [], roster: null });
    assert.ok(main.includes('data-kb-edit="name"'), 'у главного героя правится имя');
    assert.ok(main.includes('data-kb-edit="who"'), 'у главного героя правится «кто это»');
});

test('ручные настроение и мечта не перебиваются разбором', () => {
    const c = { name: 'Марк', mood: 'собран', moodSaid: 'собран', moodManual: true, face: 'focus', faceSaid: 'focus', moodlets: [{ emotion: 'гнев', why: 'предали', weight: 'deep', tone: 'bad', left: 5 }] };
    settleMood(c);
    assert.equal(c.mood, 'собран');
    assert.equal(c.face, 'focus');
    const dream = mergeDream({ dream: { title: 'свой дом', steps: [], manual: true }, dreamChangedAt: 9 }, { title: 'уехать', steps: [], why: 'новый разбор' }, 10);
    assert.equal(dream.title, 'свой дом');
    assert.equal(dream.manual, true);
});

test('в режиме мира нет плашки «Нет главного героя»', () => {
    const st = emptyState();
    st.characters['Анна'] = { name: 'Анна', id: 'a_anna' };
    st.order = ['Анна'];
    const base = { state: st, settings: { modules: {} }, theme: 'paper', view: 'npc', busy: false, mains: [], npcKeys: ['Анна'], roster: null };
    const gm = renderPanel({ ...base, story: { mode: 'gm', resolved: 'gm' } });
    assert.ok(!gm.includes('kb-nomain-sticker'), 'в мире главного героя нет намеренно');
    const single = renderPanel({ ...base, story: { mode: 'auto', resolved: 'single' } });
    assert.ok(single.includes('kb-nomain-sticker'), 'в обычном чате плашка остаётся подсказкой');
});

test('первый разбор: можно выбрать мир / режиссёр', () => {
    const base = { state: emptyState(), settings: { modules: {} }, theme: 'paper', view: 'npc', busy: false, mains: [], npcKeys: [], roster: null };
    const plain = renderPanel(base);
    assert.ok(plain.includes('data-kb-story-quick="gm"'), 'кнопка мира видна до первого разбора');
    assert.ok(plain.includes('Мир / режиссёр'));
    assert.ok(plain.includes('Обычный бот'));
    assert.ok(plain.includes('Мультибот'));
    const gm = renderPanel({ ...base, story: { mode: 'gm', resolved: 'gm' } });
    assert.ok(gm.includes('data-kb-story-quick="gm" aria-pressed="true"'), 'режим мира выбран');
    assert.ok(gm.includes('карточка описывает мир'), 'подсказка для мира');
    assert.ok(gm.includes('героев, которые появятся в сцене'), 'текст ожидания для мира');
});

console.log(`graph: ${passed} проверок прошло`);
