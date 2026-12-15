// Страховка от опечаток вроде `function async foo()`: node --check по файлу .js
// в репозитории без package.json разбирает его как CommonJS и такую ошибку пропускает.
// Поэтому копируем каждый модуль во временный .mjs и проверяем уже как ES-модуль.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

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

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mods = [
    'index.js',
    ...fs.readdirSync(path.join(root, 'src'))
        .filter(f => f.endsWith('.js'))
        .map(f => path.join('src', f)),
];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-syntax-'));

test('все модули расширения — синтаксически корректные ES-модули', () => {
    const bad = [];
    for (const rel of mods) {
        const src = path.join(root, rel);
        const copy = path.join(tmp, rel.replace(/[\\/]/g, '_').replace(/\.js$/, '.mjs'));
        fs.copyFileSync(src, copy);
        const res = spawnSync(process.execPath, ['--check', copy], { encoding: 'utf8' });
        if (res.status !== 0) bad.push(`${rel}\n${(res.stderr || '').trim()}`);
    }
    if (bad.length) throw new Error(`Не разбираются как модули:\n${bad.join('\n\n')}`);
});

test('index.js подключает только существующие локальные модули', () => {
    const text = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
    const missing = [];
    for (const m of text.matchAll(/import\s+(?:[^'"]*?\s+from\s+)?['"](\.[^'"]+)['"]/g)) {
        const target = path.resolve(path.dirname(path.join(root, 'index.js')), m[1]);
        if (!fs.existsSync(target)) missing.push(m[1]);
    }
    if (missing.length) throw new Error(`Нет файлов модулей: ${missing.join(', ')}`);
});

fs.rmSync(tmp, { recursive: true, force: true });

console.log(`syntax: ${passed} проверок прошло`);
