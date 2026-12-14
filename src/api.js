// Отдельное подключение для дневника: OpenRouter, свой OpenAI-совместимый адрес или Google Gemini.
// Запросы идут прямо из браузера, как в расширениях для картинок.

import { thinkingBodyFor } from './core.js';

export const API_KINDS = [
    ['profile', 'профиль подключения таверны'],
    ['openrouter', 'OpenRouter'],
    ['openai', 'свой адрес (OpenAI-совместимый)'],
    ['gemini', 'Google Gemini (AI Studio)'],
];

const OPENROUTER = 'https://openrouter.ai/api/v1';
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';

// Ключ живёт только в настройках таверны. Сюда он попадает на время запроса и уходит
// только в заголовке выбранному сервису: не в адресе, не в логах, не в чате.
function cleanKey(key) {
    return String(key ?? '').trim().replace(/^Bearer\s+/i, '').replace(/[^\x21-\x7e]/g, '');
}
// Из текста ошибки убираем всё, что похоже на ключ: сервисы иногда повторяют присланный ключ в ответе
export function scrubSecrets(text, keys = []) {
    let t = String(text || '');
    for (const k of keys) { const c = cleanKey(k); if (c.length >= 6) t = t.split(c).join('•••'); }
    return t
        .replace(/\b(sk|rk|pk)-[A-Za-z0-9_\-]{8,}/g, '•••')
        .replace(/\bAIza[0-9A-Za-z_\-]{20,}/g, '•••')
        .replace(/\b(Bearer)\s+[A-Za-z0-9._\-]{8,}/gi, '$1 •••')
        .replace(/([?&](key|api_key|apikey|token)=)[^&\s]+/gi, '$1•••');
}
const geminiHeaders = key => ({ 'Content-Type': 'application/json', 'x-goog-api-key': key });

export function baseUrl(s) {
    if (s.apiKind === 'openrouter') return OPENROUTER;
    if (s.apiKind === 'gemini') return GEMINI;
    let url = String(s.apiEndpoint || '').trim().replace(/\/+$/, '');
    url = url.replace(/\/chat\/completions$/i, '').replace(/\/models$/i, '');
    if (url && !/^https?:\/\//i.test(url)) return '';
    return url;
}

// Что не заполнено — чтобы подсказать человеку, а не падать с непонятной ошибкой.
export function missingFields(s) {
    if (s.apiKind === 'profile') return s.profileId ? [] : ['профиль'];
    const out = [];
    if (s.apiKind === 'openai' && !baseUrl(s)) out.push('адрес');
    if (!cleanKey(s.apiKey)) out.push('ключ');
    if (!s.apiModel) out.push('модель');
    return out;
}

const rejectedParamsCache = new Map();

export function rejectedParamCacheKey(s, base = '') {
    const kind = (s && s.apiKind) || '';
    const b = base || (s ? baseUrl(s) : '') || (s && s.profileId) || '';
    const m = (s && s.apiModel) || '';
    return `${kind}|${b}|${m}`;
}

export function clearRejectedParamCache(key = null) {
    if (key === null) rejectedParamsCache.clear();
    else rejectedParamsCache.delete(key);
}

export function rememberRejectedParam(key, param) {
    if (!key || !param) return;
    let set = rejectedParamsCache.get(key);
    if (!set) { set = new Set(); rejectedParamsCache.set(key, set); }
    set.add(param);
}

const PARAM_RULES = [
    ['reasoning_effort', /\breasoning[_-]effort\b/i],
    ['thinkingConfig', /\b(?:thinking[_-]?config|thinking[_-]?budget|thinking[_-]?level)\b/i],
    ['top_p', /\btop[_-]?p\b/i],
    ['top_k', /\btop[_-]?k\b/i],
    ['temperature', /\btemperature\b/i],
    ['reasoning', /\breasoning\b(?!\s+tokens?\b)/i],
    ['thinking', /\bthinking\b(?!\s+tokens?\b)/i],
];
const REJECT_HINT_RE = /(deprecat|unsupport|not\s+support|not\s+allowed|not\s+permitted|unrecognized|unknown|extra\s+inputs?|unexpected|invalid|cannot\s+be|must\s+not|not\s+enabled|disabled|forbidden|not\s+valid|устарел|не\s+поддержива|недопустим|неизвестн|лишн)/i;

// Выявляет все необязательные параметры запроса, отклонённые в тексте HTTP 400.
export function rejectedParamsFromError(errText) {
    const text = String(errText || '');
    if (!text || /^\s*(?:401|402|403|404|408|409|413|429|5\d\d)\b/.test(text)) return [];
    const hasHint = REJECT_HINT_RE.test(text);
    const found = [];
    for (const [name, re] of PARAM_RULES) {
        const m = text.match(re);
        if (!m) continue;
        const idx = m.index ?? 0;
        const before = text.slice(Math.max(0, idx - 2), idx);
        const after = text.slice(idx + m[0].length, idx + m[0].length + 14);
        const quoted = /[`'"]$/.test(before) || /^[`'"]/.test(after);
        const fieldLike = /^\s*(?::|is\b|are\b|parameter\b|field\b|option\b|argument\b)/i.test(after);
        if (hasHint || quoted || fieldLike) found.push(name);
    }
    return found;
}

export function rejectedParamFromError(errText) {
    return rejectedParamsFromError(errText)[0] || null;
}

function resolveParamSet(paramsOrKey) {
    if (!paramsOrKey) return null;
    if (typeof paramsOrKey === 'string') return rejectedParamsCache.get(paramsOrKey) || null;
    return paramsOrKey instanceof Set ? paramsOrKey : new Set(paramsOrKey);
}

function hasRequestParam(body, param) {
    if (!body || typeof body !== 'object') return false;
    const gc = body.generationConfig;
    if (param === 'temperature') return 'temperature' in body || !!(gc && 'temperature' in gc);
    if (param === 'top_p') return 'top_p' in body || !!(gc && ('topP' in gc || 'top_p' in gc));
    if (param === 'top_k') return 'top_k' in body || !!(gc && ('topK' in gc || 'top_k' in gc));
    if (param === 'reasoning') return 'reasoning' in body;
    if (param === 'reasoning_effort') return 'reasoning_effort' in body;
    if (param === 'thinkingConfig') return 'thinkingConfig' in body || !!(gc && 'thinkingConfig' in gc);
    if (param === 'thinking') return 'thinking' in body || 'thinkingConfig' in body || !!(gc && 'thinkingConfig' in gc);
    return param in body;
}

export function stripRejectedParams(body, paramsOrKey) {
    if (!body || typeof body !== 'object') return body;
    const set = resolveParamSet(paramsOrKey);
    if (!set || !set.size) return body;
    const out = Object.assign({}, body);
    if (out.generationConfig && typeof out.generationConfig === 'object') {
        out.generationConfig = Object.assign({}, out.generationConfig);
    }
    const gc = out.generationConfig;
    if (set.has('temperature')) { delete out.temperature; if (gc) delete gc.temperature; }
    if (set.has('top_p')) { delete out.top_p; if (gc) { delete gc.topP; delete gc.top_p; } }
    if (set.has('top_k')) { delete out.top_k; if (gc) { delete gc.topK; delete gc.top_k; } }
    if (set.has('reasoning')) delete out.reasoning;
    if (set.has('reasoning_effort')) delete out.reasoning_effort;
    if (set.has('thinking')) { delete out.thinking; delete out.thinkingConfig; if (gc) delete gc.thinkingConfig; }
    if (set.has('thinkingConfig')) { delete out.thinkingConfig; if (gc) delete gc.thinkingConfig; }
    return out;
}

export function geminiThinkingConfig(level, model, maxTokens) {
    if (!level || level === 'chat') return null;
    const budget = { low: 1024, medium: 4096, high: 12000 }[level];
    if (!budget) return null;
    const cleanModel = String(model || '').trim().replace(/^models\//i, '');
    if (/^gemini-(?:[3-9]|\d{2,})(?:[^0-9]|$)/i.test(cleanModel)) return { thinkingLevel: level };
    const cap = Math.floor((Number(maxTokens) || 0) / 2);
    if (cap <= 0) return null;
    return { thinkingBudget: Math.min(budget, cap) };
}

async function readError(res, key = '') {
    let text = '';
    try {
        text = await res.text();
        const j = JSON.parse(text);
        text = (j.error && (j.error.message || j.error)) || j.message || text;
    } catch { /* как есть */ }
    return `${res.status}: ${scrubSecrets(String(text).slice(0, 300), [key])}`;
}

async function postWithParamFallback(url, headers, baseBody, cacheKey, fetchImpl, key) {
    let body = stripRejectedParams(baseBody, cacheKey);
    for (let attempt = 0; attempt < 4; attempt++) {
        const res = await fetchImpl(url, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
        });
        if (res.ok) return res;
        const errText = await readError(res, key);
        if (res.status === 400 && attempt < 3) {
            const params = rejectedParamsFromError(errText).filter(p => hasRequestParam(body, p));
            if (params.length) {
                for (const p of params) rememberRejectedParam(cacheKey, p);
                body = stripRejectedParams(body, params);
                continue;
            }
        }
        throw new Error(errText);
    }
}

export async function fetchModels(s, fetchImpl = fetch) {
    const key = cleanKey(s.apiKey);
    if (s.apiKind === 'gemini') {
        const res = await fetchImpl(`${GEMINI}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
        if (!res.ok) throw new Error(await readError(res, key));
        const data = await res.json();
        return (data.models || [])
            .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
            .map(m => String(m.name).replace(/^models\//, ''))
            .sort();
    }
    const base = baseUrl(s);
    if (!base) throw new Error('не указан адрес');
    const res = await fetchImpl(`${base}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : {} });
    if (!res.ok) throw new Error(await readError(res, key));
    const data = await res.json();
    const list = Array.isArray(data) ? data : (data.data || data.models || []);
    return list.map(m => (typeof m === 'string' ? m : m.id || m.name)).filter(Boolean).sort();
}

// Читает поток SSE: на каждую строку «data: …» вызывает onData(разобранный JSON).
async function readSse(res, onData) {
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (!data || data === '[DONE]') continue;
            try { onData(JSON.parse(data)); } catch { /* неполная строка — пропускаем */ }
        }
    }
}

// onText(весь текст на сейчас, размышления на сейчас) — если передан, ответ идёт потоком.
export async function chatRequest(s, system, user, maxTokens, fetchImpl = fetch, onText = null) {
    const reasoningFields = thinkingBodyFor(s.thinking, s.apiKind);
    const key = cleanKey(s.apiKey);
    const base = baseUrl(s);
    const cacheKey = rejectedParamCacheKey(s, base);
    if (s.apiKind === 'gemini') {
        const tc = geminiThinkingConfig(s.thinking, s.apiModel, maxTokens);
        const body = {
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: 'user', parts: [{ text: user }] }],
            generationConfig: Object.assign({ maxOutputTokens: maxTokens, temperature: 0.7 }, tc ? { thinkingConfig: tc } : {}),
        };
        const action = onText ? 'streamGenerateContent?alt=sse' : 'generateContent';
        const res = await postWithParamFallback(
            `${GEMINI}/models/${encodeURIComponent(s.apiModel)}:${action}`,
            geminiHeaders(key),
            body,
            cacheKey,
            fetchImpl,
            key,
        );
        if (onText) {
            let text = '';
            let think = '';
            await readSse(res, d => {
                const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
                for (const p of parts) {
                    if (p.thought) think += p.text || '';
                    else text += p.text || '';
                }
                onText(text, think);
            });
            if (!text) throw new Error('модель вернула пустой ответ');
            return text;
        }
        const data = await res.json();
        const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
        const text = parts.filter(p => !p.thought).map(p => p.text || '').join('');
        if (!text) throw new Error('модель вернула пустой ответ');
        return text;
    }
    const headers = { 'Content-Type': 'application/json' };
    if (key) headers.Authorization = `Bearer ${key}`;
    if (s.apiKind === 'openrouter') {
        headers['HTTP-Referer'] = 'https://github.com/Al3x4ndr4-K/SillyTavern-InnerWorld'; // адрес своей таверны сервису не сообщаем
        headers['X-Title'] = 'Klubok (SillyTavern)';
    }
    const body = {
        model: s.apiModel,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        max_tokens: maxTokens,
        temperature: 0.7,
        ...reasoningFields,
        ...(onText ? { stream: true } : {}),
    };
    const res = await postWithParamFallback(`${base}/chat/completions`, headers, body, cacheKey, fetchImpl, key);
    if (onText && res.body && /event-stream/i.test(res.headers.get('content-type') || '')) {
        let text = '';
        let think = '';
        await readSse(res, d => {
            const delta = d.choices && d.choices[0] && (d.choices[0].delta || d.choices[0].message) || {};
            const c = delta.content;
            if (typeof c === 'string') text += c;
            else if (Array.isArray(c)) text += c.map(x => x.text || '').join('');
            const r = delta.reasoning || delta.reasoning_content;
            if (typeof r === 'string') think += r;
            onText(text, think);
        });
        if (!text) throw new Error('модель вернула пустой ответ');
        return text;
    }
    const data = await res.json();
    const msg = data.choices && data.choices[0] && (data.choices[0].message || data.choices[0]);
    const text = msg && (msg.content ?? msg.text);
    if (!text) throw new Error('модель вернула пустой ответ');
    return Array.isArray(text) ? text.map(p => p.text || '').join('') : String(text);
}
