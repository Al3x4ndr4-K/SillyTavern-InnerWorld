// Часы и календарь сцены: какое сейчас число и время в истории, таймскипы, праздники и дни рождения.
// Время хранится как { y, m, d, h, mi } (для «счёта дней» — только d, h, mi). Календарь — один на чат.

export const MONTHS_RU = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
export const MONTHS_RU_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_EN_FULL = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTHS_RU_PREP = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const MONTHS_EN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export const WEEKDAYS_RU = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
const WEEKDAY_STEMS = ['понед', 'вторн', 'сред', 'четв', 'пятн', 'суб', 'воскр'];
const WEEKDAY_EN = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

// Праздники по умолчанию, пока календарь не определён: только то, что отмечают везде.
export const DEFAULT_HOLIDAYS = [
    { m: 1, d: 1, name: 'Новый год' },
    { m: 12, d: 31, name: 'Канун Нового года' },
];

// Праздники России с годами, когда их на самом деле отмечали, и с названиями своего времени.
// rule — плавающая дата: easter_o — православная Пасха (+ offset дней), nth — n-й день недели месяца.
export const HOLIDAYS_RU = [
    { m: 1, d: 1, name: 'Новый год' },
    { m: 1, d: 7, name: 'Рождество Христово', from: 1991 },
    { m: 1, d: 14, name: 'Старый Новый год' },
    { m: 1, d: 25, name: 'Татьянин день' },
    { m: 2, d: 23, name: 'День Советской армии и Военно-морского флота', to: 1992 },
    { m: 2, d: 23, name: 'День защитников Отечества', from: 1993 },
    { m: 3, d: 8, name: 'Международный женский день' },
    { m: 2, d: 14, name: 'День святого Валентина', from: 1993, about: 'в 90-е только входил в моду' },
    { m: 4, d: 1, name: 'День смеха' },
    { m: 4, d: 12, name: 'День космонавтики', from: 1962 },
    { m: 5, d: 1, name: 'День международной солидарности трудящихся', to: 1991 },
    { m: 5, d: 1, name: 'Праздник Весны и Труда', from: 1992 },
    { m: 5, d: 9, name: 'День Победы', from: 1945 },
    { m: 6, d: 1, name: 'День защиты детей', from: 1950 },
    { m: 6, d: 12, name: 'День принятия Декларации о суверенитете России', from: 1992, to: 2001 },
    { m: 6, d: 12, name: 'День России', from: 2002 },
    { m: 9, d: 1, name: 'День знаний', from: 1984 },
    { m: 11, d: 4, name: 'День народного единства', from: 2005 },
    { m: 11, d: 7, name: 'Годовщина Октябрьской революции', to: 1995 },
    { m: 11, d: 7, name: 'День согласия и примирения', from: 1996, to: 2004 },
    { m: 12, d: 12, name: 'День Конституции', from: 1994 },
    { m: 12, d: 31, name: 'Канун Нового года' },
    { rule: 'easter_o', offset: -49, name: 'Масленица (Прощёное воскресенье)' },
    { rule: 'easter_o', offset: 0, name: 'Пасха' },
    { rule: 'nth', m: 11, wd: 7, n: -1, name: 'День матери', from: 1998 },
    { m: 10, d: 31, name: 'Хэллоуин', from: 2000, about: 'в основном в клубах и у молодёжи' },
];

export const HOLIDAYS_US = [
    { m: 1, d: 1, name: 'Новый год' },
    { rule: 'nth', m: 1, wd: 1, n: 3, name: 'День Мартина Лютера Кинга', from: 1986 },
    { m: 2, d: 14, name: 'День святого Валентина' },
    { m: 3, d: 17, name: 'День святого Патрика' },
    { rule: 'easter_w', offset: 0, name: 'Пасха' },
    { rule: 'nth', m: 5, wd: 7, n: 2, name: 'День матери', from: 1914 },
    { rule: 'nth', m: 5, wd: 1, n: -1, name: 'День памяти', from: 1971 },
    { m: 7, d: 4, name: 'День независимости' },
    { rule: 'nth', m: 9, wd: 1, n: 1, name: 'День труда', from: 1894 },
    { m: 10, d: 31, name: 'Хэллоуин' },
    { rule: 'nth', m: 11, wd: 4, n: 4, name: 'День благодарения', from: 1942 },
    { m: 12, d: 24, name: 'Сочельник' },
    { m: 12, d: 25, name: 'Рождество' },
    { m: 12, d: 31, name: 'Канун Нового года' },
];

export const COUNTRY_HOLIDAYS = { RU: HOLIDAYS_RU, US: HOLIDAYS_US };

// Пасха: православная (юлианская, переведённая на наш календарь) и западная (григорианская).
function easter(y, orthodox) {
    if (orthodox) {
        const a = y % 4, b = y % 7, c = y % 19;
        const d = (19 * c + 15) % 30;
        const e = (2 * a + 4 * b - d + 34) % 7;
        const month = Math.floor((d + e + 114) / 31);
        const day = ((d + e + 114) % 31) + 1;
        const dt = new Date(Date.UTC(2000, month - 1, day));
        dt.setUTCFullYear(y);
        // разница юлианского и григорианского календарей
        const shift = Math.floor(y / 100) - Math.floor(y / 400) - 2;
        dt.setUTCDate(dt.getUTCDate() + shift);
        return dt;
    }
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    const dt = new Date(Date.UTC(2000, month - 1, day));
    dt.setUTCFullYear(y);
    return dt;
}

// Дата праздника в этом году: { m, d } или null, если в этот год его не отмечали.
export function holidayDate(cal, h, y) {
    if (!h) return null;
    if (h.from && y < h.from) return null;
    if (h.to && y > h.to) return null;
    if (!h.rule) return h.m && h.d ? { m: h.m, d: h.d } : null;
    if (!cal || cal.type !== 'greg') return null;
    if (h.rule === 'easter_o' || h.rule === 'easter_w') {
        const dt = easter(y, h.rule === 'easter_o');
        dt.setUTCDate(dt.getUTCDate() + (h.offset || 0));
        return { m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
    }
    if (h.rule === 'nth') {
        const days = monthDays(cal, y, h.m);
        const list = [];
        for (let d = 1; d <= days; d++) {
            const wd = ((dayIndex(cal, { y, m: h.m, d }) + 3) % 7 + 7) % 7 + 1; // 1 — понедельник
            if (wd === h.wd) list.push(d);
        }
        const d = h.n > 0 ? list[h.n - 1] : list[list.length + h.n];
        return d ? { m: h.m, d } : null;
    }
    return null;
}

export const CALENDAR_TYPES = { greg: 'обычный', custom: 'придуманный', days: 'счёт дней' };

const int = (v, d = 0) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? n : d;
};
const pad = n => String(n).padStart(2, '0');
const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();

// ---------- Календарь ----------

export function normCalendar(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const t = String(r.type || '').toLowerCase();
    const type = /custom|fantasy|придум|свой/.test(t) ? 'custom' : (/day|дн/.test(t) ? 'days' : 'greg');
    const cal = { type };
    if (r.name) cal.name = clean(r.name).slice(0, 80);
    if (r.why) cal.why = clean(r.why).slice(0, 200);
    if (type === 'custom') {
        const months = (Array.isArray(r.months) ? r.months : [])
            .map(m => (typeof m === 'string' ? { name: m } : m))
            .filter(m => m && clean(m.name))
            .map(m => ({ name: clean(m.name).slice(0, 40), gen: clean(m.gen || m.genitive || m.name).slice(0, 40), days: Math.max(1, Math.min(99, int(m.days, 30))) }))
            .slice(0, 24);
        if (!months.length) return normCalendar(Object.assign({}, r, { type: 'days' }));
        cal.months = months;
        cal.weekdays = (Array.isArray(r.weekdays) ? r.weekdays : []).map(clean).filter(Boolean).map(w => w.slice(0, 30)).slice(0, 14);
        if (r.era) cal.era = clean(r.era).slice(0, 40);
    }
    if (type !== 'days') {
        const one = (h, kind) => {
            if (!h || typeof h !== 'object') return null;
            const x = { name: clean(h.name).slice(0, 70) };
            if (!x.name) return null;
            if (h.rule) {
                x.rule = String(h.rule);
                if (h.offset) x.offset = int(h.offset);
                if (h.wd) x.wd = int(h.wd);
                if (h.n) x.n = int(h.n);
                if (h.m || h.month) x.m = int(h.m ?? h.month);
            } else {
                x.m = int(h.month ?? h.m);
                x.d = int(h.day ?? h.d);
                if (!(x.m >= 1 && x.d >= 1 && x.m <= monthCount(cal) && x.d <= monthDays(cal, 2000, x.m))) return null;
            }
            const len = int(h.days ?? h.len ?? 0);
            if (len >= 2) x.len = Math.min(40, len);
            if (h.from || h.since) x.from = int(h.from ?? h.since);
            if (h.to || h.until) x.to = int(h.to ?? h.until);
            if (h.about) x.about = clean(h.about).slice(0, 160);
            const k = h.kind || kind;
            if (k === 'canon') { x.kind = 'canon'; if (h.who) x.who = clean(h.who).slice(0, 60); }
            // свои даты, добавленные или поправленные руками, переживают пересборку календаря
            if (h.user) x.user = true;
            return x;
        };
        const hol = (Array.isArray(r.holidays) ? r.holidays : []).map(h => one(h, 'holiday')).filter(Boolean).slice(0, 30);
        const canon = (Array.isArray(r.canon) ? r.canon : []).map(h => one(h, 'canon')).filter(Boolean).slice(0, 20);
        const country = String(r.country || '').toUpperCase().slice(0, 2);
        if (type === 'greg' && country) cal.country = country;
        let base = hol;
        // для России и США — свои точные списки (с годами и плавающими датами); от модели добавляем только то, чего в них нет
        if (type === 'greg' && COUNTRY_HOLIDAYS[country] && r.source === 'model') {
            base = COUNTRY_HOLIDAYS[country].map(h => Object.assign({}, h));
            for (const h of hol) if (!base.some(b => b.name.toLowerCase() === h.name.toLowerCase() || (!b.rule && b.m === h.m && b.d === h.d))) base.push(h);
        }
        cal.holidays = [...(base.length || hol.length || r.holidays ? base : (type === 'greg' ? DEFAULT_HOLIDAYS.map(h => Object.assign({}, h)) : [])), ...canon];
    }
    if (r.wdShift !== undefined) cal.wdShift = int(r.wdShift);
    if (r.source) cal.source = String(r.source);
    return cal;
}

export function monthCount(cal) {
    return cal && cal.type === 'custom' ? cal.months.length : 12;
}

function leap(y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function monthDays(cal, y, m) {
    if (!cal || cal.type === 'days') return Infinity;
    if (cal.type === 'custom') return (cal.months[m - 1] || { days: 30 }).days;
    return [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] || 30;
}

// Своя дата в календаре из окна правки: собираем запись или объясняем, что не так.
// Год пустой — дата повторяется каждый год, с годом — только в этот год.
// prev — запись из календаря, которую правят (праздник модели или уже своя дата):
// тогда правка становится «своей» и не теряется при пересборке календаря,
// а годы праздника и плавающая дата (Пасха, n-й день недели) сохраняются, если их не трогали.
export function buildUserHoliday(cal, raw = {}, prev = null) {
    const r = raw && typeof raw === 'object' ? raw : {};
    let name = clean(r.name).replace(/\s+/g, ' ').slice(0, 100);
    let who = clean(r.who).replace(/\s+/g, ' ').slice(0, 40);
    const month = int(r.m, 0);
    const day = int(r.d, 0);
    const yearRaw = clean(r.year).trim();
    if (!name) return { error: 'Напиши название даты.' };
    if (yearRaw && !/^\d{1,5}$/.test(yearRaw)) return { error: 'Год — цифры или пусто.' };
    // «Виктор: годовщина» в одном поле — тоже поймём
    if (!who) {
        const w = name.match(/^([^:]{2,40}):\s*(.+)$/);
        if (w) { who = w[1].trim(); name = w[2].trim(); }
    }
    const about = clean(r.about).replace(/\s+/g, ' ').slice(0, 120);
    // плавающую дату не превращаем в фиксированное число, если её не трогали
    if (prev && prev.rule && r.keepRule && !yearRaw) {
        const h = Object.assign({}, prev, { name, user: true });
        if (who) { h.kind = 'canon'; h.who = who; }
        else { if (h.kind === 'canon') delete h.kind; delete h.who; }
        delete h.about;
        if (about) h.about = about;
        return { h };
    }
    if (!month || month > monthCount(cal)) return { error: 'Выбери месяц.' };
    if (!day || day < 1) return { error: 'Укажи число месяца.' };
    if (day > monthDays(cal, Number(yearRaw) || 2000, month)) return { error: 'В этом месяце нет такого числа.' };
    const h = { m: month, d: day, name, user: true };
    if (who) Object.assign(h, { kind: 'canon', who });
    if (yearRaw) Object.assign(h, { from: Number(yearRaw), to: Number(yearRaw) });
    else if (prev && (prev.from || prev.to) && !(prev.from && prev.to && prev.from === prev.to)) {
        // у праздника из календаря были годы («с 1991», «до 1992», «1992–2001») — без года в окне их сохраняем
        if (prev.from) h.from = prev.from;
        if (prev.to) h.to = prev.to;
    }
    if (prev && prev.len >= 2) h.len = Math.min(40, prev.len);
    if (about) h.about = about;
    return { h };
}

export function monthName(cal, m, gen = false) {
    if (cal && cal.type === 'custom') {
        const x = cal.months[m - 1];
        return x ? (gen ? x.gen || x.name : x.name) : '';
    }
    return (gen ? MONTHS_RU_GEN : MONTHS_RU)[m - 1] || '';
}

function yearDays(cal) {
    return cal.months.reduce((a, x) => a + x.days, 0);
}

// Номер дня от начала отсчёта: по нему считаются день недели и разница во времени.
export function dayIndex(cal, t) {
    if (!cal || cal.type === 'days') return int(t.d, 1) - 1;
    if (cal.type === 'custom') {
        let n = int(t.y) * yearDays(cal);
        for (let i = 0; i < int(t.m, 1) - 1; i++) n += cal.months[i].days;
        return n + int(t.d, 1) - 1;
    }
    const dt = new Date(0);
    dt.setUTCFullYear(int(t.y, 2000), int(t.m, 1) - 1, int(t.d, 1));
    dt.setUTCHours(0, 0, 0, 0);
    return Math.floor(dt.getTime() / 86400000);
}

function fromDayIndex(cal, n) {
    if (!cal || cal.type === 'days') return { d: n + 1 };
    if (cal.type === 'custom') {
        const yl = yearDays(cal);
        const y = Math.floor(n / yl);
        let rest = n - y * yl;
        let m = 1;
        while (m < cal.months.length && rest >= cal.months[m - 1].days) { rest -= cal.months[m - 1].days; m++; }
        return { y, m, d: rest + 1 };
    }
    const dt = new Date(n * 86400000);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

export function toMinutes(cal, t) {
    return dayIndex(cal, t) * 1440 + int(t.h) * 60 + int(t.mi);
}

export function fromMinutes(cal, total) {
    const day = Math.floor(total / 1440);
    const rest = total - day * 1440;
    return Object.assign(fromDayIndex(cal, day), { h: Math.floor(rest / 60), mi: rest % 60 });
}

export function normTime(cal, t) {
    if (!t) return null;
    const x = { d: Math.max(1, int(t.d, 1)), h: Math.min(23, Math.max(0, int(t.h))), mi: Math.min(59, Math.max(0, int(t.mi))) };
    if (cal && cal.type !== 'days') {
        x.y = int(t.y, cal.type === 'greg' ? 2000 : 1);
        x.m = Math.min(monthCount(cal), Math.max(1, int(t.m, 1)));
        x.d = Math.min(monthDays(cal, x.y, x.m), x.d);
    }
    return x;
}

export function addMinutes(cal, t, n) {
    return fromMinutes(cal, toMinutes(cal, t) + Math.round(n));
}

// Следующий день (или этот же, если час ещё не наступил — when same) в заданный час.
export function atHour(cal, t, hour, { nextDay = false, sameDay = false } = {}) {
    let day = dayIndex(cal, t);
    const curMin = int(t.h) * 60 + int(t.mi);
    if (sameDay && (curMin >= hour * 60 || (hour >= 22 && int(t.h) < 4))) return normTime(cal, t);
    if (nextDay || curMin >= hour * 60) day += 1;
    return Object.assign(fromDayIndex(cal, day), { h: hour, mi: 0 });
}

export function weekdayOf(cal, t) {
    if (!cal || cal.type === 'days') return '';
    if (cal.type === 'custom') {
        const L = cal.weekdays && cal.weekdays.length;
        if (!L) return '';
        return cal.weekdays[(((dayIndex(cal, t) + int(cal.wdShift)) % L) + L) % L];
    }
    const i = ((dayIndex(cal, t) + 3) % 7 + 7) % 7; // 1 января 1970 — четверг
    return WEEKDAYS_RU[i];
}

export function partOfDay(h) {
    h = int(h);
    if (h < 5) return 'ночь';
    if (h < 7) return 'раннее утро';
    if (h < 12) return 'утро';
    if (h < 17) return 'день';
    if (h < 22) return 'вечер';
    return 'поздний вечер';
}

export function fmtTime(t) {
    return t ? `${pad(int(t.h))}:${pad(int(t.mi))}` : '';
}

export function fmtDate(cal, t, { weekday = true, year = true } = {}) {
    if (!cal || !t) return '';
    if (cal.type === 'days') return `день ${int(t.d, 1)}`;
    const wd = weekday ? weekdayOf(cal, t) : '';
    let s = `${int(t.d, 1)} ${monthName(cal, int(t.m, 1), true)}`;
    if (year && t.y !== undefined) s += `${cal.type === 'greg' ? ' ' + t.y : ', ' + t.y}${cal.era ? ' ' + cal.era : ''}`;
    return (wd ? wd + ', ' : '') + s;
}

// Сколько прошло — словами: «2 часа», «3 дня», «неделя».
export function fmtSpan(min) {
    const m = Math.abs(Math.round(min));
    const pl = (n, a, b, c) => { const x = n % 100, y = n % 10; return x > 10 && x < 20 ? c : (y === 1 ? a : (y >= 2 && y <= 4 ? b : c)); };
    if (m < 60) return `${m} ${pl(m, 'минута', 'минуты', 'минут')}`;
    if (m < 1440) { const h = Math.round(m / 60); return `${h} ${pl(h, 'час', 'часа', 'часов')}`; }
    if (m < 10080 * 2) { const d = Math.round(m / 1440); return `${d} ${pl(d, 'день', 'дня', 'дней')}`; }
    if (m < 43200 * 2) { const w = Math.round(m / 10080); return `${w} ${pl(w, 'неделя', 'недели', 'недель')}`; }
    if (m < 525600) { const mo = Math.round(m / 43200); return `${mo} ${pl(mo, 'месяц', 'месяца', 'месяцев')}`; }
    const y = Math.round(m / 525600);
    return `${y} ${pl(y, 'год', 'года', 'лет')}`;
}

// ---------- Отметки времени в тексте ответа (HUD, «**02:40, 8 октября 1996**») ----------

const RU_MONTH_RE = '(январ[яь]|феврал[яь]|марта?|апрел[яь]|ма[яй]|июн[яь]|июл[яь]|августа?|сентябр[яь]|октябр[яь]|ноябр[яь]|декабр[яь])';
const EN_MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

function ruMonth(w) {
    w = w.toLowerCase();
    if (w.startsWith('мар')) return 3;
    if (w.startsWith('ма')) return 5;
    const stems = ['янв', 'фев', 'мар', 'апр', 'ма', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    return stems.findIndex(s => w.startsWith(s)) + 1;
}

function looksLikeStamp(line) {
    const l = line.trim();
    if (!l || l.length > 240) return false;
    return /[|[\]⌚⏰🕐🕑🕒🕓🕔🕕🕖🕗🕘🕙🕚🕛📅📍]/u.test(l) || /^[*_`~>#\s]*\*\*/.test(l) || /^[*_`(\s]*\d{1,2}:\d{2}/.test(l) || /^\s*(время|time|date|дата)\s*[:—-]/i.test(l);
}

// Ищет в начале или в конце ответа строку-отметку с временем и/или датой. Возвращает { time, date, wd } или null.
// Текст ответа без разметки: размышления (<think>, <plan>) выкидываем, HTML-инфоблоки сторонних расширений
// разворачиваем в строки, брайлевские и неразрывные пробелы — в обычные.
export function plainForClock(text) {
    return String(text || '')
        .replace(/<(think|thinking|plan|reasoning)\b[^>]*>[\s\S]*?<\/\1>/gi, '\n')
        .replace(/<style\b[\s\S]*?<\/style>/gi, '\n')
        .replace(/<(br|\/p|\/div|\/li|\/tr|\/td|\/th|\/h\d|\/summary|\/details|\/section|\/header|\/span)\b[^>]*>/gi, m => (/^<\/span/i.test(m) ? ' ' : '\n'))
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/[\u2800\u00a0]/g, ' ')
        .replace(/[ \t]+/g, ' ');
}

export function findStamp(text, cal = null) {
    const lines = plainForClock(text).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (!lines.length) return null;
    const pool = lines.length <= 12 ? lines : [...lines.slice(0, 6), ...lines.slice(-6)];
    let found = null;
    for (const line of pool) {
        if (!looksLikeStamp(line)) continue;
        const l = line.replace(/[*_`]/g, '');
        const out = {};
        const tm = l.match(/(?:^|[^\d:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/);
        if (tm) out.time = { h: +tm[1], mi: +tm[2] };
        let r;
        if ((r = l.match(/\b(\d{3,4})-(\d{1,2})-(\d{1,2})\b/))) out.date = { y: +r[1], m: +r[2], d: +r[3] };
        else if ((r = l.match(/\b(\d{1,2})[./](\d{1,2})[./](\d{2,4})\b/))) out.date = { d: +r[1], m: +r[2], y: r[3].length === 2 ? (+r[3] > 40 ? 1900 : 2000) + +r[3] : +r[3] };
        else if ((r = l.match(new RegExp(`(\\d{1,2})\\s+${RU_MONTH_RE}(?:\\s+(\\d{3,4}))?`, 'i')))) out.date = { d: +r[1], m: ruMonth(r[2]), y: r[3] ? +r[3] : undefined };
        else if ((r = l.match(new RegExp(`\\b${EN_MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?(?:\\s+(\\d{3,4}))?`, 'i')))) out.date = { m: MONTHS_EN.indexOf(r[1].slice(0, 3).toLowerCase()) + 1, d: +r[2], y: r[3] ? +r[3] : undefined };
        else if ((r = l.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${EN_MONTH_RE}\\.?,?(?:\\s+(\\d{3,4}))?`, 'i')))) out.date = { d: +r[1], m: MONTHS_EN.indexOf(r[2].slice(0, 3).toLowerCase()) + 1, y: r[3] ? +r[3] : undefined };
        if (out.date && !(out.date.m >= 1 && out.date.m <= 12 && out.date.d >= 1 && out.date.d <= 31)) delete out.date;
        if (cal && cal.type === 'custom' && !out.date) {
            // свой календарь: «12 Урожайника 1247»
            for (let i = 0; i < cal.months.length; i++) {
                const mo = cal.months[i];
                const names = [mo.gen, mo.name].filter(Boolean).map(n => n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
                const rr = l.toLowerCase().match(new RegExp(`(\\d{1,2})(?:-?[а-яё]{0,3})?\\s+(?:день\\s+)?(?:месяца\\s+)?(?:${names.join('|')})(?:[^\\d]{0,12}(\\d{1,5}))?`));
                if (rr) { out.date = { d: +rr[1], m: i + 1, y: rr[2] ? +rr[2] : undefined }; break; }
            }
        }
        const low = l.toLowerCase();
        const wdi = WEEKDAY_STEMS.findIndex(s => new RegExp(`(^|[^а-яё])${s}`).test(low));
        const wde = WEEKDAY_EN.findIndex(s => new RegExp(`\\b${s}`).test(low));
        if (cal && cal.type === 'custom' && cal.weekdays && cal.weekdays.length) {
            const ci = cal.weekdays.findIndex(w => low.includes(w.toLowerCase()));
            if (ci >= 0) out.wdName = cal.weekdays[ci];
        } else if (wdi >= 0) out.wd = wdi;
        else if (wde >= 0 && (out.time || out.date)) out.wd = wde;
        if (out.time || out.date) found = out;
    }
    return found;
}

// ---------- Таймскипы в тексте («через два дня», «на следующее утро», «three hours later») ----------

const NUM_WORDS = {
    один: 1, одна: 1, одну: 1, одного: 1, два: 2, две: 2, двух: 2, пару: 2, пара: 2, три: 3, трёх: 3, трех: 3, четыре: 4, пять: 5, шесть: 6, семь: 7,
    восемь: 8, девять: 9, десять: 10, одиннадцать: 11, двенадцать: 12, пятнадцать: 15, двадцать: 20, тридцать: 30, сорок: 40, несколько: 3, нескольких: 3,
    полтора: 1.5, полторы: 1.5,
    a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, few: 3, several: 3, couple: 2,
};
const NUM_RE = '(\\d+|' + Object.keys(NUM_WORDS).join('|') + ')';
const UNIT_RE = '(минут[ауы]?|мин\\.?|час(?:а|ов)?|сут(?:ки|ок)|дн(?:я|ей)|день|недел[июья]|месяц(?:а|ев)?|год(?:а)?|лет|minutes?|hours?|days?|weeks?|months?|years?)';

function unitMin(u) {
    u = u.toLowerCase();
    if (/^мин|^minute/.test(u)) return 1;
    if (/^час|^hour/.test(u)) return 60;
    if (/^сут|^дн|^день|^day/.test(u)) return 1440;
    if (/^недел|^week/.test(u)) return 10080;
    if (/^месяц|^month/.test(u)) return 43200;
    return 525600;
}

function numOf(w) {
    if (w === undefined || w === null || w === '') return 1;
    const n = Number(w);
    return Number.isFinite(n) ? n : (NUM_WORDS[String(w).toLowerCase()] ?? 1);
}

// Прямая речь («через два дня уеду») — не таймскип: убираем её из текста.
function narrativeOnly(text) {
    return String(text || '')
        .replace(/«[^»]*»/g, ' ')
        .replace(/“[^”]*”/g, ' ')
        .replace(/"[^"\n]*"/g, ' ')
        .replace(/(^|\n)\s*[—–-]\s[^\n]*/g, '$1');
}

// Время суток, названное в повествовании: «вечером», «утром», «днём», «ночью» (первое по тексту).
export function partWordHour(text) {
    const t = ' ' + narrativeOnly(plainForClock(text)).toLowerCase().replace(/ё/g, 'е') + ' ';
    const words = [[/[^а-я](утром|с утра|рано утром|на рассвете)[^а-я]/, 8], [/[^а-я](днем|в полдень|после обеда)[^а-я]/, 13], [/[^а-я](вечером|под вечер|к вечеру)[^а-я]/, 19], [/[^а-я](ночью|поздно ночью|за полночь)[^а-я]/, 23]];
    let best = null;
    for (const [re, h] of words) {
        const m = re.exec(t);
        if (m && (!best || m.index < best.i)) best = { i: m.index, h };
    }
    return best ? best.h : null;
}

// Будущее время или модальный план в той же фразе: это план/мысль, а не скачок времени.
const FUTURE_RE = /(исполнит|будет|будут|состоит|наступит|приедет|приедут|начнет|начнется|закончит|вернется|вернет|уедет|придет|придется|планир|собира|обеща|надо|нужно|долж|пора|успе|смож|хот|захоч|постара|наде|will |going to|have to|need to|must |should |want to|plan to)/;
const PAST_RU_RE = /(^|[^а-я])[а-я]{2,}(?:л|ла|ло|ли|лся|лась|лись)(?=[^а-я]|$)/;
const BACKSTORY_BEFORE_RE = /(?:с\s+тех\s+пор|с\s+момента|со\s+дня|с\s+того\s+дня|с\s+тех\s+времени|тогда\s+уже)\s*$/;
const BACKSTORY_AFTER_RE = /^\s*(?:,\s*как(?=$|[^а-яёa-z])|(?:^|[^а-яёa-z])с\s+тех\s+пор(?=$|[^а-яёa-z])|(?:^|[^а-яёa-z])с\s+момента(?=$|[^а-яёa-z]))/;

// Границы текущей клаузы вокруг совпадения: чтобы планы в соседнем предложении (или до «, но ») не мешали скачку.
function skipClause(t, index, len) {
    const preRaw = t.slice(Math.max(0, index - 80), index);
    const sentBreak = Math.max(preRaw.lastIndexOf('\n'), preRaw.lastIndexOf('.'), preRaw.lastIndexOf('!'), preRaw.lastIndexOf('?'), preRaw.lastIndexOf('…'), preRaw.lastIndexOf(';'));
    const preSent = sentBreak >= 0 ? preRaw.slice(sentBreak + 1) : preRaw;
    const conj = preSent.match(/^[\s\S]*,\s+(?:а|но|однако|зато|и\s+уже)\s+/);
    const before = conj ? preSent.slice(conj[0].length) : preSent;
    const postRaw = t.slice(index + len, index + len + 90).split(/[.!?…\n;]/)[0];
    const postConj = postRaw.search(/,\s+(?:а|но|однако|потом|затем)\s+/);
    const after = postConj >= 0 ? postRaw.slice(0, postConj) : postRaw;
    const startOk = /(?:^\s*|[.!?…»"*_)\n—–]\s*)$/.test(t.slice(Math.max(0, index - 20), index));
    return { before, after, full: before + t.slice(index, index + len) + after, startOk };
}

// Возвращает самый большой найденный скачок: { add: минуты } или { at: час, next: true|false, same?: true }.
export function findSkip(text) {
    const t = ' ' + narrativeOnly(plainForClock(text)).toLowerCase().replace(/ё/g, 'е') + ' ';
    let best = null;
    const take = (cand, size) => { if (!best || size > best.size) best = Object.assign({ size }, cand); };
    const clauseOk = re => {
        let m;
        while ((m = re.exec(t))) {
            const c = skipClause(t, m.index, m[0].length);
            if (!FUTURE_RE.test(c.full)) return true;
        }
        return false;
    };
    let r;
    // «через два дня» и «два часа спустя» — скачок, только если с него начинается предложение (или дальше прошедшее время) и это не план на будущее
    const re1 = new RegExp(`(?:через|спустя|after)\\s+(?:${NUM_RE}\\s+)?(?:с\\s+)?${UNIT_RE}`, 'g');
    while ((r = re1.exec(t))) {
        const c = skipClause(t, r.index, r[0].length);
        if (FUTURE_RE.test(c.full)) continue;
        if (!c.startOk && !PAST_RU_RE.test(c.after)) continue;
        const v = numOf(r[1]) * unitMin(r[2]);
        take({ add: v }, v);
    }
    const re2 = new RegExp(`(?:${NUM_RE}\\s+)?${UNIT_RE}\\s+(?:спустя|later)`, 'g');
    while ((r = re2.exec(t))) {
        const c = skipClause(t, r.index, r[0].length);
        if (FUTURE_RE.test(c.full)) continue;
        if (!c.startOk && !PAST_RU_RE.test(c.after)) continue;
        const v = numOf(r[1]) * unitMin(r[2]);
        take({ add: v }, v);
    }
    const re3 = new RegExp(`прош(?:ло|ла|ел|ли)\\s+(?:еще\\s+|целых\\s+|почти\\s+)?(?:${NUM_RE}\\s+)?${UNIT_RE}`, 'g');
    while ((r = re3.exec(t))) {
        const c = skipClause(t, r.index, r[0].length);
        if (FUTURE_RE.test(c.full)) continue;
        if (BACKSTORY_BEFORE_RE.test(c.before) || BACKSTORY_AFTER_RE.test(c.after)) continue;
        const v = numOf(r[1]) * unitMin(r[2]);
        take({ add: v }, v);
    }
    if (clauseOk(/(?:через|спустя)\s+полчаса|полчаса\s+спустя|half an hour later/g)) take({ add: 30 }, 30);
    if (clauseOk(/(?:через|спустя)\s+четверть\s+часа/g)) take({ add: 15 }, 15);
    if (clauseOk(/на следующее утро|следующим утром|наутро|утром следующего дня|the next morning|next morning/g)) take({ at: 8, next: true }, 1440);
    else if (clauseOk(/на следующий день|следующим днем|the next day|next day/g)) take({ at: 12, next: true }, 1440);
    if (clauseOk(/на следующий вечер|следующим вечером|вечером следующего дня|the next evening|next evening/g)) take({ at: 19, next: true }, 1440);
    if (clauseOk(/(?:тем же|этим же|этим)\s+вечером|вечером того же дня|к вечеру|that evening/g)) take({ at: 19, same: true }, 60);
    if (clauseOk(/(?:той же|этой же|этой)\s+ночью|к ночи|that night/g)) take({ at: 23, same: true }, 60);
    if (clauseOk(/к утру|под утро/g)) take({ at: 6 }, 60);
    if (!best) return null;
    delete best.size;
    // скачки больше 20 лет — скорее всего не про сцену
    if (best.add && best.add > 525600 * 20) return null;
    return best;
}

export function applySkip(cal, t, skip) {
    if (!skip) return t;
    if (skip.add) return addMinutes(cal, t, skip.add);
    if (skip.at !== undefined) return atHour(cal, t, skip.at, { nextDay: !!skip.next, sameDay: !!skip.same });
    return t;
}

// Отметка из ответа → время. Неизвестные части (год, дата) берутся из текущих часов.
export function stampToTime(cal, cur, st) {
    if (!st) return null;
    const base = cur || (cal && cal.type !== 'days' ? { y: 2000, m: 1, d: 1, h: 12, mi: 0 } : { d: 1, h: 12, mi: 0 });
    let t = Object.assign({}, base);
    if (st.date && cal && cal.type !== 'days') {
        t.d = st.date.d;
        t.m = st.date.m;
        if (st.date.y !== undefined) t.y = st.date.y;
        else if (cur) {
            // год не указан: берём ближайшую такую дату не раньше текущей
            const same = Object.assign({}, t, { y: cur.y });
            t.y = toMinutes(cal, Object.assign({}, same, { h: 23, mi: 59 })) < toMinutes(cal, cur) ? cur.y + 1 : cur.y;
        }
    }
    if (st.time) { t.h = st.time.h; t.mi = st.time.mi; }
    else if (st.date && !cur) { t.h = 12; t.mi = 0; }
    // только время без даты: если оно «раньше», чем сейчас, — значит, уже следующий день
    if (st.time && !st.date && cur && toMinutes(cal, t) < toMinutes(cal, cur) - 30) t = addMinutes(cal, t, 1440);
    return normTime(cal, t);
}

// Новое время после ответа: отметка в тексте важнее всего, потом явный таймскип, потом обычный шаг за ответ.
// Сколько примерно прошло за обычный ответ, если время прямо не названо: по длине сцены и по тому, что в ней делали.
// Короткая реплика — минута-две, длинная сцена — дольше; еда, дорога, душ, работа добавляют своё.
const STEP_CUES = [
    [/\b(поужина|пообеда|позавтрака|ели\b|съели|доел|трапез|ужин|обед|завтрак)/i, 30],
    [/\b(ехал|поехал|доехал|дорог[аеу]|в пути|скакал|шли до|дошли|добрались|долет|плыл)/i, 40],
    [/\b(душ|ванн|переоде|оделся|оделась|собрал(ся|ась)|причесал)/i, 15],
    [/\b(готовил|приготовил|сварил|испек|убирал|прибрал)/i, 30],
    [/\b(тренир|спаррин|бег(ал|ом)|работал|читал|писал письмо|занимал)/i, 40],
    [/\b(поцелу|обнял|обняла|целовал)/i, 3],
];
export function guessStep(texts) {
    const all = (Array.isArray(texts) ? texts : [texts]).filter(Boolean).join('\n');
    const words = (all.match(/[\p{L}\d]+/gu) || []).length;
    let m = Math.round(words / 90); // примерно столько минут занимает сцена такой длины
    for (const [re, add] of STEP_CUES) if (re.test(all)) m = Math.max(m, add);
    return Math.max(1, Math.min(m, 90));
}

export function advance(cal, cur, texts, { step = 5 } = {}) {
    const all = (Array.isArray(texts) ? texts : [texts]).filter(Boolean);
    const botText = all[all.length - 1] || '';
    const st = findStamp(botText, cal);
    if (st) {
        const t = stampToTime(cal, cur, st);
        if (t) return { t, why: 'stamp', stamp: st };
    }
    if (!cur) return null;
    let skip = null;
    for (const tx of all) {
        const s = findSkip(tx);
        if (!s) continue;
        const a = applySkip(cal, cur, s);
        const size = toMinutes(cal, a) - toMinutes(cal, cur);
        if (!skip || size > skip.size) skip = { t: a, size, raw: s };
    }
    if (skip && skip.size > 0) {
        // «прошло два дня. Вечером…» — после скачка по длительности ставим названное время суток на целевой день
        if (skip.size >= 1440 && skip.raw && skip.raw.at === undefined && !findStamp(botText, cal)) {
            const tod = partWordHour(all.join('\n'));
            if (tod !== null) {
                const at = normTime(cal, Object.assign({}, skip.t, { h: tod, mi: 0 }));
                const size = toMinutes(cal, at) - toMinutes(cal, cur);
                if (size > 0) return { t: at, why: 'skip', size };
            }
        }
        return { t: skip.t, why: 'skip', size: skip.size };
    }
    const n = step === 'auto' ? guessStep(all) : Number(step) || 0;
    if (n > 0) return { t: addMinutes(cal, cur, n), why: 'step', size: n };
    return { t: cur, why: 'same', size: 0 };
}

// ---------- Праздники и дни рождения ----------

// Ближайшие события начиная с сегодняшнего дня: [{ m, d, name, kind, inDays, age?, about? }].
export function upcoming(cal, t, people = [], days = 60) {
    if (!cal || !t || cal.type === 'days') return [];
    const out = [];
    const today = dayIndex(cal, t);
    const addAt = (y, m, d, item) => {
        if (m < 1 || m > monthCount(cal)) return false;
        const dd = Math.min(d, monthDays(cal, y, m));
        const inDays = dayIndex(cal, { y, m, d: dd }) - today;
        if (inDays >= 0 && inDays <= days) { out.push(Object.assign({ m, d: dd, y, inDays }, item)); return true; }
        return false;
    };
    const add = (m, d, item) => { for (const y of [t.y, t.y + 1]) if (addAt(y, m, d, item)) break; };
    for (const [hi, h] of (cal.holidays || []).entries()) {
        const item = { name: h.name, kind: h.kind === 'canon' ? 'canon' : 'holiday', about: h.about, who: h.who, hi, user: !!h.user };
        if (h.len) item.len = h.len;
        let done = false;
        // многодневный праздник, который уже идёт, — «сегодня»
        if (h.len) {
            for (const y of [t.y - 1, t.y]) {
                const at = holidayDate(cal, h, y);
                if (!at) continue;
                const since = today - dayIndex(cal, { y, m: at.m, d: Math.min(at.d, monthDays(cal, y, at.m)) });
                if (since > 0 && since < h.len) { out.push(Object.assign({ m: at.m, d: at.d, y, inDays: 0, ongoing: since + 1 }, item)); done = true; break; }
            }
        }
        if (done) continue;
        for (const y of [t.y, t.y + 1]) {
            const at = holidayDate(cal, h, y);
            if (at && addAt(y, at.m, at.d, item)) break;
        }
    }
    for (const p of people || []) {
        if (!p || !p.born || !p.born.m || !p.born.d) continue;
        add(p.born.m, p.born.d, { name: p.name, kind: 'birthday', by: p.born.y });
    }
    // годовщины знакомства с героем: каждый год, а в первый год — ещё и «месяц»
    for (const p of people || []) {
        const met = p && p.met;
        if (!met || !met.m || !met.d || met.y === undefined) continue;
        for (const y of [t.y, t.y + 1]) {
            if (y - met.y >= 1 && addAt(y, met.m, met.d, { name: p.name, kind: 'anniv', years: y - met.y })) break;
        }
        const one = shiftMonth(cal, met.y, met.m, 1);
        addAt(one.y, one.m, met.d, { name: p.name, kind: 'anniv', months: 1 });
    }
    for (const e of out) if (e.kind === 'birthday' && e.by && cal.type === 'greg') e.age = e.y - e.by;
    return out.sort((a, b) => a.inDays - b.inDays || (a.kind === 'holiday') - (b.kind === 'holiday'));
}

// Возраст на текущую дату (обычный календарь).
export function ageOn(cal, t, born) {
    if (!cal || cal.type === 'days' || !t || !born || !born.y) return null;
    let a = t.y - born.y;
    // известен только год рождения — считаем, что день рождения в этом году уже был
    if (born.m && born.d && (t.m < born.m || (t.m === born.m && t.d < born.d))) a -= 1;
    return a >= 0 && a < 200 ? a : null;
}

// Сколько лет персонажу сейчас, по часам сцены: по дате рождения, а если её нет — по возрасту,
// который был назван в момент ageAt ({ age, y, m, d }), плюс прошедшие с тех пор годы.
export function ageNow(cal, t, p) {
    if (!cal || !t || !p) return null;
    if (p.born && p.born.y && cal.type !== 'days') return ageOn(cal, t, p.born);
    const at = p.ageAt;
    if (!at || !Number.isFinite(at.age)) return null;
    if (cal.type === 'days' || at.d === undefined) return at.age;
    const yl = cal.type === 'custom' ? yearDays(cal) : 365.2425;
    const passed = dayIndex(cal, t) - dayIndex(cal, at);
    // если день рождения известен (без года) — возраст прибавляется ровно в него
    if (cal.type === 'greg' && p.born && p.born.m && at.y) {
        let a = at.age;
        for (let y = at.y; y <= t.y; y++) {
            const bd = dayIndex(cal, { y, m: p.born.m, d: Math.min(p.born.d, monthDays(cal, y, p.born.m)) });
            if (bd > dayIndex(cal, at) && bd <= dayIndex(cal, t)) a++;
        }
        return a;
    }
    return at.age + Math.max(0, Math.floor((passed + 1) / yl));
}

// Сетка месяца для календаря в дневнике: недели по строкам, в клетках — число и отметки.
// Короткие подписи дней недели, как в обычном календаре: «Пн», «Вт»… — две буквы, а если совпадают, то три.
export function weekdayHeads(list) {
    let names = (list || []).map(w => String(w || '').trim()).filter(Boolean);
    if (!names.length) return [];
    // «День Крома», «День Таловода»… — общее первое слово не повторяем в шапке
    while (names.length > 1) {
        const first = names.map(w => w.split(/\s+/));
        const w0 = first[0][0].toLowerCase();
        if (first.every(p => p.length > 1 && p[0].toLowerCase() === w0)) names = first.map(p => p.slice(1).join(' '));
        else break;
    }
    const cap = t => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
    // привычные русские дни недели — привычными сокращениями
    const RU = [['пон', 'Пн'], ['вто', 'Вт'], ['сре', 'Ср'], ['чет', 'Чт'], ['пят', 'Пт'], ['суб', 'Сб'], ['вос', 'Вс'], ['нед', 'Нд']];
    const ru = names.map(w => (RU.find(([st]) => w.toLowerCase().startsWith(st)) || [])[1]);
    if (ru.every(Boolean) && new Set(ru).size === ru.length) return ru;
    for (const n of [2, 3, 4]) {
        const short = names.map(w => cap(w.slice(0, n)));
        if (new Set(short).size === short.length) return short;
    }
    return names.map(w => cap(w.slice(0, 4)));
}

export function monthGrid(cal, y, m, marks = []) {
    if (!cal || cal.type === 'days') return null;
    const days = monthDays(cal, y, m);
    const wdList = cal.type === 'greg' ? [] : (Array.isArray(cal.weekdays) ? cal.weekdays.map(clean).filter(Boolean) : []);
    const L = cal.type === 'greg' ? 7 : wdList.length || 7;
    const first = dayIndex(cal, { y, m, d: 1 });
    const lead = cal.type === 'greg' ? ((first + 3) % 7 + 7) % 7 : (wdList.length ? (((first + int(cal.wdShift)) % L) + L) % L : 0);
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let d = 1; d <= days; d++) cells.push({ d, marks: marks.filter(x => x.m === m && x.d === d) });
    while (cells.length % L) cells.push(null);
    const weeks = [];
    for (let i = 0; i < cells.length; i += L) weeks.push(cells.slice(i, i + L));
    const heads = cal.type === 'greg' ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] : weekdayHeads(wdList);
    return { y, m, title: `${monthName(cal, m)}${cal.type === 'greg' || y !== undefined ? ' ' + y + (cal.era ? ' ' + cal.era : '') : ''}`, heads, weeks };
}

export function buildCustomCalendar(draft, prevCal = null) {
    const d = draft && typeof draft === 'object' ? draft : {};
    const prevMonths = prevCal && prevCal.type === 'custom' && Array.isArray(prevCal.months) ? prevCal.months : [];
    const months = (Array.isArray(d.months) ? d.months : [])
        .map(m => (typeof m === 'string' ? { name: m } : m))
        .map(m => {
            if (!m || typeof m !== 'object') return null;
            const name = clean(m.name).slice(0, 40);
            if (!name) return null;
            const rawDays = m.days === '' || m.days === null || m.days === undefined ? NaN : Number(m.days);
            const days = Number.isFinite(rawDays) ? Math.max(1, Math.min(99, Math.round(rawDays))) : 30;
            const prev = prevMonths.find(p => clean(p && p.name).toLowerCase() === name.toLowerCase() && clean(p && p.gen));
            let gen = prev ? clean(prev.gen).slice(0, 40) : '';
            if (!gen) {
                const ruIdx = MONTHS_RU.indexOf(name.toLowerCase());
                gen = ruIdx >= 0 ? MONTHS_RU_GEN[ruIdx] : name;
            }
            return { name, gen, days };
        })
        .filter(Boolean)
        .slice(0, 24);
    if (!months.length) return null;
    const weekdays = (Array.isArray(d.weekdays) ? d.weekdays : [])
        .map(w => clean(w).slice(0, 30))
        .filter(Boolean)
        .slice(0, 14);
    const holidays = (prevCal && Array.isArray(prevCal.holidays) ? prevCal.holidays : [])
        .filter(h => h && typeof h === 'object' && !h.rule);
    const raw = {
        type: 'custom',
        name: clean(d.name),
        era: clean(d.era),
        months,
        weekdays,
        holidays,
        source: 'user',
    };
    if (prevCal && prevCal.wdShift !== undefined) raw.wdShift = prevCal.wdShift;
    return normCalendar(raw);
}

// Отметки месяца: праздники (с учётом года и плавающих дат), канонные даты и дни рождения.
export function monthMarks(cal, y, m, people = []) {
    const out = [];
    for (const h of (cal && cal.holidays) || []) {
        const at = holidayDate(cal, h, y);
        if (at && at.m === m) out.push({ m, d: at.d, name: h.name, kind: h.kind === 'canon' ? 'canon' : 'holiday', who: h.who, about: h.about });
    }
    for (const p of people || []) {
        if (p.born && p.born.m === m && p.born.d) out.push({ m, d: p.born.d, name: p.name, kind: 'birthday', age: cal && cal.type === 'greg' && p.born.y ? y - p.born.y : null });
        if (p.met && p.met.m === m && p.met.d && y > p.met.y) out.push({ m, d: p.met.d, name: p.name, kind: 'anniv', years: y - p.met.y });
    }
    return out;
}

// Сдвиг на месяц вперёд/назад для листания календаря.
export function shiftMonth(cal, y, m, by) {
    const n = monthCount(cal);
    let idx = (y * n) + (m - 1) + by;
    const ny = Math.floor(idx / n);
    return { y: ny, m: idx - ny * n + 1 };
}

// «Виктор: 1 год со дня знакомства»
export function annivText(e) {
    const n = e.years || 0;
    const w = n % 100 > 10 && n % 100 < 20 ? 'лет' : (n % 10 === 1 ? 'год' : (n % 10 >= 2 && n % 10 <= 4 ? 'года' : 'лет'));
    return `${e.name}: ${e.months ? 'месяц' : `${n} ${w}`} со дня знакомства`;
}

// Время года по дате (наш календарь). В южном полушарии — наоборот.
const SOUTH = ['AU', 'NZ', 'AR', 'CL', 'ZA', 'BR', 'UY', 'PY'];
export function seasonOf(cal, t) {
    if (!cal || !t || cal.type !== 'greg') return '';
    let i = Math.floor(((t.m % 12) + 0) / 3); // 0 — зима (дек–фев), 1 — весна, 2 — лето, 3 — осень
    if (SOUTH.includes(String(cal.country || '').toUpperCase())) i = (i + 2) % 4;
    return ['зима', 'весна', 'лето', 'осень'][i];
}

// ---------- Подсказка основной модели ----------

export function clockInjection(cal, t, { people = [], lastSkip = 0, lang = 'ru' } = {}) {
    if (!cal || !t) return '';
    const when = cal.type === 'days'
        ? `${fmtDate(cal, t)} истории, ${fmtTime(t)} — ${partOfDay(t.h)}`
        : `${fmtDate(cal, t)}, ${fmtTime(t)} — ${partOfDay(t.h)}`;
    const parts = [`Время сцены: ${when}.`];
    const ev = upcoming(cal, t, people, 7);
    const today = ev.filter(e => e.inDays === 0);
    const soon = ev.filter(e => e.inDays > 0).slice(0, 3);
    const evText = e => e.kind === 'birthday' ? `${e.name} — день рождения${e.age ? ` (исполнится ${e.age})` : ''}` : (e.kind === 'anniv' ? annivText(e) : (e.kind === 'canon' && e.who ? `${e.who}: ${e.name}` : e.name));
    if (today.length) parts.push(`Сегодня: ${today.map(evText).join(', ')}.`);
    if (soon.length) parts.push(`Скоро: ${soon.map(e => `${evText(e)} — через ${fmtSpan(e.inDays * 1440)}`).join('; ')}.`);
    if (lastSkip >= 180) parts.push(`С прошлой сцены прошло ${fmtSpan(lastSkip)}.`);
    const ages = (people || []).map(p => ({ name: p.name, age: ageNow(cal, t, p) })).filter(x => x.age !== null && x.age >= 0).slice(0, 10);
    if (ages.length) parts.push(`Возраст сейчас: ${ages.map(x => `${x.name} — ${x.age}`).join(', ')} (это актуальный возраст на дату сцены — он важнее возраста, написанного в карточке и лорбуке).`);
    if (cal.type === 'custom') parts.push(`Календарь мира свой${cal.name ? ` («${cal.name}»)` : ''}: месяцы — ${cal.months.map(x => x.name).join(', ')}${cal.weekdays && cal.weekdays.length ? `; дни недели — ${cal.weekdays.join(', ')}` : ''}.`);
    parts.push('Это текущие часы сцены — держи их в голове всегда: учитывай время суток, день недели, погоду по сезону и сколько прошло. Если в последних сообщениях время сдвинулось («прошло два дня», «наутро», «через час»), считай уже от новой точки. Время в истории идёт только вперёд.');
    return `[${parts.join(' ')}]`;
}

// ---------- Запрос: какой календарь у этой истории ----------

export function buildCalendarPrompt(info, lang = 'русском') {
    const system = [
        'Ты помогаешь вести часы и календарь ролевой истории. По карточке, описанию игрока, лорбуку и сообщениям определи, какой у этой истории календарь и который сейчас день и час.',
        `Отвечай ТОЛЬКО JSON, без пояснений. Названия — на ${lang} языке.`,
        'type: "real" — наш мир в любую эпоху (современность, прошлое, недалёкое будущее, альтернативная история с нашими месяцами; если точный день не назван, выбери правдоподобную стартовую дату по эпохе и сезону сцены); "custom" — любой мир, далёкий от нашего, где наши месяцы и дни недели были бы нелогичны: фэнтези, другая планета, далёкий космос и колонии со своим счётом времени, мир после катастрофы со своим летоисчислением, мифический или сказочный мир, своя эра. Если сомневаешься, а мир явно не Земля, — выбирай "custom" и придумай свои названия; "days" — лишь в крайнем случае, когда сцена совсем вне времени и дат (камерная абстракция или сон без привязки к миру).',
        'Для "custom": если в лорбуке или карточке есть свои месяцы, дни недели, эра и праздники — бери ровно их, ничего не добавляя. Если нет — составь календарь под сеттинг: 8–14 месяцев (у каждого name — как называется, gen — как пишется после числа: «12 Листопада», «3 Первой Луны», days — сколько дней), weekdays — 5–10 дней недели (или пусто, если в этом мире дни недели не называют), era — подпись к году, 4–8 праздников с датами. Как составлять — ниже.',
        'КАК НАЗЫВАЮТ ВРЕМЯ В КНИГАХ И ИГРАХ — так и делай. 1) Сначала определи культурный прообраз мира по именам, быту, вере, одежде, географии: славянский (Древняя Русь, сказка, Семёнова, Пехов); скандинавский; кельтский или британский (Толкин); западное средневековье с рыцарями и церковью; античный (Греция, Рим); арабский или персидский; китайский (уся, сянься, дворцовые драмы); японский; египетский; степной; высокое фэнтези без явного прообраза (Забытые королевства, Древние свитки); стимпанк; космос. И магический ли мир: в обычном, немагическом мире названия приземлённые — природа, полевые работы, святые, правители; луны, стихии и боги-покровители — для мира с магией и живыми богами. 2) Все месяцы — по ОДНОМУ принципу, как в настоящих календарях: по природе и сезонным работам (листопад, травень, «Месяц жатвы», «Месяц первого снега»); по богам, святым или предкам этого мира; по лунам и звёздам; порядково («Первая луна», «Вторая жатва»). По названию должно быть понятно время года. 3) Дни недели — по светилам и стихиям («День Солнца», «День Луны»), по богам пантеона мира («День Тора»), по числу отдельными словами («Первый день», «Второй день»…) или по делам («Торговый день», «Банный день»); неделя не обязательно семидневная: в фэнтези бывает десятидневка (декада). Не склеивай самодельные слова на -день/-днев («Кромодень», «Перводнев», «Середокрест») и не бери слова с советским или современным смыслом («Субботник», «Выходной»). 4) Год — от важного события или по правлению: «г. от Основания», «12-й год правления короля Эдрика», «Третья эпоха», «лето 6530 от сотворения мира». 5) Праздники — то, что отмечали бы люди такого мира: солнцестояния и равноденствия, начало сева, конец жатвы, первый снег, память предков, день главного бога, основание государства.',
        'Готовые основы по прообразу — бери их, если мир на них похож. СЛАВЯНСКИЙ: месяцы — настоящие старославянские: просинец, сечень, лютень, березозол, цветень, травень, червень, липец, серпень, вересень, листопад, грудень (можно студень, изок, зарев, рюен); дни — ровно как на Руси, без выдумок: понедельник, вторник, среда, четверг, пятница, суббота, неделя (так звали воскресенье); год — «лето ХХХХ от сотворения мира» или от основания княжества; праздники — Коляда, Масленица (Комоедица), Красная горка, Ярилин день, Купала, Перунов день, Спожинки (Осенины), Велесов день, Дзяды или Радуница (память предков); если в мире есть христианство — Покров, Рождество, Пасха. gen для славянских месяцев — с беглой «е», как в живом языке: травень → «3 травня», студень → студня, сечень → сечня, лютень → лютня, цветень → цветня, червень → червня, серпень → серпня, вересень → вересня, грудень → грудня, листопад → листопада, просинец → просинца, березозол → березозола. НЕ бери выдуманные «старославянские» новоделы вроде «бокогрей», «хмурень», «скопидом», «густоед», «ветрозим» — их не было, звучат нелепо. СКАНДИНАВСКИЙ: месяцы по хозяйству и стуже (Месяц Торри, Гоя, Сенокосный, Месяц убоя, Йольский месяц); дни — День Солнца, День Луны, День Тюра, День Одина, День Тора, День Фрейи, Банный день; праздники — Йоль, Дисаблот, Середина лета, Зимние ночи. КЕЛЬТСКИЙ И БРИТАНСКИЙ: колесо года — Самайн, Имболк, Белтайн, Лугнасад, Йоль, Середина лета; месяцы по-толкиновски, от старых английских корней и природы. ЗАПАДНОЕ СРЕДНЕВЕКОВЬЕ: даты по церковным праздникам и святым мира («на Михайлов день», «в канун Иванова дня»), время дня по колоколам и службам (утреня, обедня, вечерня), год по правлению короля. АНТИЧНЫЙ: календы, ноны, иды; месяцы по богам; годы от основания города или по правителям. КИТАЙСКИЙ: месяцы — «луны» по порядку («Первая луна»… «Двенадцатая луна») или поэтически («месяц персиковых цветов», «месяц хризантем»); дни недели — десять небесных стволов (Цзя, И, Бин, Дин, У, Цзи, Гэн, Синь, Жэнь, Гуй) или вовсе без недели; часы — двенадцать стражей по зверям («час Змеи»); год — по девизу правления («пятый год эры Тяньци») и по циклу («год Деревянной Крысы»); праздники — Праздник весны, Праздник фонарей, Цинмин, Праздник драконьих лодок, Цикси, Праздник середины осени, Праздник двойной девятки. ЯПОНСКИЙ: месяцы — Муцуки, Кисараги, Яёи, Удзуки, Сацуки, Минадзуки, Фумидзуки, Хадзуки, Нагацуки, Каннадзуки, Симоцуки, Сивасу; дни — по светилам и стихиям (Солнце, Луна, Огонь, Вода, Дерево, Металл, Земля); праздники — Сёгацу, Хинамацури, Ханами, Танабата, Обон, Цукими. ЕГИПЕТСКИЙ: три сезона — Ахет (разлив), Перет (всходы), Шему (жатва) — по четыре месяца, недели-декады и пять дополнительных дней в конце года. АРАБСКИЙ И ПЕРСИДСКИЙ: лунные месяцы с арабским или персидским звучанием, время дня по молитвам, Навруз в день весеннего равноденствия. ВЫСОКОЕ ФЭНТЕЗИ: как в Древних свитках и Забытых королевствах — месяцы по небу и сезону («Утренняя звезда», «Первое зерно», «Рука дождя», «Середина года», «Высокое солнце», «Последнее зерно», «Очаг», «Морозопад», «Вечерняя звезда»), дни по богам пантеона или светилам, год с эпохой («4Э 201»); названия этих франшиз дословно не копируй, если мир — не они. СТИМПАНК — обычно наши месяцы с другой эрой; КОСМОС — стандартные сутки и циклы («Цикл 3, стандартный день 112»).',
        'Как НЕЛЬЗЯ: набор случайных слогов («Злыкабр», «Шмурдень», «Квопт»); выдуманные «древние» слова, которые звучат смешно; современные, канцелярские и шуточные слова, каламбуры; уменьшительно-милые формы; созвучия с бранью, частями тела, едой; английские слова транслитом в русском или славянском мире; смесь культур в одном календаре (славянские месяцы, скандинавские дни и японские праздники вместе); одинаковые окончания у всех месяцев ради «стиля»; длинные составные названия («Месяц Великого Хрустального Пробуждения»). Праздник или событие из лорбука не превращай в месяц, а месяц — в праздник. Названия должны нормально склоняться по-русски (gen — правильный родительный падеж) и читаться как из одной книги. Проверь себя: прочитай месяцы подряд — понятно, какое время года у каждого, и ни одно не вызывает улыбки. Если вызывает — замени на простое природное или порядковое.',
        'Для "real": country — двухбуквенный код страны, где идёт история (RU, US, GB, JP…). holidays — 12–20 праздников, которые на самом деле отмечали ИМЕННО в этой стране, в этой среде и именно в год истории: государственные, народные, религиозные, культурные — те, что обычный житель отмечал или хотя бы замечал (выходной, застолье, служба в церкви, школьная линейка); без узкопрофессиональных и редких памятных дат. Для каждого — month и day числами; from/to — годы, если праздник появился или отменён. Праздник с плавающей датой — rule: "easter_o" (от православной Пасхи) или "easter_w" (от западной) с offset в днях, или "nth" с m (месяц), wd (день недели 1–7, 1 — понедельник) и n (какой по счёту, -1 — последний). Действительно многодневный праздник (Масленица, Святки, Ханука, Новый год в Китае) — days: сколько дней; обычный однодневный — без days. about — до 6 слов. Праздники, которых в год истории ещё не было или уже не отмечали, не включай вовсе: в 1996 году нет праздников, учреждённых в 2002-м. Бери то, что замечал обычный житель того места и времени, а не энциклопедию памятных дат; Не добавляй чужие праздники: например, в России 90-х Хэллоуин и католическое Рождество почти не праздновали, а 7 ноября было выходным. Для России и США можно не перечислять общеизвестные — их дневник знает сам; добавь только местные и особые для сеттинга.',
        'Будущее и выдуманные миры: для далёкого будущего исходи из описанного общества (часть старых праздников может исчезнуть, появятся новые — помечай их about «традиция этого мира»); для альтернативной истории — учитывай, что в ней изменилось; для фэнтези — праздники из лорбука, а если их нет, 6–12 правдоподобных для этого мира и его прообраза (урожай, солнцестояние, память героев, религия мира). Для нашего реального мира праздники не выдумывай.',
        'canon — личные даты из карточки и лорбука, которые важны персонажам: годовщины, дни памяти (например, когда герой ездит на кладбище к матери), свадьба, день знакомства, профессиональные праздники героя. НЕ добавляй в canon дни рождения персонажей и НПС (дни рождения дневник ведёт отдельно, только когда герой с ними знаком). who — чья это дата, name — что за дата, month и day — числами, about — коротко, что в этот день происходит. Только то, что прямо есть в тексте; если нет — пустой список.',
        'now — какое сейчас число и время в истории по последним сообщениям: date — "ГГГГ-ММ-ДД" для real, "Г-М-Д" числами для custom (месяц — номер по порядку); старайся ВСЕГДА указать date и time ("ЧЧ:ММ"): если точный день или час не названы прямо, выведи правдоподобную стартовую дату по эпохе, сезону, событиям и времени суток сцены; null возвращай только если вообще невозможно понять даже эпоху или время; day — номер дня истории для "days".',
        'Откуда брать now: сначала — из последних сообщений чата (если там названа дата или она ясно выводится), потом — из первого сообщения, и только если в сообщениях даты нет совсем — из карточки и лорбука. Дата из чата всегда важнее карточки и лорбука.',
        'why — одна короткая фраза, почему такой календарь.',
        'Формат: {"calendar":{"type":"real|custom|days","country":"RU","name":"","era":"","why":"","months":[{"name":"","gen":"","days":30}],"weekdays":[""],"holidays":[{"name":"","month":1,"day":1,"days":null,"rule":null,"about":"","from":null,"to":null}],"canon":[{"who":"","name":"","month":1,"day":1,"about":""}]},"now":{"date":null,"time":null,"day":1}}',
    ].join('\n');
    const parts = [];
    if (info.card) parts.push(`[Карточка: ${info.botName}]\n${info.card}`);
    if (info.persona) parts.push(`[Игрок: ${info.userName}]\n${info.persona}`);
    if (info.lore && info.lore.length) parts.push(`[Лорбук]\n${info.lore.join('\n\n')}`);
    if (info.messages && info.messages.length) parts.push(`[Сообщения]\n${info.messages.join('\n\n')}`);
    if (info.chatDate) parts.push(`[Дата прямо указана в сообщениях чата]\n${info.chatDate} — это и есть «сейчас» в истории; now ставь ровно по ней, а не по карточке и лорбуку.`);
    parts.push('Верни JSON.');
    return { system, user: parts.join('\n\n') };
}

function parseLooseDate(raw, cal = null) {
    if (!raw) return null;
    const s = String(raw).trim();
    if (!s) return null;
    let r = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](-?\d{3,5})(?:\D|$)/);
    if (r && +r[1] <= 31 && +r[2] >= 1 && +r[2] <= 20) return { y: +r[3], m: +r[2], d: +r[1] };
    r = s.match(/(-?\d{1,5})\D+(\d{1,2})\D+(\d{1,2})/);
    if (r) return { y: +r[1], m: +r[2], d: +r[3] };
    const st = findStamp(`[${s}]`, cal);
    return st && st.date && st.date.y !== undefined ? st.date : null;
}

const CANON_BIRTHDAY_RE = /(?:^|[^а-яёa-z])(?:д(?:ень|ня|ню|нем|нём|ни|нях)\s+рождени[яе]|др|birthdays?)(?=$|[^а-яёa-z])/i;

// Разбирает ответ модели про календарь: { calendar, now } (now — уже в виде времени или null).
export function parseCalendarAnswer(data) {
    const d = data && typeof data === 'object' ? data : {};
    const raw = d.calendar || d;
    const type = String(raw.type || '').toLowerCase();
    const cal = normCalendar(Object.assign({}, raw, { type: type === 'real' ? 'greg' : type, source: 'model' }));
    if (Array.isArray(cal.holidays)) {
        cal.holidays = cal.holidays.filter(h => !(h && h.kind === 'canon' && CANON_BIRTHDAY_RE.test(String(h.name || ''))));
    }
    const now = d.now || {};
    let t = null;
    if (cal.type === 'days') {
        t = { d: Math.max(1, int(now.day, 1)), h: 12, mi: 0 };
    } else if (now.date) {
        const dt = parseLooseDate(now.date, cal);
        if (dt) t = { y: dt.y, m: dt.m, d: dt.d, h: 12, mi: 0 };
    }
    if (now.time) {
        const r = String(now.time).match(/(\d{1,2})\D+(\d{2})/);
        if (r) {
            t = t || (cal.type === 'days' ? { d: 1 } : null);
            if (t) { t.h = +r[1]; t.mi = +r[2]; }
        }
    }
    return { calendar: cal, now: t ? normTime(cal, t) : null };
}

// Названа ли дата в тексте: «9 мая», «9.05», «1997-05-09», «в мае 1997» — по числу и месяцу или по месяцу и году.
export function dateNamedIn(cal, date, text) {
    if (!date || !text) return false;
    const low = ' ' + String(text).toLowerCase().replace(/ё/g, 'е') + ' ';
    const d = date.d, m = date.m, y = date.y;
    const names = [];
    if (cal && cal.type === 'custom' && cal.months && cal.months[m - 1]) {
        const mo = cal.months[m - 1];
        for (const n of [mo.gen, mo.name]) if (n) names.push(String(n).toLowerCase().replace(/ё/g, 'е'));
    } else if (m >= 1 && m <= 12) {
        names.push(MONTHS_RU_GEN[m - 1], MONTHS_RU[m - 1], MONTHS_RU_PREP[m - 1], MONTHS_EN_FULL[m - 1]);
    }
    const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pad = n => String(n).padStart(2, '0');
    // число + месяц словом
    for (const n of names) {
        if (!n) continue;
        if (d && new RegExp(`(^|\\D)0?${d}(-?(го|е|ое))?\\s+${esc(n)}`).test(low)) return true;
        if (y && new RegExp(`(^|[^а-яa-z])${esc(n)}\\s+(?:${y}|'${String(y).slice(-2)})`).test(low)) return true;
    }
    // числом: 09.05, 9/5/1997, 1997-05-09
    if (d && m && new RegExp(`(^|\\D)0?${d}[./]${pad(m).replace(/^0/, '0?')}([./]|\\D|$)`).test(low)) return true;
    if (y && m && d && low.includes(`${y}-${pad(m)}-${pad(d)}`)) return true;
    return false;
}

const TIME_CUE_RE = /(?:^|[^\d:])(?:[01]?\d|2[0-3]):[0-5]\d(?![\d:])|(?:^|[^а-яёa-z0-9])(?:в|около|к|после|до)\s+\d{1,2}\s*(?:час|ч\.?(?=$|[^а-яёa-z0-9])|a\.?m\.?|p\.?m\.?)|\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b|(?:полноч[иью]|за\s+полночь|полдень|полудн[яю]|рассвет|на\s+закате|стемнело|смеркалось|рассвело|сумерк|легли?\s+спать|л[её]г\s+спать|легла\s+спать|усн(?:ул[аи]?|[её]м)|заснул[аи]?|проспал[аи]?|переночевал[аи]?|проснул(?:ся|ась|ись)|до\s+утра|до\s+вечера|до\s+ночи|поздно\s+вечером|глубок(?:ой|ую)\s+ноч|midnight|noon|dawn|dusk|sunrise|sunset|tonight|overnight|slept|fell\s+asleep|woke\s+up)/i;
const normCueText = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[*_`~]/g, '').replace(/\s+/g, ' ').trim();
const hasTimeOrSkipCue = txt => !!txt && (TIME_CUE_RE.test(txt) || findSkip(txt) !== null || partWordHour(txt) !== null);

// Поправка от модели дневника: scene_time {time, date, flashback}.
// Обычно время идёт только вперёд и не больше чем на месяц за разбор. Но если дата прямо названа в недавних
// сообщениях (recent), часы встают на неё — даже если они сильно отстали или убежали вперёд.
export function sceneTimeFix(cal, cur, st, recent = '') {
    if (!cal || !st || typeof st !== 'object' || st.flashback) return null;
    const stamp = {};
    if (st.time) {
        const r = String(st.time).match(/(\d{1,2})\D+(\d{2})/);
        if (r && +r[1] < 24 && +r[2] < 60) stamp.time = { h: +r[1], mi: +r[2] };
    }
    if (st.date && cal.type !== 'days') {
        const dt = parseLooseDate(st.date, cal);
        if (dt) stamp.date = dt;
    }
    if (!cur) {
        if (cal.type === 'days') {
            if (!stamp.time && st.day === undefined) return null;
            return normTime(cal, { d: Math.max(1, int(st.day, 1)), h: stamp.time ? stamp.time.h : 12, mi: stamp.time ? stamp.time.mi : 0 });
        }
        if (!stamp.date) return null;
        return normTime(cal, Object.assign({ h: 12, mi: 0 }, stamp.date, stamp.time || {}));
    }
    if (!stamp.time && !stamp.date) return null;
    const named = !!(stamp.date && recent && (dateNamedIn(cal, stamp.date, recent) || (st.said && String(recent).toLowerCase().includes(String(st.said).toLowerCase().slice(0, 60)) && dateNamedIn(cal, stamp.date, st.said))));
    if (named) {
        const t = normTime(cal, Object.assign({}, cur, stamp.date, stamp.time ? { h: stamp.time.h, mi: stamp.time.mi } : {}));
        return toMinutes(cal, t) === toMinutes(cal, cur) ? null : t;
    }
    const t = stampToTime(cal, cur, stamp);
    const delta = t ? toMinutes(cal, t) - toMinutes(cal, cur) : 0;
    if (!t || delta <= 0) return null;
    // одно время без даты, которое «перепрыгивает» на полсуток вперёд, — скорее поправка назад, такую не берём
    if (!stamp.date && delta > 720) return null;
    // больше месяца за один разбор без прямо названной даты — подозрительно, такую поправку не берём
    if (delta > 43200) return null;
    // без подтверждённой реплики/указания времени в недавнем тексте не даём модели прыгать больше чем на 90 минут
    const recentText = String(recent || '').trim();
    if (delta > 90 && (recentText || st.said)) {
        if (st.said) {
            const saidNorm = normCueText(st.said);
            const recentNorm = normCueText(recentText);
            const inRecent = !recentText || (saidNorm.length >= 3 && recentNorm.includes(saidNorm.slice(0, 60)));
            if (!inRecent || (!hasTimeOrSkipCue(st.said) && !(stamp.date && dateNamedIn(cal, stamp.date, st.said)))) {
                return null;
            }
        } else if (!hasTimeOrSkipCue(recentText)) {
            return null;
        }
    }
    return t;
}

// Ручной ввод: «+2ч», «+3д», «+1н», «14:30», «1996-10-08», «утро».
export function parseClockCommand(cal, cur, arg) {
    const a = String(arg || '').trim().toLowerCase().replace(/ё/g, 'е');
    if (!a) return null;
    const nowDt = new Date();
    const fallback = cal && cal.type === 'days'
        ? { d: 1, h: 12, mi: 0 }
        : { y: nowDt.getFullYear(), m: nowDt.getMonth() + 1, d: nowDt.getDate(), h: 12, mi: 0 };
    const base = cur || fallback;
    let r;
    if ((r = a.match(/^([+-])\s*(\d+(?:[.,]\d+)?)\s*(м|мин|min|ч|час|h|д|дн|день|дня|дней|d|н|нед|w|мес|m)?\w*$/))) {
        const n = parseFloat(r[2].replace(',', '.')) * (r[1] === '-' ? -1 : 1);
        const u = r[3] || 'ч';
        const k = /^м|^min/.test(u) && u !== 'мес' ? 1 : /^ч|^h/.test(u) ? 60 : /^д|^d/.test(u) ? 1440 : /^н|^w/.test(u) ? 10080 : 43200;
        return cur ? addMinutes(cal, cur, n * k) : null;
    }
    const parts = { 'утро': 8, 'утром': 8, 'день': 13, 'днем': 13, 'вечер': 19, 'вечером': 19, 'ночь': 23, 'ночью': 23 };
    if (parts[a] !== undefined) return atHour(cal, base, parts[a]);
    const st = findStamp(`[${arg}]`, cal);
    if (st) return stampToTime(cal, base, st);
    if (cal && cal.type === 'days' && (r = a.match(/^(?:день\s*)?(\d+)$/))) return normTime(cal, Object.assign({}, base, { d: +r[1] }));
    return null;
}
