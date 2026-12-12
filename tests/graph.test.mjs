import assert from 'node:assert/strict';
import {
    GRAPH_VERSION, actorId, emptyGraph, migrateState, graphSummary,
    findActor, upsertEdge, getEdge, mergeActors,
} from '../src/graph.js';
import { emptyState } from '../src/core.js';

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

console.log(`graph: ${passed} проверок прошло`);
