const DAYS = ['Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота', 'Неділя'];
const SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const HOURS = Array.from({ length: 16 }, (_, i) => i + 8); // 08:00 … 23:00

// Розклад з таблиці. Ключ "день-година", день: 0 = понеділок
const SEED = {
  '0-18': 'Ілья', '0-19': 'Варя', '0-20': 'Саша', '0-21': 'Михайло',
  '1-15': 'Артем', '1-18': 'Давид', '1-21': 'Діма',
  '2-18': 'Ілья', '2-20': 'Саша', '2-22': 'Аврора',
  '3-17': 'Діна', '3-19': 'Богдан', '3-20': 'Ілья',
  '4-16': 'Аня Wix', '4-18': 'Давид', '4-19': 'Богдан', '4-20': 'Аня CapCut', '4-21': 'Діма',
  '5-10': 'Ростислав', '5-15': 'Аня', '5-17': 'Діма', '5-19': 'Богдан', '5-20': 'Андрій',
  '6-12': 'Михайло', '6-14': 'Аврора', '6-16': 'Діма', '6-17': 'Аня', '6-20': 'Андрій',
};

const CHARGED = ['present', 'absent'];
// Ціни: кнопки швидкої оплати в «Учнях»
const PACKS = [{ n: 1, sum: 350 }, { n: 10, sum: 3500 }, { n: 20, sum: 6500 }];
// Індивідуальна ціна пакета 20 уроків (students[n].price20), напр. 5500 для окремих учнів
const packSum = (n, p) => (p.n === 20 && students[n]?.price20) || p.sum;
const LABEL = { present: 'Був', absent: 'Пропустив', excused: 'Перенесено' };
const KIND = { regular: 'За розкладом', makeup: 'Відпрацювання', extra: 'Додаткове', moved: 'Перенос', trial: 'Пробний', busy: 'Зайнято' };
const TRIAL_RES = { yes: '✅ Продовжує', think: '🤔 Думає', no: '❌ Не продовжує' };
// «Приведи друга»: друг прийшов за посиланням, пробний → «Продовжує» = REF_BONUS ₴ тому, хто запросив
const REF_BONUS = 500, REF_MAX = 3; // shortcut: друзі понад REF_MAX не оплачуються — змінити тут
const FRIEND_GIFT = 1; // подарунок другові: стільки безкоштовних уроків, якщо після пробного продовжує
const giftText = () => `+${FRIEND_GIFT} ${plural(FRIEND_GIFT, 'урок', 'уроки', 'уроків')} у подарунок`;
// Код запрошення — короткий хеш коду кабінету: у посиланні не світиться доступ до кабінету
const refCode = tok => { let h = 2166136261; for (const c of String(tok)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36).padStart(7, '0'); };
console.assert(refCode('abc') === refCode('abc') && refCode('abc') !== refCode('abd') && /^[a-z0-9]{7}$/.test(refCode('k3f9x2ab')), 'refCode()');
const refEarned = joined => Math.min(joined, REF_MAX) * REF_BONUS;
console.assert(refEarned(0) === 0 && refEarned(1) === 500 && refEarned(3) === 1500 && refEarned(5) === 1500, 'refEarned()');
// Батьки за друзів (за своїм посиланням, окремо від грошей дитини) отримують знижку на абонемент P_PACK: 1-й друг −25%, 2-й −50%, 3-й — безкоштовно
const P_DISC = [25, 50, 100], P_PACK = PACKS[1]; // shortcut: друзі понад P_DISC.length не винагороджуються — змінити тут
const pPrice = pct => Math.round(P_PACK.sum * (100 - pct) / 100);
// Відкриті й ще не застосовані знижки: joined — друзі, що почали займатися, used — уже використані
const pDiscLeft = (joined, used) => P_DISC.slice(used, Math.min(joined, P_DISC.length));
console.assert(pPrice(25) === 2625 && pPrice(100) === 0 && !pDiscLeft(0, 0).length && pDiscLeft(2, 0).join() === '25,50' && pDiscLeft(5, 1).join() === '50,100' && !pDiscLeft(3, 3).length, 'pDisc');
// Кабінет батьків: ?g=код (окремий від коду кабінету дитини, тож дитячий кабінет батьки не відкривають і навпаки)
const parentId = (v => /^[a-z0-9]{4,32}$/.test(v) ? v : null)((new URLSearchParams(location.search).get('g') || '').toLowerCase());
let parent = null, pMsgs = {}, pTab = 'home';
// Хто прийшов за посиланням: ?ref=код запам'ятовується, поки друг не залишить заявку
const refIn = (new URLSearchParams(location.search).get('ref') || '').toLowerCase();
if (/^[a-z0-9]{4,12}$/.test(refIn)) try { localStorage.setItem('rozklad-ref', refIn); } catch {}
const myRef = () => { try { return localStorage.getItem('rozklad-ref') || ''; } catch { return ''; } };
const remaining = (paid, records) => (paid || 0) - records.filter(r => CHARGED.includes(r.status)).length;
console.assert(remaining(8, [{ status: 'present' }, { status: 'absent' }, { status: 'excused' }]) === 6, 'remaining()');

const MEET = 'https://meet.google.com/fyx-nwim-wno'; // одне посилання для всіх уроків
const TG = 'https://t.me/dmcbalan'; // Telegram викладача — для батьків
// Значки, які викладач видає вручну
// Медалі: [назва, емодзі, рівень: b — бронза, s — срібло, g — золото, p — особлива, розділ]. Рядок «назва емодзі» — id у базі.
const MEDALS = [
  ['Перший проєкт', '🚀', 'b', 'Курси'], ['Своя гра', '🎮', 's', 'Курси'], ['Свій сайт', '🌐', 's', 'Курси'], ['Python-майстер', '🐍', 'g', 'Курси'],
  ['Креатив', '🎨', 'b', 'Курси'], ['Монтажер', '🎬', 's', 'Курси'], ['Дизайнер', '🖌️', 's', 'Курси'], ['Аніматор', '🎞️', 's', 'Курси'],
  ['Робототехнік', '🤖', 'g', 'Курси'], ['3D-творець', '🧊', 's', 'Курси'], ['ШІ-дослідник', '🧠', 'g', 'Курси'],
  ['Логік', '🧩', 'b', 'Навички'], ['Дебагер', '🐞', 's', 'Навички'], ['Швидкі пальці', '⌨️', 'b', 'Навички'], ['Алгоритміст', '🔢', 'g', 'Навички'],
  ['Презентація', '🎤', 's', 'Навички'], ['Англійська в коді', '🔤', 'b', 'Навички'], ['Самостійність', '🧭', 's', 'Навички'],
  ['Старанність', '⭐', 's', 'Характер'], ['Наполегливість', '🧗', 'g', 'Характер'], ['Допитливість', '🔍', 'b', 'Характер'], ['Пунктуальність', '⏰', 'b', 'Характер'],
  ['Креативна ідея', '💡', 's', 'Характер'], ['Допомога іншим', '🤝', 's', 'Характер'], ['Сміливість', '🦸', 'g', 'Характер'], ['Великий прогрес', '📈', 'g', 'Характер'],
  ['Ідеальне ДЗ', '✅', 's', 'Характер'],
  ['Учень місяця', '👑', 'p', 'Особливі'], ['Олімпіада', '🥇', 'p', 'Особливі'], ['Хакатон', '🏁', 'p', 'Особливі'], ['Річниця навчання', '🎂', 'g', 'Особливі'],
  ['Привів друга', '🎟️', 'g', 'Особливі'], ['Друг Balan Study', '💙', 's', 'Особливі'],
  ['Перший урок', '🎉', 'b', 'Автоматичні'], ['10 уроків', '💪', 'b', 'Автоматичні'], ['25 уроків', '🏅', 's', 'Автоматичні'], ['50 уроків', '🏆', 'g', 'Автоматичні'],
  ['100 уроків', '👑', 'p', 'Автоматичні'], ['Серія 5', '🔥', 's', 'Автоматичні'], ['Серія 10', '⚡', 'g', 'Автоматичні'], ['Перше ДЗ', '📬', 'b', 'Автоматичні'],
  ['10 ДЗ', '📚', 'g', 'Автоматичні'], ['Рівень 5', '🌟', 's', 'Автоматичні'], ['Рівень 10', '💎', 'p', 'Автоматичні'], ['Щасливчик', '🍀', 's', 'Автоматичні'],
  ['Випускник', '🎓', 'g', 'Автоматичні'],
];
const MEDAL = Object.fromEntries(MEDALS.map(([n, e, t, c]) => [`${n} ${e}`, { n, e, t, c }]));
const BADGES = MEDALS.filter(m => m[3] !== 'Автоматичні').map(([n, e]) => `${n} ${e}`); // ті, що видає викладач
const medalOf = s => MEDAL[s] || { n: s.replace(/\s*\S+$/, '') || s, e: s.split(' ').pop(), t: 'b', c: 'Інші' };
const isManual = b => MEDAL[b]?.c !== 'Автоматичні';
// Колесо фортуни: раз на тиждень, якщо за останні 7 днів був урок. s — підпис на колесі, w — вага (шанс)
const PRIZES = [
  { s: '+10', t: '+10 XP', xp: 10, w: 22 }, { s: '+25', t: '+25 XP', xp: 25, w: 15 }, { s: '🎯', t: 'Тема уроку на вибір 🎯', w: 0 }, { s: '+15', t: '+15 XP', xp: 15, w: 20 },
  { s: '+50', t: '+50 XP', xp: 50, w: 6 }, { s: '⏱', t: '+10 хв до уроку ⏱', w: 0 }, { s: '🍀', t: 'Медаль «Щасливчик» 🍀 і +20 XP', xp: 20, lucky: true, w: 8 }, { s: '🎁', t: 'Сюрприз від викладача 🎁', w: 11 },
  // нові призи — лише в кінець: у базі зберігається індекс
  { s: '+70', t: '+70 XP', xp: 70, w: 5 }, { s: '🦄', t: 'Ріг єдинорога для персонажа 🦄', item: 'unicorn', w: 5 }, { s: '🌈', t: 'Веселкові крила для персонажа 🌈', item: 'rainbow', w: 5 },
  { s: '🧊', t: 'Заморозка серії 🧊', frz: 1, w: 9 },
];
const WHEEL = PRIZES.map((_, i) => i).filter(i => PRIZES[i].w > 0); // сектори колеса; призи з w: 0 лише показуються тим, хто їх виграв
// Рівень: 1→2 потрібно 100 XP, далі кожен рівень на 50 XP довший
function levelOf(xp) { let lvl = 1, need = 100, rest = xp; while (rest >= need) { rest -= need; lvl++; need += 50; } return { lvl, rest, need }; }
console.assert(levelOf(0).lvl === 1 && levelOf(100).lvl === 2 && levelOf(249).lvl === 2 && levelOf(250).lvl === 3, 'levelOf()');
// Скільки XP усього треба для рівня L і скільки ще лишилось набрати
const xpForLevel = L => { let t = 0, need = 100; for (let i = 1; i < L; i++) { t += need; need += 50; } return t; };
const levelXpTo = (g, L) => Math.max(0, xpForLevel(L) - g.xp);
console.assert(levelOf(xpForLevel(5)).lvl === 5 && levelOf(xpForLevel(5) - 1).lvl === 4 && xpForLevel(1) === 0, 'xpForLevel()');
const RANKS = ['Новачок', 'Учень', 'Дослідник', 'Винахідник', 'Майстер', 'Експерт', 'Гуру', 'Легенда'];
// 🎨 Стиль кабінету: [id, назва, емодзі, рівень]. Кольори — у style.css (body.student[data-skin])
const SKINS = [['classic', 'Класика', '✨', 1], ['mint', 'М’ята', '🌿', 2], ['sunset', 'Захід сонця', '🌅', 3], ['ocean', 'Океан', '🌊', 4], ['candy', 'Цукерка', '🍭', 5],
  ['space', 'Космос', '🚀', 6], ['lava', 'Вулкан', '🌋', 7], ['neon', 'Неон', '🎮', 8], ['aurora', 'Північне сяйво', '🌌', 9], ['gold', 'Золото', '👑', 10]];
// обраний стиль, якщо рівень дозволяє (інакше — класика)
const rank = lvl => RANKS[Math.min(RANKS.length - 1, Math.floor((lvl - 1) / 2))];
// 🎯 Тренажери (вкладка «Тренажери»): кожен раз на день дає 5–10 XP за результатом → public/{код}/train/{дата}-{тренажер} = { xp, score }
// typ/ і mouse/ — перші версії призів (друк і сніжки), кожен такий приз рахуємо як TR_OLD_XP
const TR_KINDS = ['typ', 'keys', 'click', 'drag', 'bug', 'mem', 'math', 'clr', 'bot', 'out', 'bin'], TR_OLD_XP = 10;
let meTrain = {}, meTrainReady = false, trains = {};
let meWeekly = {}, wklys = {}; // ⚡ задача тижня (lab.js): мої спроби / усі спроби (у викладача)
let meTyp = {}, typs = {}, meMs = {}, mss = {};
const XP = { lesson: 10, hw: 15, medal: 5, review: 50, reviewNext: 15, prac: 30, exam: 60 }; // review — за перший текстовий відгук, reviewNext — за кожен наступний
const REVIEW_CUT = '2026-12-05'; // відгуки до цієї дати лишаються по +50 (вже нараховані), з неї — +50 лише за перший
const reviewXp = dates => dates.slice().sort().reduce((a, d, i) => a + (d < REVIEW_CUT || i === 0 ? XP.review : XP.reviewNext), 0);
console.assert(reviewXp([]) === 0 && reviewXp(['2026-12-10']) === 50 && reviewXp(['2026-12-10', '2026-12-11', '2026-12-12']) === 80
  && reviewXp(['2026-11-01', '2026-11-20']) === 100 && reviewXp(['2026-11-01', '2026-12-10']) === 65, 'reviewXp()'); // review — відгук 5★ від REVIEW_MIN символів (схований викладачем не рахується)
const plural = (n, one, few, many) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? many : k === 1 ? one : k >= 2 && k <= 4 ? few : many; };
console.assert(plural(1, 'а', 'б', 'в') === 'а' && plural(3, 'а', 'б', 'в') === 'б' && plural(11, 'а', 'б', 'в') === 'в' && plural(22, 'а', 'б', 'в') === 'б', 'plural()');
// Серія = уроки «Був» поспіль; «Пропустив» обнуляє (крім пропуску із заморозкою frz), «Перенесено» не впливає
const stuDrw = {}; // картка учня: яка шухляда відкрита (ім'я → pay/par/more); тут, щоб render() на старті не впав у TDZ
function progress(recs) {
  const asc = recs.slice().sort((a, b) => (a.date + pad(a.hour ?? 0)).localeCompare(b.date + pad(b.hour ?? 0)));
  let streak = 0, best = 0, present = 0;
  for (const r of asc) {
    if (r.status === 'present') { present++; streak++; best = Math.max(best, streak); }
    else if (r.status === 'absent' && !r.frz) streak = 0;
  }
  return { present, streak, best };
}
// «Мій рік»: грудень — підсумок цього року, січень — минулого
const wrapYear = (d = tzParts(BASE_TZ, Date.now()).date) => +d.slice(0, 4) - (d.slice(5, 7) === '01' ? 1 : 0);
const wrapTime = (d = tzParts(BASE_TZ, Date.now()).date) => d.slice(5) >= '12-01' || d.slice(5) <= '01-15';
// Підсумок відміток за весь час — для «📊 Моя статистика»: скільки був / пропустив / переніс, перший урок, уроки по місяцях і днях тижня
function attTotals(recs) {
  const t = { p: 0, a: 0, e: 0, first: '', m: {}, wd: [0, 0, 0, 0, 0, 0, 0] };
  for (const x of recs) {
    if (x.status === 'present') { t.p++; const k = x.date.slice(0, 7); t.m[k] = (t.m[k] || 0) + 1; t.wd[dayIdx(parseIso(x.date))]++; if (!t.first || x.date < t.first) t.first = x.date; }
    else if (x.status === 'absent') t.a++;
    else if (x.status === 'excused') t.e++;
  }
  return t;
}
function yearSum(recs, y = wrapYear()) {
  const mine = recs.filter(r => r.date?.startsWith(y + '-')), pr = progress(mine);
  return { y, present: pr.present, best: pr.best, first: mine.filter(r => r.status === 'present').map(r => r.date).sort()[0] || '' };
}
console.assert(wrapYear('2027-01-10') === 2026 && wrapYear('2026-12-07') === 2026 && wrapTime('2027-01-15') && !wrapTime('2027-01-16') && !wrapTime('2026-11-30'), 'wrapYear()');
const autoBadges = ({ present, best, hwOk = 0, lucky = false, certs = 0, lvl = 1 }) => [
  ...[[1, 'Перший урок 🎉'], [10, '10 уроків 💪'], [25, '25 уроків 🏅'], [50, '50 уроків 🏆'], [100, '100 уроків 👑']].filter(([n]) => present >= n),
  ...[[5, 'Серія 5 🔥'], [10, 'Серія 10 ⚡']].filter(([n]) => best >= n),
  ...[[1, 'Перше ДЗ 📬'], [10, '10 ДЗ 📚']].filter(([n]) => hwOk >= n),
  ...[[5, 'Рівень 5 🌟'], [10, 'Рівень 10 💎']].filter(([n]) => lvl >= n),
  ...(lucky ? [[0, 'Щасливчик 🍀']] : []), ...(certs ? [[0, 'Випускник 🎓']] : []),
].map(x => x[1]);
// Роботи: id = тип (p — практична, e — екзаменаційна) + 9 символів; 10 символів, як дата ДЗ, тож здача йде тим самим шляхом (subs.hw)
const isWork = id => /^[pe][a-z0-9]{9}$/.test(id || '');
const WORK = { p: ['🛠', 'Практична робота', 'prac'], e: ['🎓', 'Екзаменаційна робота', 'exam'] };
console.assert(isWork('pabc123def') && isWork('e123456789') && !isWork('2026-12-04') && !isWork('x123456789'), 'isWork()');
// Подарунки (public/{код}/gifts): Святий Миколай — учень відкриває сам 4–19 грудня, випадковий приз; відеовідгук — видає викладач
const NIK = [{ t: '+50 XP', xp: 50, w: 30 }, { t: '+100 XP', xp: 100, w: 28 }, { t: '+150 XP', xp: 150, w: 14 }, { t: '+200 XP', xp: 200, w: 6 },
  { t: 'Митра Святого Миколая для персонажа 🎅 і +50 XP', xp: 50, item: 'mitre', w: 12 }, { t: 'Мішок подарунків для персонажа 🎁 і +50 XP', xp: 50, item: 'giftbag', w: 10 }];
// 🎄 Новорічний подарунок від Санти (після Миколая, до 14 січня) — свої рідкісні речі
const SANTA = [{ t: '+50 XP', xp: 50, w: 26 }, { t: '+100 XP', xp: 100, w: 26 }, { t: '+150 XP', xp: 150, w: 14 }, { t: '+200 XP', xp: 200, w: 6 },
  { t: 'Оленячі роги для персонажа 🦌 і +50 XP', xp: 50, item: 'antlers', w: 14 }, { t: 'Снігова куля для персонажа ❄️ і +50 XP', xp: 50, item: 'snowglobe', w: 14 }];
// 🎟️ Місячна лотерея (fun.js): раз на місяць, якщо серія від 7 уроків. coins / card — забираються нагородою lotc: / lotl: (kids.js, play.js)
const LOT = [{ t: '+50 XP', xp: 50, w: 28 }, { t: '+100 XP', xp: 100, w: 20 }, { t: '+150 XP', xp: 150, w: 10 }, { t: '100 Balan Coins 🪙', coins: 100, w: 20 },
  { t: 'Легендарна картка 🎴', card: 1, w: 10 }, { t: 'Набір «Комета» для персонажа ☄️: зоряна корона й хвіст комети', item: ['starcrown', 'comet'], w: 12 }];
const VIDEO_XP = 150, VIDEO_ITEM = 'star', VIDEO_MIN_SEC = 30; // за схвалений відеовідгук: XP + преміальний персонаж «Зірочка»
const giftP = (id, g) => (id.startsWith('nik-') ? NIK : id.startsWith('santa-') ? SANTA : id.startsWith('lot-') ? LOT : [])[g.prize];
const giftXp = (id, g) => id.startsWith('video-') ? VIDEO_XP : giftP(id, g)?.xp || 0;
const giftItem = (id, g) => id.startsWith('video-') ? VIDEO_ITEM : giftP(id, g)?.item || null;
console.assert(giftXp('nik-2026', { prize: 3 }) === 200 && giftXp('video-x', {}) === VIDEO_XP && giftItem('nik-2026', { prize: 5 }) === 'giftbag' && !giftXp('x', {}) && giftItem('santa-2026', { prize: 4 }) === 'antlers' && giftXp('santa-2026', { prize: 1 }) === 100
  && giftXp('lot-2026-12', { prize: 2 }) === 150 && giftItem('lot-2026-12', { prize: 5 }).length === 2 && !giftXp('lot-2026-12', { prize: 3 }), 'gifts');
// Рівень і всі медалі учня: відвідування, зараховані ДЗ, медалі від викладача, бонуси колеса й подарунків
function growth({ present = 0, best = 0, manual = [], subsList = [], spinsList = [], certs = [], reviews = [], gifts = [], eggList = [], typList = [], msList = [], trainList = [], likes = 0 }) { // likes — підтверджені лайки проєктів (comm.js), по 5 XP // reviews — дати зарахованих текстових відгуків
  const okSubs = subsList.filter(x => x.status === 'ok'), hwOk = okSubs.length;
  const workXp = okSubs.reduce((a, x) => a + (isWork(x.hw) ? (x.hw[0] === 'e' ? XP.exam : XP.prac) - XP.hw : 0), 0);
  const bonus = workXp + spinsList.reduce((a, x) => a + (PRIZES[x.prize]?.xp || 0), 0) + gifts.reduce((a, [id, g]) => a + giftXp(id, g), 0) + eggList.reduce((a, x) => a + eggXp(x.token, x.id), 0) + (typList.length + msList.length) * TR_OLD_XP + trainList.reduce((a, x) => a + (+x.xp || 0), 0);
  const xp = present * XP.lesson + hwOk * XP.hw + manual.length * XP.medal + bonus + reviewXp(reviews) + likes * 5;
  const lv = levelOf(xp);
  const auto = autoBadges({ present, best, hwOk, lucky: spinsList.some(x => PRIZES[x.prize]?.lucky), certs: certs.length, lvl: lv.lvl });
  return { xp, hwOk, ...lv, medals: [...new Set([...manual, ...auto])] };
}
console.assert(growth({ present: 10, manual: ['Логік 🧩'], subsList: [{ status: 'ok' }, { status: 'new' }], spinsList: [{ prize: 6 }], reviews: ['2026-12-10', '2026-12-11'] }).xp === 100 + 15 + 5 + 20 + 50 + 15, 'growth()');
console.assert(growth({ subsList: [{ status: 'ok', hw: 'pabc123def' }, { status: 'ok', hw: 'e123456789' }, { status: 'ok', hw: '2026-12-01' }] }).xp === XP.prac + XP.exam + XP.hw, 'growth works');

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// текст → HTML з клікабельними посиланнями (https://… і www.…); усе інше екранується, кінцеві розділові знаки не входять у посилання
const URL_RX = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;
// short: замість довгої адреси — лише сайт («pixilart.com»), повна адреса в підказці
const lnkShort = u => { try { const x = new URL(/^www\./i.test(u) ? 'https://' + u : u); return x.hostname.replace(/^www\./, ''); } catch { return u; } };
const linkify = (s, short) => { s = String(s ?? ''); let out = '', last = 0; for (const m of s.matchAll(URL_RX)) { const u = m[0].replace(/[.,!?:;)\]»]+$/, ''); out += esc(s.slice(last, m.index)) + `<a class="lnk" href="${esc(/^www\./i.test(u) ? 'https://' + u : u)}" target="_blank" rel="noopener noreferrer"${short ? ` title="${esc(u)}">${esc(lnkShort(u))}` : `>${esc(u)}`}</a>`; last = m.index + u.length; } return out + esc(s.slice(last)); };
console.assert(linkify('https://www.pixilart.com/draw?ref=home', true).includes('>pixilart.com</a>') && linkify('https://site.com', true).includes('>site.com</a>'), 'linkify short');
console.assert(linkify('Дивись https://scratch.mit.edu/projects/1?a=1&b=2. і www.site.com!') === 'Дивись <a class="lnk" href="https://scratch.mit.edu/projects/1?a=1&#38;b=2" target="_blank" rel="noopener noreferrer">https://scratch.mit.edu/projects/1?a=1&#38;b=2</a>. і <a class="lnk" href="https://www.site.com" target="_blank" rel="noopener noreferrer">www.site.com</a>!' && linkify('<b>x</b>') === esc('<b>x</b>'), 'linkify');
const pad = h => String(h).padStart(2, '0');
const hue = name => [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;
const dayIdx = date => (date.getDay() + 6) % 7;
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const parseIso = v => new Date(v + 'T12:00');
const addDays = (v, n) => { const d = parseIso(v); d.setDate(d.getDate() + n); return iso(d); };
const longDateC = new Map(); // toLocaleDateString повільний, а дат небагато — запамʼятовуємо
const longDate = v => { let s = longDateC.get(v); if (s === undefined) longDateC.set(v, s = parseIso(v).toLocaleDateString('uk', { day: 'numeric', month: 'long' })); return s; };
const money = n => Math.round(n).toLocaleString('uk') + ' ₴'; // нерозривний пробіл: «₴» не переноситься окремо
const cleanName = s => s.trim().replace(/\//g, '-'); // "/" ламає id документа
const shortDate = v => parseIso(v).toLocaleDateString('uk', { day: 'numeric', month: 'short' });
const shortSlot = s => { const [d, h] = s.split(' '); return `${SHORT[dayIdx(parseIso(d))]} ${parseIso(d).getDate()}.${pad(parseIso(d).getMonth() + 1)} ${pad(h)}:00`; };
console.assert(JSON.stringify(yearSum([{ date: '2025-12-30', status: 'present' }, { date: '2026-02-01', status: 'present' }, { date: '2026-03-01', status: 'present' }, { date: '2026-04-01', status: 'absent' }], 2026)) === '{"y":2026,"present":2,"best":2,"first":"2026-02-01"}', 'yearSum()');
console.assert(progress([{ date: '2026-01-01', status: 'present' }, { date: '2026-01-02', status: 'absent' }, { date: '2026-01-03', status: 'present' }, { date: '2026-01-04', status: 'excused' }, { date: '2026-01-05', status: 'present' }]).streak === 2
  && progress([{ date: '2026-01-01', status: 'present' }, { date: '2026-01-02', status: 'absent', frz: 1 }, { date: '2026-01-03', status: 'present' }]).streak === 2, 'progress()');

// ---------- Часові пояси: розклад ведеться за Києвом, показати можна в будь-якому поясі ----------
const HOUR = 3600000;
const validTz = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };
const BASE_TZ = validTz('Europe/Kyiv') ? 'Europe/Kyiv' : 'Europe/Kiev'; // старі браузери знають лише Kiev
const norm = z => z === 'Europe/Kiev' || z === 'Europe/Kyiv' ? BASE_TZ : z;
const tzFmt = {};
function tzParts(z, t) {
  const f = tzFmt[z] ||= new Intl.DateTimeFormat('en-CA', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(t).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}
const offMin = (z, t) => { const p = tzParts(z, t); return Math.round((Date.parse(p.date + 'T00:00Z') + p.min * 60000 - t) / 60000); };
// момент часу для «дата + хвилина доби» в поясі z (друга ітерація — на випадок переходу на літній час)
const instant = (date, min, z) => { const g = Date.parse(date + 'T00:00Z') + min * 60000; return g - offMin(z, g - offMin(z, g) * 60000) * 60000; };
const hm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const gmt = z => { const o = offMin(z, Date.now()), a = Math.abs(o); return 'GMT' + (o ? (o < 0 ? '-' : '+') + Math.floor(a / 60) + (a % 60 ? ':' + pad(a % 60) : '') : ''); };
console.assert(instant('2026-01-05', 18 * 60, BASE_TZ) === Date.parse('2026-01-05T16:00Z') && instant('2026-07-06', 18 * 60, BASE_TZ) === Date.parse('2026-07-06T15:00Z')
  && tzParts('Asia/Kolkata', Date.parse('2026-01-05T16:00Z')).min === 21 * 60 + 30 && tzParts('America/New_York', Date.parse('2026-01-05T03:00Z')).date === '2026-01-04', 'tz');
// Українські назви, щоб знаходилось і «Варшава», і «Warsaw»
const TZ_UK = { 'Europe/Warsaw': 'Варшава Польща', 'Europe/Berlin': 'Берлін Німеччина', 'Europe/Prague': 'Прага Чехія', 'Europe/London': 'Лондон Велика Британія Англія',
  'Europe/Dublin': 'Дублін Ірландія', 'Europe/Paris': 'Париж Франція', 'Europe/Madrid': 'Мадрид Іспанія', 'Europe/Rome': 'Рим Італія', 'Europe/Lisbon': 'Лісабон Португалія',
  'Europe/Vienna': 'Відень Австрія', 'Europe/Amsterdam': 'Амстердам Нідерланди', 'Europe/Brussels': 'Брюссель Бельгія', 'Europe/Zurich': 'Цюрих Швейцарія',
  'Europe/Stockholm': 'Стокгольм Швеція', 'Europe/Oslo': 'Осло Норвегія', 'Europe/Copenhagen': 'Копенгаген Данія', 'Europe/Helsinki': 'Гельсінкі Фінляндія',
  'Europe/Tallinn': 'Таллінн Естонія', 'Europe/Riga': 'Рига Латвія', 'Europe/Vilnius': 'Вільнюс Литва', 'Europe/Bucharest': 'Бухарест Румунія', 'Europe/Chisinau': 'Кишинів Молдова',
  'Europe/Budapest': 'Будапешт Угорщина', 'Europe/Bratislava': 'Братислава Словаччина', 'Europe/Sofia': 'Софія Болгарія', 'Europe/Athens': 'Афіни Греція',
  'Europe/Istanbul': 'Стамбул Туреччина', 'Asia/Tbilisi': 'Тбілісі Грузія', 'Asia/Dubai': 'Дубай ОАЕ Емірати', 'Asia/Jerusalem': 'Єрусалим Ізраїль',
  'America/New_York': 'Нью-Йорк США', 'America/Chicago': 'Чикаго США', 'America/Denver': 'Денвер США', 'America/Los_Angeles': 'Лос-Анджелес США',
  'America/Toronto': 'Торонто Канада', 'America/Vancouver': 'Ванкувер Канада', 'America/Edmonton': 'Едмонтон Канада', 'Australia/Sydney': 'Сідней Австралія',
  'Asia/Tokyo': 'Токіо Японія', 'Asia/Shanghai': 'Шанхай Пекін Китай', 'Asia/Kolkata': 'Колката Індія', 'Asia/Almaty': 'Алмати Казахстан', 'Asia/Bangkok': 'Бангкок Таїланд' };
const LOCAL_TZ = norm(Intl.DateTimeFormat().resolvedOptions().timeZone);
const tzName = z => z === BASE_TZ ? 'Київ' : (TZ_UK[z] || '').split(' ')[0] || z.split('/').pop().replace(/_/g, ' ');
let tz = BASE_TZ;
try { const t = localStorage.getItem('rozklad-tz'); if (t && validTz(t)) tz = norm(t); } catch {}

const configured = !!(window.FIREBASE_CONFIG && FIREBASE_CONFIG.projectId);
let lessonFreeze = {}; // клітинка постійного розкладу → заморозка учня {from, to}: до дати to клітинка вільна
let photosFresh = false; const gonePub = new Set();
let lessons = {}, changes = {}, students = {}, attendance = {}, payments = {}, requests = {}, notes = {}, photos = {}, mePhotos = {}, msgs = {}, meMsgs = {};
// ДЗ на перевірку, колесо, персонажі, сповіщення (subs/spins/avatars — у викладача по всіх учнях, me* — в учня свої)
let subs = {}, spins = {}, avatars = {}, meSubs = {}, meSpins = {}, meNotifs = {}, meAvatar = {};
let meDrafts = {}; // 📝 чернетки ДЗ: public/{код}/drafts/{id ДЗ}
let moods = {}, meMood = null, frzs = {}, meFrz = {}; // настрій дня й заморозки серії (fun.js); у викладача — за кодом учня
const MOODS = [['😄', 'Супер'], ['🙂', 'Добре'], ['😐', 'Так собі'], ['😴', 'Втомився(лась)'], ['😟', 'Сумно']];
const FRZ_PRICE = 60, FRZ_SHOP = ['frz1', 'frz2', 'frz3']; // заморозку можна купити тричі
let gifts = {}, meGifts = {}, vids = {}, meVids = {}; // vids — відеовідгуки (у викладача — усіх учнів) // подарунки: у викладача — усіх учнів (id@код), в учня — свої
// Відгуки про уроки (ratings) і публічне портфоліо (?p=код портфоліо, окремий від коду кабінету)
let ratings = {}, meRatings = {}, folio = null, folioWorks = {};
// Відгуки на лендингу (reviews/): 5★ з коментарем копіюються туди автоматично, сховати можна в «Статистиці»
let reviewsPub = null;
// Вікова група учня → сторінка лендингу: /dlya-ditey/, /dlya-pidlitkiv/, /dlya-doroslykh/
const AUDS = [['', '👤 Вік: ?'], ['kids', '🧒 Діти'], ['teens', '🧑‍🎓 Підлітки'], ['adults', '🧑‍💼 Дорослі']];
// Хто з учнів зараз у кабінеті: токен → час останнього «я тут» (кабінет пише раз на хвилину)
let presence = {};
const ONLINE_MS = 150000;
function onlineDot(n) {
  const tok = students[n]?.token;
  if (!tok) return '';
  const { on, t } = onlineState(tok);
  return ` <i class="online${on ? ' on' : ''}" title="${t}" aria-label="${t}"></i>`;
}
function onlineState(tok) {
  const at = presence[tok] || 0, on = Date.now() - at < ONLINE_MS;
  return { on, t: on ? 'У мережі' : at ? `Не в мережі · був(ла) ${new Date(at).toLocaleString('uk', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Не в мережі' };
}
const folioId = new URLSearchParams(location.search).get('p');
const imgCache = {}; // id фото → data URL
let isTeacher = false, db, F, me = null;
let week = addDays(iso(new Date()), -dayIdx(new Date())); // понеділок поточного тижня
let statMonth = iso(new Date()).slice(0, 7);

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 3200);
}
const errText = e => e?.code === 'permission-denied'
  ? 'Немає доступу. Якщо щойно змінювались правила — опублікуй firestore.rules у Firebase і зачекай хвилину'
  : 'Помилка: ' + e.message;
const run = p => p.catch(e => toast(errText(e)));

// Розклад на конкретну дату: постійні заняття + разові зміни (changes)
function slotsOn(date) {
  const d = dayIdx(parseIso(date)), res = {};
  for (const h of HOURS) if (lessons[`${d}-${h}`]) {
    const fz = lessonFreeze[`${d}-${h}`];
    res[h] = { student: lessons[`${d}-${h}`], kind: 'regular', ...(fz && date >= fz.from && date < fz.to ? { frozen: fz.to } : {}) };
  }
  for (const [id, c] of Object.entries(changes)) {
    if (c.date !== date) continue;
    if (c.kind === 'trial' && c.done) continue; // проведений пробний знімається з розкладу, лишається у вкладці «🎁 Пробні»
    if (c.kind === 'cancel') { if (res[c.hour]?.kind === 'regular') Object.assign(res[c.hour], { cancelled: id, to: c.to }); }
    else res[c.hour] = { student: c.student, kind: c.kind, id, from: c.from, note: c.note };
  }
  return res;
}

function chip(s, q) {
  if (s.frozen) return `<span class="chip k-frozen${q && !s.student.toLowerCase().includes(q) ? ' dim' : ''}"><span>❄️ Вільно</span><em>з ${shortDate(s.frozen)} — ${esc(s.student)}</em></span>`;
  if (s.kind === 'busy') return `<span class="chip k-busy${q ? ' dim' : ''}"><span>⛔ Зайнято</span>${isTeacher && s.note ? `<em>${esc(s.note)}</em>` : ''}</span>`;
  const dim = q && !s.student.toLowerCase().includes(q) ? ' dim' : '';
  const tag = s.cancelled ? `<em>${s.to ? '→ ' + shortSlot(s.to) : 'скасовано'}</em>`
    : s.kind !== 'regular' ? `<em>${KIND[s.kind]}</em>` : '';
  return `<span class="chip k-${s.kind}${s.cancelled ? ' off' : ''}${dim}" style="--h:${hue(s.student)};${s.kind === 'regular' ? subjColor(s.student) : ''}"><span>${esc(s.student)}</span>${tag}</span>`;
}

// ---------- Публічна частина ----------
// Тиждень в обраному поясі: клітинка (дата, хвилина доби) → київський слот (date, h).
// data-date/data-hour у клітинках лишаються київськими, тому редагування й заявки працюють як раніше.
function viewWeek() {
  const dates = DAYS.map((_, i) => addDays(week, i)), cells = {}, rows = new Set();
  for (let i = -1; i < 8; i++) {
    const d = addDays(week, i);
    for (const h of HOURS) {
      const t = instant(d, h * 60, BASE_TZ), v = tzParts(tz, t);
      if (!dates.includes(v.date)) continue;
      cells[`${v.date} ${v.min}`] = { date: d, h, t };
      rows.add(v.min);
    }
  }
  return { dates, cells, rows: [...rows].sort((a, b) => a - b) };
}

function renderGrid(q, v, on) {
  const now = Date.now(), cur = tzParts(tz, now);
  const free = document.body.classList.contains('free');
  const tag = isTeacher || free ? 'button' : 'div';
  let html = '<div class="cell corner">Час</div>' + v.dates.map((dt, i) =>
    `<div class="cell head${dt === cur.date ? ' today' : ''}">${DAYS[i]}<small>${longDate(dt)}</small></div>`).join('');
  for (const m of v.rows) {
    html += `<div class="cell time${cur.min >= m && cur.min < m + 60 ? ' now' : ''}">${hm(m)} – ${hm(m + 60)}</div>`;
    for (const dt of v.dates) {
      const c = v.cells[`${dt} ${m}`];
      if (!c) { html += '<div class="cell slot none"></div>'; continue; }
      const s = on(c.date)[c.h], past = now >= c.t;
      const isFree = free && !past && (!s || s.cancelled || s.frozen);
      const cls = `cell slot${dt === cur.date ? ' today' : ''}${past && now < c.t + HOUR ? ' live' : ''}${isFree ? ' open' : ''}`;
      html += `<${tag} class="${cls}" data-date="${c.date}" data-hour="${c.h}"${tag === 'button' && free && !isFree && !isTeacher ? ' disabled' : ''}${isTeacher && !past && ddOk(s) ? ' draggable="true"' : ''}>${s ? chip(s, q) : ''}</${tag}>`;
    }
  }
  $('#grid').innerHTML = html;
}

// Телефон: стрічка днів + список обраного дня (замість широкої таблиці)
let mDay = 0;
const resetDay = () => { const t = tzParts(tz, Date.now()).date; mDay = week <= t && t < addDays(week, 7) ? dayIdx(parseIso(t)) : 0; };
resetDay();
function renderAgenda(q, v, on) {
  const now = Date.now(), today = tzParts(tz, now).date;
  const free = document.body.classList.contains('free');
  const day = dt => v.rows.map(m => ({ m, c: v.cells[`${dt} ${m}`] })).filter(r => r.c).map(r => ({ ...r, s: on(r.c.date)[r.c.h] }));
  const strip = v.dates.map((dt, i) => {
    const n = day(dt).filter(r => r.s && !r.s.cancelled && !r.s.frozen).length;
    return `<button class="dchip${i === mDay ? ' on' : ''}${dt === today ? ' today' : ''}" data-i="${i}" aria-label="${DAYS[i]}">
      <small>${SHORT[i]}</small><b>${parseIso(dt).getDate()}</b><i>${n ? n + ' зан.' : '—'}</i></button>`;
  }).join('');
  const dt = v.dates[mDay];
  const rows = day(dt).filter(r => isTeacher || free || r.s).map(({ m, c, s: x }) => {
    const past = now >= c.t, live = past && now < c.t + HOUR;
    const open = free && !past && (!x || x.cancelled || x.frozen);
    const tag = isTeacher || open ? 'button' : 'div';
    const hint = open ? 'вільно · записатися' : isTeacher && !x ? '+ додати' : '';
    return `<${tag} class="drow${live ? ' live' : ''}${open ? ' open' : ''}${past ? ' past' : ''}" data-date="${c.date}" data-hour="${c.h}">
      <time>${hm(m)}</time>${x ? chip(x, q) : `<span class="hint">${hint}</span>`}</${tag}>`;
  }).join('');
  $('#agenda').innerHTML = `<div class="dstrip">${strip}</div>
    <h3 class="dtitle">${DAYS[mDay]}, ${longDate(dt)}${dt === today ? ' <em>сьогодні</em>' : ''}</h3>
    <div class="dlist">${rows || '<p class="empty">У цей день занять немає 🎉</p>'}</div>`;
}

function renderWeek() {
  const end = addDays(week, 6), today = iso(new Date());
  const a = parseIso(week), b = parseIso(end);
  $('#weekLabel').textContent = a.getMonth() === b.getMonth()
    ? `${a.getDate()} – ${longDate(end)}` : `${longDate(week)} – ${longDate(end)}`;
  $('#thisWeek').hidden = week <= today && today <= end;
  const all = DAYS.map((_, i) => Object.values(slotsOn(addDays(week, i)))).flat().filter(s => !s.cancelled && !s.frozen && s.kind !== 'busy');
  $('#stats').innerHTML = `<div><b>${all.length}</b><small>занять цього тижня</small></div>
    <div><b>${new Set(all.filter(s => s.kind !== 'trial').map(s => s.student)).size}</b><small>учнів</small></div>
    <div><b>1:1</b><small>індивідуально</small></div>`;
}

// Мої заняття на найближчі дні (з урахуванням переносів), t — момент початку
function myLessons(days, name = me.name) {
  const out = [], now = Date.now(), start = tzParts(BASE_TZ, now).date;
  for (let i = 0; i < days; i++) {
    const dt = addDays(start, i), s = slotsOn(dt);
    for (const h of Object.keys(s).map(Number).sort((a, b) => a - b)) {
      const t = instant(dt, h * 60, BASE_TZ);
      if (s[h].student === name && !s[h].frozen && t + HOUR > now) out.push({ ...s[h], dt, h, t });
    }
  }
  return out;
}
// ---------- Робочий день викладача ----------
// Сьогоднішні заняття за київським часом: [{h, t, student, kind, cancelled?}]
function wdLessons(date = tzParts(BASE_TZ, Date.now()).date) {
  const s = slotsOn(date);
  return Object.keys(s).map(Number).sort((a, b) => a - b).filter(h => s[h].student && s[h].kind !== 'busy' && !s[h].frozen)
    .map(h => ({ ...s[h], h, t: instant(date, h * 60, BASE_TZ) }));
}
const wdDur = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} хв` : `${Math.floor(m / 60)} год${m % 60 ? ` ${m % 60} хв` : ''}`; };
const wdBday = b => { const m = /^(\d{2})-(\d{2})$/.exec(b || ''); return m ? `${m[2]}.${m[1]}` : ''; };
// Хто з учнів у зоні ризику: часті пропуски/скасування або різкий спад відвідувань (30 днів проти попередніх 30)
function wdRisks(today) {
  const d30 = addDays(today, -30), d60 = addDays(today, -60), out = [];
  for (const n of allNames()) {
    if (isTest(n) || isPaused(n)) continue;
    const att = Object.values(attendance).filter(x => x.student === n && x.date >= d60 && x.date <= today);
    const miss = att.filter(x => x.date >= d30 && x.status === 'absent').length
      + Object.values(changes).filter(c => c.kind === 'cancel' && c.student === n && c.date >= d30 && c.date <= today && !c.to).length;
    const now = att.filter(x => x.date >= d30 && x.status === 'present').length, was = att.filter(x => x.date < d30 && x.status === 'present').length;
    if (miss >= 3) out.push({ n, why: `${miss} ${plural(miss, 'пропуск', 'пропуски', 'пропусків')} і скасувань за 30 днів` });
    else if (was >= 4 && now <= was / 2) out.push({ n, why: `відвідування впали: ${now} проти ${was} місяцем раніше` });
  }
  return out;
}
const wdSeen = new Set(); let wdNext = null, wdDay = null;
// Хто старається, але давно без медалі: ≥ 2 зарахованих роботи за 3 тижні, а медаль давно (або ніколи) — до 3 учнів
function wdPraise(today) {
  const d21 = Date.parse(addDays(today, -21) + 'T00:00'), out = [];
  for (const n of allNames()) {
    const st = students[n] || {};
    if (isTest(n) || isPaused(n) || !st.token || (st.praisedAt && st.praisedAt >= addDays(today, -21))) continue;
    const ok = Object.values(subs).filter(x => x.token === st.token && x.status === 'ok' && (ms(x.reviewed) || ms(x.created)) >= d21).length;
    if (ok >= 2) out.push({ n, ok, why: `${ok} ${plural(ok, 'зарахована робота', 'зараховані роботи', 'зарахованих робіт')} за 3 тижні${st.praisedAt ? `, остання медаль ${shortDate(st.praisedAt)}` : ''}` });
  }
  return out.sort((a, b) => b.ok - a.ok).slice(0, 3);
}
// Тиждень одним поглядом: скільки занять і які години вільні (у робочі години з налаштувань)
function wdFree(date) {
  const p = tPrefs(), from = +(p.from || 9), to = +(p.to || 21), s = slotsOn(date), now = Date.now();
  return HOURS.filter(h => h >= from && h < to && instant(date, h * 60, BASE_TZ) > now && (!s[h] || s[h].cancelled || s[h].frozen));
}
const wdRanges = hs => { const out = []; for (const h of hs) { const l = out.at(-1); if (l && l[1] === h) l[1] = h + 1; else out.push([h, h + 1]); }
  return out.map(([a, b]) => b - a > 1 ? `${pad(a)}:00–${pad(b)}:00` : `${pad(a)}:00`).join(', '); };
console.assert(wdRanges([10, 11, 12, 15]) === '10:00–13:00, 15:00', 'wdRanges');
function wdWeekHtml(today) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i)), sel = days.includes(wdDay) ? wdDay : null;
  const n = d => Object.values(slotsOn(d)).filter(x => x.student && x.kind !== 'busy' && !x.cancelled && !x.frozen).length;
  const SH = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
  return `<div class="wd-wk"><p class="wd-wk-h"><b>Тиждень</b><span>вільних годин (${pad(+(tPrefs().from || 9))}–${pad(+(tPrefs().to || 21))}) · <s class="wd-dot"></s> заняття</span></p>
    <div class="wd-wk-g">${days.map(d => { const f = wdFree(d).length, k = n(d); return `<button class="wd-wd${d === sel ? ' on' : ''}${f ? '' : ' full'}" data-wdday="${d}" aria-label="${DAYS[dayIdx(parseIso(d))]} ${parseIso(d).getDate()}: ${k} зан., ${f} вільних год."><b>${SH[dayIdx(parseIso(d))]} <small>${parseIso(d).getDate()}</small></b><em>${f || '—'}</em><i>${'<s></s>'.repeat(Math.min(k, 6))}${k > 6 ? '+' : ''}</i></button>`; }).join('')}</div>
    ${sel ? (() => { const fr = wdFree(sel); return `<div class="wd-wk-free"><p>${DAYS[dayIdx(parseIso(sel))]}, ${longDate(sel)}: ${fr.length ? `вільно <b>${wdRanges(fr)}</b>` : 'вільних годин немає'}</p>${fr.length ? `<button class="ghost link-btn" data-wdcopy="${sel}">📋 Скопіювати для батьків</button>` : ''}</div>`; })() : ''}
  </div>`;
}
function renderWorkday(rem, recs) {
  const box = $('#wd');
  if (!box || $('#tab-marks').hidden) return;
  const now = Date.now(), today = tzParts(BASE_TZ, now).date, hr = tzParts(BASE_TZ, now).min / 60;
  const list = wdLessons(today), live = list.filter(x => !x.cancelled), dayAtt = Object.values(attendance).filter(x => x.date === today);
  const hi = hr < 5 ? 'Доброї ночі' : hr < 12 ? 'Доброго ранку' : hr < 18 ? 'Доброго дня' : 'Доброго вечора';
  const sum = !live.length ? 'Сьогодні занять немає' : `Сьогодні ${live.length} ${plural(live.length, 'заняття', 'заняття', 'занять')}, з ${pad(live[0].h)}:00 до ${pad(live.at(-1).h + 1)}:00`;
  // статус уроку: k-й урок учня цього дня відповідає k-й відмітці
  const seenN = {};
  const st = x => {
    if (x.cancelled) return ['off', x.to ? 'перенесено' : 'скасовано'];
    const k = seenN[x.student] = (seenN[x.student] || 0) + 1, rec = dayAtt.filter(a => a.student === x.student)[k - 1];
    if (rec) return [rec.status, LABEL[rec.status]];
    if (x.t + HOUR <= now) return ['miss', 'не відмічено'];
    if (x.t <= now) return ['live', 'йде зараз'];
    return ['plan', `о ${pad(x.h)}:00`];
  };
  const stat = list.map(st), next = list.find((x, i) => stat[i][0] === 'plan' || stat[i][0] === 'live'); // відмічене заздалегідь — вже не «наступне»
  wdNext = next;
  const rows = []; let prev = null;
  for (const [i, x] of list.entries()) {
    if (prev && !x.cancelled && x.h > prev.h + 1) rows.push(`<li class="wd-brk"><span>☕ перерва ${x.h - prev.h - 1} год</span></li>`);
    const [c, t] = stat[i];
    rows.push(`<li class="wd-r wd-${c}${next === x ? ' wd-cur' : ''}"><time>${pad(x.h)}:00</time><b>${esc(x.student)}</b>${x.kind !== 'regular' ? `<i class="tag k-${x.kind}">${KIND[x.kind]}</i>` : ''}<span>${t}</span></li>`);
    if (!x.cancelled) prev = x;
  }
  // наступне заняття: де зупинились, ДЗ, план, залишок
  let card = '';
  if (next) {
    const n = next.student, last = notesOf(n).find(x => x.date < today), plan = notes[`${today}_${n}`], r = rem(n);
    const tok = students[n]?.token, hwSub = last && Object.values(subs).filter(x => x.token === tok && x.hw === last.date).sort((a, b) => ms(b.created) - ms(a.created))[0];
    const soon = next.t > now, left = soon ? next.t - now : next.t + HOUR - now;
    const cut = (s, k) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > k ? s.slice(0, k) + '…' : s; };
    card = `<article class="wd-next${soon && left <= 5 * 60000 ? ' wd-soon' : ''}">
      <header>${faceOf(n)}<div><small>${soon ? `Наступне · через ${wdDur(left)}` : `Йде зараз · ще ${wdDur(left)}`}</small><h3>${esc(n)} <span>${pad(next.h)}:00</span></h3></div></header>
      <dl>
        <div><dt>Минулого разу${last ? ` · ${shortDate(last.date)}` : ''}</dt><dd>${last?.topic ? esc(cut(last.topic, 160)) : '<i>тему не записано</i>'}</dd></div>
        <div><dt>Задано додому</dt><dd>${last?.homework ? esc(cut(last.homework, 160)) : '<i>нічого</i>'}${last?.homework ? ` <em class="wd-hw wd-hw-${hwSub ? hwSub.status : 'none'}">${hwSub ? ST_LABEL[hwSub.status] || 'здано' : 'не здано'}</em>` : ''}</dd></div>
        <div><dt>План на сьогодні</dt><dd>${plan?.topic ? esc(cut(plan.topic, 160)) : '<i>не записано</i>'}</dd></div>
        <div><dt>Абонемент</dt><dd class="${r <= 0 ? 'bad' : r <= 2 ? 'warn' : ''}">залишилось ${r}</dd></div>
      </dl>
      <div class="wd-act"><button class="ghost link-btn" data-wdnote="${esc(n)}">📝 ${plan ? 'План / нотатка' : 'Записати план'}</button><button class="ghost link-btn" data-wdfloat>⏱ Таймер поверх вікон</button></div>
    </article>`;
    // за 5 хвилин до початку — одне нагадування з темою минулого уроку
    const key = today + next.h;
    if (soon && left <= 5 * 60000 && !wdSeen.has(key)) {
      wdSeen.add(key);
      const txt = `${n} через ${wdDur(left)}. Минулого разу: ${last?.topic ? cut(last.topic, 90) : 'тему не записано'}`;
      toast('⏰ ' + txt); tSound();
      try { if (document.hidden && Notification.permission === 'granted') new Notification('Balan Study', { body: txt, tag: 'wd' + key }); } catch {}
    }
  }
  // нагадування збоку
  const fresh = Object.values(subs).filter(x => x.status === 'new'), oldest = fresh.reduce((a, x) => Math.min(a, ms(x.created) || now), now);
  const soonB = allNames().map(n => ({ n, b: students[n]?.bday })).filter(x => x.b)
    .map(x => { let d = today.slice(0, 4) + '-' + x.b; if (d < today) d = (+today.slice(0, 4) + 1) + '-' + x.b; return { ...x, d, in: Math.round((parseIso(d) - parseIso(today)) / 864e5) }; })
    .filter(x => x.in <= 7).sort((a, b) => a.in - b.in);
  const risks = wdRisks(today), off = Object.values(changes).filter(c => c.kind === 'cancel' && c.wd && c.date >= today);
  const notes2 = [
    fresh.length ? `<button class="wd-n wd-n-hw" data-wdgo="hw"><b>📚 ${fresh.length} ${plural(fresh.length, 'робота чекає', 'роботи чекають', 'робіт чекають')} перевірки</b><small>найдовше — ${wdDur(now - oldest)}</small></button>` : '',
    ...soonB.map(x => `<div class="wd-n wd-n-bd"><b>🎂 ${esc(x.n)}${x.in === 0 ? ' — сьогодні день народження' : ` — день народження ${x.in === 1 ? 'завтра' : `через ${x.in} дн.`}`}</b><small>${wdBday(x.b)}</small></div>`),
    ...allNames().filter(certDue).map(n => `<button class="wd-n wd-n-cert" data-wdcert="${esc(n)}"><b>🎓 ${esc(n)} склав(ла) екзамен</b><small>Видати сертифікат курсу${students[n].course ? ` «${esc(students[n].course)}»` : ''} →</small></button>`),
    ...wdPraise(today).map(x => `<button class="wd-n wd-n-praise" data-wdaward="${esc(x.n)}"><b>💛 ${esc(x.n)} — давно без медалі</b><small>${x.why} → видати медаль</small></button>`),
    ...risks.map(x => `<div class="wd-n wd-n-risk"><b>⚠️ ${esc(x.n)}</b><small>${x.why}</small></div>`),
    off.length ? `<div class="wd-n wd-n-off"><b>🏖 Вихідні: скасовано ${off.length} ${plural(off.length, 'заняття', 'заняття', 'занять')}</b><small>до ${shortDate(off.reduce((a, c) => c.date > a ? c.date : a, today))}</small></div>` : ''
  ].filter(Boolean);
  const html = `<section class="wd-box">
    <div class="wd-main">
      <header class="wd-hd"><div><h2>${hi}</h2><p>${sum}</p></div><button class="ghost link-btn" data-wdoff>🤒 Вихідний / захворів</button></header>
      ${list.length ? `<ol class="wd-list">${rows.join('')}</ol>` : '<p class="wd-empty">Вільний день. Можна перевірити ДЗ або підготувати матеріали.</p>'}
      ${wdWeekHtml(today)}
    </div>
    ${card || notes2.length ? `<div class="wd-side">${card}${notes2.length ? `<div class="wd-notes">${notes2.join('')}</div>` : ''}</div>` : ''}
  </section>`;
  if (box._html !== html) box.innerHTML = box._html = html;
}
// Короткий звук нагадування (WebAudio, без файлів); вибір звуку — у налаштуваннях викладача
const T_SOUNDS = { bell: [[880, 0], [1320, .12]], soft: [[523, 0], [659, .15], [784, .3]], pop: [[1200, 0]], off: [] };
function tSound(kind = tPrefs().sound || 'bell') {
  const notes = T_SOUNDS[kind] || []; if (!notes.length) return;
  try {
    const ac = tSound.ac ||= new (window.AudioContext || window.webkitAudioContext)();
    for (const [f, at] of notes) {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
      o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .45);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .5);
    }
  } catch {}
}
// Налаштування викладача (лише на цьому пристрої)
const tPrefs = () => { try { return JSON.parse(localStorage.getItem('rozklad-tprefs')) || {}; } catch { return {}; } };
// Плаваючий таймер: окреме вікно поверх інших (Document PiP, Chrome 116+), інакше — плашка на сторінці
async function wdFloat() {
  const L = wdNext && wdNext.t + HOUR > Date.now() ? wdNext : null;
  if (!L) return toast('Сьогодні більше немає занять');
  clearInterval(wdFloat.iv); $('#wdFloat')?.remove();
  let w = null, doc = document;
  if (window.documentPictureInPicture) try { w = await documentPictureInPicture.requestWindow({ width: 240, height: 110 }); doc = w.document; } catch { w = null; doc = document; }
  const el = doc.createElement('div');
  el.id = 'wdFloat';
  if (w) { const s = doc.createElement('style'); s.textContent = 'body{margin:0;font:600 14px system-ui,sans-serif;background:#141a2e;color:#fff;display:grid;place-items:center;height:100vh}#wdFloat{text-align:center}#wdFloat b{display:block;font-size:34px;font-variant-numeric:tabular-nums}#wdFloat small{opacity:.7}#wdFloat button{display:none}'; doc.head.append(s); }
  doc.body.append(el);
  const tick = () => {
    const now = Date.now(), soon = now < L.t, left = soon ? L.t - now : L.t + HOUR - now;
    if (left <= 0 && !soon) { el.innerHTML = `<small>${esc(L.student)}</small><b>Кінець</b><button type="button" aria-label="Закрити">✕</button>`; return clearInterval(wdFloat.iv); }
    const s = Math.floor(left / 1000), hh = Math.floor(s / 3600);
    el.innerHTML = `<small>${soon ? 'До початку' : 'До кінця'} · ${esc(L.student)}</small><b>${hh ? hh + ':' : ''}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}</b><button type="button" aria-label="Закрити">✕</button>`;
  };
  tick(); wdFloat.iv = setInterval(tick, 1000);
  if (w) w.addEventListener('pagehide', () => clearInterval(wdFloat.iv));
  else el.onclick = e => { if (e.target.closest('button')) { clearInterval(wdFloat.iv); el.remove(); } };
}
// «Вихідний / захворів»: масово скасовує заняття за період і повідомляє учнів; урок не списується
function openDayOff() {
  const dlg = $('#edit'), today = tzParts(BASE_TZ, Date.now()).date;
  dlg.dataset.date = today; dlg.dataset.hour = '';
  dlg.innerHTML = `<button type="button" class="x" data-act="close" aria-label="Закрити">✕</button>
    <h3>🤒 Вихідні дні</h3>
    <p class="muted small">Усі заняття за ці дні буде скасовано, урок з абонемента не списується. Учні отримають сповіщення в кабінеті. Повернути окреме заняття можна в розкладі.</p>
    <div class="wd-why">${[['sick', '🤒 Захворів'], ['vac', '🏖 Відпустка'], ['other', '📅 Інше']].map(([k, t], i) => `<label><input type="radio" name="wdWhy" value="${k}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</div>
    <label class="fl">З<input type="date" id="wdFrom" value="${today}"></label>
    <label class="fl">По (включно)<input type="date" id="wdTo" value="${today}"></label>
    <p class="muted small" id="wdCount"></p>
    <div class="actions"><button data-act="wdOff" class="primary">Скасувати заняття</button></div>`;
  const upd = () => { const r = dayOffSlots($('#wdFrom').value, $('#wdTo').value); $('#wdCount').textContent = r ? `Буде скасовано: ${r.length} ${plural(r.length, 'заняття', 'заняття', 'занять')}${r.length ? ` (${[...new Set(r.map(x => x.student))].join(', ')})` : ''}` : 'Перевір дати'; };
  dlg.oninput = upd; upd();
  if (!dlg.open) dlg.showModal();
}
function dayOffSlots(from, to) {
  if (!from || !to || to < from || addDays(from, 92) < to) return null;
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) { const s = slotsOn(d); for (const h of Object.keys(s)) if (s[h].kind === 'regular' && !s[h].cancelled && !s[h].frozen) out.push({ date: d, hour: +h, student: s[h].student }); }
  return out;
}
const WD_WHY = { sick: 'Викладач захворів', vac: 'Викладач у відпустці', other: 'Заняття не відбудеться' };

// ---------- ⚙️ Налаштування викладача (зберігаються на цьому пристрої) ----------
const TS_ACC = [['', 'Стандартний'], ['#3D5AFE', 'Синій'], ['#7C3AED', 'Фіолетовий'], ['#0E9F7E', "М'ятний"], ['#E8590C', 'Помаранчевий'], ['#D6336C', 'Малиновий'], ['#0891B2', 'Бірюзовий']];
const TS_SUBJ = ['#4F6BFF', '#12B886', '#F59F00', '#E64980', '#7950F2', '#15AABF', '#FA5252', '#82C91E'];
const TS_BG = [['', 'Аврора'], ['calm', 'Приглушений'], ['none', 'Без фону']];
const TS_SND = [['bell', 'Дзвіночок'], ['soft', "М'який акорд"], ['pop', 'Клік'], ['off', 'Без звуку']];
const tSave = p => { try { localStorage.setItem('rozklad-tprefs', JSON.stringify(p)); } catch {} applyTPrefs(); render(); };
function applyTPrefs() {
  const p = isTeacher ? tPrefs() : {}, b = document.body;
  b.style.setProperty('--acc', p.acc || ''); b.style.setProperty('--acc2', p.acc || '');
  if (!p.acc) { b.style.removeProperty('--acc'); b.style.removeProperty('--acc2'); }
  b.classList.toggle('t-hidemoney', !!p.hide);
  b.classList.toggle('t-compact', !!p.compact);
  b.classList.toggle('t-bg-calm', p.bg === 'calm');
  b.classList.toggle('t-bg-none', p.bg === 'none');
}
// колір предмета для клітинки розкладу (лише у викладача, якщо задано)
const subjColor = n => { if (!isTeacher) return ''; const c = tPrefs().subj?.[students[n]?.course]; return c ? `--k:${c};` : ''; };
function openTSet() {
  const p = tPrefs(), dlg = $('#tSet'), courses = [...new Set(allNames().map(n => students[n]?.course).filter(Boolean))].sort();
  const seg = (k, opts) => `<div class="ts-seg">${opts.map(([v, t]) => `<label><input type="radio" name="${k}" value="${v}"${(p[k] || '') === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  dlg.innerHTML = `<form method="dialog" class="ts">
    <header><h3>Налаштування</h3><button class="x" value="close" aria-label="Закрити">✕</button></header>
    <section><h4>Тема</h4>${seg('theme', [['light', 'Світла'], ['dark', 'Темна']])}</section>
    <section><h4>Акцентний колір</h4><div class="ts-acc">${TS_ACC.map(([c, t]) => `<label title="${t}"><input type="radio" name="acc" value="${c}"${(p.acc || '') === c ? ' checked' : ''}><i style="${c ? `background:${c}` : ''}" class="${c ? '' : 'ts-def'}"></i><span class="sr">${t}</span></label>`).join('')}</div></section>
    <section><h4>Фон</h4>${seg('bg', TS_BG)}</section>
    <section><h4>Вигляд кабінету</h4>${seg('pro', [['', 'Звичайний'], ['1', 'Розширений (бокове меню)']])}</section>
    <section><h4>Розклад</h4>${seg('compact', [['', 'Просторий'], ['1', 'Компактний']])}</section>
    <section><h4>Робочі години (для вільних вікон у «Робочому дні»)</h4><div class="ts-hrs"><select name="from" aria-label="З">${HOURS.map(h => `<option value="${h}"${+(p.from || 9) === h ? ' selected' : ''}>з ${pad(h)}:00</option>`).join('')}</select><select name="to" aria-label="До">${[...HOURS.slice(1), 24].map(h => `<option value="${h}"${+(p.to || 21) === h ? ' selected' : ''}>до ${pad(h)}:00</option>`).join('')}</select></div></section>
    <section><h4>Звук нагадувань</h4>${seg('sound', TS_SND.map(([v, t]) => [v === 'bell' ? '' : v, t]))}<p class="ts-hint">Звучить за 5 хвилин до заняття</p></section>
    <section class="ts-row"><label class="ts-sw"><input type="checkbox" name="hide"${p.hide ? ' checked' : ''}><span></span>Сховати фінанси від сторонніх очей</label><p class="ts-hint">Суми в статистиці розмиті, поки не наведеш чи не торкнешся</p></section>
    ${isWinter() ? `<section class="ts-row"><label class="ts-sw"><input type="checkbox" name="snow"${snowOn() ? ' checked' : ''}><span></span>Святкові анімації (сніг)</label></section>` : ''}
    ${courses.length ? `<section><h4>Кольори предметів у розкладі</h4><div class="ts-subj">${courses.map(c => `<div><span>${esc(c)}</span><div class="ts-dots">${['', ...TS_SUBJ].map(col => `<label><input type="radio" name="s:${esc(c)}" value="${col}"${(p.subj?.[c] || '') === col ? ' checked' : ''}><i style="${col ? `background:${col}` : ''}" class="${col ? '' : 'ts-def'}"></i></label>`).join('')}</div></div>`).join('')}</div></section>` : ''}
  </form>`;
  const th = dlg.querySelector(`[name=theme][value=${darkNow() ? 'dark' : 'light'}]`); if (th) th.checked = true;
  dlg.onchange = e => {
    const t = e.target, q = tPrefs();
    if (t.name === 'theme') { if ((t.value === 'dark') !== darkNow()) $('#theme').click(); return render(); }
    if (t.name === 'snow') return toggleSnow();
    if (t.name === 'hide') q.hide = t.checked;
    else if (t.name.startsWith('s:')) { q.subj = { ...q.subj, [t.name.slice(2)]: t.value }; if (!t.value) delete q.subj[t.name.slice(2)]; }
    else { q[t.name] = t.value; if (!t.value) delete q[t.name]; }
    tSave(q);
    if (t.name === 'sound') tSound(t.value || 'bell');
  };
  if (!dlg.open) dlg.showModal();
}
$('#tSetBtn').onclick = openTSet;
$('#bookLinkBtn').onclick = () => copyText(location.origin + location.pathname + '?book', 'Посилання для запису скопійовано: учень обере вільний час, а заявка з\'явиться у «Заявках»');

// Майбутні заняття за розкладом (з переносами, скасуваннями й заморозкою) для всіх одразу: ім'я → [{dt,h,t}]
function futureLessons(days = 91) {
  const out = {}, now = Date.now(), start = tzParts(BASE_TZ, now).date;
  for (let i = 0; i < days; i++) {
    const dt = addDays(start, i), s = slotsOn(dt);
    for (const h of Object.keys(s).map(Number).sort((a, b) => a - b)) {
      const x = s[h];
      if (!x.student || x.cancelled || x.frozen || x.kind === 'trial' || x.kind === 'busy') continue;
      const t = instant(dt, h * 60, BASE_TZ);
      if (t > now) (out[x.student] ||= []).push({ dt, h, t });
    }
  }
  return out;
}
// Прогноз абонемента: last — останнє оплачене заняття, due — перше неоплачене (до нього треба оплатити)
const payForecast = (r, list = []) => ({ last: r > 0 ? list[r - 1] || null : null, due: list[Math.max(0, r)] || null });
const whenText = t => { const v = tzParts(tz, t); return `${DAYS[dayIdx(parseIso(v.date))]}, ${longDate(v.date)} · ${hm(v.min)}`; };
const kyivNote = h => tz === BASE_TZ ? '' : `за Києвом ${pad(h)}:00`;
const relDay = d => {
  const n = Math.round((parseIso(d) - parseIso(tzParts(tz, Date.now()).date)) / 864e5);
  return n === 0 ? 'сьогодні' : n === 1 ? 'завтра' : n === -1 ? 'вчора' : n > 0 ? `через ${n} ${plural(n, 'день', 'дні', 'днів')}` : `${-n} ${plural(-n, 'день', 'дні', 'днів')} тому`;
};
// рядок заняття: плитка з датою, день і час, праворуч — мітки
const lsRow = (cls, date, min, sub, right = '') => { const d = parseIso(date);
  return `<li class="ls ${cls}"><span class="ls-d"><b>${d.getDate()}</b><small>${d.toLocaleDateString('uk', { month: 'short' }).replace('.', '')}</small></span>
    <span class="ls-m"><b>${DAYS[dayIdx(d)]}${min != null ? ` · ${hm(min)}` : ''}</b><small>${sub}</small></span>${right ? `<span class="ls-r">${right}</span>` : ''}</li>`; };
const upRow = (x, cls) => { const v = tzParts(tz, x.t);
  return lsRow(cls + (x.cancelled ? ' off' : ''), v.date, v.min, relDay(v.date) + (tz !== BASE_TZ ? ` · ${kyivNote(x.h)}` : ''),
    x.cancelled ? `<b class="ls-st absent">${x.to ? 'перенесено' : 'скасовано'}</b>` : x.kind !== 'regular' ? `<span class="tag k-${x.kind}">${KIND[x.kind]}</span>` : ''); };
const histList = list => list.length ? `<ol class="ls-list">${list.map(x => { const v = x.hour != null ? tzParts(tz, instant(x.date, x.hour * 60, BASE_TZ)) : { date: x.date, min: null };
  return lsRow('past ' + x.status, v.date, v.min, relDay(v.date) + (ratingFor(x) ? ` · <b class="rated">${'★'.repeat(ratingFor(x).stars)}</b>` : ''),
    `${x.kind && x.kind !== 'regular' ? `<span class="tag k-${x.kind}">${KIND[x.kind]}</span>` : ''}${x.status === 'present' && !ratingFor(x) ? `<button class="rate-btn" data-rate="${esc(rkey(x))}">☆ Оцінити</button>` : ''}<b class="ls-st ${x.status}">${LABEL[x.status]}</b>`); }).join('')}</ol>`
  : '<p class="muted">Ще немає відміток</p>';

function renderMe() {
  const box = $('#me');
  if (!me) { box.hidden = true; return; }
  box.hidden = false;
  const up = myLessons(28), next = up.find(x => !x.cancelled), nv = next && tzParts(tz, next.t);
  const r = me.remaining ?? 0, paid = me.paid || 0;
  const pct = paid > 0 ? Math.max(0, Math.min(100, r / paid * 100)) : 0;
  // Кнопка Meet: за 10 хв до початку і до кінця уроку
  const mins = next ? (next.t - Date.now()) / 60000 : null;
  const live = next && mins <= 10 && mins > -60;
  const join = live
    ? `<a class="btn join" href="${MEET}" target="_blank" rel="noopener">🎥 ${mins > 0 ? `Приєднатися · старт через ${Math.ceil(mins)} хв` : 'Приєднатися до уроку'}</a>`
    : next ? `<p class="muted small">Кнопка входу на урок з'явиться тут за 10 хв до початку</p>` : '';
  const hw = (me.notes || []).find(x => x.homework), last = (me.notes || [])[0];
  const g = myGrowth();
  $('#meHi').innerHTML = `
    <span class="av-face">${avatarSvg(meAv(), g.lvl, 56)}</span>
    <div><h2>Привіт, ${esc(me.name)}!</h2><p class="muted">${me.course ? `📘 Курс: <b>${esc(me.course)}</b>` : 'Твій кабінет учня'}</p></div>
    <button class="x" id="forget" title="Це не я" aria-label="Закрити кабінет">✕</button>`;
  const fz = me.freeze && tzParts(BASE_TZ, Date.now()).date < me.freeze.to ? me.freeze : null;
  // відлік до уроку: «через 25 хв», «через 3 год 10 хв», «через 2 дні»
  const cd = mins == null ? '' : mins <= 0 ? 'іде зараз' : mins < 60 ? `через ${Math.ceil(mins)} хв` : mins < 1440 ? `через ${Math.floor(mins / 60)} год${Math.round(mins % 60) ? ` ${Math.round(mins % 60)} хв` : ''}`
    : `через ${Math.round(mins / 1440)} ${plural(Math.round(mins / 1440), 'день', 'дні', 'днів')}`;
  const todayK = tzParts(tz, Date.now()).date, dayLabel = nv ? (nv.date === todayK ? 'Сьогодні' : nv.date === addDays(todayK, 1) ? 'Завтра' : DAYS[dayIdx(parseIso(nv.date))]) : '';
  const hist = (me.history || []).slice(0, 6);
  $('#meMain').innerHTML = `${fz ? `<p class="frozen-note">❄️ Абонемент заморожено${tzParts(BASE_TZ, Date.now()).date < fz.from ? ` з ${longDate(fz.from)}` : ''} до <b>${longDate(fz.to)}</b>. Заняття відновляться в твій звичний час. Уроки за цей час не списуються.</p>` : ''}
    <div class="ov">
      <section class="ov-next${live ? ' live' : ''}">
        <p class="ov-k">Наступне заняття</p>
        ${next ? `<p class="ov-day">${dayLabel}, ${longDate(nv.date)}</p>
          <p class="ov-time">${hm(nv.min)}<span class="ov-cd">⏳ ${cd}</span></p>
          <p class="ov-meta">${next.kind !== 'regular' ? `<span class="ov-tag">${KIND[next.kind]}</span>` : ''}${tz !== BASE_TZ ? `<span>${esc(tzName(tz))} · ${kyivNote(next.h)}</span>` : ''}${me.course ? `<span>📘 ${esc(me.course)}</span>` : ''}</p>
          ${live ? `<a class="ov-join" href="${MEET}" target="_blank" rel="noopener">🎥 ${mins > 0 ? `Приєднатися · старт через ${Math.ceil(mins)} хв` : 'Приєднатися до уроку'}</a>` : '<p class="ov-hint">Кнопка входу на урок з\'явиться тут за 10 хв до початку</p>'}`
          : '<p class="ov-day">Поки не заплановано</p><p class="ov-hint">Щойно викладач поставить заняття — воно з\'явиться тут. А поки:</p><div class="ov-empty-go"><button data-gotab="me-typing">🎯 Пройти тренажер</button><button data-gotab="me-map">🗺️ Продовжити навчання</button></div>'}
        ${pushBtn()}
      </section>
      <section class="ov-bal${r <= 0 ? ' bad' : r <= 2 ? ' warn' : ''}">
        <div class="ring${r <= 0 ? ' bad' : r <= 2 ? ' warn' : ''}" style="--p:${pct}"><strong>${r}</strong><small>${plural(r, 'урок', 'уроки', 'уроків')}<br>залишилось</small></div>
        <p class="ov-sub">з ${paid} оплачених</p>
        ${r <= 1 ? '<p class="ov-pill">💳 Час поповнити абонемент</p>' : ''}
      </section>
      <section class="ov-lvl">
        <div class="ov-lvl-top"><span class="av-face">${avatarSvg(meAv(), g.lvl, 58)}</span>${lvlHtml(g)}</div>
        <div class="ov-chips">${me.streak ? `<span class="ov-fire">🔥 ${me.streak} ${plural(me.streak, 'урок', 'уроки', 'уроків')} поспіль</span>` : ''}<span>🏅 ${g.medals.length} ${plural(g.medals.length, 'медаль', 'медалі', 'медалей')}</span>${meEggsReady ? `<span class="ov-egg">${meEggs[tzParts(BASE_TZ, Date.now()).date] ? '🐣 пасхалку дня знайдено' : '🥚 десь сховалась пасхалка…'}</span>` : ''}</div>
        ${g.medals.length ? `<div class="medals">${g.medals.slice(-7).map(x => medalHtml(x, 'mini')).join('')}</div>` : '<p class="muted small">Перша медаль — після першого уроку 🎉</p>'}
      </section>
      <section class="ov-hw">
        <i class="ov-tape" aria-hidden="true"></i>
        <p class="ov-k">📚 Домашнє завдання</p>
        ${hw ? `<p class="ov-hw-t">${linkify(hw.homework, true)}</p><p class="ov-hw-m">від ${longDate(hw.date)}${hw.topic ? ' · ' + esc(hw.topic) : ''}</p><button class="ov-link" data-gotab="me-hw">Відкрити й здати →</button>`
          : '<p class="ov-hw-t muted">Поки немає домашнього завдання 🎉</p>'}
        ${last && last !== hw && last.topic ? `<p class="ov-hw-m">Останній урок (${longDate(last.date)}): ${esc(last.topic)}</p>` : ''}
      </section>
      <section class="ov-hist">
        <p class="ov-k">Останні заняття${hist.length ? `<span class="ov-k-sum">відвідано ${hist.filter(x => x.status === 'present').length} з ${hist.length}</span>` : ''}</p>
        ${hist.length ? `<ol class="ov-tl">${hist.slice().reverse().map(x => `<li class="tl ${x.status}" title="${LABEL[x.status] || ''}">
          <i>${{ present: '✓', absent: '✕', excused: '↻' }[x.status] || '•'}</i>
          <b>${parseIso(x.date).getDate()} ${parseIso(x.date).toLocaleDateString('uk', { month: 'short' }).replace('.', '')}</b>
          <small>${x.hour != null ? hm(tzParts(tz, instant(x.date, x.hour * 60, BASE_TZ)).min) : LABEL[x.status] || ''}</small>
          ${ratingFor(x) ? `<em>${'★'.repeat(ratingFor(x).stars)}</em>` : x.status === 'present' ? `<button class="tl-rate" data-rate="${esc(rkey(x))}">☆ Оцінити</button>` : `<span>${LABEL[x.status] || ''}</span>`}</li>`).join('')}</ol>`
          : '<p class="muted small">Ще немає відміток</p>'}
      </section>
    </div>${meStatsHtml()}`;
  const ni = up.findIndex(x => !x.cancelled), wk = Date.now() + 7 * 864e5, hs = me.history || [];
  const soon = up.filter((x, i) => i !== ni && x.t < wk), later = up.filter((x, i) => i !== ni && x.t >= wk);
  $('#meLessons').innerHTML = `<div class="me-hist">
      ${tz !== BASE_TZ ? `<p class="muted small">Час показано: ${esc(tzName(tz))}</p>` : ''}
      ${ni < 0 && !up.length ? '<p class="label">Наступне заняття</p><p class="muted">Поки нічого не заплановано</p>' : ''}
      ${ni >= 0 ? `<p class="label">Наступне заняття</p><ol class="ls-list">${upRow(up[ni], 'near')}</ol>` : ''}
      ${soon.length ? `<p class="label lbl-gap">Цього тижня</p><ol class="ls-list">${soon.map(x => upRow(x, 'soon')).join('')}</ol>` : ''}
      ${later.length ? `<p class="label lbl-gap">Пізніше</p><ol class="ls-list">${later.map(x => upRow(x, 'later')).join('')}</ol>` : ''}
      <p class="label lbl-gap">Вже були${hs.length ? ` <span class="ls-sum">відвідано ${hs.filter(x => x.status === 'present').length} з ${hs.length}</span>` : ''}</p>
      ${histList(hs)}
    </div>`;
  const ns = me.notes || [], works = me.works || [];
  const worksHtml = works.length ? `<p class="label">📝 Практичні та екзаменаційні роботи</p>${works.map(w => {
    const mine = Object.values(meSubs).filter(y => y.hw === w.id).sort((a, b) => ms(a.created) - ms(b.created)), lastSub = mine.at(-1), [ic, title, k] = WORK[w.type] || WORK.p;
    return `<div class="hw-item work">
      <p class="work-h"><span class="tag k-${k}">${ic} ${title}</span> <b>${esc(w.topic || '')}</b> <small class="muted">до ${w.max || 12} балів · +${XP[k]} XP</small></p>
      ${w.task ? `<p class="hw-text">${esc(w.task)}</p>` : ''}${safeUrl(w.link) ? `<p><a class="ghost link-btn" href="${esc(w.link)}" target="_blank" rel="noopener">🔗 Матеріали до роботи</a></p>` : ''}
      ${mine.map(subLine).join('')}
      ${!lastSub || lastSub.status === 'redo' ? `<button class="btn sm" data-submit="${w.id}">${meDrafts[w.id] ? '📝 Доробити чернетку' : `📤 ${lastSub ? 'Надіслати ще раз' : 'Здати роботу'}`}</button>` : ''}</div>`;
  }).join('')}<p class="label lbl-gap">📚 Домашні завдання</p>` : '';
  $('#meHw').innerHTML = worksHtml + (ns.length ? ns.map(x => {
    const mine = Object.values(meSubs).filter(y => y.hw === x.date).sort((a, b) => ms(a.created) - ms(b.created)), lastSub = mine.at(-1);
    return `<div class="hw-item">
      <p class="muted small"><b>${longDate(x.date)}</b>${x.topic ? ' · тема: ' + esc(x.topic) : ''}</p>
      ${x.homework ? `<p class="hw-text">${linkify(x.homework)}</p>` : '<p class="muted small">Без домашнього завдання</p>'}
      ${mine.map(subLine).join('')}
      ${x.homework && (!lastSub || lastSub.status === 'redo') ? `<button class="btn sm" data-submit="${x.date}">${meDrafts[x.date] ? '📝 Доробити чернетку' : `📤 ${lastSub ? 'Надіслати ще раз' : 'Здати ДЗ'}`}</button>` : ''}</div>`;
  }).join('')
    : '<p class="muted">Тут з\'являться теми уроків і домашні завдання</p>');
  $('#forget').onclick = forget;
  renderMeChat();
  renderAwards(g);
  renderMeReport();
  renderAvatarTab(g);
  renderFriends();
  renderBoard();
  renderContestMe();
  renderTree(g);
  renderRate();
  renderApps();
  renderNik();
  renderWrapTeaser();
  renderVidTeaser();
  renderNotebook();
  renderMyWorks();
  renderPraise();
  renderEgg(); renderTyTeaser();
  if (typeof fnRender === 'function') fnRender(); // fun.js: настрій, лотерея, заморозка
  if (typeof glApply === 'function') glApply($('#me')); // learn.js: глосарій у тексті ДЗ
}
// «Мої роботи»: картки з назвою; що вже в портфоліо — видно позначкою
let myWorks = [];
function renderMyWorks() {
  const pubs = me.pubWorks || [], items = Object.entries(mePhotos).sort((a, b) => ms(b[1].created) - ms(a[1].created));
  $('#mwFolio').hidden = !me.pid;
  $('.mw-head [data-mwadd]').hidden = !items.length; // у порожньому стані кнопка — в центрі
  const st = $('#mwStats'), nPub = items.filter(([id]) => pubs.includes(id)).length, nCh = items.filter(([, p]) => (p.caption || '').startsWith('🏆')).length;
  if (st) st.innerHTML = items.length ? `<span><b>${items.length}</b> ${plural(items.length, 'робота', 'роботи', 'робіт')}</span>${nPub ? `<span class="t-pub"><b>${nPub}</b> у портфоліо</span>` : ''}${nCh ? `<span class="t-ch"><b>${nCh}</b> на челендж</span>` : ''}` : '';
  if (me.pid) $('#mwFolio').href = folioUrl(me.pid);
  myWorks = items.map(([id, p]) => ({ image: imgCache[id], caption: (p.caption || '').replace(/^🏆\s*/, '') }));
  const html = items.length ? items.map(([id, p], i) => {
    loadImg(token, id);
    const src = imgCache[id], ok = src?.startsWith('data:'), cap = (p.caption || '').replace(/^🏆\s*/, '');
    return `<figure class="mw${pubs.includes(id) ? ' pub' : ''}${i === 0 && items.length > 2 ? ' mw-big' : ''}">${ok ? `<button class="mw-img" data-mw="${i}" aria-label="Переглянути"><img src="${src}" alt="${esc(cap || 'Робота')}" loading="lazy"></button>` : '<div class="mw-img"><span class="ph-wait"></span></div>'}
      <span class="mw-tags">${i === 0 ? '<i class="t-new">✨ Найновіша</i>' : ''}${pubs.includes(id) ? '<i class="t-pub">🌐 У портфоліо</i>' : ''}${(p.caption || '').startsWith('🏆') ? '<i class="t-ch">🏆 Челендж</i>' : ''}</span>
      <button type="button" class="mw-del" data-mwdel="${id}" aria-label="Видалити роботу «${esc(cap || 'Без назви')}»" title="Видалити">🗑</button>
      <figcaption><b>${esc(cap || 'Без назви')}</b><small>${p.created ? new Date(ms(p.created)).toLocaleDateString('uk', { day: 'numeric', month: 'short' }) : 'щойно'}</small></figcaption></figure>`;
  }).join('') : `<div class="mw-empty"><b>🎨</b><p>Тут зʼявляться твої роботи.<br>Додай першу — скриншот гри, сайту чи малюнок!</p><button type="button" class="btn" data-mwadd>＋ Додати роботу</button></div>`;
  const box = $('#photoGrid');
  if (box._html !== html) box.innerHTML = box._html = html;
}

// ---------- Чат учень ↔ викладач: public/{код}/messages ----------
const byTime = list => list.sort((a, b) => ms(a.created) - ms(b.created));
// Чат батьків лежить у parents/{код}; у списках його токен — 'g:' + код
const chatRoot = tok => tok.startsWith('g:') ? ['parents', tok.slice(2)] : ['public', tok];
const chatTok = k => k?.startsWith('g:') ? (students[k.slice(2)]?.ptok ? 'g:' + students[k.slice(2)].ptok : undefined) : students[k]?.token;
// Код з «Додатків» у чаті: ```мова:рядок_помилки, код, ```, далі пояснення помилки (мови — лише відомі, щоб не підсвічувати сміттям)
const codeMsg = t => { const m = /^```(py|lua|cpp|c|html|css|js)(?::(\d+))?\n/.exec(t || ''), end = m ? t.lastIndexOf('\n```') : -1;
  return m && end >= m[0].length - 1 ? { lang: m[1], line: +m[2] || 0, code: t.slice(m[0].length, end), rest: t.slice(end + 4).trim() } : null; };
console.assert((c => c.lang === 'py' && c.line === 2 && c.code === 'a\nb' && c.rest === '❌ x')(codeMsg('```py:2\na\nb\n```\n❌ x')) && !codeMsg('```evil\nx\n```') && !codeMsg('привіт'), 'codeMsg');
const msgText = m => m.kind === 'sticker' ? '🎨 ' + (STK[m.text]?.[0] || 'Стікер') : (c => c && '💻 Код · ' + (NB_LANGS[c.lang] || c.lang))(codeMsg(m.text)) || m.text || { image: '📷 Фото', file: '📎 ' + (m.name || 'Файл'), voice: '🎤 Голосове' }[m.kind] || '';
function loadMsgData(tok, id) {
  if (imgCache[id]) return;
  imgCache[id] = 'loading';
  F.getDoc(F.doc(db, ...chatRoot(tok), 'msgData', id)).then(d => {
    const src = d.data()?.data;
    imgCache[id] = isData(src) ? src : 'none';
    render();
  }).catch(() => { imgCache[id] = 'none'; });
}
function msgAtt(m, tok) {
  if (!m.file || !tok) return '';
  loadMsgData(tok, m.file);
  const src = imgCache[m.file];
  if (src === 'none') return '<i>Файл недоступний</i>';
  if (!src || src === 'loading') return '<div class="ph-wait msg-wait"></div>';
  if (m.kind === 'image' && src.startsWith('data:image/')) return `<button type="button" class="msg-zoom" data-zoom aria-label="Відкрити фото"><img class="msg-img" src="${src}" alt="${esc(m.name || 'Фото')}"></button>`;
  if (m.kind === 'voice') return `<audio controls preload="metadata" src="${src}"></audio>`;
  return `<a class="msg-file" href="${src}" download="${esc(m.name || 'file')}">📎 ${esc(m.name || 'Файл')}</a>`;
}
// Прочитано: одержувач ставить readAt на чужі повідомлення, коли розмова відкрита; «для себе» — прапорець своєї ролі
const HIDE = { teacher: 'hideT', student: 'hideS', parent: 'hideP' };
const atText = t => new Date(ms(t)).toLocaleString('uk', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const seenLine = (list, mine) => list.at(-1)?.by === mine ? `<p class="msg-seen${list.at(-1).readAt ? ' read' : ''}">${list.at(-1).readAt ? '✓✓ Переглянуто · ' + atText(list.at(-1).readAt) : 'Ще не переглянуто'}</p>` : '';
const reading = new Set();
function markRead(tok, list, role) {
  const todo = list.filter(m => m.id && m.by !== role && !m.readAt && !reading.has(m.id)).slice(0, 400);
  if (!todo.length || !tok || !F) return;
  const bt = F.writeBatch(db);
  todo.forEach(m => { reading.add(m.id); bt.update(F.doc(db, ...chatRoot(tok), 'messages', m.id), { readAt: F.serverTimestamp() }); });
  bt.commit().catch(e => {
    // без нових правил Firestore позначка «прочитано» не записується — не повторюємо на кожному оновленні, кажемо викладачу один раз
    if (e?.code === 'permission-denied') { if (isTeacher && !markRead.warned) { markRead.warned = true; toast('«Переглянуто» не зберігається: опублікуй нові правила Firestore (firestore.rules → Publish)'); } return; }
    todo.forEach(m => reading.delete(m.id));
  });
}
function renderMsgs(el, list, mine, key, tok) {
  const stick = el.scrollHeight - el.scrollTop - el.clientHeight < 60 || el.dataset.k !== key + list.length;
  let day = '';
  const html = list.length ? list.map((m, i) => {
    const t = new Date(ms(m.created) || Date.now()), d = iso(t);
    const sep = d !== day ? `<p class="chat-day">${longDate(d)}</p>` : '';
    day = d;
    return `${sep}<div class="msg${m.by === mine ? ' mine' : ''}${m.kind === 'sticker' ? ' stkmsg' : ''}${codeMsg(m.text) ? ' codemsg' : ''}${list[i + 1]?.by !== m.by || iso(new Date(ms(list[i + 1].created))) !== d ? ' tail' : ''}" data-id="${m.id || ''}">${m.kind === 'sticker' ? stkHtml(m.text) || esc(m.text) : msgAtt(m, tok) + (c => c ? codeMsgHtml(c) : linkify(m.text || ''))(codeMsg(m.text))}<small>${t.toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' })}${m.by === mine ? `<i class="tick${m.readAt ? ' read' : ''}" title="${m.readAt ? 'Прочитано' : 'Надіслано'}">${m.readAt ? '✓✓' : '✓'}</i>` : ''}</small></div>`;
  }).join('') + seenLine(list, mine) : `<p class="empty">${mine === 'parent' ? 'Напишіть викладачу: питання про оплату, розклад чи успіхи дитини.' : mine === 'student' ? 'Напиши викладачу: питання про урок, ДЗ чи перенос заняття.' : 'Ще немає повідомлень'}</p>`;
  // перемальовуємо лише при змінах — інакше голосове обривається на кожному оновленні
  if (el._html !== html) el.innerHTML = el._html = html;
  if (stick) el.scrollTop = el.scrollHeight;
  el.dataset.k = key + list.length;
}

let meSeen = 0; // час останнього прочитаного повідомлення (у цьому браузері)
function renderMeChat() {
  const list = byTime(Object.entries(meMsgs).map(([id, m]) => ({ ...m, id }))).filter(m => !m.hideS);
  if (!$('#tab-me-chat').hidden && document.visibilityState === 'visible') markRead(token, list, 'student');
  if (!$('#tab-me-chat').hidden && list.length && ms(list.at(-1).created) > meSeen) {
    meSeen = ms(list.at(-1).created);
    try { localStorage.setItem('rozklad-chat-' + token, meSeen); } catch {}
  }
  const unread = list.filter(m => m.by === 'teacher' && ms(m.created) > meSeen).length;
  $('#meUnread').hidden = !unread;
  $('#meUnread').textContent = unread;
  renderMsgs($('#meChat'), list, 'student', '', token);
}

let chatName = null, chatOpen = false; // chatOpen: на телефоні розмова відкрита поверх списку
const phoneChats = () => matchMedia('(max-width: 760px)').matches;
function renderChats() {
  const byTok = {};
  for (const [id, m] of Object.entries(msgs)) (byTok[m.token] ||= []).push({ ...m, id });
  // чат учня — ключ «ім'я», чат батьків — «g:ім'я» (порожні чати батьків не засмічують список)
  const chats = Object.entries(students).filter(([n]) => !isArchived(n)).flatMap(([n, st]) => [
    st.token && { k: n, n, label: n, tok: st.token, from: 'student', seen: 'seenChat' },
    st.ptok && { k: 'g:' + n, n, label: '👪 Батьки · ' + n, tok: 'g:' + st.ptok, from: 'parent', seen: 'seenPChat', par: true }].filter(Boolean));
  const people = chats.map(c => {
    const list = byTime(byTok[c.tok] || []).filter(m => !m.hideT);
    return { ...c, list, last: list.at(-1), unread: list.filter(m => m.by === c.from && ms(m.created) > (students[c.n][c.seen] || 0)).length };
  }).filter(p => !p.par || p.list.length || p.k === chatName)
    .sort((a, b) => ms(b.last?.created) - ms(a.last?.created) || a.label.localeCompare(b.label, 'uk'));
  const total = people.reduce((s, p) => s + p.unread, 0);
  $('#chatCount').hidden = !total;
  $('#chatCount').textContent = total;
  if (!people.some(p => p.k === chatName)) chatName = people[0]?.k || null;
  if ($('#tab-chats').hidden) return; // лічильник уже оновили; список і розмову малюємо лише коли вкладка відкрита
  const q = $('#chatSearch').value.trim().toLowerCase(), shown = q ? people.filter(p => p.label.toLowerCase().includes(q)) : people;
  const when = m => { if (!m) return ''; const d = new Date(ms(m.created)); return iso(d) === iso(new Date()) ? d.toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('uk', { day: 'numeric', month: 'short' }); };
  const face = p => p.par ? '<span class="avatar par">👪</span>' : faceOf(p.n);
  $('#chatList').innerHTML = !people.length ? '<p class="empty">Чат з\'являється, коли в учня є кабінет: «Учні» → «+ Кабінет учня».</p>'
    : !shown.length ? '<p class="empty">Нікого не знайдено</p>' : shown.map(p => `<button class="chat-item${p.k === chatName ? ' on' : ''}" data-chat="${esc(p.k)}">
      ${face(p)}
      <span><b>${esc(p.label)}</b>${p.par ? '' : onlineDot(p.n)}<small>${p.last ? (p.last.by === 'teacher' ? 'Ви: ' : '') + esc(msgText(p.last)) : 'Ще немає повідомлень'}</small></span>
      <span class="meta"><small>${when(p.last)}</small>${p.unread ? `<b class="n">${p.unread}</b>` : ''}</span></button>`).join('');
  const cur = people.find(p => p.k === chatName), st = cur && onlineState(cur.tok);
  $('#chatWith').innerHTML = cur ? `${face(cur)}<span><b>${esc(cur.label)}</b><small class="${st.on ? 'on' : ''}">${st.t}</small></span>${cur.par ? '' : `<button type="button" class="ghost link-btn cw-board" data-codeview="${esc(cur.n)}" title="Код учня з «Додатків» — наживо">💻 Код</button><button type="button" class="ghost link-btn cw-board" data-board="${esc(cur.n)}" title="Спільна дошка">🖍 Дошка</button>`}` : '';
  $('.chats').classList.toggle('open', chatOpen && !!cur);
  $('#tChatForm').hidden = !cur;
  renderMsgs($('#tChat'), cur?.list || [], 'teacher', chatName, cur?.tok);
  // прочитано, коли розмова відкрита; max — щоб розбіжність годинників не зациклила запис
  if (cur?.unread && !$('#tab-chats').hidden && document.visibilityState === 'visible' && (chatOpen || !phoneChats()))
    run(F.setDoc(F.doc(db, 'students', cur.n), { [cur.seen]: Math.max(Date.now(), ms(cur.last.created) + 1) }, { merge: true }));
  if (cur && !$('#tab-chats').hidden && document.visibilityState === 'visible' && (chatOpen || !phoneChats())) markRead(cur.tok, cur.list, 'teacher');
}

// Вкладення: дані — у msgData (як photoData у фото), у повідомленні лише kind/name/file
async function postMsg(tok, by, text, att) {
  const extra = att ? { kind: att.kind, name: att.name, file: (await F.addDoc(F.collection(db, ...chatRoot(tok), 'msgData'), { data: att.data })).id } : {};
  await F.addDoc(F.collection(db, ...chatRoot(tok), 'messages'), { by, text, created: F.serverTimestamp(), ...extra });
}
const chatAtt = new Map(); // форма → вкладення, що чекає на «Надіслати»
function setAtt(form, a) {
  a ? chatAtt.set(form, a) : chatAtt.delete(form);
  const box = form.querySelector('.att');
  box.hidden = !a;
  box.innerHTML = a ? `${a.kind === 'image' ? `<img src="${a.data}" alt="">` : '📎'}<span>${esc(a.name)}</span><button type="button" class="x" data-unatt aria-label="Прибрати">✕</button>` : '';
}
async function attach(form, file) {
  try {
    const kind = /^image\/(jpeg|png|webp|heic|heif|bmp)$/.test(file.type) ? 'image' : 'file';
    setAtt(form, { kind, name: (file.name || 'image.jpg').slice(0, 200), data: kind === 'image' ? await compress(file) : await readData(file) });
    form.elements['text'].focus();
  } catch (e) { toast('Не додано: ' + e.message); }
}
function sendMsg(form, tok, by) {
  const ta = form.elements['text'], text = ta.value.trim().slice(0, 20000), att = chatAtt.get(form);
  if ((!text && !att) || !tok || !configured || !F) return;
  ta.value = ''; ta.style.height = '';
  setAtt(form, null);
  postMsg(tok, by, text, att).catch(e => { ta.value ||= text; if (att) setAtt(form, att); toast('Не надіслано: ' + e.message); });
}
// Голосове: перше натискання — запис, друге — надіслати (до 3 хв, щоб влізти в документ Firestore)
let rec = null;
async function voice(btn, tok, by) {
  if (rec) return rec.stop();
  if (!tok || !F) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Цей браузер не вміє записувати голос');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast('Немає доступу до мікрофона'); }
  const icon = btn.innerHTML, chunks = [], t0 = Date.now(), r = rec = new MediaRecorder(stream, { audioBitsPerSecond: 24000 }), cancelBtn = btn.form.querySelector('[data-voicecancel]');
  r.ondataavailable = e => e.data.size && chunks.push(e.data);
  const tick = setInterval(() => {
    const sec = (Date.now() - t0) / 1000 | 0;
    btn.textContent = `⏹ ${sec / 60 | 0}:${String(sec % 60).padStart(2, '0')}`;
    if (sec >= 180 && r.state === 'recording') r.stop();
  }, 250);
  r.onstop = () => {
    clearInterval(tick); stream.getTracks().forEach(t => t.stop());
    rec = null; btn.innerHTML = icon; btn.classList.remove('rec'); cancelBtn.hidden = true;
    if (r.cancelled) return toast('Запис скасовано');
    if (Date.now() - t0 < 1000 || !chunks.length) return toast('Запис закороткий');
    const fr = new FileReader();
    fr.onload = () => fr.result.length > 890000 ? toast('Запис завеликий, спробуй коротше')
      : postMsg(tok, by, '', { kind: 'voice', name: 'voice', data: fr.result }).catch(e => toast('Не надіслано: ' + e.message));
    fr.readAsDataURL(new Blob(chunks, { type: chunks[0].type || r.mimeType || 'audio/webm' }));
  };
  r.start(1000);
  btn.classList.add('rec');
  cancelBtn.hidden = false;
}

// ---------- Фото (учень завантажує на своїй сторінці, викладач бачить у «Учнях») ----------
// Картинки лежать окремо (photoData), щоб список фото був легким
// Дані з бази пише учень — пропускаємо лише чистий base64 data:, щоб у src/href не пролізли лапки й атрибути
const isData = v => typeof v === 'string' && /^data:[\w.+-]+\/[\w.+-]+(;[\w.+-]+=[\w.+-]+)*;base64,[A-Za-z0-9+/=]+$/.test(v);
function loadImg(tok, id) {
  if (imgCache[id]) return;
  imgCache[id] = 'loading';
  F.getDoc(F.doc(db, 'public', tok, 'photoData', id)).then(d => {
    const src = d.data()?.image;
    imgCache[id] = isData(src) && src.startsWith('data:image/') ? src : 'none';
    render();
    if ($('#photoDlg').open) openPhotos($('#photoDlg').dataset.name);
    if ($('#folioDlg').open) renderFolioDlg();
  }).catch(() => { imgCache[id] = 'none'; });
}
const ms = t => t?.toMillis ? t.toMillis() : 0;
function renderPhotoGrid(el, tok, list, canDelete, pubs, cont) {
  const items = Object.entries(list).sort((a, b) => ms(b[1].created) - ms(a[1].created));
  el.innerHTML = items.length ? items.map(([id, p]) => {
    loadImg(tok, id);
    const src = imgCache[id];
    return `<figure>${src && src.startsWith('data:') ? `<a href="${src}" target="_blank"><img src="${src}" alt="${esc(p.caption || 'Фото')}" loading="lazy"></a>` : '<div class="ph-wait"></div>'}
      <figcaption>${p.caption ? esc(p.caption) + ' · ' : ''}${p.created ? new Date(ms(p.created)).toLocaleDateString('uk', { day: 'numeric', month: 'short' }) : 'щойно'}</figcaption>
      ${pubs ? `<button class="ghost link-btn pub${pubs.includes(id) ? ' has' : ''}" data-pub="${id}" data-tok="${esc(tok)}">${pubs.includes(id) ? '✓ У портфоліо' : '🌐 В портфоліо'}</button>` : ''}
      ${cont && contest[monthKey()] ? `<button class="ghost link-btn pub${cont.includes(monthKey() + '/' + id) ? ' has' : ''}" data-contest="${id}" data-tok="${esc(tok)}">${cont.includes(monthKey() + '/' + id) ? '✓ На челенджі' : '🏆 На челендж'}</button>` : ''}
      ${canDelete ? `<button class="x" data-delphoto="${id}" data-tok="${esc(tok)}" aria-label="Видалити фото">✕</button>` : ''}</figure>`;
  }).join('') : '<p class="muted small">Ще немає фото</p>';
}

async function compress(file) {
  const img = await createImageBitmap(file);
  let max = 1280, q = .75;
  for (let i = 0; i < 6; i++) {
    const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/jpeg', q);
    if (out.length < 600000) return out; // ліміт документа Firestore — 1 МБ
    max *= .8; q = Math.max(.45, q - .08);
  }
  throw new Error('фото завелике');
}

function openPhotos(name) {
  const st = students[name] || {}, dlg = $('#photoDlg');
  dlg.dataset.name = name;
  $('#photoTitle').textContent = `Фото: ${name}`;
  const list = Object.fromEntries(Object.entries(photos).filter(([, p]) => p.token === st.token));
  renderPhotoGrid($('#photoDlgGrid'), st.token, list, true, st.pubWorks || [], st.contestEntries || []);
  if (!dlg.open) {
    dlg.showModal();
    run(F.setDoc(F.doc(db, 'students', name), { seenPhotos: Date.now() }, { merge: true }));
  }
}

// Вихід з кабінету: забуваємо код і перезавантажуємо без нього (щоб зупинити підписки)
function forget() {
  try { localStorage.removeItem('rozklad-token'); localStorage.removeItem('rozklad-login'); } catch {}
  location.href = location.pathname + '#profile';
}

// ---------- Нижнє меню на телефоні: екрани Розклад / Чат / Профіль / Налаштування ----------
// Екран у викладача: 'tab:marks' — його кабінет з однією вкладкою на весь екран
const VIEWS = ['schedule', 'chat', 'profile', 'settings', 'tab:marks', 'tab:students', 'tab:chats', 'tab:hw', 'tab:stats', 'tab:requests', 'tab:trials', 'tab:contest', 'tab:weekly'];
let meMissing = false, curView = 'schedule';
function setView(v) {
  curView = v;
  document.body.dataset.view = v.startsWith('tab:') ? 'tab' : v;
  history.replaceState(null, '', location.pathname + location.search + (v === 'schedule' ? '' : '#' + v));
  const tl = $('#me .tabs');
  if (v.startsWith('tab:')) showTab($('#panel .tabs'), v.slice(4));
  else if (v === 'chat') showTab(tl, 'me-chat');
  else if (v === 'profile' && !$('#tab-me-chat').hidden) showTab(tl, 'me-home');
  else render();
  scrollTo(0, 0);
}
const NAV_ICON = {
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  chat: '<path d="M20 12a8 8 0 0 1-11.8 7L4 20l1-4.2A8 8 0 1 1 20 12Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  gear: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  check: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="m8 12 3 3 5-6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
};
const cnt = id => $(id).hidden ? 0 : +$(id).textContent || 0;
function renderNav() {
  const teacherNav = isTeacher && !me;
  // компʼютер: перемикач «Мій кабінет / Розклад» — щоб розклад не висів під кожною вкладкою кабінету
  document.body.classList.toggle('student', !!me && !teacherNav);
  $('#snav').hidden = !me || teacherNav;
  $('#snav').querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', (b.dataset.view === 'schedule') === (curView === 'schedule')));
  const items = teacherNav
    ? [['schedule', 'cal', 'Розклад'], ['tab:marks', 'check', 'Відмітки'], ['tab:students', 'users', 'Учні'], ['tab:chats', 'chat', 'Чати', cnt('#chatCount')],
       ['settings', 'more', 'Ще', cnt('#hwCount') + cnt('#reqCount') + cnt('#trialCount')]]
    : [['schedule', 'cal', 'Розклад'], ['chat', 'chat', 'Чат', cnt('#meUnread')], ['profile', 'user', 'Профіль'], ['settings', 'gear', 'Налаштування']];
  const active = ['tab:hw', 'tab:stats', 'tab:requests', 'tab:trials', 'tab:contest', 'tab:weekly'].includes(curView) ? 'settings' : curView;
  $('.bnav').innerHTML = items.map(([v, i, t, n]) => `<button data-view="${v}"${v === active ? ' class="on"' : ''}><svg viewBox="0 0 24 24">${NAV_ICON[i]}</svg>${t}${n ? `<b>${n}</b>` : ''}</button>`).join('');
  $('#signin').hidden = !!me || teacherNav;
  $('#signinErr').hidden = !(token && meMissing);
  $('#setTitle').textContent = teacherNav ? 'Ще' : 'Налаштування';
  const perm = 'Notification' in window ? { granted: 'увімкнено', denied: 'заблоковано в браузері' }[Notification.permission] || 'вимкнено' : 'не підтримується';
  $('#setList').innerHTML = [
    teacherNav && ['go:tab:hw', '📬', 'ДЗ на перевірку', cnt('#hwCount') ? `нових ${cnt('#hwCount')}` : ''],
    teacherNav && ['go:tab:requests', '📝', 'Заявки', cnt('#reqCount') ? `нових ${cnt('#reqCount')}` : ''],
    teacherNav && ['go:tab:trials', '🎁', 'Пробні уроки', cnt('#trialCount') ? `заплановано ${cnt('#trialCount')}` : ''],
    teacherNav && ['go:tab:contest', '🏆', 'Челендж місяця', contest[monthKey()] ? contest[monthKey()].title : 'не оголошено'],
    teacherNav && $('#tab-weekly') && ['go:tab:weekly', '⚡', 'Задача тижня', ''],
    teacherNav && ['go:tab:stats', '📊', 'Статистика', ''],
    teacherNav && ['tset', '⚙️', 'Налаштування кабінету', 'тема, колір, звук, фінанси'],
    teacherNav && ['backup', '⬇️', 'Завантажити копію даних', lastBackupText()],
    ['notif', '🔔', 'Сповіщення на пристрої', perm],
    ['theme', '🌓', 'Тема', darkNow() ? 'Темна' : 'Світла'],
    ['tz', '🌍', 'Часовий пояс', tz === BASE_TZ ? 'Київ' : `${tzName(tz)} · ${gmt(tz)}`],
    isWinter() && ['snow', '❄️', 'Сніг на сайті', snowOn() ? 'увімкнено' : 'вимкнено'],
    installEvt && ['install', '📲', 'Встановити як застосунок', ''],
    me && ['logout', '🚪', 'Вийти з кабінету', me.name],
    !teacherNav && ['tg', '✈️', 'Написати викладачу в Telegram', '@dmcbalan'],
    ['teacher', '🎓', $('#login').textContent, ''],
  ].filter(Boolean).map(([a, i, t, v]) => `<button data-set="${a}"><span>${i}</span><b>${esc(t)}</b><small>${esc(v)}</small><i>›</i></button>`).join('');
}

// ---------- 🔔 Нагадування учню за 15 хв до уроку: токен FCM у public/{код}/push, надсилає Apps Script (telegram-notify.gs) ----------
const FB_V = 'https://www.gstatic.com/firebasejs/10.12.2/';
let fbApp = null;
const pushOk = () => !!window.PUSH_VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && location.protocol === 'https:';
const pushOn = () => { try { return Notification.permission === 'granted' && !!localStorage.getItem('rozklad-push-' + token); } catch { return false; } };
const iosBrowser = () => /iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
function pushBtn() {
  if (!window.PUSH_VAPID || !token) return '';
  if (iosBrowser()) return '<p class="ov-push-hint">🔔 Щоб отримувати нагадування про урок на iPhone, додай сайт на головний екран: «Поділитися» → «На екран Додому»</p>';
  if (!pushOk() || pushOn()) return '';
  if (Notification.permission === 'denied') return '<p class="ov-push-hint">🔕 Сповіщення заблоковані в налаштуваннях браузера — дозволь їх для цього сайту, щоб отримувати нагадування</p>';
  return '<button type="button" class="ov-push" data-push>🔔 Нагадувати за 15 хв до уроку</button>';
}
async function enablePush(silent) {
  try {
    if (!pushOk() || !fbApp || !token) return;
    if (!silent && (await Notification.requestPermission()) !== 'granted') return toast('Сповіщення не дозволено — нагадування не прийдуть');
    const reg = await navigator.serviceWorker.ready, M = await import(FB_V + 'firebase-messaging.js');
    const t = await M.getToken(M.getMessaging(fbApp), { vapidKey: window.PUSH_VAPID, serviceWorkerRegistration: reg });
    if (!t) throw new Error('немає токена');
    const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
    await F.setDoc(F.doc(db, 'public', token, 'push', id), { t, ua: navigator.userAgent.slice(0, 200), created: F.serverTimestamp() });
    try { localStorage.setItem('rozklad-push-' + token, id); } catch {}
    if (!silent) { toast('🔔 Готово! Нагадаю за 15 хв до уроку'); render(); }
  } catch (e) { if (!silent) toast('Не вдалося увімкнути нагадування: ' + e.message); }
}
document.addEventListener('click', e => { if (e.target.closest('[data-push]')) enablePush(); });
// ---------- 💛 Похвала від батьків: кабінет батьків пише в public/{код дитини}/praise, дитина бачить з анімацією ----------
const PRAISE = [['💛', 'Пишаюсь тобою!'], ['🔥', 'Круто вийшло!'], ['💪', 'Так тримати!'], ['🌟', 'Ти молодець!'], ['🚀', 'Рухаєшся вперед!'], ['🤗', 'Обіймаю!']];
let mePraise = {};
const praiseSeen = () => { try { return +localStorage.getItem('rozklad-praise-' + token) || 0; } catch { return 0; } };
function renderPraise() {
  if (!me || $('#tab-me-home').hidden || document.visibilityState !== 'visible' || $('#praiseFx')) return;
  const seen = praiseSeen(), fresh = Object.values(mePraise).filter(x => ms(x.created) > seen && PRAISE[x.k]).sort((a, b) => ms(a.created) - ms(b.created));
  if (!fresh.length) return;
  const last = fresh.at(-1), p = PRAISE[last.k];
  document.body.insertAdjacentHTML('beforeend', `<div id="praiseFx" class="praise-fx" role="dialog" aria-label="Похвала від батьків">
    <div class="praise-hearts" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * .25}s;--s:${.8 + (i % 4) * .25}">${['💛', '❤️', '💖', '⭐'][i % 4]}</i>`).join('')}</div>
    <div class="praise-card"><span class="praise-e">${p[0]}</span><small>Батьки пишуть тобі</small><b>${esc(p[1])}</b>
      ${fresh.length > 1 ? `<p class="praise-more">і ще ${fresh.length - 1}: ${fresh.slice(0, -1).map(x => PRAISE[x.k][0]).join(' ')}</p>` : ''}
      <button type="button" class="btn" data-praiseok>Дякую! 💛</button></div></div>`);
  burst($('#praiseFx .praise-card'));
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-praiseok]')) {
    try { localStorage.setItem('rozklad-praise-' + token, Math.max(...Object.values(mePraise).map(x => ms(x.created)), Date.now())); } catch {}
    const fx = $('#praiseFx'); fx.classList.add('out'); setTimeout(() => fx.remove(), 400);
  }
  const b = e.target.closest('[data-praise]');
  if (!b || !parent?.ctok || !F) return;
  let last = 0; try { last = +localStorage.getItem('rozklad-praised-' + parentId) || 0; } catch {}
  if (Date.now() - last < 60000) return toast('Похвалу вже надіслано 💛 Наступну можна за хвилинку');
  b.disabled = true;
  F.addDoc(F.collection(db, 'public', parent.ctok, 'praise'), { k: +b.dataset.praise, created: F.serverTimestamp() })
    .then(() => { try { localStorage.setItem('rozklad-praised-' + parentId, Date.now()); } catch {} toast(`💛 Надіслано! ${parent.child} побачить це, коли зайде у свій кабінет`); })
    .catch(err => toast('Не вдалося: ' + errText(err))).finally(() => { b.disabled = false; });
});
// ---------- 🥚 Щоденна пасхалка: місце, вкладка й «золото» залежать від коду учня й дати — однакові після перезавантаження і в учня, і у викладача ----------
const EGG_XP = 3, EGG_GOLD_XP = 15;
const EGG_TABS = ['me-home', 'me-lessons', 'me-hw', 'me-notebook', 'me-awards', 'me-avatar', 'me-photos', 'me-friends'];
const eggHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const eggGold = (tok, day) => eggHash('gold' + tok + day) % 10 === 0;
const eggXp = (tok, day) => eggGold(tok, day) ? EGG_GOLD_XP : EGG_XP;
console.assert(eggHash('a') === eggHash('a') && eggHash('a') !== eggHash('b') && [EGG_XP, EGG_GOLD_XP].includes(eggXp('t', '2026-12-07')), 'egg');
let meEggs = {}, meEggsReady = false, eggs = {};
const eggSvg = gold => `<svg viewBox="0 0 30 38" aria-hidden="true"><defs><radialGradient id="eg${gold ? 'g' : 'n'}" cx=".35" cy=".3" r=".8">${gold
  ? '<stop offset="0" stop-color="#FFF6C8"/><stop offset=".5" stop-color="#FFC93C"/><stop offset="1" stop-color="#E08A00"/>'
  : '<stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#DDE7FF"/><stop offset="1" stop-color="#A9B8F0"/>'}</radialGradient></defs>
  <path d="M15 1C7 1 1 14 1 23a14 14 0 0 0 28 0C29 14 23 1 15 1Z" fill="url(#eg${gold ? 'g' : 'n'})" stroke="${gold ? '#C77800' : '#8A9BD8'}" stroke-width="1.2"/>
  <circle cx="10" cy="17" r="1.6" fill="${gold ? '#E08A00' : '#FF8FB1'}"/><circle cx="19" cy="24" r="2" fill="${gold ? '#E08A00' : '#7BD3C0'}"/><circle cx="12" cy="29" r="1.3" fill="${gold ? '#E08A00' : '#FFB020'}"/><circle cx="20" cy="13" r="1.2" fill="${gold ? '#E08A00' : '#9B8CFF'}"/></svg>`;
const typDay = () => tzParts(BASE_TZ, Date.now()).date;
// Щоденний приз тренажера; оптимістично показуємо, при помилці відкочуємо
const trDone = (kind, d = typDay()) => !!(meTrain[d + '-' + kind] || (kind === 'typ' && meTyp[d]) || (kind === 'click' && meMs[d]));
window.trPrize = {
  state: kind => !me || !token || !F || !meTrainReady ? 'off' : trDone(kind) ? 'done' : 'ready',
  xpToday: kind => meTrain[typDay() + '-' + kind]?.xp || (trDone(kind) ? TR_OLD_XP : 0),
  claim: (kind, xp, score) => {
    const id = typDay() + '-' + kind;
    if (trDone(kind)) return Promise.resolve(false);
    meTrain = { ...meTrain, [id]: { xp, score } }; render(); window.typRefresh?.forEach(f => f());
    return F.setDoc(F.doc(db, 'public', token, 'train', id), { xp, score: Math.round(score), created: F.serverTimestamp() })
      .then(() => true, err => { const { [id]: _, ...rest } = meTrain; meTrain = rest; render(); toast('Не вдалося зарахувати приз: ' + errText(err)); return false; });
  },
};
function renderTyTeaser() {
  const b = $('#tyTeaser');
  if (!b) return;
  const n = TR_KINDS.filter(k => trDone(k)).length, xp = TR_KINDS.reduce((a, k) => a + window.trPrize.xpToday(k), 0), all = n === TR_KINDS.length;
  b.classList.toggle('done', all);
  b.innerHTML = `<span>🎯</span><span><b>${all ? 'Усі тренажери сьогодні пройдено ✅' : 'Тренажери — кожен до +10 XP щодня'}</b><small>${n ? `Сьогодні: ${n} з ${TR_KINDS.length} · +${xp} XP` : '⌨️ друк · 🧮 математика · 🤖 робот · 💻 код · 💡 двійковий · 🧠 памʼять'}</small></span><i>›</i>`;
}
function renderEgg() {
  const day = tzParts(BASE_TZ, Date.now()).date, old = $('#eggToday');
  if (!me || !token || !meEggsReady || meEggs[day]) return old?.remove();
  const h = eggHash(token + day), tab = EGG_TABS[h % EGG_TABS.length], host = $('#tab-' + tab);
  if (old?.dataset.day === day && old.parentElement === host) return;
  old?.remove();
  host.insertAdjacentHTML('beforeend', `<button type="button" id="eggToday" class="egg${eggGold(token, day) ? ' gold' : ''}" data-egg data-day="${day}"
    style="left:${4 + (h >>> 8) % 88}%;top:${6 + (h >>> 16) % 84}%" aria-label="Пасхалка">${eggSvg(eggGold(token, day))}</button>`);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-egg]');
  if (b) {
    const day = b.dataset.day, gold = b.classList.contains('gold');
    if (meEggs[day] || !F || !token) return;
    meEggs = { ...meEggs, [day]: { created: { toMillis: () => Date.now() } } };
    b.classList.add('crack');
    F.setDoc(F.doc(db, 'public', token, 'eggs', day), { created: F.serverTimestamp() }).catch(err => toast('Не вдалося: ' + errText(err)));
    setTimeout(() => {
      b.remove();
      const n = Object.keys(meEggs).length;
      document.body.insertAdjacentHTML('beforeend', `<div id="eggFx" class="praise-fx egg-fx" role="dialog" aria-label="Пасхалка"><div class="praise-card${gold ? '' : ' egg-card'}">
        <span class="praise-e">${gold ? '🌟' : '🐣'}</span><small>${gold ? 'Рідкісна знахідка' : 'Пасхалка дня'}</small>
        <b>${gold ? 'Золоте яйце!' : 'Знайшов(ла)!'}</b><p class="praise-more">+${gold ? EGG_GOLD_XP : EGG_XP} XP · всього знайдено: ${n} 🥚<br>Нова пасхалка сховається завтра — шукай!</p>
        <button type="button" class="btn" data-eggok>Клас! 🎉</button></div></div>`);
      burst($('#eggFx .praise-card'));
      render();
    }, 450);
  }
  if (e.target.closest('[data-eggok]')) { const fx = $('#eggFx'); fx.classList.add('out'); setTimeout(() => fx.remove(), 350); }
});
// ---------- Підтвердження у вікні (замість «натисни ще раз») ----------
function ask(title, text = '', ok = 'Видалити', danger = true) {
  const d = $('#askDlg');
  $('#askTitle').textContent = title;
  $('#askText').textContent = text; $('#askText').hidden = !text;
  $('#askOk').textContent = ok; $('#askOk').classList.toggle('danger', danger);
  $('#askIc').textContent = danger ? '⚠️' : '❓';
  d.returnValue = '';
  d.showModal();
  $('#askOk').focus();
  return new Promise(res => { d.onclose = () => res(d.returnValue === 'ok'); });
}
// ---------- 🫙 Подяка викладачу: банка monobank «На мрію» (кабінет батьків) ----------
const JAR_URL = 'https://send.monobank.ua/jar/6zf5ZWC6MS';
// 💳 Картка для оплати абонемента (тимчасово) — і в кабінеті батьків, і в дорослих учнів
const PAY_CARD = '4874070058226380';
const payCard = () => `<div class="mcard" aria-label="Картка monobank ${PAY_CARD}"><div class="mcard-logo"><b>monobank</b><small>Universal Bank</small></div>
  <b class="mcard-num">${PAY_CARD.replace(/(\d{4})(?=\d)/g, '$1 ')}</b><span class="mcard-name">DMITRII BALAN</span></div>
  <button type="button" class="adp-copy" data-adcopy>📋 Скопіювати номер</button>`;
document.addEventListener('click', e => {
  if (!e.target.closest('[data-adcopy]')) return;
  const ok = () => toast('Номер картки скопійовано');
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(PAY_CARD).then(ok, () => toast(PAY_CARD));
  else toast(PAY_CARD);
});
const jarCard = p => `<section class="pc-sec pc-jar"><div class="jar-ic" aria-hidden="true">🫙</div>
    <div class="jar-txt"><h2>Банка «На мрію»</h2><p>Якщо вам подобається, як навчається ${esc(p.child)}, можна подякувати викладачу будь-якою сумою. Це зовсім необовʼязково — але кожна подяка дуже надихає.</p>
    <p class="jar-thx">💛 Окреме велике дякую кожному, хто підтримає!</p></div>
    <div class="jar-act"><a class="jar-btn" href="${JAR_URL}" target="_blank" rel="noopener">💛 Поповнити банку</a><small>monobank · будь-яка картка, Apple Pay, Google Pay</small></div></section>`;
// Прелоадер ховаємо, щойно є розклад і (якщо відкрито) кабінет; мінімум ~0,9 с, щоб анімація не блимала
let bootLessons = false;
function hideBoot() {
  const b = document.getElementById('boot');
  if (!b || hideBoot.t) return;
  hideBoot.t = setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 600); }, Math.max(0, 900 - performance.now()));
}
setTimeout(hideBoot, 4000);
function render() {
  if (bootLessons && (!token || me || meMissing) && (!parentId || parent !== null) && (!folioId || folio !== null)) hideBoot();
  if (parentId) return renderParent();
  if (contestId) return renderContest();
  if (folioId) return renderFolio();
  $('#trialBtn').hidden = !!me;
  $('#refHi').hidden = !myRef() || !!me || isTeacher;
  const cm = contest[monthKey()];
  $('#contestHi').hidden = !cm || !!me || isTeacher; // викладачу банер не потрібен — челендж у вкладці «Челендж»
  if (cm) $('#contestHi').innerHTML = `<span>🏆</span><span><b>Челендж місяця: «${esc(cm.title)}»</b><small>${cm.winner ? `Переможець — ${esc(cm.winnerName || '')} 👑` : 'Подивись роботи учнів і проголосуй ⭐'}</small></span><i>›</i>`;
  $('#refGift').textContent = giftText();
  const q = $('#search').value.trim().toLowerCase(), v = viewWeek(), memo = {}, on = d => memo[d] ||= slotsOn(d);
  $('#tzLabel').textContent = tz === BASE_TZ ? 'Київський час' : `${tzName(tz)} · ${gmt(tz)}`;
  $('#tzBtn').classList.toggle('on', tz !== BASE_TZ);
  renderWeek();
  renderGrid(q, v, on);
  renderAgenda(q, v, on);
  renderMe();
  if (me && typeof kidsRender === 'function') kidsRender(); // kids.js: монети, місії, карта, магазин
  if (isTeacher) renderTeacher();
  if ((me || isTeacher) && typeof pjRender === 'function') pjRender(); // comm.js: спільнота / вкладка «Проєкти»
  renderNav();
  renderBell();
}

// ---------- Кабінет викладача ----------
// Учні, що «Завершили навчання», не показуються у відмітках, підказках і основному списку
const isArchived = n => !!students[n]?.archived;
// 🧪 Тестовий учень: справжній кабінет, щоб перевіряти все очима учня. Не йде в статистику, дохід, нагадування про оплату й відгуки на сайті
const TEST_NAME = 'Тестовий учень';
const isTest = n => !!students[n]?.test;
// ⏸ Тимчасово не займаються: окремий блок у кінці списку учнів, без нагадувань про оплату
const isPaused = n => !!students[n]?.paused;
const isTestTok = t => !!t && Object.values(students).some(st => st.test && st.token === t);
const realRatings = () => Object.values(ratings).filter(x => !isTestTok(x.token));
function allNames() {
  return [...new Set([...Object.keys(students), ...Object.values(lessons)])].filter(n => !isArchived(n)).sort((a, b) => a.localeCompare(b, 'uk'));
}
function recordsBy() {
  const m = {};
  for (const [id, r] of Object.entries(attendance)) (m[r.student] ||= []).push(r.status === 'absent' && frzs[students[r.student]?.token]?.[r.date] ? { ...r, id, frz: 1 } : { ...r, id });
  for (const l of Object.values(m)) l.sort((a, b) => (b.date + pad(b.hour ?? 0)).localeCompare(a.date + pad(a.hour ?? 0)) || (b.id || '').localeCompare(a.id || ''));
  return m;
}

function renderTeacher() {
  $('#seed').hidden = Object.keys(lessons).length > 0;
  $('#names').innerHTML = allNames().map(n => `<option value="${esc(n)}">`).join('');
  applyTPrefs();
  const recs = recordsBy();
  const rem = n => remaining(students[n]?.paid, recs[n] || []);
  renderMarks(rem);
  renderWorkday(rem, recs);
  if (!$('#tab-students').hidden) renderStudents(recs, rem); // найважча вкладка — лише коли відкрита (showTab сам викликає render)
  renderStats(rem);
  renderRequests();
  renderContestAdmin();
  if (typeof wkTeacher === 'function') wkTeacher();
  renderChats();
  renderSubs();
  renderVids();
  renderNewRevs();
  syncReviews();
  tProLayout();
  if ($('#awardDlg').open) openAwards($('#awardDlg').dataset.name);
  syncPublic(recs, rem);
}

// 🖥 Розширений вигляд кабінету викладача: вкладки — бокове меню, зверху панель показників (≥1100px, CSS)
function tProLayout() {
  const on = isTeacher && !!tPrefs().pro, tabs = $('#panel .tabs'), head = $('#panel .panel-head');
  document.body.classList.toggle('t-pro', on);
  if (!tabs || !head) return;
  if (on && tabs.parentElement === head) $('#panel').prepend(tabs);
  if (!on && tabs.parentElement !== head) head.insertBefore(tabs, $('#seed'));
  let d = $('#tDash');
  if (!on) { if (d) d.hidden = true; return; }
  if (!d) { head.insertAdjacentHTML('afterend', '<div id="tDash" class="td-dash"></div>'); d = $('#tDash'); }
  d.hidden = false;
  const now = Date.now(), today = tzParts(BASE_TZ, now).date, sl = slotsOn(today);
  const les = Object.keys(sl).map(Number).sort((a, b) => a - b).filter(h => sl[h].student && !sl[h].cancelled && !sl[h].frozen && sl[h].kind !== 'busy');
  const nowMin = (now - instant(today, 0, BASE_TZ)) / 6e4, next = les.find(h => h * 60 + 60 > nowMin);
  const act = Object.values(students).filter(s => s.token && !s.archived && !s.test), online = act.filter(s => now - (presence[s.token] || 0) < ONLINE_MS).length;
  const w = weekKey(), wk = act.filter(s => wklys[w + '@' + s.token]), wok = wk.filter(s => wklys[w + '@' + s.token].ok).length;
  const tile = (tab, ic, v, t, sub, hot) => `<button type="button" class="td-t${hot ? ' hot' : ''}" data-tdgo="${tab}"><i aria-hidden="true">${ic}</i><b>${v}</b><span>${t}</span>${sub ? `<small>${sub}</small>` : ''}</button>`;
  const h = `<div class="td-hello"><small>${DAYS[dayIdx(parseIso(today))]}, ${longDate(today)}</small><b>${les.length ? `Сьогодні ${les.length} ${plural(les.length, 'заняття', 'заняття', 'занять')}` : 'Сьогодні вільний день'}</b>
      <span>${next != null ? `Далі: <b>${hm(next * 60)}</b> · ${esc(sl[next].student)}` : les.length ? 'Усі заняття на сьогодні позаду 🎉' : 'Час для планів і перевірки ДЗ'}</span></div>
    ${tile('students', '👥', act.length, plural(act.length, 'учень', 'учні', 'учнів'), `🟢 ${online} онлайн`)}
    ${tile('hw', '📬', cnt('#hwCount'), 'ДЗ на перевірку', '', cnt('#hwCount'))}
    ${tile('chats', '💬', cnt('#chatCount'), 'непрочитаних', '', cnt('#chatCount'))}
    ${tile('requests', '📝', cnt('#reqCount') + cnt('#trialCount'), 'заявки й пробні', '', cnt('#reqCount'))}
    ${$('#tab-weekly') ? tile('weekly', '⚡', `${wok}<em>/${wk.length}</em>`, 'задача тижня', 'розвʼязали / пробували') : ''}`;
  if (d._html !== h) d.innerHTML = d._html = h;
}
$('#panel').addEventListener('click', e => { const b = e.target.closest('[data-tdgo]'); if (b) showTab($('#panel .tabs'), b.dataset.tdgo); });
$('#tProBtn')?.addEventListener('click', () => { const q = tPrefs(); q.pro ? delete q.pro : q.pro = '1'; tSave(q); });

function renderMarks(rem) {
  // Усі учні; хто має заняття цього дня — зверху. Кожен клік = окремий урок.
  const date = $('#date').value, d = dayIdx(parseIso(date));
  $('#dayName').textContent = DAYS[d] + (date === iso(new Date()) ? ' · сьогодні' : '');
  const dayRecs = {};
  for (const [id, x] of Object.entries(attendance)) if (x.date === date) (dayRecs[x.student] ||= []).push([id, x]);
  const slots = {}, off = {};
  for (const [h, s] of Object.entries(slotsOn(date))) {
    if (s.kind === 'busy' || s.kind === 'trial' || s.frozen) continue; // пробний закривається у своєму вікні, не абонементом; заморожений — не ходить
    if (s.cancelled) (off[s.student] ||= []).push(s.to ? '→ ' + shortSlot(s.to) : 'скасовано');
    else (slots[s.student] ||= []).push({ h: +h, kind: s.kind });
  }
  const rows = allNames().map(n => ({ n, sl: slots[n] || [] }));
  const row = ({ n, sl }) => {
    const list = dayRecs[n] || [], r = rem(n);
    const count = s => list.filter(([, x]) => x.status === s).length;
    const btn = s => { const c = count(s); return `<button data-s="${s}" class="${c ? 'on ' + s : ''}" aria-pressed="${!!c}">${LABEL[s]}${c > 1 ? ` ×${c}` : ''}</button>`; };
    const when = sl.map(x => `${pad(x.h)}:00${x.kind !== 'regular' ? ` <i class="tag k-${x.kind}">${KIND[x.kind]}</i>` : ''}`).join(', ')
      || (off[n] ? `<s>${off[n].join(', ')}</s>` : 'не за розкладом');
    const note = notes[`${date}_${n}`];
    const prev = sl.length && Object.values(notes).filter(x => x.student === n && x.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
    // коротко: довгі ДЗ (цілі списки задач) не розтягують рядок учня — повністю вони в «📝 Нотатка»
    const cut = (t, k) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > k ? t.slice(0, k).replace(/\s+\S*$/, '') + '…' : t; };
    const noteTxt = x => `${esc(cut(x.topic, 80))}${x.homework ? `${x.topic ? ' · ' : ''}ДЗ: ${esc(cut(x.homework, 160))}` : ''}`;
    return `<div class="mrow${count('present') ? ' done' : ''}" data-student="${esc(n)}" data-hours="${sl.map(x => x.h)}" data-kinds="${sl.map(x => x.kind)}">
      <span class="avatar" style="--h:${hue(n)}">${esc(n[0])}</span>
      <div class="who">
        <b>${esc(n)}</b>
        <small>${when} · <span class="${r <= 0 ? 'bad' : r <= 2 ? 'warn' : ''}">залишилось ${r}</span>${rateOf(n, date) ? ` · <b class="rated" title="Оцінка учня">${'★'.repeat(rateOf(n, date).stars)}</b>` : ''}</small>
        ${list.length ? `<div class="recs">${list.map(([id, x]) => `<button class="rec ${x.status}" data-del="${id}" title="Скасувати цю відмітку">${LABEL[x.status]}${x.kind && x.kind !== 'regular' ? ' · ' + KIND[x.kind].toLowerCase() : ''} ✕</button>`).join('')}</div>` : ''}
        ${note ? `<p class="ncur">📝 ${noteTxt(note)}</p>` : prev ? `<p class="nprev">↩ Минулого разу (${longDate(prev.date)}): ${noteTxt(prev)}</p>` : ''}
      </div>
      <div class="mact">
        <button class="ghost link-btn${note ? ' has' : ''}" data-note="${esc(n)}">📝 ${note ? 'Нотатка ✓' : 'Нотатка / ДЗ'}</button>
        <button class="ghost link-btn" data-worknote="${esc(n)}" title="Задати практичну чи екзаменаційну роботу">🎓 Робота${Object.keys(students[n]?.works || {}).length ? ` · ${Object.keys(students[n].works).length}` : ''}</button>
        <div class="seg">${btn('present')}${btn('absent')}${btn('excused')}</div>
      </div>
    </div>`;
  };
  const planned = rows.filter(x => x.sl.length).sort((a, b) => a.sl[0].h - b.sl[0].h), others = rows.filter(x => !x.sl.length);
  $('#marks').innerHTML =
    (planned.length ? `<h4 class="sep">За розкладом · ${planned.length}</h4>${planned.map(row).join('')}` : '<p class="empty">Цього дня занять немає</p>') +
    (others.length ? `<h4 class="sep">Інші учні</h4>${others.map(row).join('')}` : '');
}

let stuFilter = 'all';
function renderStudents(recs, rem) {
  const sched = n => Object.entries(lessons).filter(([, v]) => v === n)
    .map(([k]) => k.split('-').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map(([dd, h]) => `${SHORT[dd]} ${pad(h)}:00`).join(' · ');
  // Нагадування про оплату: коли в абонементі лишилось 3 уроки чи менше
  const due = allNames().filter(n => !isTest(n) && !isPaused(n) && (students[n]?.paid || 0) > 0 && rem(n) <= 3).sort((a, b) => rem(a) - rem(b));
  const dueBox = due.length ? `<div class="due"><p><b>⏰ Час нагадати про оплату</b> <span class="muted small">натисни, щоб скопіювати готове повідомлення</span></p>
    <div class="due-list">${due.map(n => `<button class="pack" data-msg="remind" data-name="${esc(n)}">💬 ${esc(n)} · <b>${rem(n)}</b></button>`).join('')}</div></div>` : '';
  // пошук і фільтри: ім'я, «закінчується абонемент», «заморожені», «не здали ДЗ» (останнє ДЗ без жодної здачі)
  const today = iso(new Date()), q = ($('#stuQ').value || '').trim().toLowerCase();
  const frozen = n => !!(students[n]?.freeze && today < students[n].freeze.to);
  const noHw = n => { const tok = students[n]?.token, last = notesOf(n).find(x => x.homework); return !!(tok && last && !Object.values(subs).some(x => x.token === tok && x.hw === last.date)); };
  const FILT = { all: ['Усі', () => true], low: ['💰 Закінчується абонемент', n => (students[n]?.paid || 0) > 0 && rem(n) <= 3], frozen: ['❄️ Заморожені', frozen], nohw: ['📝 Не здали ДЗ', noHw] };
  if (!FILT[stuFilter]) stuFilter = 'all';
  const names = allNames().filter(n => !isTest(n)), testN = allNames().find(isTest);
  $('#stuFilt').innerHTML = Object.entries(FILT).map(([k, [t, f]]) => `<button type="button" data-filt="${k}"${k === stuFilter ? ' class="on"' : ''}>${t}<b>${names.filter(f).length}</b></button>`).join('');
  const match = names.filter(n => FILT[stuFilter][1](n) && (!q || n.toLowerCase().includes(q)));
  const shown = match.filter(n => !isPaused(n)), pausedN = match.filter(isPaused).sort((a, b) => a.localeCompare(b, 'uk'));
  const card = n => {
    const r = rem(n), st = students[n] || {};
    const last = (recs[n] || []).slice(0, 10).reverse();
    const pr = progress(recs[n] || []);
    const myPhotos = st.token ? Object.values(photos).filter(p => p.token === st.token) : [];
    const fresh = myPhotos.filter(p => ms(p.created) > (st.seenPhotos || 0)).length;
    const g = growthOf(n, recs), spin = st.token && Object.values(spins).find(x => x.token === st.token && x.week === weekKey());
    const tok = st.token, av = avatars[tok], dr = stuDrw[n] || '', today0 = iso(new Date()), frz = st.freeze && today0 < st.freeze.to;
    const D = (icon, label, attrs, cls = '') => `<button type="button" class="sb-d${cls}" ${attrs}><span>${icon}</span>${label}</button>`;
    const parOk = st.ptok && st.aud !== 'adults', wk = Object.keys(st.works || {}).length;
    return `<article class="stu sb${r <= 0 ? ' over' : r <= 3 ? ' low' : ''}" data-drw="${dr}"><div class="sb-in">
      <div class="sb-hero">${av ? `<span class="av-face sb-av">${avatarSvg(av, g.lvl, 84)}${moodTag(tok)}</span>` : `<span class="avatar sb-av" style="--h:${hue(n)}">${esc(n[0])}${moodTag(tok)}</span>`}<span class="sb-lv" title="${g.xp} XP">РІВ. ${g.lvl}</span></div>
      <div class="sb-main">
        <div class="sb-nm"><b>${esc(n)}</b> <button class="stu-ren" data-rename="${esc(n)}" title="Змінити ім'я" aria-label="Змінити ім'я">✏️</button>${onlineDot(n)}</div>
        <small class="sb-sub">${sched(n) || 'немає в розкладі'} · ${st.course ? '📘 ' + esc(st.course) : '<span class="sb-warn">📘 курс не вибрано</span>'}${st.paused ? ' · ⏸ на паузі' : ''}${frz ? ` · ❄️ до ${shortDate(st.freeze.to)}` : ''}</small>
        <div class="sb-xp" title="${g.xp} XP"><i style="width:${Math.round(g.rest / g.need * 100)}%"></i></div>
        <small class="sb-xpt">${g.rest} / ${g.need} XP до рівня ${g.lvl + 1}</small>
        <div class="sb-stats">
          <div class="sb-st"><small>Серія</small><b>🔥 ${pr.streak}</b></div>
          <div class="sb-st"><small>Уроків</small><b>${pr.present}</b></div>
          <button type="button" class="sb-st" data-hwall="${esc(n)}" title="Усі ДЗ"><small>ДЗ ✓</small><b>${g.hwOk}</b></button>
          <button type="button" class="sb-st" data-awards="${esc(n)}" title="${esc(g.medals.join(', '))}"><small>Медалі</small><b>🏅 ${g.medals.length}</b></button>
          ${last.length ? `<div class="sb-st sb-ls"><small>Останні уроки</small><div class="dots">${last.map(x => `<i class="${x.status}" title="${longDate(x.date)} · ${LABEL[x.status]}">${{ present: '✓', absent: '✕', excused: '↻' }[x.status] || ''}</i>`).join('')}</div></div>` : ''}
        </div>
        ${spin ? `<small>🎡 Колесо цього тижня: <b>${esc(PRIZES[spin.prize]?.t || '')}</b></small>` : ''}
        ${refLine(n, st)}
        ${pRefLine(n, st)}
      </div>
      <div class="sb-bal rem"><strong>${r}</strong><small>з ${st.paid || 0} оплачених</small>
        <button type="button" class="sb-pay${dr === 'pay' ? ' on' : ''}" data-drw="pay" data-n="${esc(n)}">💳 Оплата</button>
        ${r <= 3 && (st.paid || 0) > 0 && !st.paused ? `<button class="ghost link-btn warnbtn" data-msg="remind" data-name="${esc(n)}">💬 Нагадати</button>` : ''}
        ${sure.arch === n ? `<button class="ghost link-btn danger sure" data-archive="${esc(n)}">Точно? Перенести в «Завершили навчання»</button>`
          : `<button class="rem-del" data-archive="${esc(n)}" title="Перенести в «Завершили навчання»">🗑 Видалити</button>`}</div>
      <div class="sb-dock">
        ${D('👤', 'Профіль', `data-prof="${esc(n)}" title="Усе про учня на одному екрані"`)}
        ${D('📚', 'Усі ДЗ', `data-hwall="${esc(n)}" title="Що здав, що ні"`)}
        ${tok ? D('💬', 'Чат', `data-chatwith="${esc(n)}"`) + `<a class="sb-d" href="?s=${esc(tok)}" target="_blank" rel="noopener" title="Відкрити особисту сторінку учня"><span>↗</span>Кабінет</a>` + D('🔗', 'Лінк', `data-link="${esc(n)}" title="Скопіювати посилання для учня"`)
          : D('➕', 'Кабінет', `data-link="${esc(n)}" title="Створити особисту сторінку й скопіювати посилання"`)}
        ${myPhotos.length ? D('📷', `Фото ${myPhotos.length}`, `data-photos="${esc(n)}"`, fresh ? ' fresh' : '') : ''}
        ${D('🎂', st.bday ? wdBday(st.bday) : 'ДН', `data-bday="${esc(n)}" title="День народження — нагадаю за тиждень"`, st.bday ? ' has' : '')}
        <i class="sb-sep"></i>
        ${parOk ? D('👪', 'Батьки', `data-drw="par" data-n="${esc(n)}"`, dr === 'par' ? ' on' : '') : ''}
        ${D('📊', 'Звіт', `data-report="${esc(n)}" title="Сторінка-звіт за місяць для батьків"`)}
        ${D('📝', `Роботи${wk ? ' · ' + wk : ''}`, `data-works="${esc(n)}"`)}
        ${D('🏅', 'Медалі', `data-awards="${esc(n)}"`)}
        ${D('🎓', `Сертиф.${(st.certs || []).length ? ' · ' + st.certs.length : ''}`, `data-cert="${esc(n)}"`)}
        ${D('🗺', st.map ? `Світ ${Math.min(st.map.w + 1, 7)}${st.map.w >= 7 ? ' ✓' : ''}` : 'Карта', `data-kmap="${esc(n)}" title="Скільки світів карти навчання учень уже пройшов"`, st.map ? ' has' : '')}
        <i class="sb-sep"></i>
        ${tok ? D('🖍', 'Дошка', `data-board="${esc(n)}" title="Спільна дошка — учень бачить наживо"`) + D('💻', 'Код', `data-codeview="${esc(n)}" title="Що учень пише в «Додатках» — наживо"`) : ''}
        ${D('🌐', st.pid ? 'Портфоліо' : '+ Портфоліо', `data-folio="${esc(n)}" title="Публічна сторінка з роботами, медалями й сертифікатами"`)}
        ${D('⚙️', 'Ще', `data-drw="more" data-n="${esc(n)}"`, dr === 'more' ? ' on' : '')}
      </div>
      <div class="sb-drw sb-d-pay">
        <div class="packs">${PACKS.map((p, i) => `<button class="pack" data-pack="${i}" data-name="${esc(n)}"><b>+${p.n}</b><small>${money(packSum(n, p))}</small></button>`).join('')}</div>
        <form class="topup" data-name="${esc(n)}">
          <input name="n" type="number" min="-200" max="200" placeholder="уроків" aria-label="Уроків">
          <input name="sum" type="number" min="0" step="10" placeholder="₴" aria-label="Сума, грн">
          <button class="ghost" aria-label="Додати оплату">+</button>
        </form>
        <div class="act-btns">
          <button class="ghost link-btn${st.price20 ? ' has' : ''}" data-price20="${esc(n)}" title="Індивідуальна ціна пакета 20 уроків">🏷 ${st.price20 ? `Своя ціна +20: ${money(st.price20)}` : 'Своя ціна +20'}</button>
          <button class="ghost link-btn${st.paused ? ' has' : ''}" data-pause="${esc(n)}" title="Тимчасово не займається — перенести в кінець списку">${st.paused ? '▶ Повернути з паузи' : '⏸ Пауза'}</button>
          <button class="ghost link-btn${frz ? ' has' : ''}" data-freeze="${esc(n)}">❄️ ${frz ? `Заморожено до ${shortDate(st.freeze.to)}` : 'Заморозити'}</button>
        </div>
      </div>
      ${parOk ? `<div class="sb-drw sb-d-par"><div class="act-btns">
        <a class="ghost link-btn" href="?g=${esc(st.ptok)}" target="_blank" rel="noopener" title="Відкрити кабінет батьків">👪 Кабінет батьків ↗</a>
        <button class="ghost link-btn" data-plink="${esc(n)}" title="Скопіювати посилання для батьків">🔗 Посилання</button>
        <button class="ghost link-btn" data-chatwith="g:${esc(n)}">💬 Чат з батьками</button>
      </div></div>` : ''}
      <div class="sb-drw sb-d-more"><div class="act-sel">
        <label class="aud-sel course-sel" title="Курс, який учень зараз проходить"><select data-course="${esc(n)}" aria-label="Поточний курс"><option value="">📘 Курс: ?</option>${COURSES.map(c => `<option${st.course === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}${st.course && !COURSES.includes(st.course) ? `<option selected>${esc(st.course)}</option>` : ''}</select></label>
        <label class="aud-sel" title="На яку сторінку balanstudy.com.ua йдуть відгуки учня"><select data-aud="${esc(n)}" aria-label="Вікова група">${AUDS.map(([v, t]) => `<option value="${v}"${(st.aud || '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      </div></div>
    </div></article>`;
  };
  const top = stuFilter === 'all' && !q;
  const testBox = !top ? '' : testN ? `<section class="test-stu"><p class="test-k">🧪 Тестовий учень <small>твій кабінет для перевірки: роби тут усе, що й учні. Не потрапляє в статистику, дохід, нагадування про оплату й відгуки на сайті</small></p>${card(testN)}</section>`
    : `<section class="test-stu test-new"><p class="test-k">🧪 Тестовий учень <small>окремий кабінет, щоб перевіряти все очима учня, — без впливу на статистику й дохід</small></p><button class="ghost" id="mkTest">+ Створити тестового учня</button></section>`;
  $('#students').innerHTML = testBox + (top ? dueBox : '') + (shown.length ? '' : '<p class="empty">Нікого не знайдено</p>') + shown.sort((a, b) => rem(a) - rem(b)).map(card).join('')
    + (pausedN.length ? `<section class="pause-box"><p class="pause-k">⏸ Тимчасово не займаються · ${pausedN.length} <small>не потрапляють у нагадування про оплату; натисни «▶ Повернути з паузи», коли учень повернеться</small></p>
      ${pausedN.map(n => `<p class="pause-since">${esc(n)} — на паузі з ${shortDate(students[n].paused)}</p>${card(n)}`).join('')}</section>` : '') + archivedHtml();
}
// Підтвердження видалення: друге натискання протягом 8 с (стан живе поза розміткою, бо список перемальовується)
const sure = {};
const askSure = (kind, n) => { sure[kind] = n; clearTimeout(sure.t); sure.t = setTimeout(() => { sure.arch = sure.purge = null; render(); }, 8000); render(); };
let archOpen = false;
const slotName = k => { const [d, h] = k.split('-'); return `${SHORT[d]} ${pad(h)}:00`; };
function archivedHtml() {
  const list = Object.keys(students).filter(isArchived).sort((a, b) => a.localeCompare(b, 'uk'));
  if (!list.length) return '';
  return `<div class="arch"><button class="arch-head" data-archtoggle aria-expanded="${archOpen}">🎓 Завершили навчання · ${list.length} <i>${archOpen ? '▴' : '▾'}</i></button>
    ${archOpen ? list.map(n => { const st = students[n]; return `<div class="arch-row">${faceOf(n)}
      <div class="who"><b>${esc(n)}</b><small>завершив(ла) ${longDate(st.archived)} ${st.archived.slice(0, 4)}${(st.certs || []).length ? ` · 🎓 ${st.certs.length}` : ''}${(st.archivedSlots || []).length ? ` · був(ла) у розкладі: ${st.archivedSlots.map(slotName).join(', ')}` : ''}</small></div>
      <div class="arch-act"><button class="ghost link-btn" data-restore="${esc(n)}">↩ Повернути</button>
        ${sure.purge === n ? `<button class="ghost link-btn danger sure" data-purge="${esc(n)}">Так, стерти все: відмітки, оплати (дохід у статистиці зменшиться), чат, ДЗ, фото, портфоліо</button>`
          : `<button class="ghost link-btn danger" data-purge="${esc(n)}">🗑 Видалити назавжди</button>`}</div></div>`; }).join('') : ''}</div>`;
}
// Крок 1: «Завершив навчання» — прибираємо зі списку й постійного розкладу (слоти запам'ятовуємо для «Повернути»)
async function archiveStudent(n) {
  const slots = Object.entries(lessons).filter(([, v]) => v === n).map(([k]) => k), bt = F.writeBatch(db);
  slots.forEach(k => bt.delete(F.doc(db, 'lessons', k)));
  bt.set(F.doc(db, 'students', n), { name: n, archived: iso(new Date()), archivedSlots: slots }, { merge: true });
  await bt.commit();
  toast(`${n} — у «Завершили навчання»`);
}
async function restoreStudent(n) {
  const st = students[n] || {}, bt = F.writeBatch(db), busy = [];
  for (const k of st.archivedSlots || []) lessons[k] ? busy.push(k) : bt.set(F.doc(db, 'lessons', k), { student: n });
  bt.set(F.doc(db, 'students', n), { archived: F.deleteField(), archivedSlots: F.deleteField() }, { merge: true });
  await bt.commit();
  toast(busy.length ? `${n} повернуто. Слоти, вже зайняті іншими, не відновлено: ${busy.map(slotName).join(', ')}` : `${n} повернуто до списку учнів`);
}
// ✏️ Перейменування: ім'я — це id учня, тож переносимо документ students і всі записи, що посилаються на ім'я.
// Кабінет, батьки, портфоліо й відгуки прив'язані до коду (token) — їх ім'я оновить звичайна синхронізація.
const nameErr = (nw, old) => !nw ? 'Ім’я не може бути порожнім' : nw.length > 60 ? 'Задовге ім’я (до 60 символів)' : /[\/]/.test(nw) ? 'Без символу /' : /^\.\.?$|^__.*__$/.test(nw) ? 'Недопустиме ім’я'
  : nw !== old && Object.keys(students).some(k => k.toLowerCase() === nw.toLowerCase() && k !== old) ? 'Учень з таким ім’ям уже є' : '';
console.assert(nameErr('', 'A') && nameErr('a/b', 'A') && !nameErr('Марина', 'A'), 'nameErr()');
async function renameStudent(old, nw) {
  const snap = await F.getDoc(F.doc(db, 'students', old)), ops = [];
  ops.push(b => b.set(F.doc(db, 'students', nw), { ...(snap.exists() ? snap.data() : students[old]), name: nw }));
  Object.entries(lessons).forEach(([k, v]) => v === old && ops.push(b => b.update(F.doc(db, 'lessons', k), { student: nw })));
  for (const [coll, map] of [['attendance', attendance], ['payments', payments], ['changes', changes]])
    Object.entries(map).forEach(([id, x]) => x.student === old && ops.push(b => b.update(F.doc(db, coll, id), { student: nw })));
  // нотатки: id = «дата_ім'я» — створюємо під новим id і видаляємо старі
  Object.entries(notes).forEach(([id, x]) => { if (x.student !== old) return; const { id: _, ...data } = x;
    ops.push(b => b.set(F.doc(db, 'notes', id.startsWith(x.date + '_') ? `${x.date}_${nw}` : id), { ...data, student: nw }));
    if (id.startsWith(x.date + '_')) ops.push(b => b.delete(F.doc(db, 'notes', id))); });
  ops.push(b => b.delete(F.doc(db, 'students', old))); // старий документ — останнім, щоб при збої учень не зник
  for (let i = 0; i < ops.length; i += 400) { const b = F.writeBatch(db); ops.slice(i, i + 400).forEach(f => f(b)); await b.commit(); }
  for (const k of Object.keys(synced)) if (k.endsWith(old)) delete synced[k];
}
// Крок 2: повне видалення з бази — учень, відмітки, оплати, нотатки, розклад, кабінет з усім вмістом, портфоліо
async function purgeStudent(n) {
  const st = students[n] || {}, refs = [F.doc(db, 'students', n)];
  const own = (coll, map) => Object.entries(map).forEach(([id, x]) => x.student === n && refs.push(F.doc(db, coll, id)));
  own('attendance', attendance); own('payments', payments); own('notes', notes); own('changes', changes);
  Object.entries(lessons).forEach(([k, v]) => v === n && refs.push(F.doc(db, 'lessons', k)));
  const all = async (...path) => (await F.getDocs(F.collection(db, ...path))).forEach(d => refs.push(d.ref));
  if (st.token) {
    for (const c of ['photos', 'photoData', 'messages', 'msgData', 'notifs', 'subs', 'subData', 'spins', 'ratings', 'presence', 'avatar', 'tree', 'gifts', 'vids', 'vidData', 'notebook', 'mood', 'frz', 'drafts', 'hints']) await all('public', st.token, c);
    refs.push(F.doc(db, 'public', st.token));
  }
  if (st.pid) { await all('portfolio', st.pid, 'works'); refs.push(F.doc(db, 'portfolio', st.pid)); }
  if (st.ptok) { for (const c of ['messages', 'msgData']) await all('parents', st.ptok, c); refs.push(F.doc(db, 'parents', st.ptok)); }
  for (let i = 0; i < refs.length; i += 400) { // у пакеті Firestore до 500 операцій
    const bt = F.writeBatch(db);
    refs.slice(i, i + 400).forEach(r => bt.delete(r));
    await bt.commit();
  }
  toast(`${n} повністю видалено з бази`);
}

// ----- Статистика -----
function monthStats(m) {
  const at = Object.values(attendance).filter(x => x.date.startsWith(m) && !isTest(x.student));
  const ch = Object.values(changes).filter(x => x.date.startsWith(m) && !isTest(x.student));
  const held = at.filter(x => x.status === 'present');
  const charged = at.filter(x => CHARGED.includes(x.status)).length;
  return {
    income: Object.values(payments).filter(p => p.date.startsWith(m) && !isTest(p.student)).reduce((s, p) => s + (p.amount || 0), 0),
    held: held.length,
    makeup: held.filter(x => x.kind === 'makeup').length,
    extra: held.filter(x => x.kind === 'extra').length,
    absent: at.filter(x => x.status === 'absent').length,
    absentPct: charged ? Math.round(at.filter(x => x.status === 'absent').length / charged * 100) : 0,
    byMe: ch.filter(x => x.kind === 'makeup').length,
    byStudent: ch.filter(x => x.kind === 'moved').length,
    cancelled: ch.filter(x => x.kind === 'cancel' && !x.to).length,
    extraPlanned: ch.filter(x => x.kind === 'extra').length,
    ...avgRating(realRatings().filter(x => x.date.startsWith(m))),
  };
}
const monthName = m => new Date(m + '-15T12:00').toLocaleDateString('uk', { month: 'long', year: 'numeric' });
const shiftMonth = (m, n) => { const d = new Date(m + '-15T12:00'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };

// Середня ціна одного уроку учня за його оплатами (зі знижками, своєю ціною й безкоштовними); немає оплат — пакет на 10
const pplOf = n => { const ps = Object.values(payments).filter(p => p.student === n && p.lessons > 0), l = ps.reduce((a, p) => a + p.lessons, 0);
  const p10 = PACKS.find(p => p.n === 10); return l ? ps.reduce((a, p) => a + (p.amount || 0), 0) / l : p10 ? packSum(n, p10) / 10 : 0; };
// Скільки учень, найімовірніше, заплатить наступного разу: як минулого разу (абонемент), інакше пакет на 10
const nextPayOf = n => { const last = Object.values(payments).filter(p => p.student === n && p.lessons > 1).sort((a, b) => b.date.localeCompare(a.date))[0];
  const p10 = PACKS.find(p => p.n === 10); return last ? last.amount || 0 : p10 ? packSum(n, p10) : 0; };
// Хто за розкладом має поповнити абонемент до кінця місяця і на яку суму
function incomeForecast(rem, fl = futureLessons()) {
  const list = [];
  for (const n of allNames()) {
    if (isTest(n) || isPaused(n) || !(students[n]?.paid > 0)) continue;
    const r = rem(n), f = payForecast(r, fl[n]);
    if (r <= 0 || f.due?.dt.startsWith(monthKey())) list.push({ n, sum: nextPayOf(n), due: r <= 0 ? null : f.due.dt });
  }
  return { list, sum: list.reduce((a, x) => a + x.sum, 0) };
}
// Реальна ціна години за місяць: вартість проведених і списаних уроків ÷ години роботи (пробні — безкоштовні години)
function hourRate(m) {
  const att = Object.values(attendance).filter(x => x.date.startsWith(m) && !isTest(x.student));
  const earned = att.filter(x => CHARGED.includes(x.status)).reduce((a, x) => a + pplOf(x.student), 0);
  const trials = Object.values(changes).filter(c => c.kind === 'trial' && c.done && (c.date || '').startsWith(m)).length;
  const hours = att.filter(x => x.status === 'present').length + trials, p10 = PACKS.find(p => p.n === 10);
  return { earned, hours, trials, rate: hours ? earned / hours : 0, nominal: p10 ? p10.sum / 10 : 0 };
}
function spSide(rem) {
  const fl = futureLessons(), rows = allNames().filter(n => !isTest(n) && !isPaused(n) && (students[n]?.paid || 0) > 0)
    .map(n => { const r = rem(n), f = payForecast(r, fl[n]); return { n, r, ...f, key: r <= 0 ? '0' : f.due ? f.due.dt : f.last ? f.last.dt : '9' }; })
    .sort((a, b) => a.key.localeCompare(b.key) || a.r - b.r);
  if (!rows.length) return '';
  const d = x => { const p = parseIso(x.dt); return `${p.getDate()} ${p.toLocaleDateString('uk', { month: 'short' }).replace('.', '')}`; };
  return `<aside class="sp-side"><h4>📅 Коли закінчиться абонемент</h4><p class="sp-hint">За поточним розкладом, з переносами й заморозками</p><ol>${rows.map(x => `<li class="${x.r <= 0 ? 'sp-bad' : x.r <= 2 ? 'sp-warn' : ''}">
    ${faceOf(x.n)}<div><b><button class="sp-name" data-prof="${esc(x.n)}">${esc(x.n)}</button></b><small>${x.r <= 0 ? `оплачені заняття закінчились${x.due ? ` · наступне ${d(x.due)}` : ''}` : `залишилось ${x.r} · останнє ${x.last ? d(x.last) : 'поза 3 міс.'}`}</small></div>
    <div class="sp-act"><span class="sp-due">${x.r <= 0 ? 'оплата зараз' : x.due ? `оплата до ${d(x.due)}` : '—'}</span>${x.r <= 3 ? `<button class="sp-rem" data-sprem="${esc(x.n)}" title="Скопіювати нагадування батькам з датою й сумою">Нагадати</button>` : ''}</div></li>`).join('')}</ol></aside>`;
}
// 👤 Профіль учня одним екраном: відвідування за пів року, ДЗ і роботи, карта, теми, важкі теми, оплати
function openProfile(n) {
  const st = students[n] || {}, recs = recordsBy()[n] || [], r = remaining(st.paid, recs), f = payForecast(r, futureLessons()[n]), pr = progress(recs);
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(monthKey(), i - 5));
  const mo = months.map(m => { const xs = recs.filter(x => x.date.startsWith(m)); return { m, p: xs.filter(x => x.status === 'present').length, a: xs.filter(x => x.status === 'absent').length, e: xs.filter(x => x.status === 'excused').length }; });
  const mx = Math.max(1, ...mo.map(x => x.p + x.a + x.e));
  const ns = notesOf(n), mine = Object.values(subs).filter(x => x.token === st.token), byHw = {};
  for (const x of mine) if (!byHw[x.hw] || ms(x.created) > ms(byHw[x.hw].created)) byHw[x.hw] = x;
  const given = ns.filter(x => x.homework && x.date >= months[0]), sent = given.filter(x => byHw[x.date]), okHw = given.filter(x => byHw[x.date]?.status === 'ok');
  const works = Object.entries(st.works || {}).map(([id, w]) => ({ id, ...w, sub: byHw[id] })).sort((a, b) => b.date.localeCompare(a.date));
  const scored = works.filter(w => w.sub?.score != null), avg = scored.length ? scored.reduce((a, w) => a + w.sub.score / (w.max || 12), 0) / scored.length : null;
  const hard = [...ns.filter(x => byHw[x.date]?.status === 'redo' && x.topic).map(x => x.topic), ...works.filter(w => w.sub && (w.sub.status === 'redo' || (w.sub.score != null && w.sub.score < (w.max || 12) * .7))).map(w => w.topic || 'Робота')];
  const ml = typeof kMapLessons === 'function' ? kMapLessons({ present: pr.present, map: st.map, test: st.test }) : pr.present, wi = Math.min(Math.floor(ml / 6), 7), worlds = typeof kMapOf === 'function' ? kMapOf(st.course) : [];
  const pays = Object.values(payments).filter(p => p.student === n).sort((a, b) => b.date.localeCompare(a.date));
  const dlg = $('#profDlg');
  dlg.innerHTML = `<form method="dialog" class="pf">
    <header class="pf-hd">${faceOf(n)}<div><h3>${esc(n)}</h3><p>${st.course ? esc(st.course) : 'Курс не вказано'}${st.aud ? ' · ' + esc(AUDS.find(a => a[0] === st.aud)?.[1] || '') : ''}${st.bday ? ` · 🎂 ${wdBday(st.bday)}` : ''}</p></div><button class="x" value="close" aria-label="Закрити">✕</button></header>
    <div class="pf-kpi">
      <div><small>Абонемент</small><b class="${r <= 0 ? 'bad' : r <= 2 ? 'warn' : ''}">${r}</b><span>${f.due ? `оплата до ${shortDate(f.due.dt)}` : r <= 0 ? 'оплата зараз' : 'залишилось'}</span></div>
      <div><small>Уроків усього</small><b>${pr.present}</b><span>поспіль ${pr.streak}, рекорд ${pr.best}</span></div>
      <div class="pf-kpi-go" data-hwall="${esc(n)}" role="button" tabindex="0" title="Відкрити всі ДЗ"><small>ДЗ за пів року ›</small><b>${given.length ? Math.round(sent.length / given.length * 100) : 0}%</b><span>здано ${sent.length} з ${given.length}, зараховано ${okHw.length}</span></div>
      <div><small>Карта</small><b>${wi >= 7 ? '👾' : 'Світ ' + (wi + 1)}</b><span>${wi >= 7 ? 'бос-екзамен' : esc(worlds[wi] || '')}</span></div>
    </div>
    <section class="pf-att"><h4>Відвідування за пів року</h4>${mo.every(x => !(x.p + x.a + x.e)) ? '<p class="pf-mute">Відміток за пів року ще немає</p>' : `<div class="pf-bars">${mo.map(x => `<div title="був ${x.p}, пропуски ${x.a}, перенесено ${x.e}"><div class="pf-col"><i class="p" style="height:${x.p / mx * 100}%"></i><i class="a" style="height:${x.a / mx * 100}%"></i><i class="e" style="height:${x.e / mx * 100}%"></i></div><small>${new Date(x.m + '-15T12:00').toLocaleDateString('uk', { month: 'short' }).replace('.', '')}</small><b>${x.p}</b></div>`).join('')}</div>
      <p class="pf-leg"><span class="p"></span>був <span class="a"></span>пропуск <span class="e"></span>перенос</p>`}</section>
    <div class="pf-two">
      <section><h4>Останні теми</h4>${ns.length ? `<ol class="pf-l">${ns.slice(0, 8).map(x => `<li><time>${shortDate(x.date)}</time>${esc(x.topic || '—')}${x.homework ? ` <em class="pf-hw pf-hw-${byHw[x.date]?.status || 'none'}">${byHw[x.date] ? ST_LABEL[byHw[x.date].status] : 'ДЗ не здано'}</em>` : ''}</li>`).join('')}</ol>` : '<p class="pf-mute">Нотаток ще немає</p>'}</section>
      <section><h4>Даються важче</h4>${hard.length ? `<ul class="pf-l">${[...new Set(hard)].slice(0, 6).map(t => `<li>⚠️ ${esc(t)}</li>`).join('')}</ul>` : '<p class="pf-mute">Усе йде рівно: ні доопрацювань, ні низьких балів</p>'}
        <h4>Роботи</h4>${works.length ? `<ul class="pf-l">${works.slice(0, 5).map(w => `<li>${WORK[w.type]?.[0] || '🛠'} ${esc(w.topic || '')} · ${w.sub ? (w.sub.score != null ? `${w.sub.score} з ${w.max || 12}` : ST_LABEL[w.sub.status]) : 'не здано'}</li>`).join('')}</ul>${avg != null ? `<p class="pf-mute">Середній результат ${Math.round(avg * 100)}%</p>` : ''}` : '<p class="pf-mute">Робіт ще не задавали</p>'}</section>
    </div>
    <footer class="pf-ft"><p class="pf-pay"><b>Оплати</b> ${pays.length ? `Усього ${money(pays.reduce((a, p) => a + (p.amount || 0), 0))} · остання ${shortDate(pays[0].date)} (${money(pays[0].amount || 0)}) · уроку в середньому ${money(Math.round(pplOf(n)))}` : 'Оплат ще не було'}</p>
    <div class="pf-act"><button type="button" class="ghost link-btn" data-hwall="${esc(n)}">📚 Усі ДЗ</button><button type="button" class="ghost link-btn" data-pfa="rem">📋 Нагадування про оплату</button><button type="button" class="ghost link-btn" data-pfa="rep">📊 Звіт батькам</button><button type="button" class="ghost link-btn" data-pfa="med">🏅 Медаль</button><button type="button" class="ghost link-btn" data-pfa="cert">🎓 Сертифікат</button><button type="button" class="ghost link-btn" data-pfa="lb">${st.lbHide ? '🏆 Показати в рейтингу' : '🙈 Сховати з рейтингу'}</button></div></footer>
  </form>`;
  dlg.onclick = e => { const a = e.target.closest('[data-pfa]')?.dataset.pfa; if (!a) return;
    if (a === 'rem') return copyText(msgRemind(n), 'Нагадування скопійовано — встав у месенджер');
    if (a === 'rep') return copyText(msgReport(n), 'Звіт скопійовано — встав у месенджер');
    if (a === 'lb') return run(F.setDoc(F.doc(db, 'students', n), { lbHide: st.lbHide ? F.deleteField() : true }, { merge: true }).then(() => { toast(st.lbHide ? 'Учня знову видно в рейтингу' : 'Учня сховано з рейтингу'); dlg.close(); }));
    dlg.close(); if (a === 'med') openAwards(n); if (a === 'cert') openCertIssue(n); };
  if (!dlg.open) dlg.showModal();
}
document.addEventListener('click', e => {
  const pf = e.target.closest('[data-prof]');
  if (pf && isTeacher) { e.preventDefault(); return openProfile(pf.dataset.prof); }
  const rm = e.target.closest('[data-sprem]');
  if (rm && isTeacher) return copyText(msgRemind(rm.dataset.sprem), `Нагадування для ${rm.dataset.sprem} скопійовано — встав у месенджер батькам`);
});
function renderStats(rem = (r => n => remaining(students[n]?.paid, r[n] || []))(recordsBy())) {
  $('#monthLabel').textContent = monthName(statMonth);
  const s = monthStats(statMonth);
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(statMonth, i - 5));
  const rows = months.map(m => ({ m, ...monthStats(m) }));
  const max = Math.max(1, ...rows.map(r => r.income));
  const absentTop = Object.entries(Object.values(attendance)
    .filter(x => x.status === 'absent' && !isTest(x.student) && x.date >= shiftMonth(statMonth, -2) && x.date.slice(0, 7) <= statMonth)
    .reduce((a, x) => (a[x.student] = (a[x.student] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).slice(0, 3);
  // Зарахування на абонемент за місяць: коли, хто, скільки уроків і грошей
  const pays = Object.entries(payments).map(([id, x]) => ({ id, ...x })).filter(x => x.date.startsWith(statMonth) && !isTest(x.student)).sort((a, b) => b.date.localeCompare(a.date));
  const pzKind = n => n === 20 ? 'k20' : n === 10 ? 'k10' : n === 1 ? 'k1' : 'kx';
  const pzSum = pays.reduce((a, x) => a + (x.amount || 0), 0), pzLes = pays.reduce((a, x) => a + Math.max(0, x.lessons || 0), 0);
  const pzMix = ['k20', 'k10', 'k1', 'kx'].map(k => [k, pays.filter(x => pzKind(x.lessons) === k).reduce((a, x) => a + (x.amount || 0), 0)]).filter(([, v]) => v > 0);
  const PZ_LBL = { k20: 'по 20', k10: 'по 10', k1: 'разові', kx: 'інші' };
  const payLog = !pays.length ? '' : `<section class="pz">
    <header class="pz-hd"><div><h4>💳 Зарахування на абонемент</h4><small>${pays.length} ${plural(pays.length, 'оплата', 'оплати', 'оплат')} · ${pzLes} ${plural(pzLes, 'урок', 'уроки', 'уроків')}</small></div><strong>${money(pzSum)}</strong></header>
    ${pzSum > 0 ? `<div class="pz-mix" role="img" aria-label="Звідки дохід">${pzMix.map(([k, v]) => `<i class="${k}" style="flex:${v}"></i>`).join('')}</div>
    <p class="pz-leg">${pzMix.map(([k, v]) => `<span class="${k}"><i></i>${PZ_LBL[k]} · ${money(v)}</span>`).join('')}</p>` : ''}
    <ul>${pays.map(x => { const d = parseIso(x.date); return `<li class="${pzKind(x.lessons)}">
      <time datetime="${esc(x.date)}"><b>${d.getDate()}</b>${d.toLocaleDateString('uk', { month: 'short' })}</time>
      ${faceOf(x.student)}
      <div class="pz-who"><b>${esc(x.student)}</b><span class="pz-pk">${x.lessons > 0 ? '+' : ''}${x.lessons || 0} ${plural(Math.abs(x.lessons || 0), 'урок', 'уроки', 'уроків')}</span>${x.disc != null ? `<span class="pz-disc">−${x.disc}%</span>` : ''}</div>
      <button class="pz-sum" data-payfix="${esc(x.id)}" title="Виправити суму">${money(x.amount || 0)}<i>✏️</i></button></li>`; }).join('')}</ul>
  </section>`;
  $('#statsBody').innerHTML = `<div class="sp-wrap"><div class="sp-main">
    <div class="st-top">
      <div class="hero-num"><small>Дохід за місяць</small><strong>${money(s.income)}</strong>
        <small>оплати, внесені цього місяця</small></div>
      <dl class="st-list">
        <div><dt>Проведено уроків</dt><dd>${s.held}</dd></div>
        <div><dt><i class="tag k-makeup">Відпрацювання</i> проведено</dt><dd>${s.makeup}</dd></div>
        <div><dt><i class="tag k-extra">Додаткові</i> проведено</dt><dd>${s.extra}</dd></div>
        <div><dt>Пропуски</dt><dd>${s.absent}<small> · ${s.absentPct}%</small></dd></div>
        <div><dt>Переніс я (відпрацювання)</dt><dd>${s.byMe}</dd></div>
        <div><dt>Переніс учень</dt><dd>${s.byStudent}</dd></div>
        <div><dt>Скасовано</dt><dd>${s.cancelled}</dd></div>
        <div><dt>⭐ Оцінка уроків</dt><dd>${s.rate ? s.rate.toFixed(1) : '—'}<small> · ${s.rated} ${plural(s.rated, 'відгук', 'відгуки', 'відгуків')}</small></dd></div>
      </dl>
    </div>
    ${(() => { const cur = statMonth === monthKey(), fc = cur ? incomeForecast(rem) : null, hr = hourRate(statMonth);
      const dd = x => x ? `до ${parseIso(x).getDate()}.${pad(parseIso(x).getMonth() + 1)}` : 'зараз';
      const tot = cur ? s.income + fc.sum : 0, gp = tot ? Math.round(s.income / tot * 100) : 0;
      const dlt = hr.nominal ? Math.round((hr.rate / hr.nominal - 1) * 100) : 0, top = Math.max(hr.rate, hr.nominal) * 1.2 || 1;
      return `<div class="sx">
        ${cur ? `<section class="sx-c sx-fc"><div class="sx-hd"><small>Очікується до кінця місяця</small><strong>${fc.sum ? '+' + money(fc.sum) : '—'}</strong></div>
          ${tot ? `<div class="sx-bar" role="img" aria-label="Отримано ${money(s.income)} з ≈ ${money(tot)}"><i style="width:${gp}%"></i><i class="sx-exp" style="width:${100 - gp}%"></i></div>
          <p class="sx-leg"><span><i></i>отримано ${money(s.income)}</span><span><i class="sx-exp"></i>очікується ${money(fc.sum)}</span><span class="sx-tot">разом ≈ ${money(tot)}</span></p>` : ''}
          ${fc.list.length ? `<ul class="sx-who">${[...fc.list].sort((x, y) => (x.due || '').localeCompare(y.due || '')).map(x => `<li><button class="sx-n" data-prof="${esc(x.n)}">${faceOf(x.n)}<span>${esc(x.n)}</span></button><em class="${x.due ? '' : 'now'}">${dd(x.due)}</em><b>${money(x.sum)}</b></li>`).join('')}</ul>`
            : '<p class="sx-empty">За розкладом цього місяця ніхто не має поповнювати абонемент</p>'}</section>` : ''}
        <section class="sx-c sx-hr"><div class="sx-hd"><small>Реальна ціна години</small><strong>${hr.hours ? money(Math.round(hr.rate)) : '—'}${hr.hours && hr.nominal ? ` <span class="sx-pill ${dlt < 0 ? 'down' : 'up'}">${dlt < 0 ? '−' : '+'}${Math.abs(dlt)}%</span>` : ''}</strong></div>
          ${hr.hours ? `${hr.nominal ? `<div class="sx-scale"><i style="width:${hr.rate / top * 100}%"></i><b style="left:${hr.nominal / top * 100}%"><span>номінал ${money(hr.nominal)}</span></b></div>` : ''}
          <dl class="sx-kv"><div><dt>годин роботи</dt><dd>${hr.hours}</dd></div><div><dt>пробних</dt><dd>${hr.trials}</dd></div><div><dt>зароблено</dt><dd>${money(Math.round(hr.earned))}</dd></div></dl>
          <p class="sx-note">Уроки за ціною абонементів зі знижками; пробні — безкоштовні години</p>` : '<p class="sx-empty">Ще немає проведених уроків</p>'}</section>
      </div>`; })()}
    ${payLog}
    <h4 class="sep">Дохід за 6 місяців</h4>
    <div class="bars" role="img" aria-label="Дохід по місяцях">
      ${rows.map(r => `<div class="bar${r.m === statMonth ? ' cur' : ''}" tabindex="0">
        <span class="tip">${money(r.income)} · ${r.held} уроків</span>
        <i style="height:${r.income / max * 100}%"></i>
        <small>${new Date(r.m + '-15T12:00').toLocaleDateString('uk', { month: 'short' })}</small></div>`).join('')}
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Місяць</th><th>Дохід</th><th>Проведено</th><th>Відпрац.</th><th>Додат.</th><th>Пропуски</th><th>Переноси</th><th>Оцінка</th></tr></thead>
      <tbody>${rows.slice().reverse().map(r => `<tr${r.m === statMonth ? ' class="cur"' : ''}><td>${monthName(r.m)}</td><td>${money(r.income)}</td><td>${r.held}</td><td>${r.makeup}</td><td>${r.extra}</td><td>${r.absent}</td><td>${r.byMe + r.byStudent}</td><td>${r.rate ? '★ ' + r.rate.toFixed(1) : '—'}</td></tr>`).join('')}</tbody>
    </table></div>
    ${reviewsHtml()}
    ${absentTop.length ? `<h4 class="sep">Найчастіше пропускають (3 міс.)</h4><p>${absentTop.map(([n, c]) => `<b>${esc(n)}</b> — ${c}`).join(' · ')}</p>` : ''}
    </div>${spSide(rem)}</div>`;
}

// Код запрошення дитини (refCode(token)) чи батьків (refCode(ptok)) → хто запросив
function refName(code) {
  for (const [n, st] of Object.entries(students)) {
    if (st.token && refCode(st.token) === code) return n;
    if (st.ptok && refCode(st.ptok) === code) return 'батьки ' + n;
  }
  return '';
}
// Картка учня: друзі за посиланням батьків і наступна знижка (кнопка записує оплату абонемента зі знижкою)
function pRefLine(n, st) {
  if (!st.ptok) return '';
  const fr = refFriends(refCode(st.ptok)), joined = fr.filter(([, c]) => c.result === 'yes').length, used = st.pdUsed || 0, left = pDiscLeft(joined, used);
  if (!fr.length && !used) return '';
  return `<small>👪 Друзі від батьків: ${fr.length}, займаються ${joined} · знижок використано ${used} з ${Math.min(joined, P_DISC.length)}</small>
    ${left.length ? `<button class="ghost link-btn warnbtn" data-pdisc="${esc(n)}">🎟 ${left[0] === 100 ? `+${P_PACK.n} безкоштовно` : `+${P_PACK.n} за ${money(pPrice(left[0]))} (−${left[0]}%)`}</button>` : ''}`;
}
const refFriends = code => Object.entries(changes).filter(([, c]) => c.kind === 'trial' && c.ref === code);
// Картка учня: друзі за його посиланням, зароблено/виплачено, кнопка «Виплатив»
function refLine(n, st) {
  if (!st.token) return '';
  const fr = refFriends(refCode(st.token)), joined = fr.filter(([, c]) => c.result === 'yes').length, paid = st.refPaid || 0, due = refEarned(joined) - paid;
  if (!fr.length && !paid) return '';
  return `<small>🎁 Друзі: ${fr.length}, займаються ${joined} · заробив(ла) ${money(refEarned(joined))}, виплачено ${money(paid)}</small>
    ${due > 0 ? `<button class="ghost link-btn warnbtn" data-refpay="${esc(n)}" data-sum="${due}">💸 Виплатив ${money(due)}</button>` : ''}`;
}
function renderRequests() {
  const list = Object.entries(requests).sort((a, b) => (a[1].date + pad(a[1].hour)).localeCompare(b[1].date + pad(b[1].hour)));
  $('#reqCount').hidden = !list.length;
  $('#reqCount').textContent = list.length;
  $('#requests').innerHTML = list.length ? list.map(([id, r]) => `
    <div class="req">
      <span class="avatar" style="--h:${hue(r.name)}">${esc(r.name[0] || '?')}</span>
      <div class="who"><b>${esc(r.name)}</b>
        <small>${DAYS[dayIdx(parseIso(r.date))]}, ${longDate(r.date)} · ${pad(r.hour)}:00 · ${{ regular: 'щотижня', once: 'разово', trial: '🎁 пробний урок' }[r.type] || ''}</small>
        ${r.contact ? `<small>📞 ${esc(r.contact)}</small>` : ''}${r.ref ? `<small>🎁 Від друга: ${esc(refName(r.ref) || 'код ' + r.ref)}</small>` : ''}${r.note ? `<small>${esc(r.note)}</small>` : ''}</div>
      <div class="req-actions"><button class="ghost danger" data-req="${id}" data-act="no">Відхилити</button><button class="primary" data-req="${id}" data-act="yes">Прийняти</button></div>
    </div>`).join('') : '<p class="empty">Нових заявок немає. Учні залишають їх через кнопку «Вільні вікна» або «Пробний урок».</p>';
  const trials = Object.entries(changes).filter(([, c]) => c.kind === 'trial')
    .sort((a, b) => (b[1].date + pad(b[1].hour)).localeCompare(a[1].date + pad(a[1].hour)));
  renderTrials(trials);
}

// Вкладка «🎁 Пробні»: підсумок і всі пробні — заплановані зверху
function renderTrials(trials) {
  const plan = trials.filter(([, c]) => !c.done), done = trials.filter(([, c]) => c.done), yes = done.filter(([, c]) => c.result === 'yes').length;
  $('#trialCount').hidden = !plan.length;
  $('#trialCount').textContent = plan.length;
  const list = [...plan.reverse(), ...done];
  $('#trials').innerHTML = `<div class="trial-sum"><div><b>${plan.length}</b><small>заплановано</small></div><div><b>${done.length}</b><small>проведено</small></div>
      <div><b>${yes}</b><small>продовжили${done.length ? ` · ${Math.round(yes / done.length * 100)}%` : ''}</small></div></div>`
    + (list.length ? list.map(([id, c]) => `
    <div class="req">
      <span class="avatar" style="--h:${hue(c.student)}">${esc(c.student[0] || '?')}</span>
      <div class="who"><b>${esc(c.student)}</b>
        <small>${DAYS[dayIdx(parseIso(c.date))]}, ${longDate(c.date)} · ${pad(c.hour)}:00 · ${c.done ? TRIAL_RES[c.result] || 'проведено' : 'заплановано'}</small>
        ${c.note ? `<small>${esc(c.note)}</small>` : ''}${c.ref ? `<small>🎁 Порадив(ла): ${esc(refName(c.ref) || 'код ' + c.ref)}</small>` : ''}</div>
      <div class="req-actions"><button class="ghost" data-trial="${id}">${c.done ? 'Змінити' : 'Підсумок'}</button></div>
    </div>`).join('') : '<p class="empty">Ще не було пробних. Додай через клітинку розкладу («+ Пробний») або прийми заявку з кнопки «🎁 Пробний урок».</p>');
}
$('#trials').onclick = e => { const t = e.target.closest('[data-trial]'); if (t) openTrial(t.dataset.trial); };

// ----- Готові повідомлення батькам (копіюються в буфер) -----
const lessonsWord = n => plural(n, 'заняття', 'заняття', 'занять');
function msgRemind(n) {
  const r = remaining(students[n]?.paid, recordsBy()[n] || []), f = payForecast(r, futureLessons()[n]);
  const dd = x => `${DAYS[dayIdx(parseIso(x.dt))].toLowerCase()}, ${longDate(x.dt)}`;
  return `Добрий день! 😊\nНагадую, що в абонементі ${n} ${r > 0 ? `залишилось ${r} ${lessonsWord(r)}` : 'заняття вже закінчились'}.\n` +
    (f.last ? `Останнє оплачене заняття — ${dd(f.last)}.\n` : '') +
    (f.due ? `Щоб наступне заняття (${dd(f.due)}) відбулося без перерви, оплатіть, будь ласка, абонемент до цього дня:\n` : `Щоб продовжити навчання без перерви, можна оплатити наступний абонемент:\n`) +
    PACKS.filter(p => p.n > 1).map(p => `• ${p.n} занять — ${money(packSum(n, p))} (${money(packSum(n, p) / p.n)} за заняття)`).join('\n') +
    `\nДякую! 🙌`;
}
function msgReport(n, m = iso(new Date()).slice(0, 7)) {
  const recs = recordsBy()[n] || [];
  const at = recs.filter(x => x.date.startsWith(m));
  const held = at.filter(x => x.status === 'present').length, abs = at.filter(x => x.status === 'absent').length;
  const topics = notesOf(n).filter(x => x.date.startsWith(m) && x.topic).reverse().map(x => `• ${x.topic}`);
  const r = remaining(students[n]?.paid, recs), pr = progress(recs);
  return `Добрий день! 😊\nЗвіт за ${new Date(m + '-15T12:00').toLocaleDateString('uk', { month: 'long' })} — ${n}\n` +
    `✅ Проведено: ${held} ${lessonsWord(held)}\n` + (abs ? `❌ Пропусків: ${abs}\n` : '') +
    (pr.streak >= 3 ? `🔥 ${pr.streak} ${lessonsWord(pr.streak)} поспіль без пропусків\n` : '') +
    (topics.length ? `📚 Що вивчили:\n${topics.join('\n')}\n` : '') +
    `🎟 Залишилось в абонементі: ${r} ${lessonsWord(r)}`;
}
async function copyText(text, ok) {
  try { await navigator.clipboard.writeText(text); toast(ok); }
  catch { $('#copyArea').value = text; $('#copyDlg').showModal(); $('#copyArea').select(); }
}

// Особисті сторінки: копія потрібних даних у public/{код}; читати можна лише знаючи код
// індекс нотаток за учнем: перебудовується лише коли прийшов новий знімок notes (snapshot завжди дає новий обʼєкт)
let notesIdx = {}, notesSrc = null;
const notesOf = n => {
  if (notesSrc !== notes) {
    notesSrc = notes; notesIdx = {};
    for (const x of Object.values(notes)) (notesIdx[x.student] ||= []).push(x);
    for (const l of Object.values(notesIdx)) l.sort((a, b) => b.date.localeCompare(a.date));
  }
  return notesIdx[n] || [];
};
const synced = {};
function syncPublic(recs, rem) {
  // play.js ще не завантажився (стара сторінка з кешу + новий app.js) — нічого не пишемо, щоб не стерти сезонні очки; оновлення сторінки виправить
  if (!syncPublic.ready || typeof ssNow !== 'function') return;
  // comm.js: без нього чи до свіжих лайків XP за лайки був би 0 — не пишемо, щоб не занизити XP і монети
  if (typeof pjReady !== 'function' || !pjReady()) return;
  for (const [n, st] of Object.entries(students)) {
    if (st.pid) syncFolio(n, st, recs);
    if (!st.token) continue;
    const pr = progress(recs[n] || []), g = growthOf(n, recs);
    // сезон: досвід на старт сезону запам'ятовуємо один раз (уперше — мінус уроки цього сезону)
    const ss = ssNow(); let sb = st.sb?.s === ss.key ? st.sb.xp : null;
    if (sb == null) { const t = attTotals(recs[n] || []); sb = Math.max(0, g.xp - XP.lesson * ((t.m[ss.key] || 0) + (t.m[ss.m2] || 0)));
      if (!synced['sb' + n + ss.key]) { synced['sb' + n + ss.key] = 1; run(F.setDoc(F.doc(db, 'students', n), { sb: { s: ss.key, xp: sb } }, { merge: true })); } }
    const data = { name: n, paid: st.paid || 0, remaining: rem(n),
      history: (recs[n] || []).slice(0, 30).map(x => ({ id: x.id, date: x.date, hour: x.hour ?? null, status: x.status, kind: x.kind || 'regular' })),
      notes: notesOf(n).slice(0, 20).map(x => ({ date: x.date, topic: x.topic || '', homework: x.homework || '' })),
      streak: pr.streak, present: pr.present, best: pr.best, yr: yearSum(recs[n] || []), tot: attTotals(recs[n] || []), badges: st.badges || [], certs: st.certs || [], pid: st.pid || '', pubWorks: st.pubWorks || [], refPaid: st.refPaid || 0, lk: pjLikeN(st.token), aud: st.aud || '', course: st.course || '', freeze: st.freeze || null, test: !!st.test, map: st.map || null,
      sp: st.test ? SS_STEP * SS_TIERS : Math.max(0, g.xp - sb), cx: st.cx || {}, // сезонні очки й картки після обмінів (play.js)
      xpc: Math.floor(g.xp / 5) + (st.test ? 100000 : 0), // Balan Coins за досвід (1 за 5 XP) — рахує викладач, правила гаманця їм довіряють
      works: Object.entries(st.works || {}).sort((a, b) => b[1].date.localeCompare(a[1].date)).map(([id, w]) => ({ id, ...w })), reports: Object.keys(st.reports || {}).sort().slice(-3) };
    // у дорослих немає кабінету батьків — історію оплат і свою ціну бачать у власному кабінеті
    if (st.aud === 'adults') { data.pays = Object.values(payments).filter(p => p.student === n).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40)
      .map(p => ({ date: p.date, lessons: p.lessons || 0, amount: p.amount || 0, disc: p.disc || 0 })); data.price20 = st.price20 || 0; }
    const json = JSON.stringify(data);
    if (synced[st.token] === json) continue;
    synced[st.token] = json;
    run(F.setDoc(F.doc(db, 'public', st.token), data));
  }
  syncParents(recs, rem);
  syncBoard(recs);
  plSettle(recs);
  pjSettle();
  // учень сам видалив роботу з портфоліо — прибираємо копію; лише за свіжим знімком із сервера, не з кешу (інакше зітремо живі роботи)
  if (photosFresh) for (const [n, st] of Object.entries(students)) for (const id of st.pubWorks || [])
    if (st.pid && st.token && !photos[id] && !gonePub.has(id)) { gonePub.add(id);
      run(Promise.all([F.deleteDoc(F.doc(db, 'portfolio', st.pid, 'works', id)), F.setDoc(F.doc(db, 'students', n), { pubWorks: F.arrayRemove(id) }, { merge: true })])); }
}
// Кабінет батьків є в кожного учня, крім групи «Дорослі»: код створюється сам (і новим, і тим, хто вже займається)
function syncParents(recs, rem) {
  for (const n of allNames()) {
    const st = students[n] || {};
    if (st.aud === 'adults') continue;
    if (!st.ptok) {
      if (!synced['pt' + n]) { synced['pt' + n] = 1; run(F.setDoc(F.doc(db, 'students', n), { name: n, ptok: newCode(10) }, { merge: true })); }
      continue;
    }
    const pr = progress(recs[n] || []), g = growthOf(n, recs), hw = {};
    for (const x of Object.values(subs)) if (st.token && x.token === st.token && ms(x.created) >= ms(hw[x.hw]?.created)) hw[x.hw] = x;
    const data = { child: n, ctok: st.token || '', paid: st.paid || 0, remaining: rem(n), present: pr.present, streak: pr.streak, lvl: g.lvl, medals: g.medals.length,
      history: (recs[n] || []).slice(0, 60).map(x => ({ date: x.date, hour: x.hour ?? null, status: x.status, kind: x.kind || 'regular' })),
      // ДЗ обрізаємо: 60 записів по 20 000 символів не влізли б у документ (ліміт 1 МБ); повний текст — у кабінеті дитини
      notes: notesOf(n).slice(0, 60).map(x => ({ date: x.date, topic: (x.topic || '').slice(0, 300), homework: (x.homework || '').length > 500 ? x.homework.slice(0, 500) + '…' : x.homework || '', hw: hw[x.date]?.status || '' })),
      pays: Object.values(payments).filter(p => p.student === n).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40)
        .map(p => ({ date: p.date, lessons: p.lessons || 0, amount: p.amount || 0, disc: p.disc || 0 })),
      certs: (st.certs || []).map(c => ({ course: c.course, date: c.date })), pid: st.pid || '', reports: Object.keys(st.reports || {}).sort().slice(-6), pdUsed: st.pdUsed || 0, course: st.course || '', freeze: st.freeze || null,
      works: Object.entries(st.works || {}).sort((a, b) => b[1].date.localeCompare(a[1].date)).map(([id, w]) => ({ type: w.type, topic: (w.topic || '').slice(0, 200), date: w.date, max: w.max || 12, hw: hw[id]?.status || '', score: hw[id]?.score ?? null })) };
    const json = JSON.stringify(data);
    if (synced['g' + st.ptok] === json) continue;
    synced['g' + st.ptok] = json;
    run(F.setDoc(F.doc(db, 'parents', st.ptok), data));
  }
}

// ---------- Діалог клітинки (викладач) ----------
function openCell(date, h) {
  const d = dayIdx(parseIso(date)), s = slotsOn(date)[h], dlg = $('#edit');
  dlg.dataset.date = date; dlg.dataset.hour = h;
  let body = `<button type="button" class="x" data-act="close" aria-label="Закрити">✕</button>
    <h3>${DAYS[d]}, ${longDate(date)} · ${pad(h)}:00</h3>`;
  if (s?.kind === 'trial') return openTrial(s.id);
  if (s?.kind === 'busy') {
    body += `<p class="kind-line"><span class="tag k-busy">⛔ Зайнято</span> ${esc(s.note || 'без причини')}</p>
      <p class="muted small">Усі бачать цей час як зайнятий, записатися на нього не можна.</p>
      <div class="actions"><button data-act="delOnce" class="ghost danger">Звільнити час</button></div>`;
  } else if (s && s.kind !== 'regular') {
    body += `<p class="kind-line"><span class="tag k-${s.kind}">${KIND[s.kind]}</span> <b>${esc(s.student)}</b> — разове заняття${s.from ? `, перенесено з ${shortSlot(s.from)}` : ''}</p>
      <div class="actions"><button data-act="delOnce" class="ghost danger">${s.from ? 'Скасувати перенос (повернути назад)' : 'Видалити разове заняття'}</button></div>`;
  } else if (s?.frozen) {
    body += `<p class="kind-line">❄️ <b>${esc(s.student)}</b> на заморозці — повернеться ${longDate(s.frozen)}. До того цей час вільний.</p>
      <label class="fl">Інший учень на цей час<input id="editName" list="names" placeholder="Ім'я учня" autocomplete="off"></label>
      <div class="actions"><button data-act="freezeWeekly" class="primary">Щотижня до ${shortDate(s.frozen)}</button><button data-act="once-extra" class="ghost tagbtn k-extra">+ Лише ${shortDate(date)}</button><button data-act="once-trial" class="ghost tagbtn k-trial">+ Пробний</button></div>
      <p class="muted small">З ${longDate(s.frozen)} клітинка автоматично знову стане «${esc(s.student)}».</p>` + BUSY_FORM;
  } else if (s?.cancelled) {
    body += `<p class="kind-line"><b>${esc(s.student)}</b>: цього тижня ${s.to ? 'перенесено на ' + shortSlot(s.to) : 'скасовано'}</p>
      <div class="actions"><button data-act="restore" class="primary">Повернути заняття на місце</button></div>` + BUSY_FORM;
  } else {
    body += `<label class="fl">Учень<input id="editName" list="names" value="${esc(s?.student || '')}" placeholder="Ім'я учня" autocomplete="off"></label>
      <div class="actions"><button data-act="save" class="primary">${s ? 'Зберегти в постійному розкладі' : 'Додати в постійний розклад'}</button>
        ${s ? '<button data-act="del" class="ghost danger">Прибрати з розкладу</button>' : ''}</div>
      <h4 class="sep">Тільки ${longDate(date)}</h4>`;
    body += s ? `
      <div class="move">
        <label class="fl">Перенести на<input type="date" id="mvDate" value="${date}"></label>
        <label class="fl">Час<select id="mvHour">${HOURS.map(x => `<option value="${x}"${x === h ? ' selected' : ''}>${pad(x)}:00</option>`).join('')}</select></label>
        <label class="fl">Причина<select id="mvKind"><option value="makeup">Я не можу → відпрацювання</option><option value="moved">Учень попросив → перенос</option></select></label>
      </div>
      <div class="actions"><button data-act="move" class="primary">Перенести</button><button data-act="cancelOnce" class="ghost">Просто скасувати</button></div>`
      : `<div class="actions"><button data-act="once-makeup" class="ghost tagbtn k-makeup">+ Відпрацювання</button><button data-act="once-extra" class="ghost tagbtn k-extra">+ Додаткове</button><button data-act="once-trial" class="ghost tagbtn k-trial">+ Пробний</button></div>
      <p class="muted small">Разове заняття тільки на цю дату для учня з поля вище. Пробний не створює учня.</p>` + BUSY_FORM;
  }
  dlg.innerHTML = body;
  dlg.showModal();
}

const BUSY_FORM = `<h4 class="sep">⛔ Зайняти цей час</h4>
  <label class="fl">Причина (у розкладі не показується, лише тобі)<input id="busyNote" maxlength="80" placeholder="Напр.: созвон по сайту"></label>
  <div class="actions"><button data-act="busy" class="ghost tagbtn k-busy">Позначити зайнятим</button></div>`;

// «Перенесено» у відмітках: одразу обрати новий день і час — учень з'являється там у розкладі, стара клітинка — «→ новий час»
function openMarkMove(n, date, h) {
  const dlg = $('#edit');
  dlg.dataset.date = date; dlg.dataset.hour = h ?? ''; dlg.dataset.student = n;
  dlg.innerHTML = `<button type="button" class="x" data-act="close" aria-label="Закрити">✕</button>
    <h3>↻ ${esc(n)}: на коли перенесли урок?</h3>
    <p class="muted small">Урок ${longDate(date)}${h != null ? ` о ${pad(h)}:00` : ''} позначено «Перенесено». Обери новий час — учень з'явиться в розкладі.</p>
    <label class="fl">Новий день<input type="date" id="mvDate" min="${iso(new Date())}" value="${addDays(date, 1) < iso(new Date()) ? iso(new Date()) : addDays(date, 1)}"></label>
    <label class="fl">Час<select id="mvHour">${HOURS.map(x => `<option value="${x}"${x === h ? ' selected' : ''}>${pad(x)}:00</option>`).join('')}</select></label>
    <label class="fl">Причина<select id="mvKind"><option value="moved">Учень попросив → перенос</option><option value="makeup">Я не можу → відпрацювання</option></select></label>
    <div class="actions"><button data-act="close" class="ghost">Пізніше</button><button data-act="markMove" class="primary">Додати в розклад</button></div>`;
  if (!dlg.open) dlg.showModal();
}

// Пробний: після уроку — хто був, чи продовжує, поповнення абонемента; проведений зникає з розкладу
function openTrial(id) {
  const c = changes[id], dlg = $('#edit');
  if (!c) return;
  dlg.dataset.date = c.date; dlg.dataset.hour = c.hour; dlg.dataset.trial = id;
  dlg.innerHTML = `<button type="button" class="x" data-act="close" aria-label="Закрити">✕</button>
    <h3>🎁 Пробний · ${DAYS[dayIdx(parseIso(c.date))]}, ${longDate(c.date)} · ${pad(c.hour)}:00</h3>
    ${c.note ? `<p class="muted">${esc(c.note)}</p>` : ''}
    <label class="fl">Хто був на пробному<input id="editName" list="names" value="${esc(c.student)}" autocomplete="off"></label>
    <label class="fl">Результат<select id="trRes">${Object.entries(TRIAL_RES).map(([k, v]) => `<option value="${k}"${c.result === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="fl">Хто порадив, якщо продовжує: учень отримає ${money(REF_BONUS)}, батьки — знижку на абонемент<select id="trRef"><option value="">Ніхто / знайшов сам</option>${Object.entries(students)
      .filter(([n]) => !isArchived(n)).sort((a, b) => a[0].localeCompare(b[0], 'uk'))
      .flatMap(([n, st]) => [st.token && [refCode(st.token), n], st.ptok && [refCode(st.ptok), '👪 Батьки ' + n]].filter(Boolean))
      .map(([code, label]) => `<option value="${code}"${c.ref === code ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" id="trGift"${c.gift ? ' disabled' : c.ref ? ' checked' : ''}> 🎁 Подарунок від друга: ${giftText()} ${c.gift ? '(вже нараховано)' : '(якщо продовжує)'}</label>
    <label class="fl">Поповнення абонемента<select id="trPack"><option value="">Без оплати зараз</option>${PACKS.map((p, i) => `<option value="${i}">${p.n} ${lessonsWord(p.n)} — ${money(p.sum)}</option>`).join('')}</select></label>
    <p class="muted small">«Продовжує» додає учня в «Учні», оплата йде в абонемент. Пробний зникає з розкладу й лишається у вкладці «🎁 Пробні».</p>
    <div class="actions"><button data-act="trialDone" class="primary">✅ Проведено</button><button data-act="trialDel" class="ghost danger">Видалити пробний</button></div>`;
  if (!dlg.open) dlg.showModal();
}

// Практичні й екзаменаційні роботи (викладач): відкрити учню роботу по пройденій темі
function openWorks(n, topic = '') {
  const dlg = $('#edit'), st = students[n] || {}, list = Object.entries(st.works || {}).sort((a, b) => b[1].date.localeCompare(a[1].date));
  const topics = [...new Set(notesOf(n).map(x => x.topic).filter(Boolean))].slice(0, 40), tok = st.token;
  const state = id => { const l = Object.values(subs).filter(x => x.token === tok && x.hw === id).sort((a, b) => ms(a.created) - ms(b.created)).at(-1);
    return l ? `${ST_LABEL[l.status]}${l.score != null ? ` · ${l.score} балів` : ''}` : 'ще не здано'; };
  dlg.dataset.student = n; dlg.dataset.date = iso(new Date()); dlg.dataset.hour = '';
  dlg.innerHTML = `<button type="button" class="x" data-act="close" aria-label="Закрити">✕</button>
    <h3>📝 Роботи: ${esc(n)}</h3>
    ${list.length ? `<div class="work-list">${list.map(([id, w]) => `<div class="work-row"><span>${WORK[w.type]?.[0] || '🛠'}</span><div><b>${esc(w.topic || '')}</b><small>${WORK[w.type]?.[1] || ''} · ${shortDate(w.date)} · до ${w.max || 12} балів · ${esc(state(id))}</small></div>
      <button class="ghost link-btn danger" data-act="workDel" data-id="${id}">Прибрати</button></div>`).join('')}</div>` : '<p class="muted small">Ще немає робіт. Створи першу нижче — учень побачить її у вкладці «Домашні».</p>'}
    <h4 class="sep">Нова робота</h4>
    <label class="fl">Тип<select id="wkType"><option value="p">🛠 Практична (+${XP.prac} XP)</option><option value="e">🎓 Екзаменаційна (+${XP.exam} XP)</option></select></label>
    <label class="fl">Тема (з пройдених або своя)<input id="wkTopic" list="wkTopics" maxlength="200" placeholder="Напр.: Цикли в Scratch"><datalist id="wkTopics">${topics.map(t => `<option value="${esc(t)}">`).join('')}</datalist></label>
    <label class="fl">Завдання<textarea id="wkTask" rows="5" maxlength="20000" placeholder="Що зробити, як здати, критерії оцінки"></textarea></label>
    <label class="fl">Посилання на матеріали (необов'язково)<input id="wkLink" type="url" maxlength="500" placeholder="https://"></label>
    <label class="fl">Максимум балів<input id="wkMax" type="number" min="1" max="100" value="12"></label>
    <div class="actions"><button data-act="workAdd" class="primary">Відкрити учню</button></div>`;
  if (topic) $('#wkTopic').value = topic;
  if (!dlg.open) dlg.showModal();
}
// Заморозка абонемента (викладач): з якого дня і день повернення
function openFreeze(n) {
  const dlg = $('#edit'), fz = students[n]?.freeze, today = iso(new Date());
  dlg.dataset.student = n; dlg.dataset.date = today; dlg.dataset.hour = '';
  dlg.innerHTML = `<button type="button" class="x" data-act="close" aria-label="Закрити">✕</button>
    <h3>❄️ Заморозити абонемент: ${esc(n)}</h3>
    <p class="muted small">На час заморозки клітинки учня в розкладі стають вільними: туди можна поставити іншого учня. У день повернення вони автоматично знову його. Уроки з абонемента не списуються.</p>
    <label class="fl">Заморозити з<input type="date" id="fzFrom" value="${fz?.from || today}"></label>
    <label class="fl">Повертається (перший урок не раніше)<input type="date" id="fzTo" value="${fz?.to || addDays(today, 14)}"></label>
    <div class="actions">${fz ? '<button data-act="freezeOff" class="ghost danger">Зняти заморозку</button>' : ''}<button data-act="freezeSave" class="primary">${fz ? 'Зберегти' : 'Заморозити'}</button></div>`;
  if (!dlg.open) dlg.showModal();
}
function delChange(id) {
  const b = F.writeBatch(db), link = changes[id]?.link;
  b.delete(F.doc(db, 'changes', id));
  if (link) b.delete(F.doc(db, 'changes', link));
  return b.commit();
}
const ensureStudent = n => F.setDoc(F.doc(db, 'students', n), { name: n }, { merge: true });

$('#edit').onclick = e => {
  const b = e.target.closest('[data-act]'), dlg = $('#edit');
  if (!b) return;
  if (b.dataset.act === 'close') return dlg.close();
  const date = dlg.dataset.date, h = +dlg.dataset.hour, key = `${dayIdx(parseIso(date))}-${h}`;
  const s = slotsOn(date)[h], name = cleanName($('#editName')?.value || '');
  const needName = () => { if (!name) toast("Впиши ім'я учня"); return !name; };
  let p;
  switch (b.dataset.act) {
    case 'save': if (needName()) return; p = Promise.all([F.setDoc(F.doc(db, 'lessons', key), { student: name }), ensureStudent(name)]); break;
    case 'del': p = F.deleteDoc(F.doc(db, 'lessons', key)); break;
    case 'once-makeup': case 'once-extra': case 'once-trial': {
      if (needName()) return;
      const kind = b.dataset.act.slice(5);
      p = F.addDoc(F.collection(db, 'changes'), { date, hour: h, student: name, kind });
      if (kind !== 'trial') p = Promise.all([p, ensureStudent(name)]); // пробний — ще не учень
      break;
    }
    case 'busy': p = F.addDoc(F.collection(db, 'changes'), { date, hour: h, student: '', kind: 'busy', note: ($('#busyNote').value || '').trim().slice(0, 80) }); break;
    case 'trialDone': {
      if (needName()) return;
      const res = $('#trRes').value, pk = PACKS[$('#trPack').value];
      const gift = res === 'yes' && $('#trGift').checked && !changes[dlg.dataset.trial]?.gift;
      p = F.setDoc(F.doc(db, 'changes', dlg.dataset.trial), { done: true, result: res, student: name, ref: $('#trRef').value, ...(gift ? { gift: true } : {}) }, { merge: true });
      if (res === 'yes') p = Promise.all([p, ensureStudent(name)]);
      // подарункові уроки — в абонемент без суми, тож дохід у статистиці не змінюється
      if (pk || gift) pay(name, (pk?.n || 0) + (gift ? FRIEND_GIFT : 0), pk?.sum || 0);
      break;
    }
    case 'trialDel': p = F.deleteDoc(F.doc(db, 'changes', dlg.dataset.trial)); break;
    case 'cancelOnce': p = F.addDoc(F.collection(db, 'changes'), { date, hour: h, student: s.student, kind: 'cancel' }); break;
    case 'move': {
      const to = $('#mvDate').value, th = +$('#mvHour').value, kind = $('#mvKind').value;
      if (!to || (to === date && th === h)) return toast('Обери інший день або час');
      const busy = slotsOn(to)[th];
      if (busy && !busy.cancelled) return toast(`Цей час уже зайнятий: ${busy.student || 'зайнято'}`);
      const bt = F.writeBatch(db), cRef = F.doc(F.collection(db, 'changes')), oRef = F.doc(F.collection(db, 'changes'));
      bt.set(cRef, { date, hour: h, student: s.student, kind: 'cancel', to: `${to} ${th}`, link: oRef.id });
      bt.set(oRef, { date: to, hour: th, student: s.student, kind, from: `${date} ${h}`, link: cRef.id });
      p = bt.commit();
      break;
    }
    case 'markMove': {
      const n = dlg.dataset.student, to = $('#mvDate').value, th = +$('#mvHour').value, kind = $('#mvKind').value;
      if (!to) return toast('Обери день');
      const busy = slotsOn(to)[th];
      if (busy && !busy.cancelled) return toast(`Цей час уже зайнятий: ${busy.student || 'зайнято'}`);
      const fromH = dlg.dataset.hour === '' ? null : +dlg.dataset.hour, orig = fromH != null && slotsOn(date)[fromH];
      const bt = F.writeBatch(db), oRef = F.doc(F.collection(db, 'changes'));
      if (orig && orig.student === n && !orig.cancelled && orig.kind === 'regular') {
        // постійний урок цього дня: скасовуємо його з позначкою «→ новий час», як перенос із клітинки
        const cRef = F.doc(F.collection(db, 'changes'));
        bt.set(cRef, { date, hour: fromH, student: n, kind: 'cancel', to: `${to} ${th}`, link: oRef.id });
        bt.set(oRef, { date: to, hour: th, student: n, kind, from: `${date} ${fromH}`, link: cRef.id });
      } else if (orig && orig.id && orig.student === n && orig.kind !== 'trial') {
        // разовий урок (відпрацювання, додатковий) — просто пересуваємо його; у парному «скасовано» оновлюємо, куди перенесли
        bt.update(F.doc(db, 'changes', orig.id), { date: to, hour: th });
        const link = changes[orig.id]?.link;
        if (link && changes[link]) bt.update(F.doc(db, 'changes', link), { to: `${to} ${th}` });
      } else bt.set(oRef, { date: to, hour: th, student: n, kind, ...(fromH != null ? { from: `${date} ${fromH}` } : {}) });
      p = bt.commit().then(() => toast(`${n}: перенесено на ${shortSlot(`${to} ${th}`)}`));
      break;
    }
    case 'freezeWeekly': { // інший учень щотижня в замороженій клітинці — разові «додаткові» до кінця заморозки
      if (needName()) return;
      const bt = F.writeBatch(db);
      let n = 0;
      for (let d = date; d < s.frozen; d = addDays(d, 7)) if (!changes || !Object.values(changes).some(c => c.date === d && c.hour === h && c.kind !== 'cancel')) { bt.set(F.doc(F.collection(db, 'changes')), { date: d, hour: h, student: name, kind: 'extra' }); n++; }
      bt.set(F.doc(db, 'students', name), { name }, { merge: true });
      p = bt.commit().then(() => toast(`${name}: ${n} ${lessonsWord(n)} до ${shortDate(s.frozen)}`));
      break;
    }
    case 'workAdd': case 'workDel': {
      const n = dlg.dataset.student;
      if (b.dataset.act === 'workDel') { run(F.setDoc(F.doc(db, 'students', n), { works: { [b.dataset.id]: F.deleteField() } }, { merge: true }).then(() => { toast('Роботу прибрано'); openWorks(n); })); return; }
      const type = $('#wkType').value, topic = $('#wkTopic').value.trim().slice(0, 200), task = $('#wkTask').value.trim().slice(0, 20000), link = $('#wkLink').value.trim().slice(0, 500), max = Math.max(1, Math.min(100, +$('#wkMax').value || 12));
      if (!topic) return toast('Вкажи тему роботи');
      if (link && !safeUrl(link)) return toast('Посилання має починатися з https://');
      const id = type + newCode(9);
      run(F.setDoc(F.doc(db, 'students', n), { works: { [id]: { type, topic, task, link, max, date: iso(new Date()) } } }, { merge: true }).then(() => {
        notifyStudent(n, 'hw', `${WORK[type][0]} Нова ${WORK[type][1].toLowerCase()}: ${topic}`);
        toast(`${n}: ${WORK[type][1].toLowerCase()} відкрито`); openWorks(n);
      }));
      return;
    }
    case 'freezeSave': case 'freezeOff': {
      const n = dlg.dataset.student, keys = Object.entries(lessons).filter(([, v]) => v === n).map(([k]) => k), bt = F.writeBatch(db);
      if (b.dataset.act === 'freezeSave') {
        const from = $('#fzFrom').value, to = $('#fzTo').value;
        if (!from || !to || to <= from) return toast('Дата повернення має бути пізніше за початок заморозки');
        bt.set(F.doc(db, 'students', n), { freeze: { from, to } }, { merge: true });
        keys.forEach(k => bt.update(F.doc(db, 'lessons', k), { frozenFrom: from, frozenTo: to }));
        p = bt.commit().then(() => toast(`❄️ ${n}: заморожено з ${shortDate(from)} до ${shortDate(to)}`));
      } else {
        bt.set(F.doc(db, 'students', n), { freeze: F.deleteField() }, { merge: true });
        keys.forEach(k => bt.update(F.doc(db, 'lessons', k), { frozenFrom: F.deleteField(), frozenTo: F.deleteField() }));
        p = bt.commit().then(() => toast(`${n}: заморозку знято`));
      }
      break;
    }
    case 'wdOff': {
      const from = $('#wdFrom').value, to = $('#wdTo').value, list = dayOffSlots(from, to), why = dlg.querySelector('[name=wdWhy]:checked')?.value || 'other';
      if (!list) return toast('Перевір дати: «по» не раніше «з», не більше 3 місяців');
      if (!list.length) return toast('За ці дні занять немає');
      const bt = F.writeBatch(db), who = {};
      for (const x of list) { bt.set(F.doc(F.collection(db, 'changes')), { ...x, kind: 'cancel', wd: why }); (who[x.student] ||= []).push(x); }
      p = bt.commit().then(() => {
        for (const [n, xs] of Object.entries(who)) notifyStudent(n, 'sched', `${WD_WHY[why]}: ${xs.map(x => `${shortDate(x.date)} о ${pad(x.hour)}:00`).join(', ')} — заняття скасовано, урок не списується. Новий час узгодимо в чаті.`);
        toast(`Скасовано ${list.length} ${plural(list.length, 'заняття', 'заняття', 'занять')}, учнів повідомлено`);
      });
      break;
    }
    case 'restore': p = delChange(s.cancelled); break;
    case 'delOnce': p = delChange(s.id); break;
  }
  dlg.close();
  if (p) run(p.then(() => toast('Збережено')));
};

// ---------- Події ----------
$('#search').oninput = render;
$('#prevWeek').onclick = () => { week = addDays(week, -7); resetDay(); render(); };
$('#nextWeek').onclick = () => { week = addDays(week, 7); resetDay(); render(); };
$('#thisWeek').onclick = () => { week = addDays(iso(new Date()), -dayIdx(new Date())); resetDay(); render(); };

// Перемикач теми; вибір зберігається, без вибору — як у системі
const darkNow = () => (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
const themeIcon = () => {
  $('#theme').innerHTML = darkNow()
    ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';
  $('#theme').setAttribute('aria-label', darkNow() ? 'Світла тема' : 'Темна тема');
};
themeIcon();
$('#theme').onclick = () => {
  const t = darkNow() ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('rozklad-theme', t); } catch {}
  themeIcon();
};

// Свайп по списку дня на телефоні — сусідній день
let touchX = null;
$('#agenda').addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
$('#agenda').addEventListener('touchend', e => {
  if (touchX === null || e.target.closest('.dstrip')) return;
  const dx = e.changedTouches[0].clientX - touchX; touchX = null;
  if (Math.abs(dx) < 60) return;
  mDay += dx < 0 ? 1 : -1;
  if (mDay > 6) { week = addDays(week, 7); mDay = 0; }
  if (mDay < 0) { week = addDays(week, -7); mDay = 6; }
  render();
});
$('#date').value = iso(new Date());
$('#date').onchange = render;
const shiftDay = n => { $('#date').value = addDays($('#date').value, n); render(); };
$('#prevDay').onclick = () => shiftDay(-1);
$('#nextDay').onclick = () => shiftDay(1);
$('#prevMonth').onclick = () => { statMonth = shiftMonth(statMonth, -1); render(); };
$('#nextMonth').onclick = () => { statMonth = shiftMonth(statMonth, 1); render(); };

// Вкладки: кожен набір (кабінет учня / викладача) перемикає лише свою секцію
function showTab(tl, name) {
  const sec = tl.closest('section');
  tl.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.tab === name));
  sec.querySelectorAll('.tab').forEach(t => t.hidden = t.id !== 'tab-' + name);
  render();
  sec.querySelectorAll('.tab:not([hidden]) .chat-msgs').forEach(c => c.scrollTop = c.scrollHeight);
  if (tl.classList.contains('me-tabs')) tabsCenter(true);
}
document.querySelectorAll('.tabs').forEach(tl => tl.onclick = e => { const b = e.target.closest('button[data-tab]'); if (b) showTab(tl, b.dataset.tab); });
// 📱 Вкладки кабінету на телефоні — один ряд з прокруткою: край зникає туди, куди ще можна гортати; активна — посередині
const meTabs = $('#me .me-tabs');
function tabsFade() {
  const t = meTabs, more = t.scrollWidth - t.clientWidth;
  t.classList.toggle('fl', t.scrollLeft > 4); t.classList.toggle('fr', more > 4 && t.scrollLeft < more - 4);
}
function tabsCenter(smooth) {
  const t = meTabs, b = t.querySelector('button.on');
  if (!b || t.scrollWidth <= t.clientWidth) return tabsFade();
  const tr = t.getBoundingClientRect(), br = b.getBoundingClientRect();
  t.scrollTo({ left: t.scrollLeft + br.left - tr.left - (tr.width - br.width) / 2, behavior: smooth ? 'smooth' : 'auto' });
  tabsFade();
}
meTabs.addEventListener('scroll', tabsFade, { passive: true });
addEventListener('resize', () => tabsCenter());
// перші 3 відкриття кабінету ряд сам «підморгує» вбік — щоб учень побачив, що там є ще
new IntersectionObserver((en, io) => {
  if (!en[0].isIntersecting) return;
  io.disconnect(); tabsCenter();
  let n = 0; try { n = +localStorage.getItem('rozklad-tabs-hint') || 0; localStorage.setItem('rozklad-tabs-hint', n + 1); } catch {}
  if (n >= 3 || meTabs.scrollWidth <= meTabs.clientWidth || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const x = meTabs.scrollLeft;
  setTimeout(() => meTabs.scrollTo({ left: x + 90, behavior: 'smooth' }), 700);
  setTimeout(() => meTabs.scrollTo({ left: x, behavior: 'smooth' }), 1400);
}).observe(meTabs);

// Чати
document.querySelectorAll('.chat-form').forEach(f => {
  const by = { meChatForm: 'student', pChatForm: 'parent' }[f.id] || 'teacher';
  const tok = () => by === 'student' ? token : by === 'parent' ? 'g:' + parentId : chatTok(chatName);
  f.onsubmit = e => { e.preventDefault(); sendMsg(f, tok(), by); };
  f.addEventListener('click', e => {
    if (e.target.closest('[data-stkpick]')) {
      let p = f.querySelector('.stk-pick');
      if (p) return p.remove();
      f.insertAdjacentHTML('afterbegin', `<div class="stk-pick">${CHAT_STK.map(k => `<button type="button" data-stksend="${k}">${stkHtml(k)}</button>`).join('')}</div>`);
      return;
    }
    const s = e.target.closest('[data-stksend]');
    if (!s || !tok() || !F) return;
    f.querySelector('.stk-pick')?.remove();
    F.addDoc(F.collection(db, ...chatRoot(tok()), 'messages'), { by, text: s.dataset.stksend, kind: 'sticker', created: F.serverTimestamp() }).catch(err => toast('Не надіслано: ' + err.message));
  });
  f.onchange = e => { const i = e.target.closest('[data-att]'); if (i?.files[0]) attach(f, i.files[0]); if (i) i.value = ''; };
  f.onclick = e => {
    if (e.target.closest('[data-unatt]')) setAtt(f, null);
    if (e.target.closest('[data-voicecancel]') && rec) { rec.cancelled = true; return rec.stop(); }
    const v = e.target.closest('[data-voice]');
    if (v) voice(v, tok(), by);
  };
  // Ctrl+V / «Вставити» на телефоні: картинка чи файл з буфера обміну
  // Меню повідомлення: права кнопка миші, на телефоні — затиснути (Android шле contextmenu сам, iPhone — ні)
  const box = f.previousElementSibling;
  box.oncontextmenu = e => { const el = e.target.closest('.msg[data-id]'); if (!el?.dataset.id) return; e.preventDefault(); msgMenu(by, tok(), el.dataset.id, e.clientX, e.clientY); };
  let lp, lx, ly;
  box.addEventListener('touchstart', e => {
    const el = e.target.closest('.msg[data-id]'), t = e.touches[0];
    clearTimeout(lp);
    if (!el?.dataset.id || e.touches.length > 1) return;
    lx = t.clientX; ly = t.clientY;
    lp = setTimeout(() => { navigator.vibrate?.(15); msgMenu(by, tok(), el.dataset.id, lx, ly); }, 480);
  }, { passive: true });
  box.addEventListener('touchmove', e => { const t = e.touches[0]; if (Math.hypot(t.clientX - lx, t.clientY - ly) > 10) clearTimeout(lp); }, { passive: true });
  ['touchend', 'touchcancel', 'scroll'].forEach(ev => box.addEventListener(ev, () => clearTimeout(lp), { passive: true }));
  // поле росте разом із текстом (як у Telegram)
  f.elements['text'].oninput = e => { const t = e.target; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; };
  f.elements['text'].onpaste = e => { const file = e.clipboardData?.files?.[0]; if (file) { e.preventDefault(); attach(f, file); } };
});
function msgMenu(by, tok, id, x, y) {
  const m = ({ student: meMsgs, parent: pMsgs }[by] || msgs)[id], menu = $('#msgMenu');
  if (!m || !tok || !F) return;
  const own = m.by === by, ref = F.doc(db, ...chatRoot(tok), 'messages', id);
  menu.innerHTML = `<p class="mm-info">${own ? 'Надіслано' : 'Отримано'} ${atText(m.created)}${own ? `<br><b class="${m.readAt ? 'read' : ''}">${m.readAt ? `✓✓ Прочитано ${atText(m.readAt)}` : '✓ Ще не прочитано'}</b>` : ''}</p>
    ${m.text && m.kind !== 'sticker' ? '<button data-mm="copy">📋 Копіювати</button>' : ''}
    ${own ? '<button data-mm="all" class="bad">🗑 Видалити для всіх</button>' : ''}
    <button data-mm="me">🙈 Видалити для себе</button>`;
  menu.hidden = false;
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
  menu.querySelector('button').focus({ preventScroll: true });
  menu.onclick = e => {
    const act = e.target.closest('[data-mm]')?.dataset.mm;
    if (!act) return;
    menu.hidden = true;
    if (act === 'copy') navigator.clipboard?.writeText(m.text).then(() => toast('Скопійовано'), () => {});
    if (act === 'me') run(F.updateDoc(ref, { [HIDE[by]]: true }));
    if (act === 'all') { // зникає в обох разом із файлом
      const bt = F.writeBatch(db);
      bt.delete(ref);
      if (m.file) bt.delete(F.doc(db, ...chatRoot(tok), 'msgData', m.file));
      run(bt.commit());
    }
  };
}
document.body.insertAdjacentHTML('beforeend', '<div id="msgMenu" class="msg-menu" role="menu" hidden></div>');
const closeMsgMenu = e => { if (!$('#msgMenu').hidden && !e.target?.closest?.('#msgMenu')) $('#msgMenu').hidden = true; };
['pointerdown', 'wheel'].forEach(ev => addEventListener(ev, closeMsgMenu, { passive: true }));
addEventListener('keydown', e => e.key === 'Escape' && ($('#msgMenu').hidden = true));
// Enter — надіслати, Shift+Enter — новий рядок
document.querySelectorAll('.chat-form textarea').forEach(t => t.onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); t.form.requestSubmit(); }
});
$('#chatList').onclick = e => {
  const b = e.target.closest('[data-chat]');
  if (!b) return;
  chatName = b.dataset.chat;
  openChat();
  render();
  $('#tChat').scrollTop = $('#tChat').scrollHeight;
  if (!phoneChats()) $('#tChatForm').elements['text'].focus();
};
$('#chatSearch').oninput = () => renderChats();
// «Назад» у шапці й системна кнопка «назад» на телефоні закривають розмову, як у Telegram
function openChat() { if (phoneChats() && !chatOpen) { chatOpen = true; history.pushState({ chat: 1 }, ''); } }
const closeChat = () => { chatOpen = false; render(); };
$('[data-chatback]').onclick = () => history.state?.chat ? history.back() : closeChat();
addEventListener('popstate', () => chatOpen && closeChat());
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && render());

// Часовий пояс: пошук по назві міста (укр/англ), країні чи GMT+N
let zoneList;
function zones() {
  if (zoneList) return zoneList;
  let all = [];
  try { all = Intl.supportedValuesOf('timeZone'); } catch {}
  const now = Date.now();
  zoneList = [...new Set([BASE_TZ, LOCAL_TZ, ...Object.keys(TZ_UK), ...all].map(norm))].filter(validTz)
    .map(z => ({ z, off: offMin(z, now), hay: `${z} ${TZ_UK[z] || ''} ${z === BASE_TZ ? 'Київ Україна Kyiv' : ''} ${gmt(z)}`.replace(/_/g, ' ').toLowerCase() }))
    .sort((a, b) => a.off - b.off || a.z.localeCompare(b.z));
  return zoneList;
}
function renderTz() {
  const q = $('#tzQ').value.trim().toLowerCase().replace(/utc/g, 'gmt').replace(/_/g, ' '), now = Date.now();
  const mine = x => x.z === BASE_TZ || x.z === LOCAL_TZ;
  const list = q ? zones().filter(x => x.hay.includes(q)) : [...zones().filter(mine), ...zones().filter(x => !mine(x))];
  $('#tzList').innerHTML = list.map(({ z }) => `<button data-tz="${esc(z)}"${z === tz ? ' class="on"' : ''}>
      <span><b>${esc(tzName(z))}</b>${z === BASE_TZ ? ' <i class="tag k-regular">розклад</i>' : z === LOCAL_TZ ? ' <i class="tag k-moved">мій</i>' : ''}<small>${esc(z.replace(/_/g, ' '))}</small></span>
      <span class="tzr"><b>${hm(tzParts(z, now).min)}</b><small>${gmt(z)}</small></span></button>`).join('')
    || '<p class="empty">Нічого не знайдено. Спробуй назву міста англійською (напр. Warsaw) або GMT+1</p>';
}
$('#tzBtn').onclick = () => {
  $('#tzQ').value = '';
  renderTz();
  $('#tzDlg').showModal();
  $('#tzList .on')?.scrollIntoView({ block: 'center' });
};
$('#tzQ').oninput = renderTz;
$('#tzList').onclick = e => {
  const b = e.target.closest('[data-tz]');
  if (!b) return;
  tz = b.dataset.tz;
  try { localStorage.setItem('rozklad-tz', tz); } catch {}
  $('#tzDlg').close();
  resetDay();
  render();
};

let bookTrial = false; // заявку відкрито кнопкою «Пробний урок»
if (new URLSearchParams(location.search).has('trial')) setTimeout(() => $('#trialBtn').click(), 600); // ?trial=1 — з галереї челенджу
// ?book — швидкий запис: одразу показуємо вільні вікна, учень обирає клітинку й лишає заявку
if (new URLSearchParams(location.search).has('book')) setTimeout(() => { if (!document.body.classList.contains('free')) $('#freeBtn').click(); $('#freeHint').scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 600);
$('#freeBtn').onclick = () => {
  const on = document.body.classList.toggle('free');
  if (!on) bookTrial = false;
  $('#freeBtn').setAttribute('aria-pressed', on);
  $('#freeHint').hidden = !on;
  $('#freeHint').textContent = bookTrial ? 'Обери зручну вільну клітинку — це буде твій пробний урок 🎁' : 'Обери вільну клітинку, щоб залишити заявку на заняття.';
  render();
};
$('#trialBtn').onclick = () => {
  bookTrial = true;
  document.body.classList.remove('free');
  $('#freeBtn').click();
  $('#freeHint').scrollIntoView({ block: 'center', behavior: 'smooth' });
};

// ↔ Перенесення перетягуванням (сітка викладача): постійний урок → скасування з «→ новий час» + новий урок; разовий — просто пересуваємо
const ddOk = s => !!(s && s.student && !s.cancelled && !s.frozen && s.kind !== 'busy' && s.kind !== 'trial');
let ddFrom = null;
$('#grid').addEventListener('dragstart', e => {
  const c = e.target.closest?.('[draggable][data-date]'); if (!c || !isTeacher) return;
  ddFrom = { date: c.dataset.date, h: +c.dataset.hour }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.dataset.date);
  document.body.classList.add('dd-on');
});
$('#grid').addEventListener('dragend', () => { ddFrom = null; document.body.classList.remove('dd-on'); document.querySelectorAll('.dd-over').forEach(x => x.classList.remove('dd-over')); });
$('#grid').addEventListener('dragover', e => {
  const c = ddFrom && e.target.closest('.slot[data-date]'); if (!c) return;
  const s = slotsOn(c.dataset.date)[+c.dataset.hour], ok = (!s || s.cancelled || s.frozen) && instant(c.dataset.date, +c.dataset.hour * 60, BASE_TZ) > Date.now();
  if (!ok) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.dd-over').forEach(x => x !== c && x.classList.remove('dd-over')); c.classList.add('dd-over');
});
$('#grid').addEventListener('drop', e => {
  const c = e.target.closest('.slot[data-date]'), f = ddFrom; if (!c || !f) return;
  e.preventDefault(); ddDrop(f.date, f.h, c.dataset.date, +c.dataset.hour);
});
function ddDrop(date, h, to, th) {
  const s = slotsOn(date)[h], busy = slotsOn(to)[th];
  if (!ddOk(s) || (date === to && h === th)) return;
  if (busy && !busy.cancelled && !busy.frozen) return toast(`Цей час уже зайнятий: ${busy.student || 'зайнято'}`);
  const n = s.student, a = `${date} ${h}`, b = `${to} ${th}`;
  if (!confirm(`Перенести ${n}: ${shortSlot(a)} → ${shortSlot(b)}?\n\nOK — учень попросив (перенос)\nСкасувати — нічого не міняти`)) return;
  const bt = F.writeBatch(db);
  if (s.kind === 'regular') {
    const cRef = F.doc(F.collection(db, 'changes')), oRef = F.doc(F.collection(db, 'changes'));
    bt.set(cRef, { date, hour: h, student: n, kind: 'cancel', to: b, link: oRef.id });
    bt.set(oRef, { date: to, hour: th, student: n, kind: 'moved', from: a, link: cRef.id });
  } else {
    bt.update(F.doc(db, 'changes', s.id), { date: to, hour: th });
    const link = changes[s.id]?.link; if (link && changes[link]) bt.update(F.doc(db, 'changes', link), { to: b });
  }
  run(bt.commit().then(() => { toast(`${n}: перенесено на ${shortSlot(b)}`); notifyStudent(n, 'sched', `Заняття ${shortSlot(a)} перенесено на ${shortSlot(b)} (за Києвом).`); }));
}
$('#grid').onclick = $('#agenda').onclick = e => {
  const day = e.target.closest('.dchip');
  if (day) { mDay = +day.dataset.i; return render(); }
  const cell = e.target.closest('[data-date][data-hour]');
  if (!cell) return;
  const date = cell.dataset.date, h = +cell.dataset.hour;
  if (document.body.classList.contains('free') && cell.classList.contains('open')) {
    if (!configured) return toast('Спочатку підключи Firebase');
    const f = $('#bookForm');
    f.dataset.date = date; f.dataset.hour = h;
    f.elements['type'].value = bookTrial || myRef() ? 'trial' : 'regular';
    $('#bookSlot').textContent = whenText(instant(date, h * 60, BASE_TZ)) + (tz !== BASE_TZ ? ` (${kyivNote(h)})` : '');
    return $('#book').showModal();
  }
  if (isTeacher) openCell(date, h);
};

$('#book').onclick = e => { if (e.target.closest('[data-close]')) $('#book').close(); };
$('#bookForm').onsubmit = e => {
  e.preventDefault();
  const f = e.target, el = f.elements;
  const data = { date: f.dataset.date, hour: +f.dataset.hour, name: el['name'].value.trim().slice(0, 60), note: el['note'].value.trim().slice(0, 300),
    contact: el['contact'].value.trim().slice(0, 100), type: el['type'].value, created: F.serverTimestamp(), ...(myRef() ? { ref: myRef() } : {}) };
  if (!data.name) return toast("Вкажи своє ім'я");
  if (data.type === 'trial' && !data.contact) return toast('Залиш телефон або Telegram, щоб викладач підтвердив пробний');
  run(F.addDoc(F.collection(db, 'requests'), data).then(() => {
    $('#book').close(); f.reset(); if (bookTrial) $('#freeBtn').click(); toast('Заявку надіслано! Викладач зв\'яжеться з тобою');
  }));
};

$('#requests').onclick = e => {
  const t = e.target.closest('[data-trial]');
  if (t) return openTrial(t.dataset.trial);
  const b = e.target.closest('[data-req]');
  if (!b) return;
  const id = b.dataset.req, r = requests[id];
  if (b.dataset.act === 'no') return run(F.deleteDoc(F.doc(db, 'requests', id)));
  const name = cleanName(r.name), slot = slotsOn(r.date)[r.hour];
  if (slot && !slot.cancelled && !slot.frozen) return toast(`Цей час уже зайнятий: ${slot.student || 'зайнято'}`);
  const bt = F.writeBatch(db);
  if (slot?.frozen && r.type === 'regular') for (let d = r.date; d < slot.frozen; d = addDays(d, 7)) bt.set(F.doc(F.collection(db, 'changes')), { date: d, hour: r.hour, student: name, kind: 'extra' });
  else if (r.type === 'regular') bt.set(F.doc(db, 'lessons', `${dayIdx(parseIso(r.date))}-${r.hour}`), { student: name });
  else if (r.type === 'trial') bt.set(F.doc(F.collection(db, 'changes')), { date: r.date, hour: r.hour, student: name, kind: 'trial', note: [r.contact, r.note].filter(Boolean).join(' · ').slice(0, 300), ...(r.ref ? { ref: r.ref } : {}) });
  else bt.set(F.doc(F.collection(db, 'changes')), { date: r.date, hour: r.hour, student: name, kind: 'extra' });
  if (r.type !== 'trial') bt.set(F.doc(db, 'students', name), { name }, { merge: true });
  bt.delete(F.doc(db, 'requests', id));
  run(bt.commit().then(() => toast(`${name} додано в розклад`)));
};

$('#wd').onclick = e => {
  const t = e.target;
  if (t.closest('[data-wdnote]')) return openNote(t.closest('[data-wdnote]').dataset.wdnote, tzParts(BASE_TZ, Date.now()).date);
  if (t.closest('[data-wdfloat]')) return wdFloat();
  if (t.closest('[data-wdoff]')) return openDayOff();
  const wday = t.closest('[data-wdday]');
  if (wday) { wdDay = wdDay === wday.dataset.wdday ? null : wday.dataset.wdday; return render(); }
  const wc = t.closest('[data-wdcopy]');
  if (wc) { const d = wc.dataset.wdcopy; return copyText(`Вільний час ${longDate(d)} (${DAYS[dayIdx(parseIso(d))].toLowerCase()}), за Києвом: ${wdRanges(wdFree(d))}. Який час вам зручніше?`, 'Скопійовано — встав у месенджер'); }
  if (t.closest('[data-wdaward]')) return openAwards(t.closest('[data-wdaward]').dataset.wdaward);
  if (t.closest('[data-wdcert]')) return openCertIssue(t.closest('[data-wdcert]').dataset.wdcert);
  if (t.closest('[data-wdgo]')) return setView('tab:' + t.closest('[data-wdgo]').dataset.wdgo);
};
$('#marks').onclick = e => {
  const del = e.target.closest('[data-del]');
  if (del) return run(F.deleteDoc(F.doc(db, 'attendance', del.dataset.del)));
  const nb = e.target.closest('[data-note]');
  if (nb) return openNote(nb.dataset.note, $('#date').value);
  const wn = e.target.closest('[data-worknote]');
  if (wn) return openWorks(wn.dataset.worknote, notes[`${$('#date').value}_${wn.dataset.worknote}`]?.topic || ''); // тема — з нотатки цього уроку
  const b = e.target.closest('.seg button');
  if (!b) return;
  const row = b.closest('.mrow'), student = row.dataset.student, date = $('#date').value;
  // година і тип: наступний слот цього дня (2-й урок → 2-й слот); поза розкладом — додаткове
  const done = Object.values(attendance).filter(x => x.date === date && x.student === student).length;
  const hs = row.dataset.hours ? row.dataset.hours.split(',').map(Number) : [];
  const ks = row.dataset.kinds ? row.dataset.kinds.split(',') : [];
  const i = hs[done] !== undefined ? done : 0;
  run(F.addDoc(F.collection(db, 'attendance'), { student, date, hour: hs[i] ?? null, kind: ks[i] ?? 'extra', status: b.dataset.s })
    .then(() => { toast(`${student}: ${LABEL[b.dataset.s].toLowerCase()}`); if (b.dataset.s === 'excused') openMarkMove(student, date, hs[i] ?? null);
      else if (b.dataset.s === 'present' && !notes[`${date}_${student}`] && !document.querySelector('dialog[open]')) openNote(student, date, true); }));
};

// Нотатка уроку: що пройшли й ДЗ. Відкривається кнопкою «📝» і сама — одразу після «Був», якщо нотатки ще немає
function openNote(n, date, auto = false) {
  const note = notes[`${date}_${n}`] || {}, f = $('#noteForm');
  f.dataset.name = n; f.dataset.date = date;
  $('#noteTitle').textContent = `${auto ? '✅ Був(ла) · ' : ''}${n} · ${longDate(date)}`;
  f.elements['topic'].value = note.topic || '';
  f.elements['homework'].value = note.homework || '';
  const prev = notesOf(n).find(x => x.date < date), cut = t => (t || '').length > 300 ? t.slice(0, 300) + '…' : t || '';
  $('#notePrev').textContent = prev ? `Минулого разу (${longDate(prev.date)}): ${cut(prev.topic) || '—'}${prev.homework ? ' · ДЗ: ' + cut(prev.homework) : ''}` : '';
  if (!$('#noteDlg').open) $('#noteDlg').showModal();
  f.elements['topic'].focus();
}
$('#noteForm').onsubmit = e => {
  e.preventDefault();
  const f = e.target, n = f.dataset.name, date = f.dataset.date;
  const topic = f.elements['topic'].value.trim(), homework = f.elements['homework'].value.trim();
  const ref = F.doc(db, 'notes', `${date}_${n}`);
  if (homework && homework !== notes[`${date}_${n}`]?.homework) notifyStudent(n, 'hw', `Нове домашнє завдання: ${homework}`);
  $('#noteDlg').close();
  run((topic || homework ? F.setDoc(ref, { student: n, date, topic, homework }) : F.deleteDoc(ref)).then(() => toast('Нотатку збережено')));
};
document.querySelectorAll('dialog [data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
// ↑ Наверх: лише викладачу, коли сторінку прокручено далі першого екрана
const toTopSync = () => $('#toTop').classList.toggle('show', isTeacher && scrollY > 600);
addEventListener('scroll', toTopSync, { passive: true });
$('#toTop').onclick = () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

$('#photoDlg').onclick = async e => {
  const pb = e.target.closest('[data-pub]');
  if (pb) return togglePub($('#photoDlg').dataset.name, pb.dataset.pub, pb.dataset.tok);
  const cb = e.target.closest('[data-contest]');
  if (cb) return toggleContest($('#photoDlg').dataset.name, cb.dataset.contest, cb.dataset.tok);
  const b = e.target.closest('[data-delphoto]');
  if (!b || !await ask('Видалити фото?', 'Робота зникне з кабінету учня (і з портфоліо, якщо була там).')) return;
  const bt = F.writeBatch(db), tok = b.dataset.tok, id = b.dataset.delphoto;
  bt.delete(F.doc(db, 'public', tok, 'photos', id));
  bt.delete(F.doc(db, 'public', tok, 'photoData', id));
  const n = $('#photoDlg').dataset.name, st = students[n] || {};
  if (st.pid && (st.pubWorks || []).includes(id)) { // прибрати й з портфоліо
    bt.delete(F.doc(db, 'portfolio', st.pid, 'works', id));
    bt.set(F.doc(db, 'students', n), { pubWorks: F.arrayRemove(id) }, { merge: true });
  }
  run(bt.commit().then(() => toast('Фото видалено')));
};

let mwFile = null;
function openMw(cap = '') {
  mwFile = null;
  $('#mwPrev').hidden = true; $('#mwDrop').classList.remove('has');
  $('#photoCap').value = cap; $('#photoBtn').disabled = true;
  $('#mwDlg').showModal();
}
function mwPick(file) {
  if (!file?.type.startsWith('image/')) return toast('Обери картинку: скриншот або фото');
  mwFile = file;
  $('#mwPrev').src = URL.createObjectURL(file); $('#mwPrev').hidden = false; $('#mwDrop').classList.add('has');
  $('#photoBtn').disabled = false;
  $('#photoCap').focus();
}
document.addEventListener('click', e => { if (e.target.closest('[data-mwadd]')) openMw(); });
$('#photoGrid').addEventListener('click', async e => {
  const del = e.target.closest('[data-mwdel]');
  if (del) {
    const id = del.dataset.mwdel, pub = (me.pubWorks || []).includes(id);
    if (!token || !F || !await ask('Видалити роботу?', pub ? 'Вона зникне з кабінету й з портфоліо.' : 'Повернути її вже не вийде.')) return;
    const bt = F.writeBatch(db);
    bt.delete(F.doc(db, 'public', token, 'photos', id)); bt.delete(F.doc(db, 'public', token, 'photoData', id)); // копію в портфоліо прибере кабінет викладача
    return run(bt.commit().then(() => toast('Роботу видалено')));
  }
  const b = e.target.closest('[data-mw]'); if (b) { folioShown = myWorks; openWork(+b.dataset.mw); }
});
$('#photoFile').onchange = e => { mwPick(e.target.files[0]); e.target.value = ''; };
$('#mwDrop').ondragover = e => { e.preventDefault(); $('#mwDrop').classList.add('over'); };
$('#mwDrop').ondragleave = () => $('#mwDrop').classList.remove('over');
$('#mwDrop').ondrop = e => { e.preventDefault(); $('#mwDrop').classList.remove('over'); mwPick(e.dataTransfer.files[0]); };
$('#mwForm').onsubmit = async e => {
  e.preventDefault();
  if (!mwFile || !configured || !token) return;
  const btn = $('#photoBtn');
  btn.disabled = true; btn.textContent = 'Надсилаю…';
  try {
    const image = await compress(mwFile);
    const id = F.doc(F.collection(db, 'public', token, 'photos')).id, bt = F.writeBatch(db);
    bt.set(F.doc(db, 'public', token, 'photoData', id), { image });
    bt.set(F.doc(db, 'public', token, 'photos', id), { caption: $('#photoCap').value.trim().slice(0, 200), created: F.serverTimestamp() });
    await bt.commit();
    imgCache[id] = image;
    $('#mwDlg').close();
    toast('Роботу надіслано викладачу ✅');
  } catch (err) { toast('Не вдалося завантажити: ' + err.message); btn.disabled = false; }
  btn.textContent = 'Надіслати викладачу';
};

function pay(name, n, sum) {
  if (!n && !sum) return;
  const bt = F.writeBatch(db);
  bt.set(F.doc(db, 'students', name), { name, paid: F.increment(n) }, { merge: true });
  if (sum) bt.set(F.doc(F.collection(db, 'payments')), { student: name, date: iso(new Date()), lessons: n, amount: sum });
  run(bt.commit().then(() => toast(`${name}: ${n > 0 ? '+' : ''}${n} уроків${sum ? ', ' + money(sum) : ''}`)));
}

$('#stuQ').oninput = () => render();
$('#stuFilt').onclick = e => { const b = e.target.closest('[data-filt]'); if (b) { stuFilter = b.dataset.filt; render(); } };
$('#students').addEventListener('change', e => {
  const cs = e.target.closest('[data-course]');
  if (cs) return run(F.setDoc(F.doc(db, 'students', cs.dataset.course), { course: cs.value }, { merge: true }).then(() => toast(cs.value ? `${cs.dataset.course}: курс «${cs.value}»` : 'Курс прибрано')));
  const s = e.target.closest('[data-aud]');
  if (s) run(F.setDoc(F.doc(db, 'students', s.dataset.aud), { aud: s.value }, { merge: true }).then(() => toast(s.value ? 'Відгуки учня підуть і на сторінку «' + AUDS.find(a => a[0] === s.value)[1].slice(3) + '»' : 'Вікову групу прибрано')));
});
$('#students').onsubmit = e => {
  e.preventDefault();
  const f = e.target;
  pay(f.dataset.name, parseInt(f.elements['n'].value, 10) || 0, Math.max(0, +f.elements['sum'].value || 0));
  f.reset();
};

$('#students').onclick = async e => {
  if (e.target.closest('[data-archtoggle]')) { archOpen = !archOpen; return render(); }
  const ar = e.target.closest('[data-archive]');
  if (ar) { const n = ar.dataset.archive; if (sure.arch !== n) return askSure('arch', n); sure.arch = null; return archiveStudent(n).catch(err => toast(errText(err))); }
  const rn = e.target.closest('[data-rename]');
  if (rn) {
    const old = rn.dataset.rename, nw = (prompt(`Нове ім'я для «${old}»:
(зміниться всюди: розклад, відмітки, оплати, нотатки, кабінет учня й батьків)`, old) || '').trim().replace(/\s+/g, ' ');
    if (!nw || nw === old) return;
    const er = nameErr(nw, old);
    if (er) return toast(er);
    toast(`Перейменовую ${old} → ${nw}…`);
    return renameStudent(old, nw).then(() => toast(`✅ Тепер це «${nw}»`), err => toast(errText(err)));
  }
  const rs = e.target.closest('[data-restore]');
  if (rs) return restoreStudent(rs.dataset.restore).catch(err => toast(errText(err)));
  const pu = e.target.closest('[data-purge]');
  if (pu) { const n = pu.dataset.purge; if (sure.purge !== n) return askSure('purge', n); sure.purge = null; toast(`Видаляю ${n}…`); return purgeStudent(n).catch(err => toast(errText(err))); }
  const pk = e.target.closest('[data-pack]');
  if (pk) return pay(pk.dataset.name, PACKS[pk.dataset.pack].n, packSum(pk.dataset.name, PACKS[pk.dataset.pack]));
  const pr = e.target.closest('[data-price20]');
  if (pr) {
    const n = pr.dataset.price20, std = PACKS.find(p => p.n === 20).sum, cur = students[n]?.price20 || std;
    const v = prompt(`Ціна пакета 20 уроків для «${n}», ₴ (звичайна ${std}).
Остання оплата +20 за ${cur} ₴ теж перерахується — і дохід у статистиці.`, cur);
    if (v == null) return;
    const nv = Math.round(+v);
    if (!(nv > 0)) return toast('Вкажи суму числом');
    if (nv === cur) return;
    const bt = F.writeBatch(db);
    bt.set(F.doc(db, 'students', n), { price20: nv === std ? F.deleteField() : nv }, { merge: true });
    const last = Object.entries(payments).filter(([, x]) => x.student === n && x.lessons === 20 && x.amount === cur && x.disc == null)
      .sort((a, b) => b[1].date.localeCompare(a[1].date))[0];
    if (last) bt.set(F.doc(db, 'payments', last[0]), { amount: nv }, { merge: true });
    return run(bt.commit().then(() => toast(`${n}: +20 уроків = ${money(nv)}${last ? `; оплату від ${shortDate(last[1].date)} виправлено (${nv - cur > 0 ? '+' : ''}${money(nv - cur)})` : ''}`)));
  }
  const msg = e.target.closest('[data-msg]');
  if (msg) {
    const n = msg.dataset.name;
    return copyText(msg.dataset.msg === 'remind' ? msgRemind(n) : msgReport(n), `Повідомлення для ${n} скопійовано — встав у Telegram/Viber`);
  }
  const rep = e.target.closest('[data-report]');
  if (rep) return openReport(rep.dataset.report);
  const rp = e.target.closest('[data-refpay]');
  if (rp) return run(F.setDoc(F.doc(db, 'students', rp.dataset.refpay), { refPaid: F.increment(+rp.dataset.sum) }, { merge: true })
    .then(() => toast(`Виплату ${money(+rp.dataset.sum)} записано`)));
  const wkb = e.target.closest('[data-works]');
  if (wkb) return openWorks(wkb.dataset.works);
  const kmb = e.target.closest('[data-kmap]');
  if (kmb) {
    const n = kmb.dataset.kmap, cur = students[n]?.map, v = prompt(`Карта навчання ${n}: скільки світів уже пройдено (0–7)? 7 — усі світи, відкрито бос-екзамен. Порожньо — рахувати автоматично з уроків (кожні 6 уроків — світ)`, cur ? cur.w : '');
    if (v == null) return;
    const w = parseInt(v, 10);
    if (v.trim() && !(w >= 0 && w <= 7)) return toast('Введи число від 0 до 7');
    const p = progress(recordsBy()[n] || []).present; // від цієї кількості уроків далі рахуються нові
    return run(F.setDoc(F.doc(db, 'students', n), { map: v.trim() ? { w, p } : F.deleteField() }, { merge: true }).then(() => toast(v.trim() ? `🗺 ${n}: пройдено світів — ${w}` : `🗺 ${n}: карта знову рахується з уроків`)));
  }
  const bdb = e.target.closest('[data-bday]');
  if (bdb) {
    const n = bdb.dataset.bday, v = prompt(`День народження ${n} (ДД.ММ). Порожньо — прибрати`, wdBday(students[n]?.bday));
    if (v == null) return;
    const m = /^\s*(\d{1,2})[.\/-](\d{1,2})\s*$/.exec(v), dd = m && +m[1], mm = m && +m[2];
    if (v.trim() && !(m && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31)) return toast('Формат: ДД.ММ, наприклад 07.03');
    return run(F.setDoc(F.doc(db, 'students', n), { bday: v.trim() ? `${pad(mm)}-${pad(dd)}` : F.deleteField() }, { merge: true }).then(() => toast(v.trim() ? `🎂 ${n}: ${pad(dd)}.${pad(mm)}` : 'Прибрано')));
  }
  const pzb = e.target.closest('[data-pause]');
  if (pzb) { const n = pzb.dataset.pause, on = !students[n]?.paused;
    return run(F.setDoc(F.doc(db, 'students', n), { paused: on ? iso(new Date()) : F.deleteField() }, { merge: true }).then(() => toast(on ? `⏸ ${n} — у «Тимчасово не займаються»` : `▶ ${n} знову в списку`))); }
  const fzb = e.target.closest('[data-freeze]');
  if (fzb) return openFreeze(fzb.dataset.freeze);
  const pd = e.target.closest('[data-pdisc]');
  if (pd) {
    const n = pd.dataset.pdisc, pct = P_DISC[students[n]?.pdUsed || 0], bt = F.writeBatch(db);
    if (pct == null) return;
    pd.disabled = true; // подвійний клік не має списати дві знижки
    bt.set(F.doc(db, 'students', n), { name: n, paid: F.increment(P_PACK.n), pdUsed: F.increment(1) }, { merge: true });
    bt.set(F.doc(F.collection(db, 'payments')), { student: n, date: iso(new Date()), lessons: P_PACK.n, amount: pPrice(pct), disc: pct });
    return run(bt.commit().then(() => toast(`${n}: +${P_PACK.n} уроків, ${pct === 100 ? 'безкоштовно' : money(pPrice(pct)) + ` (знижка ${pct}%)`}`)));
  }
  const pl = e.target.closest('[data-plink]');
  if (pl) return copyText(`${location.origin}${location.pathname}?g=${students[pl.dataset.plink]?.ptok}`, `Посилання для батьків ${pl.dataset.plink} скопійовано`);
  const aw = e.target.closest('[data-awards]');
  if (aw) return openAwards(aw.dataset.awards);
  const ce = e.target.closest('[data-cert]');
  if (ce) return openCertIssue(ce.dataset.cert);
  const cw = e.target.closest('[data-chatwith]');
  if (cw) { chatName = cw.dataset.chatwith; openChat(); return showTab($('#panel .tabs'), 'chats'); }
  const ph = e.target.closest('[data-photos]');
  if (ph) return openPhotos(ph.dataset.photos);
  const fo = e.target.closest('[data-folio]');
  if (fo) {
    return openFolioDlg(fo.dataset.folio);
  }
  const b = e.target.closest('[data-link]');
  if (!b) return;
  const name = b.dataset.link;
  let token = students[name]?.token;
  if (!token) {
    token = [...crypto.getRandomValues(new Uint8Array(8))].map(x => (x % 36).toString(36)).join('');
    await run(F.setDoc(F.doc(db, 'students', name), { token }, { merge: true }));
  }
  const url = `${location.origin}${location.pathname}?s=${token}`;
  try { await navigator.clipboard.writeText(url); toast(`Посилання для ${name} скопійовано`); }
  catch { toast(url); }
};

document.addEventListener('click', e => {
  if (!e.target.closest('#mkTest') || !isTeacher) return;
  if (students[TEST_NAME] && !students[TEST_NAME].test) return toast(`Учень «${TEST_NAME}» уже є — перейменуй його`);
  run(F.setDoc(F.doc(db, 'students', TEST_NAME), { name: TEST_NAME, test: true, token: newCode(8), paid: 8, course: COURSES[0] || '' }, { merge: true }).then(() => toast('🧪 Тестового учня створено — відкривай «Кабінет ↗»')));
});
// Виправити суму зарахування (напр. домовились про іншу ціну) — дохід у статистиці перерахується
document.addEventListener('click', e => {
  const b = e.target.closest('[data-payfix]');
  if (!b || !isTeacher) return;
  const id = b.dataset.payfix, x = payments[id];
  if (!x) return;
  const v = prompt(`Сума зарахування: ${x.student}, ${shortDate(x.date)}, ${x.lessons || 0} уроків, ₴`, x.amount || 0);
  if (v == null || v.trim() === '') return;
  const nv = Math.round(+v);
  if (!(nv >= 0)) return toast('Вкажи суму числом');
  if (nv === x.amount) return;
  run(F.setDoc(F.doc(db, 'payments', id), { amount: nv }, { merge: true }).then(() => toast(`${x.student}: ${money(x.amount || 0)} → ${money(nv)}`)));
});
$('#addStudent').onsubmit = e => {
  e.preventDefault();
  const name = cleanName(e.target.elements['name'].value);
  if (!name) return;
  run(ensureStudent(name));
  e.target.reset();
};

$('#seed').onclick = () => {
  const b = F.writeBatch(db);
  for (const [k, n] of Object.entries(SEED)) {
    b.set(F.doc(db, 'lessons', k), { student: n });
    b.set(F.doc(db, 'students', n), { name: n }, { merge: true });
  }
  run(b.commit().then(() => toast('Розклад імпортовано')));
};

setInterval(render, 30_000); // оновлює підсвітку поточної години й статус «в мережі»

// ---------- Рівні й медалі ----------
// Зараховані відгуки: 5★ з текстом від REVIEW_MIN символів, якщо викладач не сховав їх з сайту
const goodReviews = list => list.filter(x => revOk(x) && !reviewsPub?.[revId(x)]?.hidden).map(x => x.date || ''); // дати — для reviewXp
// 🧪 Тестовий учень: рівень 50 — відкрито всі скіни й предмети (лише показ, справжні дані не змінюються)
const TEST_XP = xpForLevel(50);
const myGrowth = () => { const g = myGrowth0(); return me.test ? { ...g, xp: g.xp + TEST_XP, ...levelOf(g.xp + TEST_XP) } : g; };
const myGrowth0 = () => growth({ present: me.present || 0, best: me.best || 0, manual: (me.badges || []).filter(isManual),
  subsList: Object.values(meSubs), spinsList: Object.values(meSpins), certs: me.certs || [], gifts: Object.entries(meGifts), eggList: Object.keys(meEggs).map(id => ({ id, token })), typList: Object.keys(meTyp), msList: Object.keys(meMs), trainList: Object.values(meTrain),
  reviews: goodReviews(Object.entries(meRatings).map(([id, x]) => ({ ...x, id, token }))), likes: me.lk || 0 });
// 📊 «Мій шлях» в «Огляді»: відвідування за весь час (me.tot рахує панель викладача з усіх відміток;
// поки її немає — з останніх 30 у history), дорога значків, місяці, факти. Кільце/рівень/медалі вже є в картках вище — не дублюємо
const ST_GOALS = [[1, 'Перший урок 🎉'], [10, '10 уроків 💪'], [25, '25 уроків 🏅'], [50, '50 уроків 🏆'], [100, '100 уроків 👑'], [150, '150 уроків 🚀'], [200, '200 уроків 🌟']];
// позиція на дорозі значків (вузли через рівні проміжки, тому шкала нелінійна), %
function stRoadPos(p) {
  const ms = [0, ...ST_GOALS.map(x => x[0])], n = ms.length - 1;
  let i = 0; while (i < n && ms[i + 1] <= p) i++;
  return i === n ? 100 : (i + (p - ms[i]) / (ms[i + 1] - ms[i])) / n * 100;
}
console.assert(stRoadPos(0) === 0 && Math.abs(stRoadPos(1) - 100 / 7) < 1e-9 && stRoadPos(200) === 100 && stRoadPos(999) === 100 && Math.abs(stRoadPos(30) - 3.2 / 7 * 100) < 1e-9, 'stRoadPos');
function meStatsHtml() {
  const t = me.tot || attTotals(me.history || []), all = t.p + t.a + t.e;
  if (!all) return '';
  const pct = t.p + t.a ? Math.round(t.p / (t.p + t.a) * 100) : 100, days = t.first ? Math.max(1, Math.round((Date.now() - parseIso(t.first)) / 864e5)) : 0;
  const now = new Date(), mon = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1), k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; mon.push([d.toLocaleDateString('uk', { month: 'short' }).replace('.', ''), t.m[k] || 0]); }
  const mx = Math.max(1, ...mon.map(x => x[1])), wdMax = Math.max(...t.wd), monTot = mon.reduce((a, x) => a + x[1], 0);
  // ДЗ і роботи: остання здача кожного завдання
  const last = {};
  Object.values(meSubs).sort((a, b) => ms(a.created) - ms(b.created)).forEach(x => { last[x.hw] = x; });
  const L = Object.values(last), ok = L.filter(x => x.status === 'ok').length;
  const wmax = Object.fromEntries((me.works || []).map(w => [w.id, w.max || 12]));
  const sc = L.filter(x => x.score != null && wmax[x.hw]).map(x => x.score / wmax[x.hw] * 12), avg = sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : 0;
  const typBest = Math.max(0, ...Object.values(meTyp).map(x => +x.cpm || 0)), tr = Object.keys(meTrain).length, nb = Object.keys(meNotebook).length;
  const goal = ST_GOALS.find(([n]) => n > t.p);
  const facts = [
    wdMax && ['📅', `Найчастіше займаєшся <b>${['в понеділок', 'у вівторок', 'в середу', 'в четвер', "у п'ятницю", 'в суботу', 'в неділю'][t.wd.indexOf(wdMax)]}</b>`],
    me.best && ['🔥', `Рекорд — <b>${me.best}</b> ${plural(me.best, 'урок', 'уроки', 'уроків')} поспіль без пропусків`],
    L.length && ['📚', `Здано <b>${L.length}</b> ${plural(L.length, 'завдання', 'завдання', 'завдань')}, зараховано <b>${ok}</b>`],
    sc.length && ['🎓', `Середній бал за роботи — <b>${avg.toFixed(1)}</b> з 12`],
    typBest && ['⌨️', `Рекорд друку — <b>${typBest}</b> зн/хв`],
    tr && ['🎯', `<b>${tr}</b> ${plural(tr, 'день', 'дні', 'днів')} у тренажерах`],
    nb && ['📓', `<b>${nb}</b> ${plural(nb, 'запис', 'записи', 'записів')} у зошиті`],
  ].filter(Boolean);
  const seg = (n, c) => n ? `<i class="${c}" style="flex:${n}"></i>` : '';
  return `<section class="mp" aria-label="Мій шлях">
    <div class="mp-top">
      <p class="mp-big"><b>${t.p}</b> ${plural(t.p, 'урок', 'уроки', 'уроків')} <span>≈ ${t.p} ${plural(t.p, 'година', 'години', 'годин')} коду</span></p>
      ${t.first ? `<p class="mp-since">Разом з ${longDate(t.first)}<br><b>${days}</b> ${plural(days, 'день', 'дні', 'днів')} навчання</p>` : ''}
    </div>
    <div class="mp-road" style="--x:${stRoadPos(t.p)}%">
      <div class="mp-track"><i></i><span class="mp-me"></span></div>
      <ol>${[0, ...ST_GOALS.map(x => x[0])].map(n => `<li class="${t.p >= n ? 'on' : ''}">${n || 'старт'}</li>`).join('')}</ol>
      <p class="mp-next">${goal ? `Ще <b>${goal[0] - t.p}</b> до значка «${goal[1]}»` : 'Усі значки за уроки зібрано 👑'}</p>
    </div>
    <div class="mp-att">
      <div class="mp-seg">${seg(t.p, 'ok')}${seg(t.a, 'bad')}${seg(t.e, 'ex')}</div>
      <p><span class="ok">✅ був <b>${t.p}</b></span><span class="bad">❌ пропустив <b>${t.a}</b></span><span class="ex">↻ переніс <b>${t.e}</b></span><span class="pc">відвідуваність <b>${pct}%</b></span></p>
    </div>
    <div class="mp-low">
      <div class="mp-mon"><p class="mp-k">За пів року — ${monTot} ${plural(monTot, 'урок', 'уроки', 'уроків')}</p>
        <div class="mp-bars">${mon.map(([n, v], i) => `<div class="${i === 5 ? 'cur' : ''}" title="${n}: ${v}"><em>${v || ''}</em><i style="--v:${v / mx}"></i><small>${n}</small></div>`).join('')}</div></div>
      ${facts.length ? `<ul class="mp-facts">${facts.map(([e, s]) => `<li><span>${e}</span><p>${s}</p></li>`).join('')}</ul>` : ''}
    </div>
  </section>`;
}
function growthOf(n, recs) {
  const st = students[n] || {}, tok = st.token, pr = progress(recs[n] || []);
  return growth({ present: pr.present, best: pr.best, manual: st.badges || [], certs: st.certs || [],
    subsList: tok ? Object.values(subs).filter(x => x.token === tok) : [], spinsList: tok ? Object.values(spins).filter(x => x.token === tok) : [],
    gifts: tok ? Object.values(gifts).filter(x => x.token === tok).map(x => [x.id, x]) : [], eggList: tok ? Object.values(eggs).filter(x => x.token === tok) : [], typList: tok ? Object.values(typs).filter(x => x.token === tok) : [], msList: tok ? Object.values(mss).filter(x => x.token === tok) : [], trainList: tok ? Object.values(trains).filter(x => x.token === tok) : [],
    reviews: tok ? goodReviews(Object.values(ratings).filter(x => x.token === tok)) : [], likes: tok && typeof pjLikeN === 'function' ? pjLikeN(tok) : 0 });
}
const lvlHtml = g => `<div class="lvl"><b>${g.lvl}</b><div><span><b>${rank(g.lvl)}</b> · ${g.xp} XP</span>
  <div class="xpbar"><i style="width:${g.rest / g.need * 100}%"></i></div><small class="muted">до рівня ${g.lvl + 1}: ${g.need - g.rest} XP</small></div></div>`;
const medalHtml = (b, cls = '', tag = 'span', attrs = '') => {
  const m = medalOf(b);
  return `<${tag} class="medal t-${m.t} ${cls}" title="${esc(m.n)}"${attrs}><i>${m.e}</i>${cls.includes('mini') ? '' : `<b>${esc(m.n)}</b>`}</${tag}>`;
};
const weekKey = () => { const t = tzParts(BASE_TZ, Date.now()).date; return addDays(t, -dayIdx(parseIso(t))); };

// ---------- Персонаж: SVG, речі відкриваються з рівнями ----------
const AV = {
  kind: [['blob', 'Круглик', 1], ['cat', 'Котик', 1], ['bunny', 'Зайчик', 1], ['bear', 'Ведмедик', 1], ['alien', 'Прибулець', 1],
    ['fox', 'Лисичка', 3], ['robot', 'Робот', 4], ['dino', 'Динозаврик', 6], ['penguin', 'Пінгвін', 6], ['owl', 'Сова', 7], ['panda', 'Панда', 8],
    ['ghost', 'Привид', 9], ['octo', 'Восьминіжка', 10], ['drake', 'Дракончик', 12], ['astro', 'Космонавт', 15], ['star', 'Зірочка', 'video']],
  color: [['#3D5AFE', '', 1], ['#0FB48F', '', 1], ['#E0408A', '', 1], ['#FFB020', '', 1], ['#5BC0EB', '', 1], ['#8BC34A', '', 1], ['#FF8FB1', '', 1], ['#A1887F', '', 1],
    ['#9B5CFF', '', 3], ['#12C2A0', '', 3], ['#FF3D71', '', 4], ['#FF6B3D', '', 5], ['#6D28D9', '', 6], ['#1E293B', '', 7], ['#00B8D9', '', 8], ['#E8B923', '', 9],
    ['#B8E62E', '', 10], ['#C0C7D1', '', 11], ['#F5F0E6', '', 13]],
  head: [['none', 'Нічого', 1], ['bow', 'Бантик', 1], ['flower', 'Квітка', 1], ['santa', 'Шапка Санти', 1], ['cap', 'Кепка', 2], ['beanie', 'Шапка з помпоном', 2],
    ['party', 'Святковий ковпак', 3], ['chef', 'Ковпак кухаря', 3], ['phones', 'Навушники', 4], ['pirate', 'Бандана пірата', 5], ['wizard', 'Капелюх мага', 6],
    ['cowboy', 'Ковбойський капелюх', 7], ['halo', 'Німб', 8], ['ninja', 'Пов’язка ніндзя', 9], ['crown', 'Корона', 10], ['viking', 'Шолом вікінга', 11],
    ['tiara', 'Діадема', 12], ['propeller', 'Кепка з пропелером', 13], ['unicorn', 'Ріг єдинорога', 'wheel'], ['mitre', 'Митра Святого Миколая', 'nik'], ['starcrown', 'Зоряна корона', 'lot'], ['antlers', 'Оленячі роги', 'santa']],
  face: [['none', 'Нічого', 1], ['freckles', 'Веснянки', 1], ['mustache', 'Вуса', 1], ['clown', 'Ніс клоуна', 2], ['glasses', 'Окуляри', 3], ['hearts', 'Окуляри-сердечка', 4],
    ['shades', 'Темні окуляри', 5], ['monocle', 'Монокль', 6], ['patch', 'Пов’язка на око', 7], ['mask', 'Маска героя', 8], ['stareyes', 'Очі-зірочки', 9],
    ['vr', 'VR-окуляри', 10], ['beard', 'Борода', 11], ['cyber', 'Кібер-око', 13]],
  neck: [['none', 'Нічого', 1], ['scarf', 'Шарфик', 1], ['bowtie', 'Метелик', 1], ['beads', 'Намисто', 2], ['tie', 'Краватка', 4], ['medal', 'Медаль', 6],
    ['bell', 'Дзвоник', 8], ['chain', 'Золотий ланцюг', 12]],
  hand: [['none', 'Нічого', 1], ['lolli', 'Льодяник', 1], ['ice', 'Морозиво', 1], ['book', 'Книжка', 2], ['pencil', 'Олівець', 3], ['flag', 'Прапорець', 3],
    ['laptop', 'Ноутбук', 5], ['wand', 'Чарівна паличка', 7], ['trophy', 'Кубок', 9], ['joystick', 'Джойстик', 11], ['torch', 'Смолоскип', 13], ['snowglobe', 'Снігова куля', 'santa']],
  back: [['none', 'Нічого', 1], ['backpack', 'Рюкзак', 1], ['balloon', 'Повітряна кулька', 2], ['guitar', 'Гітара', 3], ['cape', 'Плащ', 4], ['sword', 'Меч', 5],
    ['butterfly', 'Крила метелика', 6], ['wings', 'Крила', 7], ['kite', 'Повітряний змій', 8], ['bat', 'Крила кажана', 9], ['quiver', 'Сагайдак', 11],
    ['jet', 'Реактивний ранець', 12], ['fairy', 'Крила феї', 13], ['dragon', 'Крила дракона', 14], ['rainbow', 'Веселкові крила', 'wheel'], ['giftbag', 'Мішок подарунків', 'nik'], ['comet', 'Хвіст комети', 'lot']],
};
const AV_LABEL = { kind: 'Персонаж', color: 'Колір', head: 'Голова', face: 'Обличчя', neck: 'Шия', hand: 'В руці', back: 'Спина', dance: 'Танець', frame: 'Рамка', skin: 'Стиль кабінету' };
const AV_ICON = { kind: '🐾', color: '🎨', head: '🎩', face: '👓', neck: '🧣', hand: '✋', back: '🎒', dance: '💃', frame: '💠', skin: '🖼️' };
// 💃 Танці відкриваються з рівнем; 💠 рамки — за серію (найкращу, тож не зникають) і рівень. Видно в рейтингу й у кабінеті
const DANCES = [['none', 'Без танцю', 1], ['wave', 'Погойдування', 1], ['bounce', 'Стрибунець', 3], ['spin', 'Дзиґа', 5], ['wiggle', 'Желе', 8], ['moon', 'Невагомість', 12], ['robot', 'Робо-денс', 15]];
const FRAMES = [['none', 'Без рамки', '', () => true], ['fire', 'Вогонь', 'Серія 5 уроків поспіль', (l, b) => b >= 5], ['ice', 'Лід', 'Серія 10 уроків поспіль', (l, b) => b >= 10], ['rainbow', 'Веселка', 'Рівень 15', l => l >= 15]];
const danceOk = (d, lvl) => DANCES.some(x => x[0] === d && lvl >= x[2]), frameOk = (f, lvl, best) => !!FRAMES.find(x => x[0] === f)?.[3](lvl, best);
console.assert(danceOk('spin', 5) && !danceOk('spin', 4) && !danceOk('x', 99) && frameOk('fire', 1, 5) && !frameOk('ice', 20, 9) && frameOk('rainbow', 15, 0) && !frameOk('zzz', 99, 99), 'dance/frame');
const avRing = (n, r, f) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2; return f((60 + r * Math.cos(t)).toFixed(1), (60 + r * Math.sin(t)).toFixed(1), Math.round(t * 180 / Math.PI)); }).join('');
const AV_FRAME = {
  fire: '<defs><linearGradient id="avFf" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FF3D00"/><stop offset="1" stop-color="#FFD23F"/></linearGradient></defs>'
    + avRing(14, 52, (x, y, d) => `<path d="M-5 0Q-3 -7 0 -10Q3 -7 5 0Z" fill="#FF7A00" transform="translate(${x} ${y}) rotate(${d + 90})"/>`) + '<circle cx="60" cy="60" r="52" fill="none" stroke="url(#avFf)" stroke-width="5"/>',
  ice: '<circle cx="60" cy="60" r="52" fill="none" stroke="#9EE6FF" stroke-width="5"/><circle cx="60" cy="60" r="52" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 9" opacity=".9"/>'
    + avRing(8, 52, (x, y, d) => `<path d="M0 -7L2.5 0L0 7L-2.5 0Z" fill="#E6F8FF" stroke="#5BC0EB" stroke-width="1" transform="translate(${x} ${y}) rotate(${d + 90})"/>`),
  rainbow: ['#FF4D6D', '#FFB020', '#FFE14D', '#3DDC84', '#3D8BFF', '#9B5CFF'].map((c, i) => `<circle cx="60" cy="60" r="52" fill="none" stroke="${c}" stroke-width="6" pathLength="6" stroke-dasharray="1 5" stroke-dashoffset="${-i}"/>`).join(''),
};
const AV_DEFAULT = { kind: 'blob', color: '#3D5AFE', head: 'none', face: 'none', neck: 'none', hand: 'none', back: 'none' };
const avStar = (x, y, R, r = R * .45) => 'M' + Array.from({ length: 10 }, (_, i) => { const t = Math.PI / 5 * i - Math.PI / 2, d = i % 2 ? r : R; return `${(x + d * Math.cos(t)).toFixed(1)} ${(y + d * Math.sin(t)).toFixed(1)}`; }).join('L') + 'Z';
const meAv = () => ({ ...AV_DEFAULT, ...meAvatar });
function avatarSvg(a = AV_DEFAULT, lvl = 1, px = 120) {
  const c = /^#[0-9A-Fa-f]{6}$/.test(a.color) ? a.color : AV_DEFAULT.color, robot = a.kind === 'robot';
  const back = { cape: '<path d="M34 62Q60 50 86 62L98 112Q60 100 22 112Z" fill="#E5364F"/>',
    wings: '<path d="M30 66Q2 38 8 80Q18 72 30 86ZM90 66Q118 38 112 80Q102 72 90 86Z" fill="#fff" stroke="#BFD0FF" stroke-width="2"/>',
    rainbow: '<defs><linearGradient id="avRb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF4D6D"/><stop offset=".25" stop-color="#FFB020"/><stop offset=".5" stop-color="#3DDC84"/><stop offset=".75" stop-color="#3D8BFF"/><stop offset="1" stop-color="#9B5CFF"/></linearGradient></defs><path d="M30 66Q-2 30 4 84Q16 74 30 90ZM90 66Q122 30 116 84Q104 74 90 90Z" fill="url(#avRb)" stroke="#fff" stroke-width="2"/>',
    jet: '<rect x="18" y="56" width="14" height="36" rx="6" fill="#8A97AB"/><rect x="88" y="56" width="14" height="36" rx="6" fill="#8A97AB"/><path d="M20 92l5 16 5-16ZM90 92l5 16 5-16Z" fill="#FFB020"/>',
    backpack: '<rect x="80" y="56" width="28" height="36" rx="9" fill="#FFB020"/><rect x="86" y="66" width="18" height="11" rx="4" fill="#E08A00"/>',
    balloon: '<path d="M94 84Q110 62 102 38" fill="none" stroke="#8A97AB" stroke-width="1.5"/><ellipse cx="102" cy="24" rx="12" ry="14" fill="#FF4D6D"/><path d="M99 38l3 4 3-4Z" fill="#FF4D6D"/><ellipse cx="98" cy="19" rx="3" ry="5" fill="#fff" opacity=".45"/>',
    guitar: '<g transform="rotate(-28 24 82)"><rect x="20" y="26" width="7" height="44" rx="2" fill="#8D5524"/><ellipse cx="23.5" cy="80" rx="13" ry="15" fill="#E08A00"/><circle cx="23.5" cy="80" r="4.5" fill="#5A3A12"/></g>',
    sword: '<path d="M108 6L114 12L88 40L82 34Z" fill="#DDE3EC" stroke="#8A97AB" stroke-width="1.5"/><path d="M78 30L92 44" stroke="#C98B00" stroke-width="5" stroke-linecap="round"/>',
    bat: '<path d="M30 66Q6 36 2 72Q10 64 14 76Q18 66 22 80Q26 70 30 86ZM90 66Q114 36 118 72Q110 64 106 76Q102 66 98 80Q94 70 90 86Z" fill="#3B2A5C"/>',
    dragon: '<path d="M32 64Q0 18 4 78L14 70L16 84L26 76L30 90ZM88 64Q120 18 116 78L106 70L104 84L94 76L90 90Z" fill="#E5364F" stroke="#FFB020" stroke-width="2" stroke-linejoin="round"/>',
    comet: '<path d="M84 62Q108 34 118 4Q98 22 70 50Z" fill="#FFB020" opacity=".85"/><path d="M80 60Q98 40 106 18Q90 32 68 54Z" fill="#FFE08A"/><circle cx="74" cy="56" r="10" fill="#FFF3C4" stroke="#FFD23F" stroke-width="2"/>',
    giftbag: '<rect x="88" y="26" width="14" height="12" rx="2" fill="#E5364F"/><path d="M95 26v12M88 32h14" stroke="#FFD23F" stroke-width="2"/><path d="M82 48Q80 36 94 36Q108 36 104 48Q116 70 106 94Q92 102 80 94Q70 70 82 48Z" fill="#B5651D"/><path d="M83 46Q93 52 103 46" fill="none" stroke="#E5364F" stroke-width="3" stroke-linecap="round"/>',
    butterfly: '<path d="M34 70Q4 30 8 68Q2 94 32 86ZM86 70Q116 30 112 68Q118 94 88 86Z" fill="#FF8FB1" stroke="#9B5CFF" stroke-width="2"/><circle cx="16" cy="62" r="4" fill="#fff" opacity=".7"/><circle cx="104" cy="62" r="4" fill="#fff" opacity=".7"/>',
    kite: '<path d="M92 88Q112 60 106 32" fill="none" stroke="#8A97AB" stroke-width="1.2"/><path d="M106 4L117 18L106 34L95 18Z" fill="#12C2A0" stroke="#0E9C80" stroke-width="1.5"/><path d="M106 4V34M95 18h22" stroke="#fff" stroke-width="1" opacity=".7"/><path d="M106 34q-4 6 0 10q4 4 0 10" fill="none" stroke="#FFB020" stroke-width="2"/>',
    quiver: '<g transform="rotate(-22 28 70)"><path d="M23 46l-3-16M28 46v-18M33 46l3-16" stroke="#C9B79C" stroke-width="2"/><path d="M17 30l3 6 3-6ZM25 26l3 6 3-6ZM33 30l3 6 3-6Z" fill="#E5364F"/><rect x="20" y="44" width="16" height="44" rx="5" fill="#8D5524"/><path d="M20 54h16M20 78h16" stroke="#5A3A12" stroke-width="2"/></g>',
    fairy: '<path d="M32 62Q0 8 12 58Q-2 86 30 82ZM88 62Q120 8 108 58Q122 86 90 82Z" fill="#BFF4FF" fill-opacity=".75" stroke="#7FE3FF" stroke-width="1.5"/><circle cx="10" cy="36" r="1.8" fill="#fff"/><circle cx="112" cy="40" r="1.8" fill="#fff"/><circle cx="18" cy="74" r="1.4" fill="#fff"/>' }[a.back] || '';
  const wing = ['wings', 'bat', 'dragon', 'rainbow', 'butterfly', 'fairy'].includes(a.back), sway = ['balloon', 'kite'].includes(a.back);
  // вуха, антени й шипи малюються за тілом — видно лише те, що виступає
  const ears = { cat: `<path d="M30 52L33 16L56 38ZM90 52L87 16L64 38Z" fill="${c}"/><path d="M36 42L38 26L49 37ZM84 42L82 26L71 37Z" fill="#fff" opacity=".45"/>`,
    fox: `<path d="M24 58L26 14L56 40ZM96 58L94 14L64 40Z" fill="${c}"/><path d="M30 44L31 24L45 38ZM90 44L89 24L75 38Z" fill="#14213D" opacity=".3"/>`,
    bunny: `<ellipse cx="45" cy="22" rx="8" ry="21" fill="${c}"/><ellipse cx="75" cy="22" rx="8" ry="21" fill="${c}"/><ellipse cx="45" cy="23" rx="4" ry="14" fill="#fff" opacity=".45"/><ellipse cx="75" cy="23" rx="4" ry="14" fill="#fff" opacity=".45"/>`,
    bear: `<circle cx="31" cy="42" r="12" fill="${c}"/><circle cx="89" cy="42" r="12" fill="${c}"/><circle cx="31" cy="42" r="6" fill="#fff" opacity=".4"/><circle cx="89" cy="42" r="6" fill="#fff" opacity=".4"/>`,
    dino: '<path d="M34 46L40 28L48 40L56 22L64 38L72 22L78 40L86 30L88 48Z" fill="#FFB020"/>',
    penguin: `<ellipse cx="25" cy="80" rx="7" ry="18" transform="rotate(25 25 80)" fill="${c}"/><ellipse cx="95" cy="80" rx="7" ry="18" transform="rotate(-25 95 80)" fill="${c}"/><ellipse cx="46" cy="106" rx="9" ry="5" fill="#FFB020"/><ellipse cx="74" cy="106" rx="9" ry="5" fill="#FFB020"/>`,
    owl: `<path d="M28 48L28 20L48 38ZM92 48L92 20L72 38Z" fill="${c}"/>`,
    panda: '<circle cx="31" cy="42" r="12" fill="#14213D" stroke="#fff" stroke-opacity=".35" stroke-width="2"/><circle cx="89" cy="42" r="12" fill="#14213D" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>',
    octo: ['M30 86Q20 102 30 110', 'M44 92Q40 110 50 113', 'M60 94V113', 'M76 92Q80 110 70 113', 'M90 86Q100 102 90 110'].map(d => `<path d="${d}" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/>`).join(''),
    drake: `<path d="M26 66L4 46L12 70L2 78L26 86ZM94 66L116 46L108 70L118 78L94 86Z" fill="${c}" stroke="#14213D" stroke-opacity=".25" stroke-width="1.5" stroke-linejoin="round"/><path d="M40 42L32 14L52 36ZM80 42L88 14L68 36Z" fill="#FFD23F" stroke="#C98B00" stroke-width="1.5" stroke-linejoin="round"/>`,
    astro: '<rect x="14" y="58" width="11" height="22" rx="4" fill="#DDE3EC"/><rect x="95" y="58" width="11" height="22" rx="4" fill="#DDE3EC"/><path d="M84 40L96 22" stroke="#8A97AB" stroke-width="2.5"/><circle cx="97" cy="20" r="3.5" fill="#FF4D6D"/>' }[a.kind] || '';
  const ant = robot ? '<path d="M60 32V18" stroke="#8A97AB" stroke-width="3"/><circle cx="60" cy="15" r="5" fill="#FFD23F"/>'
    : a.kind === 'alien' ? `<path d="M46 38L38 14M74 38L82 14" stroke="${c}" stroke-width="4" stroke-linecap="round"/><circle cx="38" cy="12" r="6" fill="#B8FF3D"/><circle cx="82" cy="12" r="6" fill="#B8FF3D"/>` : '';
  const body = robot ? `<rect x="24" y="32" width="72" height="72" rx="18" fill="${c}"/>`
    : a.kind === 'ghost' ? `<path d="M22 70Q22 32 60 32Q98 32 98 70V106L88 97L79 106L70 97L60 106L50 97L41 106L32 97L22 106Z" fill="${c}"/>`
    : a.kind === 'star' ? `<path d="M60 18L72 50L106 52L80 74L89 108L60 89L31 108L40 74L14 52L48 50Z" fill="${c}" stroke="#FFD23F" stroke-width="3" stroke-linejoin="round"/><circle cx="60" cy="68" r="52" fill="#FFD23F" opacity=".12"/>`
    : a.kind === 'octo' ? `<ellipse cx="60" cy="64" rx="38" ry="33" fill="${c}"/>`
    : `<ellipse cx="60" cy="70" rx="38" ry="36" fill="${c}"/>`;
  // плями, дзьоби, «маски» нових персонажів — поверх тіла, під очима
  const deco = { penguin: '<path d="M34 72Q34 48 60 52Q86 48 86 72Q86 102 60 104Q34 102 34 72Z" fill="#fff" opacity=".85"/>',
    owl: '<circle cx="47" cy="63" r="13" fill="#FFF3C4"/><circle cx="73" cy="63" r="13" fill="#FFF3C4"/><path d="M48 94q3 3 6 0M58 98q3 3 6 0M66 94q3 3 6 0" fill="none" stroke="#14213D" stroke-width="2" opacity=".3"/>',
    panda: '<ellipse cx="46" cy="64" rx="11" ry="13" transform="rotate(25 46 64)" fill="#14213D"/><ellipse cx="74" cy="64" rx="11" ry="13" transform="rotate(-25 74 64)" fill="#14213D"/>',
    octo: '<circle cx="42" cy="42" r="4" fill="#fff" opacity=".3"/><circle cx="80" cy="46" r="3" fill="#fff" opacity=".3"/><circle cx="72" cy="36" r="2" fill="#fff" opacity=".3"/>',
    drake: '<path d="M48 94h24M51 100h18" stroke="#FFD23F" stroke-width="2.5" stroke-linecap="round" opacity=".75"/>' }[a.kind] || '';
  const snout = { penguin: '<path d="M54 74L60 81L66 74Z" fill="#FFB020"/>', owl: '<path d="M56 72L60 80L64 72Z" fill="#FFB020"/>', panda: '<ellipse cx="60" cy="76" rx="4" ry="3" fill="#14213D"/>',
    drake: '<circle cx="56" cy="75" r="1.6" fill="#14213D"/><circle cx="64" cy="75" r="1.6" fill="#14213D"/>',
    astro: '<circle cx="60" cy="67" r="31" fill="#BFE9FF" fill-opacity=".16" stroke="#fff" stroke-width="3.5"/><path d="M38 58Q41 44 55 39" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>' }[a.kind] || '';
  const mask = a.face === 'mask' ? '<rect x="32" y="54" width="56" height="18" rx="9" fill="#14213D"/>' : '';
  const eyes = '<circle cx="47" cy="63" r="8" fill="#fff"/><circle cx="73" cy="63" r="8" fill="#fff"/><circle cx="48.5" cy="64" r="4" fill="#14213D"/><circle cx="74.5" cy="64" r="4" fill="#14213D"/>';
  const mouth = '<path d="M52 80Q60 87 68 80" fill="none" stroke="#14213D" stroke-width="3" stroke-linecap="round"/><circle cx="38" cy="76" r="4" fill="#FF6FB0" opacity=".55"/><circle cx="82" cy="76" r="4" fill="#FF6FB0" opacity=".55"/>';
  const face = { glasses: '<g fill="none" stroke="#14213D" stroke-width="2.5"><circle cx="47" cy="63" r="11"/><circle cx="73" cy="63" r="11"/><path d="M58 63h4"/></g>',
    shades: '<rect x="34" y="56" width="24" height="14" rx="5" fill="#14213D"/><rect x="62" y="56" width="24" height="14" rx="5" fill="#14213D"/><path d="M58 61h4" stroke="#14213D" stroke-width="3"/>',
    freckles: '<g fill="#8D5524" opacity=".6"><circle cx="35" cy="71" r="1.7"/><circle cx="40" cy="74" r="1.7"/><circle cx="34" cy="77" r="1.7"/><circle cx="85" cy="71" r="1.7"/><circle cx="80" cy="74" r="1.7"/><circle cx="86" cy="77" r="1.7"/></g>',
    mustache: '<path d="M60 76Q52 69 43 75Q49 81 60 78Q71 81 77 75Q68 69 60 76Z" fill="#14213D"/>',
    hearts: ['M47 72L38 63A5.5 5.5 0 0 1 47 56A5.5 5.5 0 0 1 56 63Z', 'M73 72L64 63A5.5 5.5 0 0 1 73 56A5.5 5.5 0 0 1 82 63Z'].map(d => `<path d="${d}" fill="#FF4D8D" stroke="#C2185B" stroke-width="1.5"/>`).join('') + '<path d="M56 62h8" stroke="#C2185B" stroke-width="2"/>',
    monocle: '<circle cx="73" cy="63" r="11" fill="#fff" fill-opacity=".15" stroke="#C98B00" stroke-width="2.5"/><path d="M83 68Q90 82 85 94" fill="none" stroke="#C98B00" stroke-width="1.5"/>',
    vr: '<rect x="29" y="52" width="62" height="22" rx="11" fill="#14213D"/><rect x="33" y="56" width="54" height="14" rx="7" fill="#3DDCFF" opacity=".8"/><path d="M38 60h12" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>',
    clown: '<circle cx="60" cy="74" r="6.5" fill="#E5364F"/><circle cx="58" cy="72" r="2" fill="#fff" opacity=".7"/>',
    patch: '<path d="M30 54L90 46" stroke="#14213D" stroke-width="2.5"/><ellipse cx="73" cy="63" rx="10.5" ry="9.5" fill="#14213D"/>',
    stareyes: `<path d="${avStar(47, 63, 10)}" fill="#FFD23F" stroke="#C98B00" stroke-width="1.5" stroke-linejoin="round"/><path d="${avStar(73, 63, 10)}" fill="#FFD23F" stroke="#C98B00" stroke-width="1.5" stroke-linejoin="round"/>`,
    beard: '<path d="M33 74Q34 106 60 110Q86 106 87 74Q78 90 60 90Q42 90 33 74Z" fill="#8D5524"/><path d="M52 82Q60 87 68 82" fill="none" stroke="#5A3A12" stroke-width="3" stroke-linecap="round"/>',
    cyber: '<rect x="61" y="53" width="24" height="20" rx="6" fill="#2B3445"/><circle class="av-glow" cx="73" cy="63" r="5.5" fill="#FF3D3D"/><circle cx="73" cy="63" r="2" fill="#fff"/><path d="M85 60h8M85 66h6" stroke="#8A97AB" stroke-width="2"/>' }[a.face] || '';
  const neck = { scarf: '<path d="M30 89Q60 104 90 89L92 98Q60 113 28 98Z" fill="#E5364F"/><path d="M76 99l4 15 8-2-3-15Z" fill="#C42A40"/><path d="M38 95l1.5 5M48 99l1 5M58 101v5M68 100l-1 5M78 97l-1.5 5" stroke="#fff" stroke-width="2" opacity=".55"/>',
    bowtie: '<path d="M60 96L46 88V104ZM60 96L74 88V104Z" fill="#E5364F"/><circle cx="60" cy="96" r="4" fill="#B3243A"/>',
    beads: [[38, 89], [44, 93], [51, 96], [60, 97], [69, 96], [76, 93], [82, 89]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.3" fill="${['#FFD23F', '#fff', '#FF4D8D'][i % 3]}" stroke="#14213D" stroke-opacity=".2"/>`).join(''),
    tie: '<path d="M55 88h10l-2 5 4 15-7 6-7-6 4-15Z" fill="#E5364F" stroke="#14213D" stroke-opacity=".3"/><path d="M57 98l7-3M56 104l9-4" stroke="#FFD23F" stroke-width="1.6"/>',
    medal: `<path d="M48 84L60 100L72 84" fill="none" stroke="#3D8BFF" stroke-width="5"/><circle cx="60" cy="103" r="8" fill="#FFD23F" stroke="#C98B00" stroke-width="2"/><path d="${avStar(60, 103, 4.5)}" fill="#C98B00"/>`,
    bell: '<path d="M32 90Q60 102 88 90" fill="none" stroke="#E5364F" stroke-width="5" stroke-linecap="round"/><path d="M53 107Q53 96 60 96Q67 96 67 107Z" fill="#FFD23F" stroke="#C98B00" stroke-width="1.5"/><circle cx="60" cy="108" r="2" fill="#C98B00"/>',
    chain: '<path d="M34 87Q60 108 86 87" fill="none" stroke="#FFD23F" stroke-width="3.5" stroke-dasharray="4 2"/><circle cx="60" cy="100" r="6.5" fill="#FFD23F" stroke="#C98B00" stroke-width="1.5"/><circle cx="60" cy="100" r="2.5" fill="#C98B00"/>' }[a.neck] || '';
  const held = { lolli: '<path d="M95 90L103 60" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="104" cy="52" r="11" fill="#FF4D8D"/><path d="M104 52m-6 0a6 6 0 1 0 6-6a3.5 3.5 0 1 0 3 4" fill="none" stroke="#fff" stroke-width="2"/>',
    snowglobe: '<path d="M88 74h24l-3 9H91Z" fill="#B5651D"/><circle cx="100" cy="61" r="14" fill="#CDEBFF" stroke="#fff" stroke-width="2"/><path d="M100 50L93 66h14Z" fill="#17A86C"/><rect x="98.5" y="66" width="3" height="4" fill="#8B5A2B"/><circle cx="94" cy="55" r="1.5" fill="#fff"/><circle cx="106" cy="58" r="1.5" fill="#fff"/><circle cx="104" cy="52" r="1.2" fill="#fff"/><circle cx="92" cy="66" r="1.2" fill="#fff"/><path d="M92 54q3-5 8-6" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>',
    ice: '<path d="M90 68L97 94L104 68Z" fill="#E0A65A" stroke="#B5803C" stroke-width="1"/><circle cx="93" cy="63" r="7" fill="#FF8FB1"/><circle cx="101" cy="62" r="7" fill="#8BE0C0"/><circle cx="97" cy="54" r="7" fill="#FFF1C4"/><circle cx="97" cy="46" r="2.5" fill="#E5364F"/>',
    book: '<g transform="rotate(-12 102 76)"><rect x="90" y="60" width="24" height="30" rx="3" fill="#3D8BFF"/><rect x="93" y="60" width="3" height="30" fill="#2A63C9"/><path d="M99 70h11M99 75h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>',
    pencil: '<g transform="rotate(25 100 72)"><rect x="96" y="40" width="9" height="6" fill="#FF8FB1"/><rect x="96" y="46" width="9" height="38" fill="#FFB020"/><path d="M96 84l4.5 10 4.5-10Z" fill="#F4D6A8"/><path d="M99 91l1.5 3 1.5-3Z" fill="#14213D"/></g>',
    flag: '<path d="M97 94V36" stroke="#8D5524" stroke-width="3" stroke-linecap="round"/><g class="av-wave"><rect x="98" y="36" width="19" height="8" fill="#0057B7"/><rect x="98" y="44" width="19" height="8" fill="#FFD700"/></g>',
    laptop: '<g transform="rotate(-8 100 80)"><rect x="84" y="62" width="30" height="20" rx="3" fill="#2B3445"/><rect x="87" y="65" width="24" height="14" rx="1.5" fill="#3DDCFF"/><path d="M90 70h8M90 74h12" stroke="#14213D" stroke-width="1.6"/><path d="M80 82h38l-4 5H84Z" fill="#8A97AB"/></g>',
    wand: `<path d="M95 92L109 52" stroke="#14213D" stroke-width="4" stroke-linecap="round"/><path class="av-glow" d="${avStar(110, 46, 9)}" fill="#FFD23F" stroke="#fff" stroke-width="1"/><circle cx="100" cy="38" r="1.6" fill="#FFD23F"/><circle cx="117" cy="58" r="1.4" fill="#FFD23F"/>`,
    trophy: '<path d="M90 56q-8 0-6 8q2 6 8 6M112 56q8 0 6 8q-2 6-8 6" fill="none" stroke="#C98B00" stroke-width="2.5"/><path d="M90 54h22v6q0 14-11 17q-11-3-11-17Z" fill="#FFD23F" stroke="#C98B00" stroke-width="1.5"/><rect x="98" y="77" width="6" height="7" fill="#C98B00"/><rect x="93" y="84" width="16" height="6" rx="2" fill="#8D5524"/>',
    joystick: '<rect x="86" y="80" width="28" height="13" rx="5" fill="#2B3445"/><path d="M100 80V62" stroke="#8A97AB" stroke-width="3"/><circle cx="100" cy="58" r="6.5" fill="#E5364F"/><circle cx="108" cy="86" r="2.5" fill="#FFD23F"/>',
    torch: '<path d="M95 94L102 64" stroke="#8D5524" stroke-width="5" stroke-linecap="round"/><g class="av-fl"><path d="M103 38Q115 54 107 64Q100 69 96 62Q92 52 103 38Z" fill="#FF6B3D"/><path d="M103 48Q108 57 105 63Q100 63 100 58Q100 53 103 48Z" fill="#FFD23F"/></g>' }[a.hand] || '';
  const paw = held ? `<circle cx="95" cy="91" r="7.5" fill="${c}" stroke="#14213D" stroke-opacity=".25" stroke-width="1.5"/>` : '';
  const head = { cap: '<path d="M30 46Q60 12 90 46Z" fill="#E5364F"/><path d="M80 44Q100 44 104 50H82Z" fill="#B3243A"/>',
    phones: '<path d="M22 64Q22 24 60 24Q98 24 98 64" fill="none" stroke="#14213D" stroke-width="5"/><rect x="14" y="56" width="14" height="22" rx="6" fill="#14213D"/><rect x="92" y="56" width="14" height="22" rx="6" fill="#14213D"/>',
    wizard: '<path d="M34 42L60 0L86 42Z" fill="#7A4DFF"/><path d="M26 42Q60 52 94 42Q60 34 26 42Z" fill="#5B3DF0"/><path d="M60 14l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1Z" fill="#FFD23F"/>',
    unicorn: '<path d="M53 38L60 2L67 38Z" fill="#FFE3F4" stroke="#E0408A" stroke-width="2" stroke-linejoin="round"/><path d="M55 30l10-4M57 20l7-3M58 12l4-1.5" stroke="#E0408A" stroke-width="2" stroke-linecap="round"/>',
    crown: '<path d="M38 40L36 16L48 28L60 10L72 28L84 16L82 40Z" fill="#FFD23F" stroke="#C98B00" stroke-width="2"/><circle cx="60" cy="30" r="3" fill="#E5364F"/>',
    bow: '<path d="M60 30L43 19V41ZM60 30L77 19V41Z" fill="#FF4D8D"/><circle cx="60" cy="30" r="5" fill="#E0307A"/>',
    flower: '<g fill="#FFD23F"><circle cx="80" cy="22" r="5.5"/><circle cx="88" cy="29" r="5.5"/><circle cx="85" cy="38" r="5.5"/><circle cx="75" cy="38" r="5.5"/><circle cx="72" cy="29" r="5.5"/></g><circle cx="80" cy="31" r="4.5" fill="#E5364F"/>',
    santa: '<path d="M30 44Q50 2 92 26L84 44Z" fill="#E5364F"/><rect x="26" y="38" width="70" height="11" rx="5.5" fill="#fff"/><circle cx="94" cy="27" r="6.5" fill="#fff"/>',
    beanie: '<path d="M28 46Q28 16 60 16Q92 16 92 46Z" fill="#12C2A0"/><rect x="26" y="39" width="68" height="10" rx="5" fill="#0E9C80"/><circle cx="60" cy="13" r="7" fill="#FFD23F"/>',
    chef: '<path d="M38 42Q28 22 44 22Q46 9 60 11Q74 9 76 22Q92 22 82 42Z" fill="#fff" stroke="#DDE2EE" stroke-width="2"/><rect x="38" y="38" width="44" height="9" rx="3" fill="#fff" stroke="#DDE2EE" stroke-width="2"/>',
    cowboy: '<path d="M12 42Q60 58 108 42Q102 52 60 53Q18 52 12 42Z" fill="#8D5524"/><path d="M36 45Q33 17 48 19Q60 26 72 19Q87 17 84 45Z" fill="#A0652E"/><path d="M36 38Q60 45 84 38v6Q60 51 36 44Z" fill="#5A3A12"/>',
    ninja: '<path d="M24 44Q60 34 96 44L96 53Q60 43 24 53Z" fill="#14213D"/><path d="M95 46l17-7-7 10 10 3-19 1Z" fill="#14213D"/><circle cx="60" cy="43" r="4" fill="#E5364F"/>',
    tiara: '<path d="M40 40Q60 30 80 40L77 27L68 33L60 18L52 33L43 27Z" fill="#E6E9F2" stroke="#B9C2D6" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="27" r="3.4" fill="#FF4D8D"/><circle cx="46" cy="33" r="2" fill="#5BC0EB"/><circle cx="74" cy="33" r="2" fill="#5BC0EB"/>',
    propeller: '<path d="M32 44Q32 22 60 22Q88 22 88 44Z" fill="#3D5AFE"/><path d="M46 25Q52 22 60 22V44H38Q38 30 46 25Z" fill="#FFD23F"/><rect x="26" y="40" width="68" height="7" rx="3.5" fill="#E5364F"/><path d="M60 22V12" stroke="#14213D" stroke-width="2.5"/><g class="av-prop"><ellipse cx="60" cy="11" rx="17" ry="3.2" fill="#E5364F"/></g><circle cx="60" cy="11" r="3" fill="#14213D"/>',
    party: '<path d="M47 38L60 2L73 38Z" fill="#9B5CFF"/><path d="M51 28h18M55 17h10" stroke="#FFD23F" stroke-width="3"/><circle cx="60" cy="3" r="4.5" fill="#FF4D8D"/>',
    pirate: '<path d="M26 48Q28 18 60 18Q92 18 94 48Z" fill="#14213D"/><path d="M92 40l14 4-12 8" fill="#14213D"/><circle cx="60" cy="31" r="5" fill="#fff"/><path d="M55 38l10-4M55 34l10 4" stroke="#fff" stroke-width="1.6"/>',
    halo: '<ellipse cx="60" cy="16" rx="22" ry="6" fill="none" stroke="#FFD23F" stroke-width="4"/><ellipse cx="60" cy="16" rx="22" ry="6" fill="none" stroke="#fff" stroke-width="1" opacity=".7"/>',
    starcrown: `<path d="M38 40L40 18L50 30L60 8L70 30L80 18L82 40Z" fill="#6D28D9" stroke="#FFD23F" stroke-width="2" stroke-linejoin="round"/><path d="${avStar(60, 27, 6)}" fill="#FFD23F"/><circle cx="45" cy="34" r="2.2" fill="#5BC0EB"/><circle cx="75" cy="34" r="2.2" fill="#5BC0EB"/>`,
    antlers: '<g fill="none" stroke="#8B5A2B" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M44 40Q38 24 30 8M36 22L22 17M33 14L36 3"/><path d="M76 40Q82 24 90 8M84 22L98 17M87 14L84 3"/></g>',
    mitre: '<path d="M40 44L42 16Q60 -4 78 16L80 44Z" fill="#E5364F" stroke="#FFD23F" stroke-width="2.5" stroke-linejoin="round"/><path d="M60 4V44M47 24h26" stroke="#FFD23F" stroke-width="3.5" stroke-linecap="round"/><rect x="38" y="40" width="44" height="7" rx="3.5" fill="#FFD23F"/>',
    viking: '<path d="M32 34Q12 30 14 6Q22 24 38 26ZM88 34Q108 30 106 6Q98 24 82 26Z" fill="#F4E9D8" stroke="#C9B79C" stroke-width="2"/><path d="M30 48Q30 18 60 18Q90 18 90 48Z" fill="#8A97AB"/><path d="M60 18V48" stroke="#5F6B7E" stroke-width="3"/>' }[a.head] || '';
  const fr = AV_FRAME[a.frame] || '', dn = a.dance && a.dance !== 'none' && DANCES.some(x => x[0] === a.dance) ? ` class="dn-${a.dance}"` : '';
  const aura = lvl >= 10 ? '<circle cx="60" cy="66" r="58" fill="#FFD23F" opacity=".22"/><circle cx="60" cy="66" r="50" fill="#FFD23F" opacity=".18"/>' : '';
  // класи груп потрібні лише великому «живому» персонажу (.av-live) — там вони кліпають, махають і хитаються
  return `<svg${dn} viewBox="0 0 120 120" width="${px}" height="${px}" aria-hidden="true">${aura}${fr}<g class="av-b${wing ? ' av-wing' : sway ? ' av-sway' : ''}">${back}</g>${ears}${ant}${body}${a.kind === 'penguin' ? '' : '<ellipse cx="60" cy="88" rx="20" ry="13" fill="#fff" opacity=".25"/>'}${deco}${mask}<g class="av-e">${eyes}</g>${mouth}${snout}${face}${neck}<g class="av-h">${held}${paw}</g><g class="av-hd">${head}</g></svg>`;
}
// У викладача: персонаж учня, якщо він його вже створив, інакше літера
const moodTag = tok => { const x = moods[tok]; return x && MOODS[x.m] && x.d === tzParts(BASE_TZ, Date.now()).date ? `<i class="md-tag" title="Настрій сьогодні: ${MOODS[x.m][1]}">${MOODS[x.m][0]}</i>` : ''; };
const faceOf = (n, lvl = 1) => { const tok = students[n]?.token, a = avatars[tok]; return a ? `<span class="av-face sm">${avatarSvg(a, lvl, 40)}${moodTag(tok)}</span>` : `<span class="avatar" style="--h:${hue(n)}">${esc(n[0])}${moodTag(tok)}</span>`; };

// місця на персонажі (у % від сцени), куди чіпляються речі
const AV_PINS = [['head', 50, 1], ['face', 86, 40], ['back', 7, 50], ['hand', 94, 80], ['neck', 50, 95]];
let avTab = 'kind';
function renderAvatarTab(g) {
  const a = meAv(), won = new Set([...Object.values(meSpins).map(x => PRIZES[x.prize]?.item), ...Object.entries(meGifts).map(([id, x]) => giftItem(id, x))].flat().filter(Boolean));
  const SPECIAL = { wheel: ['🎡', 'Тільки з колеса фортуни'], nik: ['🎅', 'Тільки з подарунка Святого Миколая'], santa: ['🎄', 'Тільки з новорічного подарунка Санти'], lot: ['🎟️', 'Тільки з місячної лотереї'], video: ['🎬', 'За відеовідгук про навчання'] };
  const locked = need => SPECIAL[need] ? false : g.lvl < need, isOpen = (v, need) => SPECIAL[need] ? won.has(v) : g.lvl >= need;
  // найближча річ, що відкриється з рівнем, — мета, заради якої хочеться на урок
  const next = Object.entries(AV).flatMap(([k, o]) => o.filter(x => typeof x[2] === 'number' && x[2] > g.lvl).map(x => ({ k, name: x[1] || 'новий колір', need: x[2] })))
    .sort((x, y) => x.need - y.need)[0];
  const free = Object.values(AV).flat().filter(x => typeof x[2] === 'number' && x[2] <= g.lvl).length, all = Object.values(AV).flat().length;
  const tabs = [...Object.keys(AV), 'dance', 'frame', 'skin'], tab = tabs.includes(avTab) ? avTab : 'kind', mute = avMuted(), best = me.best || 0;
  const cnt = k => k === 'skin' ? `${SKINS.filter(x => g.lvl >= x[3]).length}/${SKINS.length}` : k === 'dance' ? `${DANCES.filter(x => g.lvl >= x[2]).length}/${DANCES.length}` : k === 'frame' ? `${FRAMES.filter(x => x[3](g.lvl, best)).length}/${FRAMES.length}` : `${AV[k].filter(([v, , n]) => isOpen(v, n)).length}/${AV[k].length}`;
  const tile = (k, [v, name, need]) => {
    const sp = SPECIAL[need], lock = sp ? !won.has(v) : locked(need), on = a[k] === v;
    const why = sp ? sp[1] : 'Відкриється на рівні ' + need;
    if (k === 'color') return `<button class="avx-col${on ? ' on' : ''}" data-av="color" data-v="${v}" style="--c:${v}"${lock ? ` disabled title="${why}"` : ` aria-label="Колір ${v}"`}><i></i>${lock ? `<small>🔒 ${need}</small>` : ''}</button>`;
    return `<button class="avx-it${on ? ' on' : ''}${lock ? ' lock' : ''}" data-av="${k}" data-v="${v}"${lock ? ` disabled title="${why}"` : ''}>
      <span>${avatarSvg({ ...a, [k]: v }, 1, 72)}</span><b>${esc(name)}</b>${sp ? `<small>${sp[0]}${lock ? ' 🔒' : ''}</small>` : lock ? `<small>🔒 рівень ${need}</small>` : on ? '<small>✓ вдягнено</small>' : ''}</button>`;
  };
  const pick = (k, v, name, open, why) => { const on = (a[k] || 'none') === v;
    return `<button class="avx-it${on ? ' on' : ''}${open ? '' : ' lock'}" data-av="${k}" data-v="${v}"${open ? '' : ` disabled title="${why}"`}><span>${avatarSvg({ ...a, [k]: v }, 1, 72)}</span><b>${esc(name)}</b>${open ? on ? '<small>✓ обрано</small>' : '' : `<small>🔒 ${why}</small>`}</button>`; };
  const body = tab === 'dance' ? `<p class="muted small">Танець видно в рейтингу й у кабінеті. Нові рухи відкриваються з рівнем</p><div class="avx-grid">${DANCES.map(([v, n, need]) => pick('dance', v, n, g.lvl >= need, 'рівень ' + need)).join('')}</div>`
    : tab === 'frame' ? `<p class="muted small">Рамка навколо персонажа — у рейтингу й у кабінеті</p><div class="avx-grid">${FRAMES.map(([v, n, why, ok]) => pick('frame', v, n, ok(g.lvl, best), why)).join('')}</div>`
    : tab === 'skin'
    ? `<p class="muted small">Новий стиль відкривається з кожним рівнем — змінює кольори й фон усього кабінету</p>
      <div class="skin-opts">${SKINS.map(([id, name, e, need]) => `<button class="skin-opt sk-${id}${mySkin(g) === id ? ' on' : ''}" data-skin="${id}"${g.lvl < need ? ` disabled title="Відкриється на рівні ${need}"` : ''}>
        <i>${e}</i><b>${name}</b><small>${g.lvl < need ? `🔒 рівень ${need}` : mySkin(g) === id ? '✓ обрано' : `рівень ${need}`}</small></button>`).join('')}</div>`
    : `<div class="${tab === 'color' ? 'avx-cols' : 'avx-grid'}">${AV[tab].map(o => tile(tab, o)).join('')}</div>`;
  const html = `<div class="avx">
    <div class="avx-stage">
      <div class="avx-hero av-live" data-k="${a.kind}">
        <button type="button" class="avx-pet" data-avpet aria-label="Натисни — персонаж озветься">${avatarSvg(a, g.lvl, 240)}</button>${typeof petMini === 'function' ? petMini() : ''}
        ${AV_PINS.map(([k, x, y]) => `<button type="button" class="avx-pin${tab === k ? ' on' : ''}${a[k] !== 'none' ? ' full' : ''}" data-avtab="${k}" style="left:${x}%;top:${y}%" title="${AV_LABEL[k]}" aria-label="Місце: ${AV_LABEL[k]}">${AV_ICON[k]}</button>`).join('')}
        <span class="avx-say" aria-live="polite"></span>
        <button type="button" class="avx-mute" data-avmute title="${mute ? 'Увімкнути звук' : 'Вимкнути звук'}" aria-label="${mute ? 'Увімкнути звук' : 'Вимкнути звук'}">${mute ? '🔇' : '🔊'}</button>
      </div>
      <div class="avx-who"><h3>${esc(me.name)}</h3><p class="muted">Рівень ${g.lvl} · ${rank(g.lvl)} · відкрито ${free} з ${all} речей</p>
      ${next ? `<p class="av-next">🔓 Наступна: <b>${esc(next.name)}</b> (${AV_LABEL[next.k].toLowerCase()}) на рівні ${next.need} — ще ${levelXpTo(g, next.need)} XP</p>` : '<p class="av-next">👑 Ти відкрив(ла) усі речі за рівнями!</p>'}
      <p class="muted small">Натисни на персонажа — він озветься. Кружечки на ньому — місця, куди чіпляти речі.</p></div>
    </div>
    <div class="avx-pick">
      <div class="avx-tabs" role="tablist">${tabs.map(k => `<button type="button" role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-avtab="${k}"><i>${AV_ICON[k]}</i>${AV_LABEL[k]}<small>${cnt(k)}</small></button>`).join('')}</div>
      ${body}
      <p class="muted small avx-leg">Речі з 🎡 — лише з колеса фортуни, 🎅 — з подарунка Святого Миколая, 🎄 — з новорічного подарунка Санти, 🎟️ — з місячної лотереї, 🎬 — за відеовідгук про навчання.</p>
      <p class="muted small avx-leg">Голоси тварин — записи з Wikimedia Commons: <a href="snd/CREDITS.md" target="_blank" rel="noopener">автори й ліцензії</a> (Jugrü, L. Shyamal — CC BY-SA; Mikeybear — CC BY; кіт і ведмідь — суспільне надбання).</p>
    </div></div>`;
  const box = $('#meAvatar');
  if (box._html !== html) box.innerHTML = box._html = html; // мініатюри — не перемальовуємо без змін
  applySkin(mySkin(g));
}
// ---------- Голоси персонажів: синтез Web Audio, без файлів ----------
let avAC = null;
const avMuted = () => localStorage.getItem('rozklad-avmute') === '1';
function avTone(t, { type = 'sine', f = [440], d = .2, v = .16, vib = 0, vf = 0, lp = 0, noise = false }) {
  const ac = avAC, g = ac.createGain(); let src;
  if (noise) {
    const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * d), ac.sampleRate), x = buf.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    src = ac.createBufferSource(); src.buffer = buf;
  } else {
    src = ac.createOscillator(); src.type = type; src.frequency.setValueAtTime(f[0], t);
    f.slice(1).forEach((y, i) => src.frequency.linearRampToValueAtTime(y, t + d * (i + 1) / (f.length - 1)));
    if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = vf; lg.gain.value = vib; l.connect(lg); lg.connect(src.frequency); l.start(t); l.stop(t + d); }
  }
  let out = src;
  if (lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; src.connect(fl); out = fl; }
  out.connect(g); g.connect(ac.destination);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  src.start(t); src.stop(t + d + .02);
}
const AV_VOICE = {
  pop: [[0, { f: [520, 880], d: .07, v: .1 }]],
  blob: [[0, { f: [220, 520, 260], d: .35, vib: 30, vf: 18 }]],
  cat: [[0, { type: 'triangle', f: [480, 860, 820, 460], d: .5, lp: 2200 }]],
  bunny: [[0, { f: [1300, 1900], d: .08 }], [.11, { f: [1400, 2000], d: .08 }]],
  bear: [[0, { type: 'sawtooth', f: [120, 95, 80], d: .6, v: .2, vib: 12, vf: 28, lp: 500 }]],
  alien: [[0, { f: [500, 900, 400, 800], d: .6, vib: 120, vf: 14 }]],
  fox: [[0, { type: 'square', f: [700, 1150], d: .09, v: .07 }], [.13, { type: 'square', f: [800, 1250], d: .09, v: .07 }]],
  robot: [[0, { type: 'square', f: [880], d: .08, v: .06 }], [.1, { type: 'square', f: [660], d: .08, v: .06 }], [.2, { type: 'square', f: [990, 1320], d: .12, v: .06 }]],
  dino: [[0, { type: 'sawtooth', f: [170, 120, 70], d: .8, v: .22, vib: 15, vf: 30, lp: 700 }], [0, { noise: true, d: .6, v: .05, lp: 900 }]],
  ghost: [[0, { f: [280, 420, 260], d: 1.1, vib: 18, vf: 6 }]],
  star: [1047, 1319, 1568, 2093].map((f, i) => [i * .07, { type: 'triangle', f: [f], d: .25, v: .12 }]),
  penguin: [[0, { type: 'square', f: [430, 380], d: .14, v: .06, lp: 1500 }], [.18, { type: 'square', f: [430, 360], d: .18, v: .06, lp: 1500 }]],
  owl: [[0, { f: [430, 380], d: .28, v: .2 }], [.4, { f: [410, 350], d: .42, v: .2 }]],
  panda: [[0, { type: 'triangle', f: [330, 470, 320], d: .45, vib: 10, vf: 9 }]],
  octo: [0, .09, .2, .27, .38].map((t, i) => [t, { f: [300 + i * 80, 900 + i * 60], d: .06, v: .14 }]),
  drake: [[0, { type: 'sawtooth', f: [260, 160, 110], d: .6, v: .18, vib: 20, vf: 24, lp: 1100 }], [.35, { noise: true, d: .5, v: .07, lp: 2500 }]],
  astro: [[0, { f: [1500], d: .07, v: .12 }], [.1, { noise: true, d: .25, v: .04, lp: 3000 }], [.38, { f: [1200], d: .1, v: .12 }]],
};
const AV_SAY = { blob: 'Бо-оінь!', cat: 'Мяу!', bunny: 'Пі-пі!', bear: 'Ррр!', alien: 'Бліп-блоп!', fox: 'Тяф-тяф!', robot: 'Біп-буп!', dino: 'Ррраа!', ghost: 'Ууу-у!',
  star: 'Дзінь! ✨', penguin: 'Ка-ка!', owl: 'Пугу!', panda: 'Ням-ням!', octo: 'Буль-буль!', drake: 'Фух! 🔥', astro: 'Прийом, Земля!' };
console.assert(AV.kind.every(([k]) => AV_VOICE[k] && AV_SAY[k]), 'голос і репліка для кожного персонажа');
// справжні голоси тварин (snd/, автори — snd/CREDITS.md); динозавр і дракончик — рик ведмедя нижче/вище. Решта — синтез AV_VOICE
const AV_FILE = { cat: ['cat', 1], fox: ['fox', 1], bear: ['bear', 1], owl: ['owl', 1], penguin: ['penguin', 1], dino: ['bear', .62], drake: ['bear', 1.4] };
const avBufs = {}; // ім'я → AudioBuffer | Promise (вантажиться) | 'x' (не вдалось — синтез)
function avSynth(kind) { const t = avAC.currentTime + .02; (AV_VOICE[kind] || AV_VOICE.blob).forEach(([d, o]) => avTone(t + d, o)); }
function avSound(kind) {
  if (avMuted()) return;
  try { avAC = avAC || new (window.AudioContext || window.webkitAudioContext)(); if (avAC.state === 'suspended') avAC.resume(); } catch (e) { return; }
  const fl = AV_FILE[kind];
  if (!fl || avBufs[fl[0]] === 'x') return avSynth(kind);
  const play = b => { const s = avAC.createBufferSource(), g = avAC.createGain(); s.buffer = b; s.playbackRate.value = fl[1]; g.gain.value = .9; s.connect(g); g.connect(avAC.destination); s.start(); };
  const b = avBufs[fl[0]];
  if (b && b.then) return; // ще вантажиться — не накладаємо звуки
  if (b) return play(b);
  avBufs[fl[0]] = fetch(`snd/${fl[0]}.mp3?v=1`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
    .then(a => new Promise((ok, no) => avAC.decodeAudioData(a, ok, no))) // форма з колбеками — для старого Safari
    .then(buf => { avBufs[fl[0]] = buf; play(buf); }, () => { avBufs[fl[0]] = 'x'; avSynth(kind); });
}
// персонаж підстрибує (кожен по-своєму — у CSS за data-k) і, якщо talk, озивається
function avReact(talk) {
  const hero = $('#meAvatar .avx-hero'), k = meAv().kind;
  avSound(talk ? k : 'pop');
  if (!hero) return;
  hero.classList.remove('hop'); void hero.offsetWidth; hero.classList.add('hop');
  if (!talk) return;
  const say = hero.querySelector('.avx-say');
  say.textContent = AV_SAY[k] || 'Привіт!'; say.classList.remove('show'); void say.offsetWidth; say.classList.add('show');
}
const mySkin = g => { const k = SKINS.find(x => x[0] === meAv().skin); return k && g.lvl >= k[3] ? k[0] : 'classic'; };
function applySkin(id) {
  const b = document.body, k = SKINS.find(x => x[0] === id);
  if (b.dataset.skin === id) return;
  b.dataset.skin = id;
  // фоновий візерунок з емодзі стилю
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><text x="20" y="50" font-size="26" opacity=".07">${k[2]}</text><text x="100" y="130" font-size="20" opacity=".05" transform="rotate(18 110 120)">${k[2]}</text></svg>`;
  b.style.setProperty('--skin-pat', id === 'classic' ? 'none' : `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  b.style.setProperty('--skin-e', id === 'classic' ? 'none' : `"${k[2]}"`);
}
$('#meAvatar').onclick = e => {
  const sk = e.target.closest('.skin-opt[data-skin]'); // не просто [data-skin]: його має і <body> (поточний стиль), і тоді кожен клік по персонажу «ловився» як вибір стилю
  if (sk && !sk.disabled && token && F) {
    meAvatar = { ...meAv(), skin: sk.dataset.skin };
    render(); avSound('pop');
    return avSave();
  }
  const tb = e.target.closest('[data-avtab]');
  if (tb) { avTab = tb.dataset.avtab; render(); $('#meAvatar .avx-tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); return avSound('pop'); }
  if (e.target.closest('[data-avmute]')) { localStorage.setItem('rozklad-avmute', avMuted() ? '0' : '1'); render(); return avReact(true); }
  if (e.target.closest('[data-avpet]')) return avReact(true);
  const b = e.target.closest('[data-av]');
  if (!b || b.disabled || !token || !F) return;
  meAvatar = { ...meAv(), [b.dataset.av]: b.dataset.v };
  render(); avReact(b.dataset.av === 'kind');
  avSave();
};
// порожні «Шия» й «В руці» не пишемо — менше полів у документі
const avSave = () => { const d = { ...meAvatar }; ['neck', 'hand', 'dance', 'frame'].forEach(k => d[k] === 'none' && delete d[k]); return run(F.setDoc(F.doc(db, 'public', token, 'avatar', 'me'), d)); };

// ---------- 🏆 Рейтинг: викладач збирає board/main, учні його читають ----------
// Чесно для новачків: «Змагання місяця» — усі з нуля 1-го числа (base — XP на старт місяця), «Ліга новачків» — до 90 днів від першого уроку.
// У документі лише ім'я (без прізвища), персонаж і числа; ідентифікатор — refCode (він і так публічний у посиланнях-запрошеннях), не токен.
let board = null, boardReady = false;
const LB_NEW_DAYS = 90;
function syncBoard(recs) {
  if (!boardReady) return;
  const mon = monthKey(), keep = board?.base?.m === mon, old = keep ? board.base.xp || {} : {}, base = {}, list = [];
  const today = parseIso(tzParts(BASE_TZ, Date.now()).date);
  const rows = Object.entries(students).filter(([, st]) => st.token && !st.test && !st.archived && !st.lbHide && !avatars[st.token]?.lbOff); // lbOff — учень сам прибрав себе
  const first = n => n.trim().split(/\s+/)[0], dup = {}, wkw = weekKey();
  rows.forEach(([n]) => dup[first(n)] = (dup[first(n)] || 0) + 1);
  for (const [n, st] of rows) {
    const r = recs[n] || [], t = attTotals(r);
    if (!t.p) continue; // ще не було жодного уроку
    const g = growthOf(n, recs), id = refCode(st.token), w = n.trim().split(/\s+/);
    // старт місяця: XP мінус уроки цього місяця (для того, кого ще не було в списку, чи першого запуску)
    base[id] = id in old ? old[id] : Math.max(0, g.xp - XP.lesson * (t.m[mon] || 0));
    const av = avatars[st.token];
    list.push({ id, n: dup[w[0]] > 1 && w[1] ? `${w[0]} ${w[1][0]}.` : w[0], av: av ? { ...Object.fromEntries(Object.keys(AV_DEFAULT).map(k => [k, av[k] || AV_DEFAULT[k]])), ...(danceOk(av.dance, g.lvl) && av.dance !== 'none' ? { dance: av.dance } : {}), ...(av.frame !== 'none' && frameOk(av.frame, g.lvl, progress(r).best) ? { frame: av.frame } : {}) } : null,
      lvl: g.lvl, xp: g.xp, mx: Math.max(0, g.xp - base[id]), st: progress(r).streak, md: g.medals.length, nw: (today - parseIso(t.first)) / 864e5 <= LB_NEW_DAYS ? 1 : 0, ...(wklys[wkw + '@' + st.token] ? { wk: { o: wklys[wkw + '@' + st.token].ok ? 1 : 0, t: wklys[wkw + '@' + st.token].tries } } : {}) });
  }
  const data = { list, base: { m: mon, xp: base }, wkw }, json = JSON.stringify(data);
  if (synced.board === json) return;
  synced.board = json;
  run(F.setDoc(F.doc(db, 'board', 'main'), data));
}
const LB_TABS = [['month', '🗓️', 'Змагання місяця'], ['new', '🌱', 'Ліга новачків'], ['all', '⭐', 'Загальний'], ['fire', '🔥', 'Вогник']];
const LB_KEY = { month: 'mx', new: 'xp', all: 'xp', fire: 'st' };
let lbTab = 'month';
// місця за вкладкою (однакові бали — однакове місце)
function lbRank(list, tab) {
  const k = LB_KEY[tab], rows = list.filter(x => tab !== 'new' || x.nw).sort((a, b) => b[k] - a[k] || b.xp - a.xp);
  rows.forEach((x, i) => x.place = i && rows[i - 1][k] === x[k] ? rows[i - 1].place : i + 1);
  return rows;
}
console.assert(lbRank([{ mx: 5, xp: 1 }, { mx: 9, xp: 1 }, { mx: 5, xp: 1 }], 'month').map(x => x.place).join() === '1,2,2', 'lbRank');
const lbUnit = (x, tab) => tab === 'fire' ? plural(x.st, 'урок', 'уроки', 'уроків') : 'XP';
const lbPts = (x, tab) => `${x[LB_KEY[tab]].toLocaleString('uk')} ${lbUnit(x, tab)}`;
const lbCnt = (x, tab) => `<span data-count="${x[LB_KEY[tab]]}">${x[LB_KEY[tab]].toLocaleString('uk')}</span> ${lbUnit(x, tab)}`;
function renderBoard() {
  const box = $('#meBoard');
  if (!box || $('#tab-me-board').hidden) return;
  const off = !!meAv().lbOff, myId = token ? refCode(token) : '', list = (board?.list || []).filter(x => !off || x.id !== myId).map(x => ({ ...x })), tab = lbTab; // своє «прибрати» видно одразу, решті — після синхронізації викладача
  const rows = lbRank(list, tab), meRow = rows.find(x => x.id === myId), meAny = list.find(x => x.id === myId);
  const face = (x, px) => avatarSvg(x.av || AV_DEFAULT, x.lvl, px);
  const note = { month: 'Щомісяця всі стартують з нуля — і новачок, і десятий рівень.',
    new: `Для тих, хто з нами до ${LB_NEW_DAYS} днів. Тут змагаються лише новачки.`, all: 'Увесь досвід за весь час навчання.', fire: 'Скільки уроків поспіль без пропусків.' }[tab];
  // лаврова гілка (дзеркальна пара) навколо «1»
  const laurel = '<svg class="rt-laur" viewBox="0 0 40 80" aria-hidden="true"><path d="M30 76Q6 56 12 10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>' + [[13, 18, -40], [11, 30, -30], [12, 42, -20], [15, 54, -10], [21, 65, 5]].map(([x, y, r]) => `<ellipse cx="${x + 5}" cy="${y}" rx="7" ry="3.2" transform="rotate(${r} ${x} ${y})" fill="currentColor"/><ellipse cx="${x - 5}" cy="${y + 3}" rx="6" ry="2.8" transform="rotate(${r + 50} ${x} ${y})" fill="currentColor" opacity=".8"/>`).join('') + '</svg>';
  const pod = [rows[1], rows[0], rows[2]].map((x, i) => { const pl = [2, 1, 3][i]; return x ? `<div class="rt-pod p${pl}${x.id === myId ? ' rt-mine' : ''}">
      ${pl === 1 ? '<i class="rt-rays" aria-hidden="true"></i>' + ['s1', 's2', 's3', 's4', 's5'].map(c => `<i class="rt-spk ${c}" aria-hidden="true">✦</i>`).join('') : ''}
      ${pl === 1 ? '<i class="rt-spot" aria-hidden="true"></i>' : ''}
      <button type="button" class="rt-pav av-live" data-rtpet="${(x.av || AV_DEFAULT).kind}" aria-label="${esc(x.n)} — натисни, щоб озвався">${pl === 1 ? '<span class="rt-crown">👑</span>' : ''}${face(x, pl === 1 ? 150 : 118)}</button>
      <div class="rt-ped"><i class="rt-top"></i><div class="rt-ribbon"><b>${esc(x.n)}${x.id === myId ? '<span class="rt-you"> (ти)</span>' : ''}</b><small>${lbCnt(x, tab)}</small></div>
        <div class="rt-mwrap">${pl === 1 ? laurel + laurel.replace('class="rt-laur"', 'class="rt-laur r"') : ''}${lbMedal(pl, x.place)}<i class="rt-gl a">✦</i><i class="rt-gl b">✦</i></div><i class="rt-trim"></i></div></div>` : '<div class="rt-pod empty"></div>'; }).join('');
  let mine = '';
  if (off) mine = `<div class="rt-me"><h4>🙈 Тебе немає в рейтингу</h4><p>Ти прибрав(ла) себе з рейтингу. Інші учні тебе не бачать.</p><button type="button" class="rt-off" data-rtoff="0">🏆 Повернутися в рейтинг</button></div>`;
  else if (meRow) {
    const k = LB_KEY[tab], third = rows[Math.min(2, rows.length - 1)], gap = meRow.place > 3 ? third[k] - meRow[k] + 1 : 0, top = rows[0][k] || 1;
    const pc = Math.min(1, meRow[k] / top);
    mine = `<div class="rt-me"><h4>👑 Твій рейтинг</h4><div class="rt-mev"><span class="rt-ring" style="--p:${(pc * 100).toFixed(1)}">${face(meRow, 84)}<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle class="on" cx="50" cy="50" r="46" pathLength="100"/></svg></span><div><b>#${meRow.place}</b><span>${lbCnt(meRow, tab)}</span><small>${Math.round(pc * 100)}% від лідера</small></div></div>
      <p>${meRow.place === 1 ? 'Ти лідер! Тримай темп 🚀' : meRow.place <= 3 ? 'Ти в трійці лідерів! 🎉' : `До топ-3 залишилось <b>${gap.toLocaleString('uk')}</b> ${tab === 'fire' ? plural(gap, 'урок', 'уроки', 'уроків') : 'XP'}`}</p><button type="button" class="rt-off" data-rtoff="1">🙈 Прибрати мене з рейтингу</button></div>`;
  } else if (meAny && tab === 'new') mine = `<div class="rt-me"><h4>🌱 Ліга новачків</h4><p>Ти вже досвідчений учень — твоя арена «Змагання місяця», там усі з нуля 1-го числа.</p></div>`;
  else if (!meAny) mine = `<div class="rt-me"><h4>👑 Твій рейтинг</h4><p>Тебе ще немає в рейтингу — ти з'явишся після першого уроку.</p></div>`;
  const best = (k, f = () => true) => list.filter(f).sort((a, b) => b[k] - a[k])[0];
  const heroes = [['🚀', 'Ривок місяця', best('mx'), x => `${x.mx} XP за місяць`], ['🔥', 'Найдовша серія', best('st'), x => `${x.st} ${plural(x.st, 'урок', 'уроки', 'уроків')} поспіль`],
    ['🏅', 'Колекціонер медалей', best('md'), x => `${x.md} ${plural(x.md, 'медаль', 'медалі', 'медалей')}`], ['🌱', 'Найкращий новачок', best('xp', x => x.nw), x => `рівень ${x.lvl}`]]
    .filter(h => h[2] && h[2][{ '🚀': 'mx', '🔥': 'st', '🏅': 'md', '🌱': 'xp' }[h[0]]] > 0);
  const html = `${typeof wkCard === 'function' ? wkCard() : ''}<div class="rt">
    <header class="rt-hd"><span class="rt-cup">🏆</span><div><h3>Рейтинг учнів</h3><p>Найактивніші учні Balan Study</p></div></header>
    <div class="rt-tabs" role="tablist">${LB_TABS.map(([id, ic, t]) => `<button type="button" role="tab" aria-selected="${tab === id}" class="${tab === id ? 'on' : ''}" data-rttab="${id}"><i>${ic}</i>${t}</button>`).join('')}</div>
    <p class="rt-note">${tab === 'month' ? `<span class="rt-cd" data-rtend="${lbEnd()}">⏳ <b>—</b></span>` : ''}${note}</p>
    ${!board ? '<p class="rt-empty">Рейтинг завантажується…</p>' : !rows.length ? `<p class="rt-empty">${tab === 'new' ? 'Зараз новачків немає' : 'Поки що тут порожньо'}</p>` : `
    <div class="rt-grid"><div class="rt-main">
      <div class="rt-podium">${pod}</div>
      <table class="rt-tbl"><thead><tr><th>Місце</th><th>Учень</th><th>${tab === 'fire' ? 'Серія' : 'Бали'}</th><th>Рівень</th><th class="rt-hf">🔥</th></tr></thead><tbody>
      ${rows.slice(0, 50).map(x => `<tr class="${x.id === myId ? 'rt-mine' : ''}${x.place <= 3 ? ' rt-top' + x.place : ''}"><td><span class="rt-pl p${x.place}">${x.place}</span></td>
        <td class="rt-wtd"><span class="rt-who">${face(x, 34)}<b>${x.id === myId ? 'Ти' : esc(x.n)}</b>${x.nw && tab !== 'new' ? '<em title="Новачок">🌱</em>' : ''}</span><i class="rt-rb" style="--w:${Math.round(x[LB_KEY[tab]] / (rows[0][LB_KEY[tab]] || 1) * 100)}%"></i></td>
        <td class="rt-pts">${lbPts(x, tab)}</td><td><span class="rt-lv">Lv. ${x.lvl}</span></td><td class="rt-hf">🔥 ${x.st}</td></tr>`).join('')}</tbody></table>
    </div><aside class="rt-side">${mine}
      ${heroes.length ? `<div class="rt-heroes"><h4>⭐ Герої</h4>${heroes.map(([e, t, x, f]) => `<div class="rt-hero"><span>${e}</span><div><b>${t}</b><small>${esc(x.n)} · ${f(x)}</small></div></div>`).join('')}</div>` : ''}
    </aside></div>`}
  </div>`;
  if (box._html === html) return;
  box.innerHTML = box._html = html;
  lbTick();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // бали «набігають» від нуля, поки тумби виростають
  box.querySelectorAll('[data-count]').forEach(el => {
    const to = +el.dataset.count, t0 = performance.now();
    const step = t => { const q = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(to * (1 - Math.pow(1 - q, 3))).toLocaleString('uk'); if (q < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  });
  // конфеті, якщо ти в трійці (раз на вкладку за відкриття сторінки)
  const k = tab + ':' + (meRow?.place || 0);
  if (meRow && meRow.place <= 3 && renderBoard.cheered !== k) { renderBoard.cheered = k; setTimeout(() => burst(box.querySelector('.rt'), ['🎉', '⭐', '👑', '✨']), 900); }
}
// блискуча медаль п'єдесталу: зубчастий край, метал, стрічки кольору теми, відблиск (SMIL)
const LB_METAL = { 1: ['#FFF6C8', '#F7C948', '#C98A12', '#7A4E00'], 2: ['#FFFFFF', '#DCE4EF', '#8E9BB3', '#3F4A63'], 3: ['#FFE4C8', '#E3A36C', '#A85E2E', '#55280F'] };
function lbMedal(pl, num) {
  const M = LB_METAL[pl], id = 'rtm' + pl;
  const edge = 'M' + Array.from({ length: 36 }, (_, i) => { const t = Math.PI * 2 * i / 36, r = i % 2 ? 38 : 42; return `${(50 + r * Math.cos(t)).toFixed(1)} ${(78 + r * Math.sin(t)).toFixed(1)}`; }).join('L') + 'Z';
  return `<svg class="rt-medal" viewBox="0 0 100 124" aria-hidden="true"><defs>
    <radialGradient id="${id}g" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="${M[0]}"/><stop offset=".45" stop-color="${M[1]}"/><stop offset=".8" stop-color="${M[2]}"/><stop offset="1" stop-color="${M[3]}"/></radialGradient>
    <linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="${id}c"><circle cx="50" cy="78" r="36"/></clipPath></defs>
    <path d="M28 0h17l15 44H43Z" style="fill:var(--rt2)"/><path d="M55 0h17L57 44H40Z" style="fill:var(--rt1)"/><path d="M28 0h17l15 44H43Z" fill="#000" opacity=".18"/>
    <path d="${edge}" fill="${M[2]}"/><circle cx="50" cy="78" r="36" fill="url(#${id}g)" stroke="${M[3]}" stroke-width="1.2"/>
    <circle cx="50" cy="79" r="27" fill="none" stroke="${M[3]}" stroke-width="1.4" opacity=".35"/><circle cx="50" cy="78" r="27" fill="none" stroke="${M[0]}" stroke-width="1.6" opacity=".8"/>
    <text x="50" y="92" text-anchor="middle" font-size="38" font-weight="900" font-family="Onest, system-ui, sans-serif" fill="${M[0]}" opacity=".9">${num}</text>
    <text x="50" y="90.5" text-anchor="middle" font-size="38" font-weight="900" font-family="Onest, system-ui, sans-serif" fill="${M[3]}">${num}</text>
    <g clip-path="url(#${id}c)"><rect x="-40" y="30" width="20" height="100" fill="url(#${id}s)" transform="skewX(-18)"><animate attributeName="x" values="-40;150;150" keyTimes="0;.45;1" dur="3.4s" begin="${pl * .7}s" repeatCount="indefinite"/></rect></g></svg>`;
}
// кінець місяця за Києвом (мс) і живий таймер «до фіналу»
const lbEnd = () => { const t = tzParts(BASE_TZ, Date.now()).date, y = +t.slice(0, 4), m = +t.slice(5, 7); return instant(`${m === 12 ? y + 1 : y}-${pad(m === 12 ? 1 : m + 1)}-01`, 0, BASE_TZ); };
function lbTick() {
  const el = document.querySelector('#meBoard [data-rtend]');
  clearTimeout(lbTick.t);
  if (!el || $('#tab-me-board').hidden) return;
  const s = Math.max(0, Math.floor((+el.dataset.rtend - Date.now()) / 1000)), d = Math.floor(s / 86400);
  el.querySelector('b').textContent = `${d} ${plural(d, 'день', 'дні', 'днів')} ${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  lbTick.t = setTimeout(lbTick, 1000);
}
$('#meBoard').onclick = e => {
  const pet = e.target.closest('[data-rtpet]');
  if (pet) { avSound(pet.dataset.rtpet); pet.classList.remove('hop'); void pet.offsetWidth; pet.classList.add('hop'); return; }
  const b = e.target.closest('[data-rttab]');
  if (b) { lbTab = b.dataset.rttab; return renderBoard(); }
  const o = e.target.closest('[data-rtoff]');
  if (!o || !token || !F) return;
  if (o.dataset.rtoff === '1' && !confirm('Прибрати тебе з рейтингу? Інші учні не бачитимуть твоє ім’я і персонажа. Повернутися можна будь-коли.')) return;
  const { lbOff, ...rest } = meAv();
  meAvatar = o.dataset.rtoff === '1' ? { ...rest, lbOff: true } : rest;
  render(); avSave();
  toast(meAvatar.lbOff ? 'Тебе прибрано з рейтингу' : 'Ти знову в рейтингу 🏆');
};

// ---------- «Приведи друга»: посилання, доріжка з подарунками, друзі й виплати ----------
const refUrl = () => location.origin + location.pathname + '?ref=' + refCode(token);
const REF_TEXT = `Привіт! Я займаюсь у Balan Study — там цікаво 🚀 Записуйся на пробний урок за моїм посиланням, а якщо продовжиш — ${giftText()} 🎁`;
function renderFriends() {
  const fr = refFriends(refCode(token)).sort((a, b) => b[1].date.localeCompare(a[1].date));
  const joined = fr.filter(([, c]) => c.result === 'yes').length, earned = refEarned(joined), paid = me.refPaid || 0, url = refUrl();
  const steps = Array.from({ length: REF_MAX }, (_, i) => `<button class="ref-step${joined > i ? ' got' : joined === i ? ' next' : ''}" data-gift="${i}">
      <span class="ref-gift">${joined > i ? '💸' : '🎁'}</span><b>${money(REF_BONUS * (i + 1))}</b><small>${i + 1} ${plural(i + 1, 'друг', 'друзі', 'друзів')}</small></button>`).join('<i class="ref-line"></i>');
  const html = `<div class="ref-hero"><span class="ref-big">🤝</span><div><h3>Приведи друга — отримай до ${money(refEarned(REF_MAX))}</h3>
      <p>За кожного друга, який почне займатися, — <b>${money(REF_BONUS)}</b> на картку батьків. А другові — <b>${giftText()}</b> 🎁</p></div></div>
    <div class="ref-road">${steps}</div>
    <div class="ref-bar"><i style="width:${Math.min(joined, REF_MAX) / REF_MAX * 100}%"></i></div>
    <div class="ref-sum"><div><b>${money(earned)}</b><small>заробив(ла)</small></div><div><b>${money(paid)}</b><small>отримав(ла) на картку</small></div>
      ${earned > paid ? `<div class="wait"><b>${money(earned - paid)}</b><small>чекає на виплату</small></div>` : ''}</div>
    ${earned > paid ? `<p class="ref-note">💬 Напиши викладачу в <button class="link" data-gotab="me-chat">чат</button>, на яку картку батьків переказати.</p>` : ''}
    <p class="label lbl-gap">Твоє посилання-запрошення</p>
    <div class="ref-link"><input readonly value="${esc(url)}" aria-label="Посилання-запрошення"><button class="btn sm" data-refshare>Поділитися</button></div>
    <div class="ref-apps"><a class="ghost link-btn" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(url)}&amp;text=${encodeURIComponent(REF_TEXT)}">✈️ Telegram</a>
      <a class="ghost link-btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(REF_TEXT + ' ' + url)}">💬 WhatsApp</a>
      <button class="ghost link-btn" data-refcopy>📋 Копіювати</button></div>
    <p class="label lbl-gap">Як це працює</p>
    <ol class="ref-how"><li><span>1</span>Надішли посилання другу чи подрузі</li><li><span>2</span>Друг записується на пробний урок</li><li><span>3</span>Друг починає займатися — тобі ${money(REF_BONUS)}, а йому ${giftText()}! 🎉</li></ol>
    <p class="label lbl-gap">Мої друзі</p>
    ${fr.length ? `<ul class="ref-list">${fr.map(([, c]) => `<li class="${c.result === 'yes' ? 'yes' : ''}"><span class="avatar" style="--h:${hue(c.student)}">${esc(c.student[0] || '?')}</span><b>${esc(c.student)}</b>
      <small>${c.result === 'yes' ? `✅ займається · +${money(REF_BONUS)}` : c.done ? (c.result === 'think' ? '🤔 ще думає' : 'не продовжив(ла)') : `📅 пробний ${longDate(c.date)}`}</small></li>`).join('')}</ul>`
      : '<p class="muted small">Поки нікого. Надішли посилання — перший подарунок зовсім поруч! 🎁</p>'}`;
  const box = $('#meFriends');
  if (box._html !== html) box.innerHTML = box._html = html;
  $('#refTeaser').innerHTML = `<span>🤝</span><span><b>Приведи друга — ${money(REF_BONUS)} на картку</b><small>${joined ? `Вже ${joined} ${plural(joined, 'друг займається', 'друзі займаються', 'друзів займаються')} · ${money(earned)}` : 'За кожного друга, який почне займатися'}</small></span><i>›</i>`;
  // новий друг почав займатися — конфеті (один раз на цьому пристрої)
  let seen = 0; try { seen = +localStorage.getItem('rozklad-refseen-' + token) || 0; } catch {}
  if (joined > seen && !$('#tab-me-friends').hidden) { try { localStorage.setItem('rozklad-refseen-' + token, joined); } catch {} burst(box); }
}
function burst(box, set = ['🎉', '💸', '⭐', '🎁']) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 36; i++) {
    const s = document.createElement('i');
    s.className = 'confetti'; s.textContent = set[i % set.length];
    s.style.left = Math.random() * 100 + '%'; s.style.animationDelay = Math.random() * .5 + 's';
    box.append(s); setTimeout(() => s.remove(), 3000);
  }
}
$('#me').addEventListener('click', e => {
  const go = e.target.closest('[data-gotab]')?.dataset.gotab;
  if (go) return go === 'me-chat' ? setView('chat') : showTab($('#me .tabs'), go);
  if (e.target.closest('[data-refcopy]')) return copyText(refUrl(), 'Посилання скопійовано — надішли другу 🚀');
  if (e.target.closest('[data-refshare]')) return navigator.share
    ? navigator.share({ title: 'Balan Study', text: REF_TEXT, url: refUrl() }).catch(() => {}) : copyText(refUrl(), 'Посилання скопійовано — надішли другу 🚀');
  const g = e.target.closest('[data-gift]');
  if (g) {
    g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake');
    const i = +g.dataset.gift, joined = refFriends(refCode(token)).filter(([, c]) => c.result === 'yes').length;
    toast(joined > i ? `Цей подарунок вже твій: ${money(REF_BONUS * (i + 1))} 🎉` : `Ще ${i + 1 - joined} ${plural(i + 1 - joined, 'друг', 'друзі', 'друзів')} — і подарунок відкриється!`);
  }
});

// ---------- Нагороди учня: рівень, сертифікати, колесо, колекція медалей ----------
function renderAwards(g) {
  const certs = me.certs || [];
  $('#meLevel').innerHTML = `${me.pid ? `<div class="folio-link"><span>🌐</span><div><b>Моє портфоліо</b><small class="muted">Сторінка з твоїми роботами, медалями й сертифікатами — покажи рідним</small></div>
      <a class="ghost link-btn" href="${esc(folioUrl(me.pid))}" target="_blank" rel="noopener">Відкрити</a><button class="btn sm" data-sharefolio>Поділитися</button></div>` : ''}
    <div class="lvl-card"><span class="av-face">${avatarSvg(meAv(), g.lvl, 72)}</span>${lvlHtml(g)}</div>
    <p class="muted small">XP: урок +${XP.lesson} · зараховане ДЗ +${XP.hw} · медаль від викладача +${XP.medal} · відгук про урок на 5★ +${XP.review} (перший), далі +${XP.reviewNext} · кожен тренажер +5…10 (раз на день) · бонуси колеса</p>
    ${certs.length ? `<p class="label lbl-gap">🎓 Сертифікати</p><div class="certs">${certs.map((c, i) => `<button class="cert-card" data-showcert="${i}"><b>«${esc(c.course)}»</b><small>${longDate(c.date)} · відкрити</small></button>`).join('')}</div>` : ''}`;
  const have = new Set(g.medals), cats = [...new Set(MEDALS.map(m => m[3]))];
  $('#meMedals').innerHTML = `<p class="label lbl-gap">🏅 Колекція медалей · ${MEDALS.filter(m => have.has(`${m[0]} ${m[1]}`)).length} з ${MEDALS.length}</p>
    ${cats.map(c => `<p class="muted small cat">${c}</p><div class="medals">${MEDALS.filter(m => m[3] === c).map(([n, e]) => medalHtml(`${n} ${e}`, have.has(`${n} ${e}`) ? '' : 'lock')).join('')}</div>`).join('')}`;
  if (typeof stepsHtml === 'function') $('#meMedals').insertAdjacentHTML('afterbegin', stepsHtml()); // 🪜 сходинки (fun.js)
  renderWheel();
}
$('#meLevel').onclick = e => {
  const b = e.target.closest('[data-showcert]');
  if (b) return openCert(me.name, me.certs[+b.dataset.showcert]);
  if (e.target.closest('[data-sharefolio]')) shareFolio(folioUrl(me.pid), me.name);
};

// ---------- Святкові подарунки: Миколай 4–17 грудня, потім Санта до 14 січня; учень відкриває сам, випадковий приз ----------
const giftEv = (t = tzParts(BASE_TZ, Date.now()).date) => {
  const y = +t.slice(0, 4), d = t.slice(5);
  if (d >= '12-04' && d <= '12-17') return { id: 'nik-' + y, P: NIK, ic: '🎅', from: `${y}-12-04`, hi: 'Святий Миколай залишив тобі подарунок!', done: 'Подарунок від Святого Миколая відкрито!' };
  if (d >= '12-18' || d <= '01-14') { const yy = d >= '12-18' ? y : y - 1; // січневий подарунок — того ж сезону, що й грудневий
    return { id: 'santa-' + yy, P: SANTA, ic: '🎄', from: `${yy}-12-18`, hi: 'Санта приніс тобі новорічний подарунок!', done: 'Новорічний подарунок від Санти відкрито!' }; }
  return null;
};
console.assert(giftEv('2026-12-10').id === 'nik-2026' && giftEv('2026-12-18').id === 'santa-2026' && giftEv('2027-01-05').id === 'santa-2026' && !giftEv('2027-01-20') && !giftEv('2026-11-30'), 'giftEv()');
const nikId = () => giftEv()?.id || '';
const nikFor = () => me && me.aud !== 'adults' && !!giftEv(); // подарунок — для дітей і підлітків
let nikOpening = false;
function renderNik() {
  const box = $('#nikBox'), ev = giftEv(), g = ev && meGifts[ev.id];
  box.hidden = !nikFor();
  if (box.hidden) return;
  const pr = g && ev.P[g.prize];
  const html = g ? `<span class="nik-done">${ev.ic}</span><div><b>${ev.done}</b><small>Твій приз: ${esc(pr?.t || '')}${pr?.item ? ' · вдягни його у вкладці «Персонаж»' : ''}</small></div>`
    : `<button class="nik-gift" data-nik aria-label="Відкрити подарунок"><span>🎁</span></button><div><b>${ev.hi}</b><small>Натисни на коробку, щоб відкрити ${ev.ic} Усередині — XP або рідкісна річ для персонажа</small></div>`;
  if (box._html !== html) box.innerHTML = box._html = html;
  box.classList.toggle('opened', !!g);
}
$('#nikBox').onclick = async e => {
  const b = e.target.closest('[data-nik]');
  if (!b || nikOpening || !token || !F || meGifts[nikId()] || !nikFor()) return;
  nikOpening = true;
  b.classList.add('open');
  const P = giftEv().P;
  let r = Math.random() * P.reduce((a, p) => a + p.w, 0);
  const i = P.findIndex(p => (r -= p.w) < 0);
  // shortcut: приз обирається в браузері учня (правила дозволяють лише одне відкриття на рік) — як і колесо фортуни
  try { await F.setDoc(F.doc(db, 'public', token, 'gifts', nikId()), { prize: i, created: F.serverTimestamp() }); }
  catch (err) { nikOpening = false; b.classList.remove('open'); return toast('Не вдалося відкрити: ' + err.message); }
  setTimeout(() => { nikOpening = false; burst($('#nikBox')); toast(`🎁 Твій подарунок: ${P[i].t}`); render(); }, 900);
};

// ---------- 🎆 «Мій рік»: підсумок року сторіз (1–31 грудня й до 15 січня), картинка 1080×1920 для соцмереж ----------
const wrapFor = () => me?.yr?.present > 0 && me.yr.y === wrapYear() && wrapTime();
function renderWrapTeaser() {
  const b = $('#wrapTeaser');
  b.hidden = !wrapFor();
  if (!b.hidden) b.innerHTML = `<span>🎆</span><div><b>Мій ${me.yr.y} у Balan Study</b><small>Твій рік у цифрах — подивись і поділись 🚀</small></div>`;
}
const inYear = (t, y) => t && new Date(ms(t)).getFullYear() === y;
async function wrapData() {
  const y = me.yr.y, g = myGrowth(), ok = Object.values(meSubs).filter(x => x.status === 'ok' && inYear(x.created, y));
  const ph = Object.entries(mePhotos).filter(([, p]) => inYear(p.created, y)).sort((a, b) => ms(a[1].created) - ms(b[1].created));
  const photo = async id => { const d = await F.getDoc(F.doc(db, 'public', token, 'photoData', id)).catch(() => null), src = d?.data()?.image; return isData(src) && src.startsWith('data:image/') ? src : ''; };
  const [first, last, board] = await Promise.all([ph[0] ? photo(ph[0][0]) : '', ph.length > 1 ? photo(ph.at(-1)[0]) : '', (async () => {
    const s = await F.getDocs(F.collection(db, 'public', token, 'board')).catch(() => null), list = [];
    s?.forEach(d => list.push(d.data()));
    const st = list.filter(x => Array.isArray(x.p) && x.p.length >= 2).sort((a, b) => ms(a.created) - ms(b.created));
    if (!st.length) return '';
    const cv = document.createElement('canvas'), k = .6; cv.width = BW * k; cv.height = BH * k;
    const c = cv.getContext('2d'); st.forEach(x => bdLine(c, x, k)); // гумка вирізає штрихи, тож білий фон — після
    c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', .85);
  })()]);
  return { y, name: me.name, g, lessons: me.yr.present, best: me.yr.best, since: me.yr.first, hw: ok.filter(x => !isWork(x.hw)).length, works: ok.filter(x => isWork(x.hw)).length,
    photos: ph.length, first, last, firstCap: ph[0]?.[1].caption?.replace(/^🏆\s*/, '') || '', lastCap: ph.at(-1)?.[1].caption?.replace(/^🏆\s*/, '') || '', board };
}
function wrapSlides(d) {
  const S = (cls, html) => `<section class="wr-s ${cls}">${html}</section>`, big = (n, t) => `<p class="wr-big">${n}</p><p class="wr-t">${t}</p>`;
  return [
    S('wr-a', `<p class="wr-k">Balan Study · ${d.y}</p><span class="wr-av">${avatarSvg(meAv(), d.g.lvl, 150)}</span><h2>${esc(d.name)},<br>це був твій рік!</h2><p class="wr-t">Подивимось, чого ти досяг 👉</p>`),
    S('wr-b', `<p class="wr-k">📅 Заняття</p>${big(d.lessons, `${plural(d.lessons, 'урок', 'уроки', 'уроків')} — це ${d.lessons} ${plural(d.lessons, 'година', 'години', 'годин')} навчання`)}${d.since ? `<p class="wr-n">Перший урок цього року — ${longDate(d.since)}</p>` : ''}`),
    d.best > 1 && S('wr-c', `<p class="wr-k">🔥 Найкраща серія</p>${big(d.best, `${plural(d.best, 'урок', 'уроки', 'уроків')} поспіль без жодного пропуску`)}<p class="wr-n">${d.best >= 10 ? 'Це справжня залізна дисципліна 💪' : 'Так тримати й наступного року!'}</p>`),
    d.hw + d.works > 0 && S('wr-d', `<p class="wr-k">📚 Домашні завдання</p>${big(d.hw, `${plural(d.hw, 'зараховане ДЗ', 'зараховані ДЗ', 'зарахованих ДЗ')}`)}${d.works ? `<p class="wr-n">і ще ${d.works} ${plural(d.works, 'практична чи екзаменаційна робота', 'практичні чи екзаменаційні роботи', 'практичних чи екзаменаційних робіт')} 🎓</p>` : ''}`),
    S('wr-e', `<p class="wr-k">🏅 Нагороди</p>${big(d.g.medals.length, plural(d.g.medals.length, 'медаль', 'медалі', 'медалей'))}<div class="wr-med">${d.g.medals.slice(-8).map(x => medalHtml(x, 'mini')).join('')}</div><p class="wr-n">Рівень ${d.g.lvl} · ${rank(d.g.lvl)} · ${d.g.xp.toLocaleString('uk')} XP</p>`),
    d.board && S('wr-f', `<p class="wr-k">🖍 З нашої дошки</p><img class="wr-img" src="${d.board}" alt="Малюнок з дошки"><p class="wr-n">Малювали разом на уроках</p>`),
    d.first && S('wr-g', `<p class="wr-k">🎨 Твої роботи · ${d.photos}</p>${d.last ? `<div class="wr-two"><figure><img src="${d.first}" alt=""><figcaption>Перша<br>${esc(d.firstCap)}</figcaption></figure><figure><img src="${d.last}" alt=""><figcaption>Остання<br>${esc(d.lastCap)}</figcaption></figure></div><p class="wr-n">Відчуваєш різницю? 😎</p>`
      : `<img class="wr-img" src="${d.first}" alt=""><p class="wr-n">${esc(d.firstCap)}</p>`}`),
    S('wr-z', `<p class="wr-k">Мій ${d.y} у Balan Study</p><div class="wr-grid"><b>${d.lessons}<small>уроків</small></b><b>${d.best}<small>серія 🔥</small></b><b>${d.hw}<small>ДЗ</small></b><b>${d.g.medals.length}<small>медалей</small></b></div>
      <p class="wr-t">Рівень ${d.g.lvl} · ${rank(d.g.lvl)}</p><button class="btn wr-share" data-wrshare>📤 Поділитися</button><button class="ghost link-btn wr-dl" data-wrdl>💾 Зберегти картинку</button>`),
  ].filter(Boolean);
}
// Картинка для сторіз: малюємо на canvas, без зовнішніх бібліотек
async function wrapPng(d) {
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), font = getComputedStyle(document.body).fontFamily;
  const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#1B1D52'); bg.addColorStop(.55, '#5B3FD9'); bg.addColorStop(1, '#FF6FA3');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const txt = (t, x, y, size, w = 600, a = 'center', col = '#fff') => { c.font = `${w} ${size}px ${font}`; c.fillStyle = col; c.textAlign = a; c.fillText(t, x, y, W - 120); };
  const img = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
  const av = await img('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(avatarSvg(meAv(), d.g.lvl, 260).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))).catch(() => null);
  txt(`BALAN STUDY · ${d.y}`, W / 2, 150, 40, 700, 'center', 'rgba(255,255,255,.75)');
  if (av) c.drawImage(av, W / 2 - 130, 200, 260, 260);
  txt(d.name, W / 2, 560, 84, 800);
  txt(`Мій ${d.y} рік`, W / 2, 640, 50, 500, 'center', 'rgba(255,255,255,.85)');
  const tiles = [[d.lessons, plural(d.lessons, 'урок', 'уроки', 'уроків')], [d.best, 'уроків поспіль 🔥'], [d.hw, 'зарахованих ДЗ'], [d.g.medals.length, plural(d.g.medals.length, 'медаль', 'медалі', 'медалей')]];
  tiles.forEach(([n, t], i) => {
    const x = 80 + (i % 2) * 470, y = 720 + Math.floor(i / 2) * 330;
    c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.roundRect(x, y, 450, 300, 40); c.fill();
    txt(String(n), x + 225, y + 175, 140, 800); txt(t, x + 225, y + 250, 40, 500, 'center', 'rgba(255,255,255,.85)');
  });
  const pic = d.last || d.first || d.board;
  if (pic) {
    const i = await img(pic).catch(() => null);
    if (i) { const bw = 920, bh = 380, r = Math.max(bw / i.width, bh / i.height), sw = bw / r, sh = bh / r;
      c.save(); c.beginPath(); c.roundRect(80, 1390, bw, bh, 40); c.clip(); c.drawImage(i, (i.width - sw) / 2, (i.height - sh) / 2, sw, sh, 80, 1390, bw, bh); c.restore(); }
  } else txt(`Рівень ${d.g.lvl} · ${rank(d.g.lvl)} · ${d.g.xp} XP`, W / 2, 1520, 56, 700);
  txt('balanstudy.com.ua', W / 2, 1850, 44, 700, 'center', 'rgba(255,255,255,.9)');
  return new Promise(res => cv.toBlob(res, 'image/png'));
}
let wrapI = 0, wrapT = null, wrapD = null;
function wrapGo(i) {
  const ss = $('#wrapBox').querySelectorAll('.wr-s');
  wrapI = Math.max(0, Math.min(ss.length - 1, i));
  ss.forEach((s, k) => s.classList.toggle('on', k === wrapI));
  $('#wrapBars').innerHTML = [...ss].map((_, k) => `<i class="${k < wrapI ? 'done' : k === wrapI ? 'on' : ''}"></i>`).join('');
  clearTimeout(wrapT);
  if (wrapI < ss.length - 1) wrapT = setTimeout(() => wrapGo(wrapI + 1), 6000);
  else burst($('#wrapBox'));
}
async function openWrap() {
  if (!wrapFor() || !F) return;
  $('#wrapBox').innerHTML = '<section class="wr-s wr-a on"><p class="wr-t">Рахуємо твій рік… ✨</p></section>'; $('#wrapBars').innerHTML = '';
  $('#wrapDlg').showModal();
  try { wrapD = await wrapData(); } catch (err) { $('#wrapDlg').close(); return toast('Не вдалося зібрати підсумок: ' + errText(err)); }
  if (!$('#wrapDlg').open) return;
  $('#wrapBox').innerHTML = wrapSlides(wrapD).join('');
  wrapGo(0);
}
$('#wrapTeaser').onclick = openWrap;
$('#wrapDlg').addEventListener('close', () => clearTimeout(wrapT));
$('#wrapBox').onclick = async e => {
  const share = e.target.closest('[data-wrshare]'), dl = e.target.closest('[data-wrdl]');
  if (share || dl) {
    const blob = await wrapPng(wrapD), file = new File([blob], `miy-${wrapD.y}-balan-study.png`, { type: 'image/png' });
    if (share && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], title: `Мій ${wrapD.y} у Balan Study`, text: `Мій ${wrapD.y} рік у Balan Study 🚀 balanstudy.com.ua` }).catch(() => {});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return toast('Картинку збережено — виклади її в сторіз 📲');
  }
  const r = $('#wrapBox').getBoundingClientRect();
  wrapGo(wrapI + (e.clientX - r.left < r.width / 3 ? -1 : 1));
};
document.addEventListener('keydown', e => { if ($('#wrapDlg').open && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) wrapGo(wrapI + (e.key === 'ArrowRight' ? 1 : -1)); });

let spinning = false;
$('#wheelDisc').innerHTML = (() => {
  const n = WHEEL.length, col = ['#5B6CFF', '#A66BFF', '#FF6FA3', '#FF9F43', '#FFC93C', '#2EC4B6', '#3A86FF', '#8E7CFF', '#FF7B7B', '#22B8A0'];
  const pt = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return `<svg viewBox="-100 -100 200 200"><defs><radialGradient id="wSh"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient></defs>
    ${WHEEL.map(pi => PRIZES[pi]).map((p, i) => {
    const a0 = i / n * 2 * Math.PI - Math.PI / 2, a1 = (i + 1) / n * 2 * Math.PI - Math.PI / 2, am = (a0 + a1) / 2, [x, y] = pt(58, am).split(' ');
    return `<path d="M0 0L${pt(85, a0)}A85 85 0 0 1 ${pt(85, a1)}Z" fill="${col[i % col.length]}" stroke="rgba(255,255,255,.85)" stroke-width="1.2"/>
      <text x="${x}" y="${y}" transform="rotate(${am * 180 / Math.PI + (Math.sin(am) > 0.01 ? 270 : 90)} ${x} ${y})" text-anchor="middle" dominant-baseline="central">${p.s}</text>`;
  }).join('')}<circle r="85" fill="url(#wSh)"/></svg>`;
})();
// обідок, глянець і центр не крутяться разом з диском
$('#wheelDisc').insertAdjacentHTML('afterend', `<svg class="wheel-rim" viewBox="-100 -100 200 200" aria-hidden="true"><defs>
  <linearGradient id="wRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4A4FB8"/><stop offset=".5" stop-color="#2A2D78"/><stop offset="1" stop-color="#1B1D52"/></linearGradient>
  <linearGradient id="wGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE7A3"/><stop offset=".5" stop-color="#F5B83D"/><stop offset="1" stop-color="#C98A17"/></linearGradient>
  <linearGradient id="wGloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
  <circle r="85" fill="url(#wGloss)"/>
  <circle r="92" fill="none" stroke="url(#wRim)" stroke-width="15"/>
  <circle r="85" fill="none" stroke="url(#wGold)" stroke-width="1.6"/><circle r="99" fill="none" stroke="url(#wGold)" stroke-width="1.4"/>
  ${Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 2 * Math.PI; return `<circle class="bulb b${i % 2}" cx="${(92 * Math.cos(a)).toFixed(2)}" cy="${(92 * Math.sin(a)).toFixed(2)}" r="2.7"/>`; }).join('')}
  <circle r="17" fill="url(#wGold)" stroke="#fff" stroke-width="2.5"/><circle r="11" fill="#2A2D78"/>
  <text y=".5" text-anchor="middle" dominant-baseline="central" fill="#FFD66B" font-size="13">★</text></svg>`);
const wheelAngle = i => 360 - (Math.max(0, WHEEL.indexOf(i)) + .5) * 360 / WHEEL.length; // сектор призу i під стрілкою зверху
function renderWheel() {
  if (spinning) return;
  const got = meSpins[weekKey()], today = tzParts(BASE_TZ, Date.now()).date;
  const active = (me.history || []).some(x => x.status === 'present' && x.date >= addDays(today, -7));
  if (got) $('#wheelDisc').style.transform = `rotate(${wheelAngle(got.prize)}deg)`;
  $('#spinBtn').disabled = !!got || !active;
  $('#wheelMsg').innerHTML = got ? `Приз цього тижня: <b>${esc(PRIZES[got.prize]?.t || '')}</b>. Наступна спроба — з понеділка 🙂`
    : active ? 'Ти був(ла) на уроці цього тижня — крути колесо!' : 'Колесо відкривається, коли за останні 7 днів був хоча б один урок.';
}
$('#spinBtn').onclick = async () => {
  if (spinning || !token || !F || meSpins[weekKey()]) return;
  let r = Math.random() * PRIZES.reduce((a, p) => a + p.w, 0);
  const i = PRIZES.findIndex(p => (r -= p.w) < 0);
  spinning = true;
  $('#spinBtn').disabled = true;
  // shortcut: приз обирається в браузері учня (правила лише обмежують 1 спробу на тиждень); для грошових призів — перевіряти на сервері
  try { await F.setDoc(F.doc(db, 'public', token, 'spins', weekKey()), { prize: i, created: F.serverTimestamp() }); }
  catch (e) { spinning = false; $('#spinBtn').disabled = false; return toast('Не вдалося: ' + e.message); }
  const d = $('#wheelDisc');
  d.style.transition = 'transform 4.5s cubic-bezier(.15,.7,.1,1)';
  d.style.transform = `rotate(${360 * 6 + wheelAngle(i)}deg)`;
  d.parentElement.classList.add('spin');
  setTimeout(() => { spinning = false; d.parentElement.classList.remove('spin'); d.style.transition = 'none'; toast(`🎉 Твій приз: ${PRIZES[i].t}`); render(); }, 4700);
};

// ---------- Резервна копія: усі дані розкладу одним JSON-файлом (фото, файли й відео — лише описи, без самих даних) ----------
const BACKUP_TOP = ['lessons', 'changes', 'students', 'attendance', 'payments', 'notes', 'requests', 'reviews', 'portfolio', 'parents', 'public', 'contest', 'videoReviews'];
const BACKUP_SUB = ['messages', 'subs', 'ratings', 'spins', 'gifts', 'vids', 'photos', 'avatar']; // лише ті, які правила дозволяють читати одним запитом (collectionGroup)
const lastBackup = () => { try { return +localStorage.getItem('rozklad-backup') || 0; } catch { return 0; } };
const lastBackupText = () => lastBackup() ? 'остання: ' + new Date(lastBackup()).toLocaleDateString('uk', { day: 'numeric', month: 'short' }) : 'ще не робили';
async function downloadBackup() {
  if (!isTeacher || !F) return toast('Копію може зробити лише викладач');
  const btn = $('#backupBtn'); btn.disabled = true; btn.textContent = '⏳ Збираю…';
  try {
    const out = { app: 'rozklad', exportedAt: new Date().toISOString(), collections: {} };
    // Timestamp → ISO-рядок, щоб файл читався будь-де
    const clean = v => v && typeof v.toDate === 'function' ? v.toDate().toISOString() : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)])) : v;
    for (const c of BACKUP_TOP) {
      const s = await F.getDocs(F.collection(db, c)), m = {};
      s.forEach(d => m[d.id] = clean(d.data()));
      out.collections[c] = m;
    }
    for (const c of BACKUP_SUB) {
      const s = await F.getDocs(F.collectionGroup(db, c)), m = {};
      s.forEach(d => m[d.ref.path] = clean(d.data()));
      out.collections['*/' + c] = m;
    }
    const n = Object.values(out.collections).reduce((a, m) => a + Object.keys(m).length, 0);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
    a.download = `rozklad-backup-${iso(new Date())}.json`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    try { localStorage.setItem('rozklad-backup', Date.now()); } catch {}
    toast(`⬇️ Копію збережено: ${n} записів`);
  } catch (e) { toast(errText(e)); }
  btn.disabled = false; btn.textContent = '⬇️ Копія даних'; render();
}
$('#backupBtn').onclick = downloadBackup;

// ---------- Зошит учня: теми з записами (public/{код}/notebook). Форматування — жирний, курсив, підкреслення, колір.
// Вставляти й копіювати не можна: учень записує сам — так краще запам'ятовується.
let meNotebook = {}, meNotebookReady = false, nbCur = null, nbSaveT = 0;
const NB_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'BR', 'DIV', 'P', 'SPAN', 'FONT', 'UL', 'OL', 'LI', 'BLOCKQUOTE']);
const NB_LANGS = { py: 'Python', c: 'C', cpp: 'C++', lua: 'Lua (Roblox)', cs: 'C#', java: 'Java', js: 'JavaScript', html: 'HTML', css: 'CSS', txt: 'Текст' };
const nbColorOk = c => /^(#[0-9a-f]{3,6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i.test(String(c || '').trim());
// лишаємо тільки дозволені теги й колір — решту (скрипти, посилання, картинки, стилі) відкидаємо, текст зберігаємо
function nbClean(html) {
  const t = document.createElement('template');
  t.innerHTML = String(html || '');
  const walk = el => [...el.childNodes].forEach(n => {
    if (n.nodeType === 3) return;
    if (n.nodeType === 1 && n.tagName === 'IMG') { // вирізка з дошки: лише вбудована картинка, без жодних атрибутів-подій
      const src = n.getAttribute('src') || '';
      if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src) || src.length > 300000) return n.remove();
      [...n.attributes].forEach(a => n.removeAttribute(a.name));
      n.setAttribute('src', src); n.setAttribute('class', 'nb-cut'); n.setAttribute('alt', 'Вирізка з дошки');
      return;
    }
    if (n.nodeType !== 1 || ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'SVG', 'VIDEO', 'AUDIO'].includes(n.tagName)) return n.remove();
    if (n.tagName === 'PRE') { // блок коду: лише мова й сам текст
      const lang = n.getAttribute('data-lang'), code = n.textContent.slice(0, 20000);
      if (!NB_LANGS[lang]) return n.replaceWith(code);
      [...n.attributes].forEach(a => n.removeAttribute(a.name));
      n.textContent = code; n.setAttribute('data-lang', lang);
      return;
    }
    walk(n);
    if (!NB_TAGS.has(n.tagName)) return n.replaceWith(...n.childNodes);
    const color = n.tagName === 'FONT' ? n.getAttribute('color') : n.style?.color;
    [...n.attributes].forEach(a => n.removeAttribute(a.name));
    if (color && nbColorOk(color)) n.tagName === 'FONT' ? n.setAttribute('color', color) : (n.style.color = color);
  });
  walk(t.content);
  return t.innerHTML.slice(0, 590000);
}
console.assert(nbClean('<pre data-lang="py" onclick="x()"><b>if</b> x:</pre><pre data-lang="evil">y</pre><ul><li>a</li></ul>') === '<pre data-lang="py">if x:</pre>y<ul><li>a</li></ul>', 'nbClean(pre)');
// ---------- Підсвітка коду: коментарі, рядки, числа, ключові слова, вбудовані функції, виклики ----------
const nbW = s => new Set(s.split(' '));
const NB_HI = (() => {
  const S = `"(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'`, N = `\\b\\d+(?:\\.\\d+)?[fFlLuU]?\\b`, W = `[A-Za-z_]\\w*`, CL = `\\/\\/.*|\\/\\*[\\s\\S]*?\\*\\/`;
  // однакові назви груп зливаємо в одну: дублікати (?<s>…)|(?<s>…) ламають старі браузери (Chrome < 125, Windows 7)
  const rx = parts => { const m = new Map(); parts.forEach(([g, r]) => m.set(g, m.has(g) ? m.get(g) + '|' + r : r)); return new RegExp([...m].map(([g, r]) => `(?<${g}>${r})`).join('|'), 'g'); };
  const cLike = (kw, bi, extra = []) => ({ re: rx([['c', CL], ...extra, ['s', S], ['n', N], ['w', W]]), kw: nbW(kw), bi: nbW(bi) });
  return {
    py: { re: rx([['c', '#.*'], ['s', `"\"\"[\\s\\S]*?\"\"\"|'''[\\s\\S]*?'''|[fFrRbB]?(?:${S})`], ['n', N], ['p', '@\\w+'], ['w', W]]),
      kw: nbW('and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield match case'),
      bi: nbW('print input len range int str float bool list dict set tuple open abs min max sum sorted reversed enumerate zip map filter round type isinstance super self random math') },
    cpp: cLike('auto bool break case catch char class const constexpr continue default delete do double else enum explicit false float for friend if inline int long namespace new nullptr operator private protected public return short signed sizeof static struct switch template this throw true try typedef typename union unsigned using virtual void volatile while',
      'std cout cin endl string vector map set pair printf scanf main size push_back begin end getline sort swap', [['p', '#\\s*\\w+(?:\\s*<[^>\\n]*>)?']]),
    c: cLike('auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while bool true false NULL',
      'printf scanf puts gets fgets getchar putchar malloc calloc realloc free strlen strcpy strcat strcmp memset memcpy rand srand time abs sqrt pow main size_t FILE stdin stdout EOF', [['p', '#\\s*\\w+(?:\\s*<[^>\\n]*>)?']]),
    lua: { re: rx([['c', '--\\[\\[[\\s\\S]*?\\]\\]|--.*'], ['s', `\\[\\[[\\s\\S]*?\\]\\]|${S}`], ['n', N], ['w', W]]),
      kw: nbW('and break do else elseif end false for function goto if in local nil not or repeat return then true until while continue'),
      bi: nbW('print io read write string math table pairs ipairs tostring tonumber type pcall error select game workspace script wait task warn Instance Vector3 Color3 CFrame Players') },
    cs: cLike('abstract as base bool break byte case catch char class const continue decimal default do double else enum false finally float for foreach if in int interface internal is long namespace new null object out override private protected public readonly ref return sealed short static string struct switch this throw true try typeof uint using var virtual void while async await get set',
      'Console WriteLine ReadLine Write Math Random List Dictionary Debug Log Vector3 GameObject Transform Input Time Start Update MonoBehaviour', [['p', '#\\w+|\\[\\w+(?:\\(.*?\\))?\\]']]),
    java: cLike('abstract boolean break byte case catch char class continue default do double else enum extends false final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch this throw throws true try void while var',
      'String System out println print Math Scanner ArrayList HashMap List Integer main', [['p', '@\\w+']]),
    js: cLike('async await break case catch class const continue default delete do else export extends false finally for function if import in instanceof let new null of return super switch this throw true try typeof undefined var void while yield from',
      'console log document window alert prompt Math JSON Array Object String Number parseInt setTimeout querySelector addEventListener fetch', [['s', '`(?:\\\\.|[^`\\\\])*`']]),
    html: { re: rx([['c', '<!--[\\s\\S]*?-->'], ['p', '<\\/?[A-Za-z][\\w-]*|\\/?>'], ['a', '\\s[\\w:-]+(?==)'], ['s', S]]), kw: new Set(), bi: new Set() },
    css: { re: rx([['c', '\\/\\*[\\s\\S]*?\\*\\/'], ['s', S], ['a', '[\\w-]+(?=\\s*:[^{]*;)'], ['n', '#[0-9a-fA-F]{3,8}\\b|-?\\b\\d+(?:\\.\\d+)?(?:px|em|rem|%|vh|vw|s|ms|deg|fr)?'], ['p', '@[\\w-]+|[.#][A-Za-z_][\\w-]*']]), kw: new Set(), bi: new Set() },
  };
})();
function nbHi(src, lang) {
  const R = NB_HI[lang];
  if (!R) return esc(src);
  let out = '', last = 0;
  for (const m of src.matchAll(R.re)) {
    if (!m[0]) continue;
    const g = Object.keys(m.groups).find(k => m.groups[k] != null);
    const cls = g !== 'w' ? g : R.kw.has(m[0]) ? 'k' : R.bi.has(m[0]) ? 'b' : /^\s*\(/.test(src.slice(m.index + m[0].length, m.index + m[0].length + 4)) ? 'f' : '';
    out += esc(src.slice(last, m.index)) + (cls ? `<span class="t-${cls}">${esc(m[0])}</span>` : esc(m[0]));
    last = m.index + m[0].length;
  }
  return out + esc(src.slice(last));
}
console.assert(nbHi('def f(x): # hi\n  return "a" + 1', 'py') === `<span class="t-k">def</span> <span class="t-f">f</span>(x): <span class="t-c"># hi</span>\n  <span class="t-k">return</span> <span class="t-s">${esc('"a"')}</span> + <span class="t-n">1</span>`, 'nbHi(py)');
console.assert(nbHi('#include <iostream>\nint main() { cout << "x"; } // c', 'cpp').includes(`<span class="t-p">${esc('#include <iostream>')}</span>`), 'nbHi(cpp)');
// ---------- ▶ Запуск коду в зошиті: Python (Pyodide) і JavaScript у Web Worker — нескінченний цикл не вішає сторінку, «Стоп» просто вбиває воркер ----------
const RUNNABLE = { py: 'Python', js: 'JavaScript', lua: 'Lua', c: 'C', cpp: 'C++' };
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const LUA_JS = 'https://cdn.jsdelivr.net/npm/fengari-web@0.1.4/dist/fengari-web.js';
const RUN_WORKER = `
let py = null;
const clean = m => { const L = String(m).split('\\n'), o = []; for (let i = 0; i < L.length; i++) { if (/^\\s*File "\\/lib\\//.test(L[i])) { i++; continue; } if (/^\\s*[\\^~]+\\s*$/.test(L[i])) continue; o.push(L[i]); } return o.join('\\n').replace('Traceback (most recent call last):', 'Помилка:').trim(); };
self.onmessage = async ({ data: { lang, code, input, answers, seed, tur, trace } }) => {
  // 🐢 малюнок черепашки (команди записав наш turtle.py) — сторінці, навіть якщо програма впала чи чекає на input()
  const turOut = () => { if (!tur || !py) return; try { const j = py.runPython("(lambda m: m._dump() if m is not None and hasattr(m, '_dump') else '')(__import__('sys').modules.get('turtle'))"); if (j) postMessage({ t: 'tur', d: j }); } catch (e) {} };
  const lines = String(input || '').split('\\n'), ans = answers || []; let li = 0, ai = 0, asked = false;
  const out = s => postMessage({ t: 'out', s }), err = s => postMessage({ t: 'err', s });
  // відповіді: спершу з поля «Ввід», далі введені під час роботи; закінчились — зупиняємось і питаємо учня (сторінка перезапустить з відповіддю)
  const next = () => { if (li < lines.length && !(li === lines.length - 1 && lines[li] === '')) return lines[li++]; if (ai < ans.length) return ans[ai++]; asked = true; return null; };
  // однаковий seed → після перезапуску random дає ті самі числа
  let sd = seed >>> 0;
  Math.random = () => { sd = (sd + 0x6D2B79F5) >>> 0; let t = sd; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try {
    if (lang === 'js') {
      const fmt = a => a.map(x => typeof x === 'string' ? x : (() => { try { return JSON.stringify(x); } catch (e) { return String(x); } })()).join(' ');
      const con = { log: (...a) => out(fmt(a) + '\\n'), info: (...a) => out(fmt(a) + '\\n'), warn: (...a) => out(fmt(a) + '\\n'), error: (...a) => err(fmt(a) + '\\n') };
      const prompt = q => { if (q) out(String(q) + ' '); const v = next(); if (v == null) throw new Error('ask'); out(v + '\\n'); return v; };
      postMessage({ t: 'ready' });
      await (new Function('console', 'prompt', 'alert', '"use strict"; return (async () => {\\n' + code + '\\n})()'))(con, prompt, x => out(String(x) + '\\n'));
    } else if (lang === 'lua') {
      // Lua (fengari, Lua 5.3 на JS): print / io.write / io.read — наші; Roblox-зручності: x += 1, wait(), task.wait(), warn()
      if (!self.fengari) {
        postMessage({ t: 'load', what: 'Lua' }); self.window = self;
        try { importScripts('${LUA_JS}'); } catch (e) { err('Не вдалося завантажити Lua — перевір інтернет і спробуй ще раз'); return postMessage({ t: 'done', bad: true }); }
      }
      const { lua, lauxlib, lualib, to_luastring, to_jsstring } = fengari, L = lauxlib.luaL_newstate();
      lualib.luaL_openlibs(L);
      const args = L => { const n = lua.lua_gettop(L), a = []; for (let i = 1; i <= n; i++) { a.push(to_jsstring(lauxlib.luaL_tolstring(L, i))); lua.lua_pop(L, 1); } return a; };
      lua.lua_register(L, to_luastring('print'), L => { out(args(L).join('\\t') + '\\n'); return 0; });
      lua.lua_register(L, to_luastring('__w'), L => { out(args(L).join('')); return 0; });
      lua.lua_register(L, to_luastring('__r'), L => { const v = next(); if (v == null) { lua.lua_pushstring(L, to_luastring('__ask')); return lua.lua_error(L); } out(v + '\\n'); lua.lua_pushstring(L, to_luastring(v)); return 1; });
      lauxlib.luaL_dostring(L, to_luastring('io = io or {} io.write = function(...) __w(...) return io end ' +
        'io.read = function(f) local v = __r() if f == "n" or f == "*n" or f == "*number" then return tonumber(v) end return v end ' +
        'warn = print wait = function() return 0 end task = { wait = wait, spawn = function(f, ...) f(...) end } ' +
        'local rs = math.randomseed rs(' + (seed >>> 0) + ') math.randomseed = function() end'));
      postMessage({ t: 'ready' });
      const src = code.split('\\n').map(l => l.replace(/^(\\s*)([\\w.\\[\\]]+)\\s*(\\.\\.|[-+*\\/%^])=\\s*(.+?)\\s*$/, (m, sp, v, op, e) => sp + v + ' = ' + v + ' ' + op + ' (' + e + ')')).join('\\n');
      let st = lauxlib.luaL_loadbuffer(L, to_luastring(src), null, to_luastring('=код'));
      const syn = st !== 0;
      if (!syn) st = lua.lua_pcall(L, 0, 0, 0);
      if (asked) return postMessage({ t: 'ask' });
      if (st !== 0) {
        const m = String(to_jsstring(lua.lua_tostring(L, -1)) || ''), lm = m.match(/^код:(\\d+): ([\\s\\S]*)$/);
        postMessage({ t: 'exc', lang, name: syn ? 'Помилка в записі' : 'Помилка під час роботи', msg: lm ? lm[2] : m, line: lm ? +lm[1] : 0 });
        return postMessage({ t: 'done', bad: true });
      }
    } else {
      if (!py) {
        postMessage({ t: 'load' });
        try { importScripts('${PYODIDE}pyodide.js'); py = await loadPyodide({ indexURL: '${PYODIDE}' }); }
        catch (e) { err('Не вдалося завантажити Python — перевір інтернет і спробуй ще раз'); return postMessage({ t: 'done', bad: true }); }
      }
      const dec = new TextDecoder();
      py.setStdout({ write: b => { out(dec.decode(b)); return b.length; } });
      py.setStderr({ write: b => { err(dec.decode(b)); return b.length; } });
      py.setStdin({ stdin: () => { const v = next(); if (v != null) out(v + '\\n'); return v; } });
      postMessage({ t: 'ready' });
      if (tur) { py.FS.mkdirTree('/tur'); py.FS.writeFile('/tur/turtle.py', tur); py.runPython("__import__('sys').path.insert(0, '/tur') if '/tur' not in __import__('sys').path else None; __import__('sys').modules.pop('turtle', None)"); }
      await py.loadPackagesFromImports(code);
      py.runPython('import random as _r\\n_r.seed(' + (seed >>> 0) + ')\\ndel _r');
      if (trace) { py.globals.set('__src', code); postMessage({ t: 'trace', d: py.runPython(trace) }); return postMessage({ t: 'done' }); } // 🔍 крок за кроком (learn.js)
      await py.runPythonAsync(code);
    }
    turOut();
    postMessage(asked ? { t: 'ask' } : { t: 'done' });
  } catch (e) {
    turOut();
    if (asked) return postMessage({ t: 'ask' });
    // деталі помилки розбирає сторінка (nbExplain): тип, рядок, пояснення
    postMessage({ t: 'exc', lang, name: String(e && e.name || ''), msg: lang === 'py' ? clean(e && e.message || e) : String(e && e.message || e), stack: String(e && e.stack || '') });
    postMessage({ t: 'done', bad: true });
  }
};`;
// Пояснення помилок українською: тип, рядок і підказка, як виправити
const ERR_HINT = {
  NameError: 'Python не знає такої назви. Перевір, чи немає помилки в слові (print, а не pirnt), чи створена змінна вище і чи текст узято в лапки.',
  SyntaxError: 'Код записано не за правилами мови. Перевір дужки, лапки й коми; у Python — двокрапку після if / for / while / def / else.',
  IndentationError: 'Неправильний відступ. Код усередині if / for / def зсувається на 4 пробіли, а рядки одного рівня — на однакову відстань.',
  TabError: 'Змішано Tab і пробіли у відступах. Використовуй лише пробіли (по 4).',
  TypeError: 'Дія з несумісними типами, наприклад число + текст. Перетвори тип: str(5) або int("5").',
  ValueError: 'Значення не підходить, наприклад int("абв"). Перевір, що вводиш саме число.',
  ZeroDivisionError: 'Ділення на нуль — так не можна. Перевір, чому дільник став 0.',
  IndexError: 'Такого номера в списку немає. Нумерація починається з 0, тож останній елемент — len(список) - 1.',
  KeyError: 'У словнику немає такого ключа. Перевір назву ключа або використай .get().',
  AttributeError: 'У цього значення немає такого методу чи властивості — перевір назву після крапки.',
  ModuleNotFoundError: 'Такої бібліотеки немає або назву написано з помилкою.',
  ImportError: 'Не вдалося імпортувати — перевір назву бібліотеки та того, що імпортуєш.',
  RecursionError: 'Функція викликає сама себе без кінця. Додай умову, коли зупинитися.',
  UnboundLocalError: 'Змінну використано у функції раніше, ніж їй дали значення.',
  'Помилка компіляції': 'Компілятор не зміг зібрати програму. Подивись на рядок і текст помилки — найчастіше це пропущена ; або дужка.',
  'Помилка в записі': 'Код записано не за правилами Lua: перевір then / do / end, дужки й лапки.',
  'Помилка під час роботи': 'Програма зупинилась посеред роботи. Прочитай повідомлення — там сказано, що саме сталося.',
  EOFError: 'Програма чекає введення — допиши значення в поле «Ввід» (кожне з нового рядка).',
  ReferenceError: 'Такої змінної чи функції немає. Перевір назву (великі й малі літери різні!) і чи оголошено її через let / const.',
  RangeError: 'Значення поза допустимими межами — часто це нескінченна рекурсія або неправильна довжина масиву.',
};
const ERR_MORE = [
  // C++ (GCC)
  [/'(cout|cin|endl|string)' was not declared|'(cout|cin|endl|string)' is not a member/, 'Додай на початку #include <iostream> (і #include <string> для string) та рядок using namespace std;'],
  [/expected '[;,]'|expected ',' or ';'|expected ';' before/, 'Пропущено крапку з комою ; — зазвичай у кінці попереднього рядка.'],
  [/was not declared in this scope/, 'Змінну чи функцію не оголошено. Перевір назву (великі й малі літери різні) і що її оголошено вище: int x = 0;'],
  [/expected '\}'|expected '\)'|expected '\]'|expected declaration before '\}'/, 'Дужки не парні — перевір, що кожна ( { [ має свою закриваючу.'],
  [/missing terminating ["'] character/, 'Не закрито лапки — текст у C++ береться в подвійні лапки "…", а один символ — в одинарні \'a\'.'],
  [/no match for 'operator(>>|<<)'/, 'Перевір напрямок стрілок: cin >> змінна, cout << значення.'],
  [/does not name a type/, 'Невідомий тип або помилка в слові — перевір int, double, string, bool.'],
  [/redeclaration of|conflicting declaration/, 'Змінна з такою назвою вже оголошена — дай іншу назву або прибери повторне оголошення.'],
  [/invalid conversion|cannot convert/, 'Значення не того типу — наприклад, текст у змінну int.'],
  [/expected primary-expression/, 'У виразі чогось бракує — перевір оператори, дужки й коми.'],
  [/SIGSEGV/, 'Найчастіше це вихід за межі масиву (індекс більший за розмір або від’ємний).'],
  [/SIGFPE/, 'Ділення на нуль — перевір, чому дільник став 0.'],
  [/надто довго/, 'Перевір умову циклу — вона ніколи не стає хибною.'],
  // Lua
  [/'end' expected/, 'Не вистачає end — кожен if / for / while / function закривається словом end.'],
  [/'then' expected/, 'Після умови if потрібне слово then.'], [/'do' expected/, 'Після for / while потрібне слово do.'],
  [/unfinished string/, 'Не закрито лапки — текст має починатися й закінчуватися однаковими лапками.'],
  [/attempt to call a nil value/, 'Викликаєш функцію, якої не існує — перевір назву (print, а не Print). Команди Roblox тут не працюють — лише сама мова Lua.'],
  [/attempt to index a nil value/, 'Звертаєшся до поля чогось, чого не існує (nil). Перевір назву змінної чи таблиці. game, workspace та інші об’єкти Roblox тут недоступні.'],
  [/attempt to perform arithmetic on/, 'Рахуєш з текстом або nil. Перетвори текст на число: tonumber(x).'],
  [/attempt to concatenate/, 'Склеювати через .. можна текст і числа, а nil — ні. Перевір, що змінна має значення.'],
  [/attempt to compare/, 'Порівнюєш різні типи (число й текст) — перетвори через tonumber().'],
  [/unexpected symbol/, 'Тут стоїть щось зайве або пропущене — перевір оператори й дужки в цьому рядку.'],
[/invalid literal for int\(\) with base 10: ''|could not convert string to float: ''/, 'Програма чекала число, а відповідь порожня. Запусти ще раз і введи саме число.'], [/was never closed/, 'Не закрито дужку — додай закриваючу ) ] або }.'], [/unterminated string|EOL while scanning/, 'Не закрито лапки — текст має починатися й закінчуватися однаковими лапками.'],
  [/expected ':'/, 'Після if / for / while / def / else / elif потрібна двокрапка :'], [/unexpected indent/, 'Зайвий відступ на початку рядка — прибери пробіли.'],
  [/expected an indented block/, 'Після рядка з двокрапкою наступний рядок має бути зсунутий на 4 пробіли.'], [/can only concatenate str|unsupported operand/, 'Не можна додавати текст і число. Зроби str(число) або int(текст).'],
  [/is not a function/, 'Ти викликаєш як функцію те, що не є функцією — перевір назву й дужки.'], [/Cannot read propert/, 'Звертаєшся до властивості значення undefined або null — перевір, що змінна має значення.'],
];
function nbExplain(m, code) {
  let type = m.name, text = m.msg, line = 0, trace = '';
  if (m.lang === 'py') {
    const L = m.msg.split('\n').filter(x => x.trim()), last = L.at(-1) || '', km = last.match(/^(\w+)(?::\s?(.*))?$/);
    if (km) { type = km[1]; text = km[2] || ''; }
    const lines = [...m.msg.matchAll(/File "<exec>", line (\d+)/g)];
    if (lines.length) line = +lines.at(-1)[1];
    if ([...m.msg.matchAll(/File "/g)].length > 1) trace = m.msg.replace(/^Помилка:\n/, ''); // виклики функцій — показуємо весь шлях
  } else if (m.lang === 'cpp' || m.lang === 'c' || m.lang === 'lua') { line = m.line || 0; trace = m.trace || ''; }
  else { const lm = m.stack.match(/<anonymous>:(\d+):\d+/); if (lm && +lm[1] > 3) line = +lm[1] - 3; }
  const more = ERR_MORE.find(([re]) => re.test(text))?.[1];
  const src = line ? (code.split('\n')[line - 1] || '').trim() : '';
  const dym = text.match(/did you mean:? ['‘]?([^'’?]+)['’]?\??/i);
  return { type: type || 'Error', text, line, src, hint: (dym ? `Можливо, ти мав на увазі «${dym[1]}»? ` : '') + (more || ERR_HINT[type] || 'Прочитай повідомлення вище — там сказано, що саме не так.'), trace };
}
console.assert((x => x.type === 'NameError' && x.line === 2 && x.src === 'print(x)')(nbExplain({ lang: 'py', name: 'PythonError', msg: 'Помилка:\n  File "<exec>", line 2, in <module>\nNameError: name \'x\' is not defined', stack: '' }, 'a = 1\nprint(x)')), 'nbExplain(py)');
console.assert((x => x.type === 'ReferenceError' && x.line === 3)(nbExplain({ lang: 'js', name: 'ReferenceError', msg: 'zz is not defined', stack: 'ReferenceError: zz is not defined\n    at eval (eval at <anonymous>:6:9)' }, '1\n2\nconsole.log(zz)')), 'nbExplain(js)');
// C++ і C: справжній GCC на godbolt.org (запасний — wandbox.org); запит зі сторінки — з воркера він у Chrome зависає.
// Службові рядки на початку: cin на кінці вводу друкує @@ASK@@ і завершує програму (сторінка спитає й перезапустить),
// кожен прочитаний символ відлунює у вивід, time() повертає seed — тож після перезапуску rand() дає ті самі числа
// У C stdin підміняємо власним потоком (fopencookie) — так само працюють scanf, getchar і fgets.
const C_PRE = seed => ['#define _GNU_SOURCE', '#include <stdio.h>', '#include <stdlib.h>', '#include <time.h>', '#include <unistd.h>',
  'static ssize_t askrd_(void *c, char *b, size_t n) { (void)c; (void)n; char x; if (read(0, &x, 1) != 1) { fflush(stdout); fputs("@@ASK@@", stdout); fflush(stdout); _Exit(0); } fputc(x, stdout); b[0] = x; return 1; }',
  '__attribute__((constructor)) static void askinit_(void) { cookie_io_functions_t f = { askrd_, 0, 0, 0 }; stdin = fopencookie(0, "r", f); setvbuf(stdin, 0, _IONBF, 0); }',
  'static time_t seedtime_(time_t *t) { time_t v = ' + (seed >>> 0) + '; if (t) *t = v; return v; }', '#define time seedtime_', ''].join('\n');
const CPP_PRE = seed => ['#include <iostream>', '#include <cstdio>', '#include <cstdlib>', '#include <ctime>',
  'struct AskBuf_ : std::streambuf { char c_; int_type underflow() override { int x = std::getchar(); if (x == EOF) { std::cout.flush(); std::fputs("@@ASK@@", stdout); std::fflush(stdout); std::_Exit(0); } std::fputc(x, stdout); c_ = (char)x; setg(&c_, &c_, &c_ + 1); return traits_type::to_int_type(c_); } };',
  'static AskBuf_ askbuf_; static struct AskInit_ { AskInit_() { std::cin.rdbuf(&askbuf_); } } askinit_;',
  'namespace std { inline time_t seedtime_(time_t*) { return ' + (seed >>> 0) + '; } } using std::seedtime_;', '#define time seedtime_', ''].join('\n');
// компіляція й запуск: { build } — помилка компіляції, інакше { out, errOut, code, timedOut }; null — немає звʼязку (learn.js теж користується)
async function cppExec(source, stdin, isC) {
  const txt = a => (a || []).map(x => x.text).join('\n');
  try {
    const res = await fetch(`https://godbolt.org/api/compiler/${isC ? 'cg132' : 'g132'}/compile`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ source, options: { userArguments: `-std=${isC ? 'c11' : 'c++17'} -O0 -w -fdiagnostics-color=never`, executeParameters: { stdin }, compilerOptions: { executorRequest: true }, filters: { execute: true } } }) });
    if (!res.ok) throw new Error(res.status);
    const j = await res.json();
    return j.buildResult && j.buildResult.code !== 0 ? { build: txt(j.buildResult.stderr) } : { out: txt(j.stdout), errOut: txt(j.stderr), code: j.code, timedOut: j.timedOut };
  } catch {
    try {
      const j = await (await fetch('https://wandbox.org/api/compile.json', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: source, compiler: isC ? 'gcc-13.2.0-c' : 'gcc-13.2.0', 'compiler-option-raw': `-std=${isC ? 'c11' : 'c++17'}\n-O0\n-w`, stdin }) })).json();
      return j.status !== '0' && j.compiler_error && !j.program_output ? { build: j.compiler_error.replace(/prog\.cc:/g, '<source>:') } : { out: j.program_output || '', errOut: (j.program_error || '') + (j.signal ? ' ' + j.signal : ''), code: +j.status || 0 };
    } catch { return null; }
  }
}
async function cppRun({ code, input, answers, seed }, emit, lang = 'cpp') {
  const isC = lang === 'c', NAME = isC ? 'C' : 'C++';
  const L = String(input || '').split('\n'); if (L[L.length - 1] === '') L.pop();
  const all = [...L, ...(answers || [])];
  const pre = isC ? C_PRE(seed) : CPP_PRE(seed), OFF = pre.split('\n').length - 1, source = pre + code, stdin = all.length ? all.join('\n') + '\n' : '';
  emit({ t: 'ready', slow: true });
  const r = await cppExec(source, stdin, isC);
  if (!r) { emit({ t: 'err', s: `Не вдалося зв’язатися з компілятором ${NAME} — перевір інтернет і спробуй ще раз\n` }); return emit({ t: 'done', bad: true }); }
  if (r.build != null) {
    const E = r.build.split('\n'), em = E.map(x => x.match(/:(\d+):\d+: (?:fatal )?error: (.*)$/)).find(Boolean);
    emit({ t: 'exc', lang, name: 'Помилка компіляції', msg: em ? em[2] : (E.find(x => x.trim()) || 'не вдалося скомпілювати'), line: em ? Math.max(0, em[1] - OFF) : 0,
      trace: E.filter(x => /<source>:\d+/.test(x) && !/In function/.test(x)).slice(0, 8).map(x => x.replace(/^<source>:(\d+):(\d+):/, (m, l) => `рядок ${Math.max(1, l - OFF)}:`)).join('\n') });
    return emit({ t: 'done', bad: true });
  }
  const k = r.out.indexOf('@@ASK@@'), shown = k >= 0 ? r.out.slice(0, k) : r.out;
  if (shown) emit({ t: 'out', s: shown + (k >= 0 || shown.endsWith('\n') ? '' : '\n') });
  if (k >= 0) return emit({ t: 'ask' });
  const sig = (r.errOut.match(/SIG[A-Z]+/) || [])[0];
  if (r.timedOut || sig || r.code) {
    emit({ t: 'exc', lang, name: 'Помилка під час роботи', line: 0, trace: sig || r.timedOut ? '' : r.errOut.trim().slice(0, 1500),
      msg: r.timedOut ? 'програма працювала надто довго (можливо, нескінченний цикл)' : sig === 'SIGSEGV' ? 'SIGSEGV — звернення поза межі пам’яті' : sig === 'SIGFPE' ? 'SIGFPE — ділення на нуль' : sig || 'програма завершилась з кодом ' + r.code });
    return emit({ t: 'done', bad: true });
  }
  if (r.errOut.trim()) emit({ t: 'err', s: r.errOut + '\n' });
  emit({ t: 'done' });
}
// 🐢 Черепашка: модуль turtle у воркері лише записує команди (лінії, заливки, точки, текст), а сторінка малює їх
// анімовано — черепашка «бігає» по малюнку; якщо малюнок більший за вікно 800×600 — зменшуємо, центр (0, 0) лишається посередині
function turDraw(w, json) {
  let d;
  try { d = JSON.parse(json); } catch { return; }
  if (!d.ops.length && !d.ts.some(t => t[5])) return;
  const box = w.querySelector('.nb-out');
  let wrap = box.querySelector('.tur');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'tur'; wrap.innerHTML = '<canvas width="800" height="600" aria-label="Малюнок черепашки"></canvas>'; box.querySelector('.nb-out-h').after(wrap); }
  w._turDrawn = true;
  const cv = wrap.querySelector('canvas'), g = cv.getContext('2d'), W = 800, H = 600;
  let mx = 0, my = 0;
  const grow = (x, y) => { mx = Math.max(mx, Math.abs(x)); my = Math.max(my, Math.abs(y)); };
  d.ops.forEach(o => { if (o[0] === 'l') { grow(o[1], o[2]); grow(o[3], o[4]); } else if (o[0] === 'd' || o[0] === 'w') grow(o[1], o[2]); else if (o[0] === 'f' && o[1]) for (let i = 0; i < o[1].length; i += 2) grow(o[1][i], o[1][i + 1]); });
  const k = Math.min(1, (W / 2 - 12) / (mx || 1), (H / 2 - 12) / (my || 1));
  const X = x => W / 2 + x * k, Y = y => H / 2 - y * k, col = c => String(c || 'black').replace(/\s+/g, '');
  const layer = document.createElement('canvas'); layer.width = W; layer.height = H;
  const L = layer.getContext('2d'), bg = d.ops.filter(o => o[0] === 'bg').pop();
  L.fillStyle = '#FFFFFF'; L.fillRect(0, 0, W, H);
  if (bg) { L.fillStyle = col(bg[1]); L.fillRect(0, 0, W, H); }
  L.lineCap = L.lineJoin = 'round';
  const op = o => {
    if (o[0] === 'l') { L.strokeStyle = col(o[5]); L.lineWidth = Math.max(1, o[6] * k); L.beginPath(); L.moveTo(X(o[1]), Y(o[2])); L.lineTo(X(o[3]), Y(o[4])); L.stroke(); }
    else if (o[0] === 'f' && o[1]) { L.fillStyle = col(o[2]); L.beginPath(); for (let i = 0; i < o[1].length; i += 2) L[i ? 'lineTo' : 'moveTo'](X(o[1][i]), Y(o[1][i + 1])); L.closePath(); L.fill(); }
    else if (o[0] === 'd') { L.fillStyle = col(o[4]); L.beginPath(); L.arc(X(o[1]), Y(o[2]), Math.max(1, o[3] * k / 2), 0, Math.PI * 2); L.fill(); }
    else if (o[0] === 'w') { L.fillStyle = col(o[4]); L.font = `${/bold/.test(o[8]) ? 'bold ' : ''}${/italic/.test(o[8]) ? 'italic ' : ''}${Math.max(6, (+o[5] || 8) * 1.33 * k)}px ${o[7] || 'Arial'}, sans-serif`; L.textAlign = ['left', 'center', 'right'].includes(o[6]) ? o[6] : 'left'; L.textBaseline = 'bottom'; L.fillText(o[3], X(o[1]), Y(o[2])); }
  };
  // черепашка — стрілка; ang у градусах «по-черепашачому» (0 — праворуч, проти годинникової)
  const arrow = (x, y, ang, stroke, fill) => {
    g.save(); g.translate(X(x), Y(y)); g.rotate(-ang * Math.PI / 180);
    g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, 7); g.lineTo(-3, 0); g.lineTo(-7, -7); g.closePath();
    g.fillStyle = fill; g.fill(); g.lineWidth = 1.5; g.strokeStyle = stroke; g.stroke(); g.restore();
  };
  const ops = d.ops.filter(o => o[0] !== 'bg' && !(o[0] === 'f' && !o[1]));
  const per = matchMedia('(prefers-reduced-motion: reduce)').matches ? ops.length || 1 : Math.max(1, Math.ceil(ops.length / 100));
  let i = 0;
  cancelAnimationFrame(w._turRaf);
  const frame = () => {
    for (let n = 0; n < per && i < ops.length; n++) op(ops[i++]);
    g.clearRect(0, 0, W, H); g.drawImage(layer, 0, 0);
    if (i < ops.length) {
      const o = ops[i - 1];
      if (o && o[0] === 'l') arrow(o[3], o[4], Math.atan2(o[4] - o[2], o[3] - o[1]) * 180 / Math.PI, '#333', col(o[5]));
      w._turRaf = requestAnimationFrame(frame);
    } else d.ts.forEach(t => { if (t[5]) arrow(t[0], t[1], t[2], col(t[3]), col(t[4])); });
  };
  frame();
}
// модуль turtle для Python у браузері: малює не сам, а записує команди для turDraw
const TURTLE_PY = `import math, json
_ops = []
_turtles = []
_default = None
_mode = [1.0]

def _col(c):
    if isinstance(c, (tuple, list)) and len(c) == 3:
        k = 255.0 if _mode[0] == 1.0 else 1.0
        return '#%02x%02x%02x' % tuple(max(0, min(255, int(round(v * k)))) for v in c)
    return str(c)

def _args_col(a):
    return _col(a[0]) if len(a) == 1 else _col(a)

class Turtle:
    def __init__(self, shape='classic', visible=True):
        self._x = 0.0; self._y = 0.0; self._h = 0.0
        self._down = True; self._pc = 'black'; self._fc = 'black'; self._w = 1
        self._vis = visible; self._fill = None; self._fi = -1
        _turtles.append(self)
    def _move(self, nx, ny):
        if self._down and len(_ops) < 200000:
            _ops.append(['l', self._x, self._y, nx, ny, self._pc, self._w])
        if self._fill is not None:
            self._fill.append((nx, ny))
        self._x, self._y = nx, ny
    def forward(self, d):
        a = math.radians(self._h)
        self._move(self._x + d * math.cos(a), self._y + d * math.sin(a))
    fd = forward
    def back(self, d): self.forward(-d)
    bk = backward = back
    def left(self, a): self._h = (self._h + a) % 360
    lt = left
    def right(self, a): self._h = (self._h - a) % 360
    rt = right
    def goto(self, x, y=None):
        if y is None: x, y = x
        self._move(float(x), float(y))
    setpos = setposition = goto
    def setx(self, x): self.goto(x, self._y)
    def sety(self, y): self.goto(self._x, y)
    def setheading(self, a): self._h = a % 360
    seth = setheading
    def home(self): self.goto(0, 0); self._h = 0.0
    def circle(self, radius, extent=None, steps=None):
        if extent is None: extent = 360
        if steps is None: steps = 1 + int(min(11 + abs(radius) / 6.0, 59.0) * abs(extent) / 360.0)
        w = 1.0 * extent / steps; w2 = 0.5 * w
        l = 2.0 * radius * math.sin(math.radians(w2))
        if radius < 0: l, w, w2 = -l, -w, -w2
        self.left(w2)
        for _ in range(steps):
            self.forward(l); self.left(w)
        self.left(-w2)
    def dot(self, size=None, *color):
        if size is None: size = max(self._w + 4, 2 * self._w)
        _ops.append(['d', self._x, self._y, size, _args_col(color) if color else self._pc])
    def penup(self): self._down = False
    pu = up = penup
    def pendown(self): self._down = True
    pd = down = pendown
    def isdown(self): return self._down
    def pensize(self, w=None):
        if w is None: return self._w
        self._w = w
    width = pensize
    def color(self, *a):
        if not a: return (self._pc, self._fc)
        if len(a) == 2: self._pc, self._fc = _col(a[0]), _col(a[1])
        else: self._pc = self._fc = _args_col(a)
    def pencolor(self, *a):
        if not a: return self._pc
        self._pc = _args_col(a)
    def fillcolor(self, *a):
        if not a: return self._fc
        self._fc = _args_col(a)
    def begin_fill(self):
        self._fill = [(self._x, self._y)]
        _ops.append(['f', None, self._fc]); self._fi = len(_ops) - 1
    def end_fill(self):
        if self._fill is not None and self._fi >= 0 and len(self._fill) > 2:
            _ops[self._fi] = ['f', [v for p in self._fill for v in p], self._fc]
        self._fill = None; self._fi = -1
    def filling(self): return self._fill is not None
    def write(self, arg, move=False, align='left', font=('Arial', 8, 'normal')):
        f = list(font) + ['Arial', 8, 'normal'][len(font):]
        _ops.append(['w', self._x, self._y, str(arg), self._pc, f[1], align, f[0], f[2]])
    def position(self): return (self._x, self._y)
    pos = position
    def xcor(self): return self._x
    def ycor(self): return self._y
    def heading(self): return self._h
    def distance(self, x, y=None):
        if y is None: x, y = x
        return math.hypot(x - self._x, y - self._y)
    def towards(self, x, y=None):
        if y is None: x, y = x
        return math.degrees(math.atan2(y - self._y, x - self._x)) % 360
    def hideturtle(self): self._vis = False
    ht = hideturtle
    def showturtle(self): self._vis = True
    st = showturtle
    def isvisible(self): return self._vis
    def reset(self):
        self._x = self._y = self._h = 0.0; self._down = True; self._pc = self._fc = 'black'; self._w = 1
    def clear(self): pass
    def speed(self, s=None): return 0
    def shape(self, name=None): return 'classic'
    def shapesize(self, *a, **k): pass
    turtlesize = shapesize
    def stamp(self): return 0
    def tracer(self, *a, **k): pass
    def getscreen(self): return _screen
    def onclick(self, *a, **k): pass
    def ondrag(self, *a, **k): pass

Pen = RawTurtle = Turtle

class _Screen:
    def bgcolor(self, *a):
        if a: _ops.append(['bg', _args_col(a)])
    def colormode(self, m=None):
        if m is None: return _mode[0]
        _mode[0] = 255 if m == 255 else 1.0
    def title(self, *a): pass
    def setup(self, *a, **k): pass
    def screensize(self, *a, **k): pass
    def tracer(self, *a, **k): pass
    def update(self): pass
    def delay(self, *a): pass
    def listen(self, *a): pass
    def onkey(self, *a, **k): pass
    onkeypress = onkeyrelease = onclick = onscreenclick = ontimer = onkey
    def mainloop(self): pass
    done = exitonclick = bye = mainloop
    def clear(self): del _ops[:]
    reset = clear
    def turtles(self): return list(_turtles)
    def window_width(self): return 800
    def window_height(self): return 600

_screen = _Screen()
def Screen(): return _screen

def _pen():
    global _default
    if _default is None: _default = Turtle()
    return _default

def _mk(n):
    def f(*a, **k): return getattr(_pen(), n)(*a, **k)
    f.__name__ = n
    return f

for _n in ['forward', 'fd', 'back', 'bk', 'backward', 'left', 'lt', 'right', 'rt', 'goto', 'setpos', 'setposition', 'setx', 'sety',
           'setheading', 'seth', 'home', 'circle', 'dot', 'penup', 'pu', 'up', 'pendown', 'pd', 'down', 'isdown', 'pensize', 'width',
           'color', 'pencolor', 'fillcolor', 'begin_fill', 'end_fill', 'filling', 'write', 'position', 'pos', 'xcor', 'ycor', 'heading',
           'distance', 'towards', 'hideturtle', 'ht', 'showturtle', 'st', 'isvisible', 'reset', 'speed', 'shape', 'shapesize',
           'turtlesize', 'stamp']:
    globals()[_n] = _mk(_n)

for _n in ['bgcolor', 'colormode', 'title', 'setup', 'screensize', 'tracer', 'update', 'delay', 'listen', 'onkey', 'onkeypress',
           'onkeyrelease', 'onscreenclick', 'ontimer', 'mainloop', 'done', 'exitonclick', 'bye']:
    globals()[_n] = getattr(_screen, _n)

def clear(): _screen.clear()

def _dump():
    return json.dumps({'ops': _ops, 'ts': [[t._x, t._y, t._h, t._pc, t._fc, t._vis] for t in _turtles]})
`;
let runW = null, runBox = null, runT = 0;
const RUN_LIMIT = 10000, RUN_MAX_OUT = 20000;
function runSay(w, s, cls) {
  const out = w.querySelector('.nb-out pre');
  if (out.textContent.length > RUN_MAX_OUT) return;
  const sp = document.createElement('span');
  if (cls) sp.className = cls;
  sp.textContent = s;
  out.append(sp);
  if (out.textContent.length > RUN_MAX_OUT) runStop(w, '✂️ Забагато виводу — програму зупинено');
  out.scrollTop = out.scrollHeight;
}
function runReset(w, label = '▶ Запустити') { const b = w.querySelector('.nb-run'); b.textContent = label; delete b.dataset.busy; clearTimeout(runT); if (runBox === w) runBox = null; }
function runStop(w, msg) { runW?.terminate(); runW = null; runSay(w, '\n' + msg + '\n', 'nb-o-err'); runReset(w); }
// cont — перезапуск після відповіді на input(): ті самі відповіді й seed, тож вивід повторюється і програма йде далі
function runCode(w, cont) {
  const lang = w.dataset.lang, btn = w.querySelector('.nb-run');
  if (!RUNNABLE[lang]) return;
  if (btn.dataset.busy) return runStop(w, '⏹ Зупинено');
  w.querySelector('.nb-ask')?.remove();
  if (!cont) { w._ans = []; w._seed = Math.random() * 4294967296 >>> 0; }
  w._err = null;
  if (runBox) runStop(runBox, '⏹ Зупинено — запущено інший код');
  const box = w.querySelector('.nb-out');
  box.hidden = false; box.querySelector('pre').textContent = ''; box.querySelector('b').textContent = '';
  box.querySelector('.tur')?.remove(); cancelAnimationFrame(w._turRaf); w._turDrawn = false;
  runBox = w; btn.dataset.busy = 1; btn.textContent = '⏹ Стоп';
  const limit = slow => { clearTimeout(runT); runT = setTimeout(() => runStop(w, slow ? '⏱ Компілятор не відповідає понад 25 с — спробуй ще раз' : '⏱ Програма працює понад 10 с — можливо, нескінченний цикл? Зупинено'), slow ? 25000 : RUN_LIMIT); };
  const t0 = performance.now();
  const handle = m => {
    if (runBox !== w) return;
    if (m.t !== 'ready') w.querySelector('.nb-o-comp')?.remove();
    if (m.t === 'load') runSay(w, m.what === 'Lua' ? '⏳ Завантажую Lua (лише перший раз)…\n' : '⏳ Завантажую Python (лише перший раз, ~10 МБ)…\n', 'nb-o-info');
    else if (m.t === 'ready') { w.querySelector('.nb-o-info')?.remove(); limit(m.slow); if (m.slow) runSay(w, '⏳ Компілюю…\n', 'nb-o-info nb-o-comp'); }
    else if (m.t === 'out') runSay(w, m.s);
    else if (m.t === 'tur') turDraw(w, m.d);
    else if (m.t === 'err') runSay(w, m.s, 'nb-o-err');
    else if (m.t === 'exc') {
      const x = nbExplain(m, w.querySelector('.nb-code-b textarea').value);
      runSay(w, `${box.querySelector('pre').textContent.trim() ? '\n' : ''}❌ ${x.type}${x.line ? ` у рядку ${x.line}` : ''}${x.text ? ': ' + x.text : ''}\n`, 'nb-o-err');
      if (x.src) runSay(w, `   ${x.line} │ ${x.src}\n`, 'nb-o-src');
      runSay(w, `💡 ${x.hint}\n`, 'nb-o-hint');
      if (x.trace) runSay(w, '\nПовний шлях помилки:\n' + x.trace + '\n', 'nb-o-info');
      w.querySelectorAll('.nb-code-b .ln')[x.line - 1]?.classList.add('err');
      w._err = { line: x.line, t: `❌ ${x.type}${x.line ? ` у рядку ${x.line}` : ''}${x.text ? ': ' + x.text : ''}` }; // для «Показати викладачу»
    }
    else if (m.t === 'ask') {
      runReset(w);
      box.querySelector('b').textContent = '⌨️ чекає відповіді';
      box.classList.remove('bad');
      const a = document.createElement('form');
      a.className = 'nb-ask';
      a.innerHTML = '<input aria-label="Відповідь програмі" placeholder="Введи відповідь і натисни Enter" autocomplete="off" spellcheck="false"><button class="nb-ask-b" title="Надіслати">↵</button>';
      a.onsubmit = e => { e.preventDefault(); w._ans.push(a.firstChild.value); runCode(w, true); };
      box.append(a);
      a.firstChild.focus({ preventScroll: true });
      a.scrollIntoView({ block: 'nearest' });
    }
    else if (m.t === 'done') {
      if (!box.querySelector('pre').textContent.trim() && !w._turDrawn) runSay(w, `(програма нічого не вивела — додай ${{ js: 'console.log()', cpp: 'cout <<', c: 'printf()' }[lang] || 'print()'})`, 'nb-o-info');
      box.querySelector('b').textContent = m.bad ? '✕ з помилкою' : `✓ готово · ${((performance.now() - t0) / 1000).toFixed(1)} с`;
      box.classList.toggle('bad', !!m.bad);
      runReset(w);
    }
  };
  const job = { lang, code: w.querySelector('.nb-code-b textarea').value, input: w.querySelector('.nb-in').value, answers: w._ans || [], seed: w._seed >>> 0 };
  if (lang === 'py' && /\bturtle\b/.test(job.code)) job.tur = TURTLE_PY;
  if (lang === 'cpp' || lang === 'c') return cppRun(job, handle, lang);
  if (!runW) runW = new Worker(URL.createObjectURL(new Blob([RUN_WORKER], { type: 'text/javascript' })));
  runW.onmessage = ({ data }) => handle(data);
  runW.postMessage(job);
}
// Блок коду в зошиті: острівець contenteditable=false з textarea поверх підсвіченого pre (pre задає висоту)
const nbDefLang = () => { const c = me?.course || ''; return /c\+\+/i.test(c) ? 'cpp' : /c#|unity/i.test(c) ? 'cs' : /java(?!script)/i.test(c) ? 'java' : /javascript|\bjs\b/i.test(c) ? 'js' : /сайт|html|web|веб/i.test(c) ? 'html' : 'py'; };
function nbCodeEl(lang, code) {
  const w = document.createElement('div');
  w.className = 'nb-code ed-th'; w.contentEditable = 'false'; w.dataset.lang = lang; w.dataset.ed = edPref().t;
  w.innerHTML = `<div class="nb-code-h"><i></i><i></i><i></i><select aria-label="Мова коду">${Object.entries(NB_LANGS).map(([k, v]) => `<option value="${k}"${k === lang ? ' selected' : ''}>${v}</option>`).join('')}</select><span class="nb-sp"></span><button type="button" class="nb-th" title="Світла / темна тема редактора">${edPref().t === 'light' ? '🌙' : '☀️'}</button><button type="button" class="nb-step" title="Виконати крок за кроком і подивитися змінні">🔍 <span>Кроки</span></button><button type="button" class="nb-run" title="Запустити код (Ctrl+Enter)">▶ Запустити</button><button type="button" class="nb-code-x" title="Видалити блок коду">✕</button></div>
    <div class="nb-code-b"><pre aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Код" placeholder="Пиши код тут…"></textarea></div>
    <div class="nb-io" hidden><span>⌨️ Ввід</span><textarea class="nb-in" rows="2" spellcheck="false" placeholder="Необов'язково: відповіді наперед, кожна з нового рядка. Порожньо — програма спитає сама"></textarea></div>
    <div class="nb-out" hidden><div class="nb-out-h"><span>Результат</span><b></b></div><pre></pre></div>`;
  w.querySelector('textarea').value = code;
  nbCodeSync(w);
  return w;
}
// Кожен рядок — окремий блок з номером (CSS counter); спан підсвітки, що переходить на інший рядок, закриваємо й відкриваємо знову
const nbLines = h => { let open = ''; return h.split('\n').map(l => { const t = open + l, tags = t.match(/<span class="[^"]*">|<\/span>/g), last = tags ? tags[tags.length - 1] : '';
  open = last && last !== '</span>' ? last : ''; return `<span class="ln">${t}${open ? '</span>' : ''}</span>`; }).join(''); };
console.assert(nbLines('a<span class="t-s">"x\ny"</span>\nb') === '<span class="ln">a<span class="t-s">"x</span></span><span class="ln"><span class="t-s">y"</span></span><span class="ln">b</span>', 'nbLines()');
// Блок коду лише для читання (чат, перегляд викладачем): ті самі рядки й підсвітка, рядок з помилкою — червоним
function codeMsgHtml(c) {
  let i = 0;
  const lines = nbLines(nbHi(c.code, c.lang)).replace(/<span class="ln">/g, x => ++i === c.line ? '<span class="ln err">' : x);
  return `<div class="nb-code mc" data-lang="${esc(c.lang)}"><div class="nb-code-h"><i></i><i></i><i></i><span class="mc-l">💻 ${esc(NB_LANGS[c.lang] || c.lang)}${c.line ? ` · ❌ рядок ${c.line}` : ''}</span><button type="button" class="mc-copy">Копіювати</button></div><div class="nb-code-b"><pre>${lines}</pre></div></div>${c.rest ? `<p class="mc-err">${linkify(c.rest)}</p>` : ''}`;
}
document.addEventListener('click', e => { const b = e.target.closest('.mc-copy'); if (b) copyText([...b.closest('.mc').querySelectorAll('.ln')].map(x => x.textContent).join('\n'), 'Код скопійовано 📋'); });
const nbCodeSync = w => {
  const code = w.querySelector('.nb-code-b textarea').value;
  w.querySelector('.nb-code-b pre').innerHTML = nbLines(nbHi(code, w.dataset.lang));
  w.querySelector('.nb-run').hidden = !RUNNABLE[w.dataset.lang];
  const sb = w.querySelector('.nb-step'); if (sb) sb.hidden = !['py', 'c', 'cpp'].includes(w.dataset.lang) || typeof stepOpen !== 'function' || (w.dataset.lang !== 'py' && typeof ctInstrument !== 'function');
  w.querySelector('.nb-io').hidden = !RUNNABLE[w.dataset.lang] || !/\b(input|prompt)\s*\(/.test(code);
};
const nbMount = () => $('#nbText').querySelectorAll('pre[data-lang]').forEach(p => p.replaceWith(nbCodeEl(p.dataset.lang, p.textContent)));
function nbSerialize() {
  const src = $('#nbText'), c = src.cloneNode(true), live = src.querySelectorAll('.nb-code');
  c.querySelectorAll('.nb-code').forEach((w, i) => { const p = document.createElement('pre'); p.dataset.lang = live[i].dataset.lang; p.textContent = live[i].querySelector('.nb-code-b textarea').value; w.replaceWith(p); });
  return c.innerHTML;
}
function nbInsertCode() {
  const box = $('#nbText'), sel = getSelection(), w = nbCodeEl(nbDefLang(), ''), next = document.createElement('div');
  next.innerHTML = '<br>';
  const r = sel.rangeCount && box.contains(sel.getRangeAt(0).startContainer) ? sel.getRangeAt(0) : null;
  let blk = r?.startContainer;
  while (blk && blk !== box && blk.parentNode !== box) blk = blk.parentNode;
  if (!blk || blk === box) box.append(w, next);
  else if (!blk.textContent.trim() && blk.nodeType === 1 && !blk.querySelector('.nb-code')) blk.replaceWith(w, next); // порожній рядок — заміняємо блоком
  else blk.after(w, next);
  w.querySelector('textarea').focus();
  nbSave();
}
console.assert(nbClean('<b onclick="x()">a</b><script>1</script><a href="javascript:1">b</a><span style="color:#E5364F;position:fixed">c</span><img src=x onerror=1>') === '<b>a</b>b<span style="color: rgb(229, 54, 79);">c</span>', 'nbClean()');
// ---------- Наліпки: emoji у білій «вирізаній» обводці або слово на кольоровій плашці — для зошита й чату ----------
const STK = {
  rocket: ['🚀'], star: ['⭐'], cat: ['😺'], bug: ['🐞'], wow: ['ВАУ!', '#FF4F8B', '#FF8A5B'], idea: ['💡'], klass: ['Клас!', '#4F6BFF', '#7B4DFF'],
  pizza: ['🍕'], robot: ['🤖'], fire: ['🔥'], cup: ['🏆'], super: ['Супер!', '#FFB020', '#FF7A3D'], game: ['🎮'], hundred: ['💯'],
  genius: ['Геній', '#0FB48F', '#2EC4B6'], rainbow: ['🌈'], crown: ['👑'], unicorn: ['🦄'],
  wait: ['Чекаю', '#8E7CFF', '#5B6CFF'], thanks: ['Дякую!', '#FF6FA3', '#FF4F8B'], done: ['Готово ✅', '#0FB48F', '#22B8A0'], hi: ['Привіт!', '#3A86FF', '#4F6BFF'],
  omw: ['Вже йду', '#FF9F43', '#FF7A3D'], hmm: ['Не зрозумів 🤔', '#A66BFF', '#7B4DFF'], bravo: ['Молодець!', '#F5A524', '#F07B1D'], yay: ['Ура!', '#FF4F8B', '#A66BFF'],
  like: ['👍'], heart: ['❤️'], lol: ['😂'], party: ['🎉'],
};
const stkHtml = k => { const s = STK[k]; if (!s) return ''; return s[1] ? `<span class="stk stk-w" style="--a:${s[1]};--b:${s[2]}">${esc(s[0])}</span>` : `<span class="stk stk-e">${s[0]}</span>`; };
const CHAT_STK = ['klass', 'wait', 'thanks', 'done', 'hi', 'omw', 'hmm', 'bravo', 'yay', 'super', 'wow', 'like', 'heart', 'fire', 'lol', 'party', 'rocket', 'star'];
// Наліпки зошита відкриваються за рівень, серію уроків, здані ДЗ — бонусам є куди «витратитись»
const NB_STK = [['rocket', () => true, 'одразу'], ['star', () => true, 'одразу'], ['cat', () => true, 'одразу'],
  ['bug', c => c.lvl >= 2, 'рівень 2'], ['wow', c => c.hw >= 3, '3 здані ДЗ'], ['idea', c => c.lvl >= 3, 'рівень 3'], ['klass', c => c.best >= 3, '3 уроки поспіль'],
  ['pizza', c => c.hw >= 5, '5 зданих ДЗ'], ['robot', c => c.lvl >= 4, 'рівень 4'], ['fire', c => c.best >= 5, '5 уроків поспіль'], ['cup', c => c.lvl >= 5, 'рівень 5'],
  ['super', c => c.hw >= 10, '10 зданих ДЗ'], ['game', c => c.lvl >= 6, 'рівень 6'], ['hundred', c => c.present >= 20, '20 уроків'], ['genius', c => c.lvl >= 7, 'рівень 7'],
  ['rainbow', c => c.best >= 8, '8 уроків поспіль'], ['crown', c => c.lvl >= 10, 'рівень 10'], ['unicorn', c => c.lvl >= 12, 'рівень 12']];
const stkCtx = () => ({ lvl: myGrowth().lvl, best: Math.max(me?.best || 0, me?.streak || 0), hw: Object.keys(meSubs).length, present: me?.present || 0 });
const stkOpen = k => { const x = NB_STK.find(s => s[0] === k); return !!x && x[1](stkCtx()); };
let nbStk = [], nbStkSel = -1;
const nbStkClean = a => (Array.isArray(a) ? a : []).filter(x => STK[x?.k] && isFinite(x.x) && isFinite(x.y)).slice(0, 30)
  .map(x => ({ k: x.k, x: Math.max(0, Math.min(1, +x.x)), y: Math.max(0, Math.min(5000, Math.round(+x.y))), r: Math.max(-30, Math.min(30, Math.round(+x.r || 0))) }));
function renderNbStk() {
  $('#nbStks').innerHTML = nbStk.map((s, i) => `<div class="nb-stk${i === nbStkSel ? ' sel' : ''}" data-i="${i}" style="left:${(s.x * 100).toFixed(2)}%;top:${s.y}px;--r:${s.r}deg">${stkHtml(s.k)}${i === nbStkSel ? '<button type="button" class="nb-stk-x" aria-label="Прибрати наліпку">✕</button>' : ''}</div>`).join('');
}
function renderNbTray() {
  const c = stkCtx(), open = NB_STK.filter(s => s[1](c)).length;
  $('#nbTray').innerHTML = `<div class="nb-tray-h"><b>🎨 Мої наліпки</b><span>відкрито ${open} з ${NB_STK.length}</span><button type="button" class="nb-tray-x" data-traytoggle aria-label="Закрити">✕</button></div>
    <p class="muted small">Натисни на наліпку — вона приклеїться на сторінку. Потім її можна перетягнути або прибрати ✕. Нові відкриваються за рівень, серію уроків і здані ДЗ.</p>
    <div class="nb-tray-g">${NB_STK.map(([k, ok, need]) => ok(c) ? `<button type="button" class="nb-tray-i" data-stkadd="${k}">${stkHtml(k)}</button>`
      : `<button type="button" class="nb-tray-i lock" disabled title="Відкриється: ${need}">${stkHtml(k)}<small>🔒 ${need}</small></button>`).join('')}</div>`;
}
$('#nbBar').addEventListener('click', e => {
  if (!e.target.closest('[data-nbstk]')) return;
  const t = $('#nbTray'); t.hidden = !t.hidden;
  if (!t.hidden) renderNbTray();
});
$('#nbTray').addEventListener('click', e => {
  if (e.target.closest('[data-traytoggle]')) return ($('#nbTray').hidden = true);
  const b = e.target.closest('[data-stkadd]');
  if (!b || !nbCur || !stkOpen(b.dataset.stkadd)) return;
  if (nbStk.length >= 30) return toast('На сторінці вже 30 наліпок — прибери якусь');
  const page = $('#nbPage'), r = page.getBoundingClientRect();
  const y = Math.max(20, Math.min(page.scrollHeight - 80, innerHeight / 2 - r.top - 30));
  nbStk.push({ k: b.dataset.stkadd, x: .55 + Math.random() * .3, y: Math.round(y), r: Math.round(Math.random() * 24 - 12) });
  nbStkSel = nbStk.length - 1;
  renderNbStk(); nbSave();
  if (matchMedia('(max-width: 760px)').matches) $('#nbTray').hidden = true;
});
// перетягування: pointer events (миша й палець), зберігаємо після відпускання
$('#nbStks').addEventListener('pointerdown', e => {
  const el = e.target.closest('.nb-stk');
  if (!el) return;
  if (e.target.closest('.nb-stk-x')) { nbStk.splice(+el.dataset.i, 1); nbStkSel = -1; renderNbStk(); return nbSave(); }
  e.preventDefault();
  const i = +el.dataset.i, s = nbStk[i], W = $('#nbPage').clientWidth, sx = e.clientX, sy = e.clientY, x0 = s.x, y0 = s.y;
  let moved = false;
  el.setPointerCapture(e.pointerId);
  el.classList.add('drag');
  const mv = ev => {
    if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 4) moved = true;
    s.x = Math.max(0, Math.min(.95, x0 + (ev.clientX - sx) / W)); s.y = Math.max(0, Math.round(y0 + ev.clientY - sy));
    el.style.left = (s.x * 100).toFixed(2) + '%'; el.style.top = s.y + 'px';
  };
  const up = () => {
    el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    nbStkSel = moved ? i : (nbStkSel === i ? -1 : i);
    renderNbStk();
    if (moved) nbSave();
  };
  el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
});
document.addEventListener('pointerdown', e => { if (nbStkSel >= 0 && !e.target.closest('.nb-stk, #nbTray')) { nbStkSel = -1; renderNbStk(); } });
// ---------- 🖍 Спільна дошка: кожен штрих — документ у public/{код}/board; учень і викладач підписані й бачать одне й те саме ----------
const BW = 1600, BH = 1000, BOARD_MAX = 1500;
const BOARD_COLORS = ['#1E2A5A', '#E5364F', '#2F6BFF', '#0E9C6E', '#F59E0B', '#8A3FFC', '#FFFFFF'];
const bdStyle = (ctx, s, k) => { ctx.globalCompositeOperation = s.e ? 'destination-out' : 'source-over'; ctx.strokeStyle = s.c; ctx.lineWidth = s.w * k * (s.e ? 3 : 1); ctx.lineCap = ctx.lineJoin = 'round'; };
function bdLine(ctx, s, k) {
  const p = s.p; bdStyle(ctx, s, k); ctx.beginPath(); ctx.moveTo(p[0] * k, p[1] * k);
  if (p.length === 2) ctx.lineTo(p[0] * k + .1, p[1] * k);
  for (let i = 2; i < p.length - 2; i += 2) ctx.quadraticCurveTo(p[i] * k, p[i + 1] * k, (p[i] + p[i + 2]) / 2 * k, (p[i + 1] + p[i + 3]) / 2 * k);
  if (p.length > 2) ctx.lineTo(p.at(-2) * k, p.at(-1) * k);
  ctx.stroke();
}
function mountBoard(box, tok, by) {
  box.innerHTML = `<div class="bd-bar">
      ${BOARD_COLORS.map((c, i) => `<button type="button" class="bd-col${i ? '' : ' on'}" data-bdc="${c}" style="--c:${c}" aria-label="Колір ${c}"></button>`).join('')}
      <span class="bd-sep"></span>
      ${[3, 7, 14].map(w => `<button type="button" class="bd-w${w === 7 ? ' on' : ''}" data-bdw="${w}" aria-label="Товщина ${w}"><i style="--w:${w + 2}px"></i></button>`).join('')}
      <button type="button" class="bd-tool" data-bde title="Гумка" aria-label="Гумка">🧽</button>
      <span class="bd-sep"></span>
      <button type="button" class="bd-tool" data-bdundo title="Скасувати мій останній штрих" aria-label="Скасувати">↶</button>
      <button type="button" class="bd-tool" data-bdsave title="Зберегти картинкою" aria-label="Зберегти картинкою">💾</button>
      ${by === 'student' ? '<button type="button" class="bd-tool bd-cutbtn" data-bdcut title="Вирізати шматок у зошит">✂️ Вирізати</button>' : ''}
      <button type="button" class="bd-tool bd-clear" data-bdclear>🗑 Очистити</button>
      <span class="bd-live">🟢 наживо</span></div>
    <div class="bd-wrap"><canvas class="bd-cv" aria-label="Дошка для малювання"></canvas><div class="bd-sel" hidden></div><div class="bd-cutbar" hidden><button type="button" class="bd-cutgo">📓 Перенести в зошит</button><button type="button" class="bd-cutno" aria-label="Скасувати">✕</button></div><p class="bd-empty">Малюй мишкою, пальцем або стилусом — ${by === 'teacher' ? 'учень' : 'викладач'} бачить усе одразу ✏️</p></div>`;
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), st = { c: BOARD_COLORS[0], w: 7, e: false };
  let strokes = [], cur = null, k = 1;
  const style = s => bdStyle(ctx, s, k), line = s => bdLine(ctx, s, k);
  const draw = () => { ctx.clearRect(0, 0, cv.width, cv.height); strokes.forEach(line); if (cur) line(cur); ctx.globalCompositeOperation = 'source-over'; box.querySelector('.bd-empty').hidden = strokes.length > 0 || !!cur; };
  const fit = () => { const w = cv.clientWidth, d = devicePixelRatio || 1; if (!w) return; cv.width = Math.round(w * d); cv.height = Math.round(w * BH / BW * d); k = cv.width / BW; draw(); };
  const ro = new ResizeObserver(fit); ro.observe(cv);
  const pt = e => { const r = cv.getBoundingClientRect(); return [Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * BW), Math.round(Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * BH)]; };
  const finish = () => {
    if (!cur) return;
    const s = cur; cur = null;
    if (strokes.length >= BOARD_MAX) { draw(); return toast('Дошка заповнена — очисть її, щоб малювати далі'); }
    strokes.push(s); draw();
    F.addDoc(F.collection(db, 'public', tok, 'board'), { by: s.by, c: s.c, w: s.w, e: s.e, p: s.p, created: F.serverTimestamp() }).catch(err => toast('Не збереглося: ' + errText(err)));
  };
  // ✂️ режим вирізання: тягнемо прямокутник, потім «Перенести в зошит»
  const sel = box.querySelector('.bd-sel'), cutbar = box.querySelector('.bd-cutbar');
  let cutR = null, cutStart = null;
  const cutOff = () => { st.cut = false; sel.hidden = cutbar.hidden = true; cutR = null; box.querySelector('[data-bdcut]')?.classList.remove('on'); cv.classList.remove('cutting'); };
  const local = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(r.width, e.clientX - r.left)), Math.max(0, Math.min(r.height, e.clientY - r.top))]; };
  const showSel = () => { Object.assign(sel.style, { left: cutR.x + 'px', top: cutR.y + 'px', width: cutR.w + 'px', height: cutR.h + 'px' }); sel.hidden = false; };
  cutbar.onclick = e => {
    if (e.target.closest('.bd-cutno')) return cutOff();
    if (e.target.closest('.bd-cutgo') && cutR) { const src = cutImage(cv, cutR); cutOff(); openCutDlg(src); }
  };
  cv.onpointerdown = e => {
    if (e.button > 0 || !F) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    if (st.cut) { cutStart = local(e); cutR = { x: cutStart[0], y: cutStart[1], w: 0, h: 0 }; cutbar.hidden = true; showSel(); return; }
    cur = { by, c: st.c, w: st.w, e: st.e, p: pt(e) }; draw();
  };
  cv.onpointermove = e => {
    if (st.cut && cutStart) { const [x, y] = local(e); cutR = { x: Math.min(x, cutStart[0]), y: Math.min(y, cutStart[1]), w: Math.abs(x - cutStart[0]), h: Math.abs(y - cutStart[1]) }; return showSel(); }
    if (!cur) return;
    const [x, y] = pt(e), p = cur.p, lx = p.at(-2), ly = p.at(-1);
    if (Math.hypot(x - lx, y - ly) < 4) return;
    p.push(x, y);
    style(cur); ctx.beginPath(); ctx.moveTo(lx * k, ly * k); ctx.lineTo(x * k, y * k); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; // поки ведемо — лише новий відрізок
    if (p.length >= 3000) { finish(); cur = { by, c: st.c, w: st.w, e: st.e, p: [x, y] }; } // довгий штрих ділимо, щоб влізти в документ
  };
  cv.onpointerup = cv.onpointercancel = () => {
    if (st.cut) {
      cutStart = null;
      if (!cutR || cutR.w < 16 || cutR.h < 16) { sel.hidden = true; cutR = null; return; }
      cutbar.style.left = Math.min(cutR.x, cv.clientWidth - 230) + 'px';
      cutbar.style.top = Math.min(cutR.y + cutR.h + 8, cv.clientHeight - 44) + 'px';
      cutbar.hidden = false; return;
    }
    finish();
  };
  box.querySelector('.bd-bar').onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-bdcut]')) { if (st.cut) return cutOff(); st.cut = true; b.classList.add('on'); cv.classList.add('cutting'); return toast('✂️ Обведи рамкою шматок, який хочеш забрати в зошит'); }
    if (st.cut) cutOff();
    if (b.dataset.bdc) { st.c = b.dataset.bdc; st.e = false; box.querySelectorAll('[data-bdc],[data-bde]').forEach(x => x.classList.toggle('on', x === b)); }
    if (b.dataset.bdw) { st.w = +b.dataset.bdw; box.querySelectorAll('[data-bdw]').forEach(x => x.classList.toggle('on', x === b)); }
    if (b.matches('[data-bde]')) { st.e = !st.e; b.classList.toggle('on', st.e); box.querySelectorAll('[data-bdc]').forEach(x => x.classList.toggle('on', !st.e && x.dataset.bdc === st.c)); }
    if (b.matches('[data-bdundo]')) { const s = [...strokes].reverse().find(x => x.by === by && x.id); if (s) run(F.deleteDoc(F.doc(db, 'public', tok, 'board', s.id))); }
    if (b.matches('[data-bdsave]')) {
      const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height;
      const g = c2.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c2.width, c2.height); g.drawImage(cv, 0, 0);
      const a = document.createElement('a'); a.href = c2.toDataURL('image/png'); a.download = `doshka-${iso(new Date())}.png`; a.click();
    }
    if (b.matches('[data-bdclear]')) {
      if (!await ask('Очистити дошку?', 'Зникне все намальоване — і в тебе, і в співрозмовника. Скасувати не вийде.', 'Очистити')) return;
      const ids = strokes.filter(x => x.id).map(x => x.id);
      for (let i = 0; i < ids.length; i += 400) { const bt = F.writeBatch(db); ids.slice(i, i + 400).forEach(id => bt.delete(F.doc(db, 'public', tok, 'board', id))); await bt.commit().catch(err => toast(errText(err))); }
    }
  };
  const unsub = F?.onSnapshot ? F.onSnapshot(F.collection(db, 'public', tok, 'board'), s => {
    strokes = []; s.forEach(d => strokes.push({ ...d.data({ serverTimestamps: 'estimate' }), id: d.id }));
    strokes = strokes.filter(x => Array.isArray(x.p) && x.p.length >= 2).sort((a, b) => ms(a.created) - ms(b.created));
    draw();
  }, err => toast(errText(err))) : () => {};
  fit();
  return () => { unsub(); ro.disconnect(); };
}
// учень: дошка в зошиті
let nbBoardOn = false, nbBoardOff = null;
$('#nbBoardBtn').onclick = () => {
  if (!token) return;
  nbSave(true); nbBoardOn = true;
  if (!nbBoardOff) nbBoardOff = mountBoard($('#nbBoard'), token, 'student');
  renderNotebook();
};
// викладач: дошка учня у вікні (з картки учня або з чату)
let boardOff = null;
function openBoard(n) {
  const tok = students[n]?.token;
  if (!tok) return toast('У учня ще немає кабінету');
  $('#boardTitle').textContent = `🖍 Дошка · ${n}`;
  boardOff?.(); $('#boardDlg').showModal();
  boardOff = mountBoard($('#boardBox'), tok, 'teacher');
}
$('#boardDlg').addEventListener('close', () => { boardOff?.(); boardOff = null; $('#boardBox').innerHTML = ''; });
document.addEventListener('click', e => { const b = e.target.closest('[data-board]'); if (b && isTeacher) openBoard(b.dataset.board); });
// 👀 Викладач бачить код учня з «Додатків» наживо: apps/{id} оновлюється, поки учень пише
let codeOff = null;
function openCode(n) {
  const tok = students[n]?.token;
  if (!tok) return toast('У учня ще немає кабінету');
  $('#codeTitle').textContent = `💻 Код · ${n}`;
  codeOff?.(); $('#codeDlg').showModal();
  const box = $('#codeBox');
  let apps = null, cur = '';
  const draw = () => {
    const list = APPS.filter(a => a.start && apps[a.id]?.code).sort((a, b) => ms(apps[b.id].updated) - ms(apps[a.id].updated));
    if (!list.length) { box.innerHTML = '<p class="empty">Учень ще нічого не писав у «Додатках»</p>'; return; }
    if (!list.some(a => a.id === cur)) cur = list[0].id;
    const a = list.find(x => x.id === cur), d = apps[cur], fresh = Date.now() - ms(d.updated) < 120000;
    box.innerHTML = `<div class="cv-tabs">${list.map(x => `<button type="button" data-cv="${x.id}" class="${x.id === cur ? 'on' : ''}"><i style="background:${x.bg}">${x.ic}</i>${esc(x.name)}</button>`).join('')}</div>
      <p class="cv-st${fresh ? ' live' : ''}">${fresh ? '● Пише зараз' : 'Востаннє змінено'} · ${atText(d.updated)}</p>
      ${codeMsgHtml({ lang: a.lang || a.id, line: 0, code: d.code, rest: '' })}`;
  };
  box.innerHTML = '<p class="muted">Завантажую…</p>';
  box.onclick = e => { const b = e.target.closest('[data-cv]'); if (b && apps) { cur = b.dataset.cv; draw(); } };
  codeOff = F?.onSnapshot ? F.onSnapshot(F.collection(db, 'public', tok, 'apps'), s => { apps = {}; s.forEach(d => { apps[d.id] = d.data({ serverTimestamps: 'estimate' }); }); draw(); }, err => toast(errText(err))) : () => {};
}
$('#codeDlg').addEventListener('close', () => { codeOff?.(); codeOff = null; $('#codeBox').innerHTML = ''; });
document.addEventListener('click', e => { const b = e.target.closest('[data-codeview]'); if (b && isTeacher) openCode(b.dataset.codeview); });
// ---------- ✂️ Вирізка з дошки → у зошит: учень виділяє прямокутник, обирає тему (чи нову) — картинка вклеюється в кінець теми ----------
function cutImage(cv, r) { // r — у CSS-пікселях полотна
  const k = cv.width / cv.clientWidth, w = Math.round(r.w * k), h = Math.round(r.h * k), s = Math.min(1, 900 / w);
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(cv, Math.round(r.x * k), Math.round(r.y * k), w, h, 0, 0, c.width, c.height);
  const png = c.toDataURL('image/png');
  return png.length < 160000 ? png : c.toDataURL('image/jpeg', .85);
}
let cutSrc = '', cutWhat = { title: 'Вирізка з дошки', alt: 'Вирізка з дошки', done: '✂️ Вирізку вклеєно в зошит' };
const CUT_PHOTO = { title: 'Фото з чату', alt: 'Фото з чату', done: '📓 Фото вклеєно в зошит' };
function openCutDlg(src, what) {
  cutSrc = src; cutWhat = what || { title: 'Вирізка з дошки', alt: 'Вирізка з дошки', done: '✂️ Вирізку вклеєно в зошит' };
  const list = Object.entries(meNotebook).sort((a, b) => ms(b[1].created) - ms(a[1].created));
  $('#cutPrev').src = src;
  $('#cutDest').innerHTML = `<label class="cut-opt new"><input type="radio" name="dest" value="__new"${list.length ? '' : ' checked'}><span>＋ Нова тема «${cutWhat.title}»</span></label>`
    + list.map(([id, x], i) => `<label class="cut-opt"><input type="radio" name="dest" value="${id}"${(id === nbCur || (!nbCur && !i)) ? ' checked' : ''}><span>📓 ${esc(x.title || 'Без назви')}</span></label>`).join('');
  $('#cutDlg').showModal();
}
$('#cutForm').onsubmit = async e => {
  e.preventDefault();
  const dest = new FormData(e.target).get('dest');
  if (!dest || !cutSrc || !token || !F) return;
  const piece = `<div><img class="nb-cut" src="${cutSrc}" alt="${cutWhat.alt}"></div><div><br></div>`;
  try {
    let id = dest;
    if (dest === '__new') {
      const ref = F.doc(F.collection(db, 'public', token, 'notebook'));
      await F.setDoc(ref, { title: cutWhat.title, html: nbClean(piece), created: F.serverTimestamp(), updated: F.serverTimestamp() });
      id = ref.id; meNotebook[id] = { title: cutWhat.title, html: piece, created: { toMillis: () => Date.now() } };
    } else if (dest === nbCur) {
      $('#nbText').insertAdjacentHTML('beforeend', piece);
      if (nbSerialize().length > 590000) { $('#nbText').lastElementChild.remove(); $('#nbText').lastElementChild.remove(); return toast('У цій темі вже забагато картинок — обери іншу або нову тему'); }
      nbSave(true);
    } else {
      nbSave(true); // поточну тему зберігаємо перед перемиканням
      const html = nbClean((meNotebook[dest]?.html || '') + piece);
      if (html.length > 590000) return toast('У цій темі вже забагато картинок — обери іншу або нову тему');
      await F.updateDoc(F.doc(db, 'public', token, 'notebook', dest), { html, updated: F.serverTimestamp() });
      meNotebook[dest] = { ...meNotebook[dest], html };
    }
    $('#cutDlg').close(); if ($('#zmDlg').open) $('#zmDlg').close();
    nbBoardOn = false;
    if (id !== nbCur) { nbCur = id; nbLoad(); } // у поточній темі редактор уже містить вирізку — не перезавантажуємо його
    renderNotebook();
    setTimeout(() => [...document.querySelectorAll('#nbText .nb-cut')].at(-1)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200);
    toast(cutWhat.done);
  } catch (err) { toast('Не вдалося: ' + errText(err)); }
};
// ---------- 🔍 Перегляд фото з чату: колесо / щипок / подвійний дотик — масштаб, тягнути — рухати; учень може вклеїти фото в зошит ----------
const zm = { s: 1, x: 0, y: 0, pts: new Map(), last: null, pinch: null, tap: 0 };
const ZM_MAX = 8;
function zmApply(anim) {
  const img = $('#zmImg'), vp = $('#zmVp'), mx = Math.max(0, (img.offsetWidth * zm.s - vp.clientWidth) / 2), my = Math.max(0, (img.offsetHeight * zm.s - vp.clientHeight) / 2);
  zm.x = Math.max(-mx, Math.min(mx, zm.x)); zm.y = Math.max(-my, Math.min(my, zm.y)); // фото не «тікає» за краї
  img.style.transition = anim ? 'transform .2s ease' : 'none';
  img.style.transform = `translate(${zm.x}px, ${zm.y}px) scale(${zm.s})`;
  $('#zmPct').textContent = Math.round(zm.s * 100) + '%';
  $('#zmOut').disabled = zm.s <= 1; $('#zmIn').disabled = zm.s >= ZM_MAX;
  vp.classList.toggle('zoomed', zm.s > 1);
}
// масштаб до s навколо точки (cx, cy) у координатах екрана
// html{zoom} на широких екранах: координати миші в екранних px, а translate — у px сторінки
const zmK = () => $('#zmVp').getBoundingClientRect().width / ($('#zmVp').clientWidth || 1) || 1;
function zmTo(s, cx, cy, anim) {
  const r = $('#zmVp').getBoundingClientRect(), k = zmK(), px = ((cx ?? r.left + r.width / 2) - (r.left + r.width / 2)) / k, py = ((cy ?? r.top + r.height / 2) - (r.top + r.height / 2)) / k;
  s = Math.max(1, Math.min(ZM_MAX, s));
  zm.x = px - (px - zm.x) * s / zm.s; zm.y = py - (py - zm.y) * s / zm.s; zm.s = s;
  zmApply(anim);
}
function openZoom(src, alt) {
  const d = $('#zmDlg'), img = $('#zmImg');
  Object.assign(zm, { s: 1, x: 0, y: 0, last: null, pinch: null }); zm.pts.clear();
  img.src = src; img.alt = alt || 'Фото';
  $('#zmNb').hidden = !(me && token && !isTeacher);
  if (!d.open) d.showModal();
  zmApply();
}
(() => {
  const vp = $('#zmVp');
  vp.addEventListener('wheel', e => { e.preventDefault(); zmTo(zm.s * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0025)), e.clientX, e.clientY); }, { passive: false });
  vp.addEventListener('pointerdown', e => {
    vp.setPointerCapture(e.pointerId); zm.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (zm.pts.size === 2) { const [a, b] = [...zm.pts.values()]; zm.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: zm.s }; }
    zm.last = { x: e.clientX, y: e.clientY, moved: false };
  });
  vp.addEventListener('pointermove', e => {
    if (!zm.pts.has(e.pointerId)) return;
    zm.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (zm.pts.size === 2 && zm.pinch) {
      const [a, b] = [...zm.pts.values()];
      zmTo(zm.pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / zm.pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      zm.last = null; return;
    }
    if (!zm.last) return;
    const dx = e.clientX - zm.last.x, dy = e.clientY - zm.last.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) zm.last.moved = true;
    if (zm.s > 1) { const k = zmK(); zm.x += dx / k; zm.y += dy / k; zmApply(); }
    zm.last.x = e.clientX; zm.last.y = e.clientY;
  });
  const up = e => {
    const wasTap = zm.last && !zm.last.moved && zm.pts.size === 1;
    zm.pts.delete(e.pointerId); if (zm.pts.size < 2) zm.pinch = null; if (!zm.pts.size) zm.last = null;
    if (!wasTap || e.type === 'pointercancel') return;
    const now = Date.now();
    if (now - zm.tap < 300) { zm.tap = 0; zmTo(zm.s > 1 ? 1 : 2.5, e.clientX, e.clientY, true); } // подвійний дотик/клік
    else zm.tap = now;
  };
  vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', up);
  $('#zmIn').onclick = () => zmTo(zm.s * 1.5, null, null, true);
  $('#zmOut').onclick = () => zmTo(zm.s / 1.5, null, null, true);
  $('#zmPct').onclick = () => zmTo(1, null, null, true);
  $('#zmNb').onclick = () => openCutDlg(zmForNb($('#zmImg')), CUT_PHOTO);
  $('#zmDlg').addEventListener('keydown', e => {
    if (e.key === '+' || e.key === '=') zmTo(zm.s * 1.5, null, null, true);
    else if (e.key === '-') zmTo(zm.s / 1.5, null, null, true);
    else if (e.key === '0') zmTo(1, null, null, true);
  });
  addEventListener('resize', () => $('#zmDlg')?.open && zmApply());
})();
// у зошит — зменшена копія (до 900 px), щоб тема не переповнювалась
function zmForNb(img) {
  const k = Math.min(1, 900 / Math.max(1, img.naturalWidth)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .85);
}
document.addEventListener('click', e => { const z = e.target.closest('[data-zoom]'); if (z) { const i = z.querySelector('img'); if (i) openZoom(i.src, i.alt); } });

// ---------- 🖨 Друк теми зошита: чиста сторінка без меню — заголовок, записи, код з підсвіткою, вирізки ----------
function nbPrint() {
  if (!nbCur) return;
  nbSave(true);
  const title = $('#nbTitle').value.trim() || 'Без назви', tmp = document.createElement('div');
  tmp.innerHTML = nbClean(nbSerialize());
  tmp.querySelectorAll('pre[data-lang]').forEach(p => { const l = p.dataset.lang; p.className = 'code'; p.innerHTML = `<span class="lang">${NB_LANGS[l] || ''}</span>${nbHi(p.textContent, l)}`; });
  const doc = `<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>${esc(title)} — зошит</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Onest:wght@400;600&display=swap">
<style>@page{margin:16mm 14mm}*{box-sizing:border-box}body{margin:0;font:12.5pt/1.6 Onest,Arial,sans-serif;color:#1E2A5A}
header{display:flex;justify-content:space-between;padding-bottom:6px;margin-bottom:14px;border-bottom:2px solid #E5364F;font-size:9.5pt;color:#6B7390}
h1{margin:0 0 10px;font:700 26pt/1.15 Caveat,cursive;color:#C0392B}main{font:500 17pt/1.45 Caveat,cursive}main b,main strong{font-weight:700}
ul,ol{margin:4px 0;padding-left:28px}blockquote{margin:0 0 0 28px}img{max-width:100%;border:1px solid #DDE2EE;border-radius:8px;margin:6px 0}
pre.code{position:relative;margin:10px 0;padding:12px 14px;border:1px solid #DDE2EE;border-radius:8px;background:#F7F8FC;font:10.5pt/1.55 Consolas,'Courier New',monospace;white-space:pre-wrap;color:#1E2A5A;break-inside:avoid}
.lang{position:absolute;top:4px;right:8px;font:600 8pt Onest,Arial,sans-serif;color:#9AA3BE}
.t-k{color:#7A3BD1}.t-s{color:#2E7D32}.t-n{color:#C2410C}.t-c{color:#8A93A8;font-style:italic}.t-f{color:#1D4ED8}.t-b{color:#A16207}.t-p{color:#BE185D}.t-a{color:#A16207}
footer{margin-top:18px;padding-top:6px;border-top:1px solid #E3E7F0;font-size:8.5pt;color:#9AA3BE}</style></head>
<body><header><b>Balan Study · Зошит</b><span>${esc(me?.name || '')} · ${new Date().toLocaleDateString('uk')}</span></header><h1>${esc(title)}</h1><main>${tmp.innerHTML}</main><footer>Роздруковано з кабінету учня Balan Study</footer></body></html>`;
  if (/iP(hone|ad|od)/.test(navigator.userAgent)) { // iPhone друкує iframe ненадійно — відкриваємо окрему сторінку
    const w = window.open('', '_blank');
    if (!w) return toast('Дозволь спливаючі вікна, щоб роздрукувати');
    w.document.write(doc); w.document.close(); setTimeout(() => w.print(), 700);
    return;
  }
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.append(fr);
  fr.contentDocument.open(); fr.contentDocument.write(doc); fr.contentDocument.close();
  setTimeout(() => { fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 1000); }, 700); // чекаємо шрифти й картинки
}
document.addEventListener('click', e => { if (e.target.closest('[data-nbprint]')) nbPrint(); });
let nbFont = false;
function renderNotebook() {
  if ($('#tab-me-notebook').hidden) return;
  if (!nbFont) { nbFont = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&display=swap'; document.head.append(l); } // рукописний шрифт — лише коли відкрили зошит
  const list = Object.entries(meNotebook).sort((a, b) => ms(b[1].created) - ms(a[1].created));
  if (nbCur && !meNotebook[nbCur] && meNotebookReady) nbCur = null;
  if (!nbCur && list.length) { nbCur = list[0][0]; nbLoad(); }
  const q = $('#nbSearch').value.trim().toLowerCase();
  $('#nbSearch').hidden = list.length < 2 && !q;
  // шукаємо і в назві, і в тексті теми; колір вкладки лишається за місцем у зошиті
  const hit = x => !q || (x.title || '').toLowerCase().includes(q) || (x.html || '').replace(/<[^>]*>/g, ' ').toLowerCase().includes(q);
  const html = list.map(([id, x], i) => !hit(x) ? '' : `<button type="button" class="nb-tab${id === nbCur ? ' on' : ''}" data-nb="${id}" style="--h:${(i * 47 + 200) % 360}" role="listitem">
    <b>${esc(x.title || 'Без назви')}</b><small>${x.created ? new Date(ms(x.created)).toLocaleDateString('uk', { day: 'numeric', month: 'short' }) : 'щойно'}</small></button>`).join('') || (q ? '<p class="muted small nb-none">Нічого не знайдено</p>' : '');
  const box = $('#nbList');
  if (box._html !== html) box.innerHTML = box._html = html;
  const has = !!nbCur;
  $('#nbPage').hidden = !has || nbBoardOn; $('#nbBar').hidden = !has || nbBoardOn; $('#nbEmpty').hidden = has || !meNotebookReady || nbBoardOn;
  $('#nbBoard').hidden = !nbBoardOn; $('#nbBoardBtn').classList.toggle('on', nbBoardOn);
  if (nbBoardOn) { $('#nbTray').hidden = true; box.querySelectorAll('.nb-tab.on').forEach(x => x.classList.remove('on')); }
}
// тему вантажимо в редактор лише при перемиканні — щоб наші ж збереження не збивали курсор
$('#nbSearch').oninput = () => renderNotebook();
function nbLoad() {
  const x = meNotebook[nbCur] || {};
  $('#nbTitle').value = x.title || '';
  $('#nbText').innerHTML = nbClean(x.html || '');
  nbMount();
  nbStk = nbStkClean(x.stickers); nbStkSel = -1; renderNbStk();
  $('#nbStatus').textContent = '';
}
function nbSave(now) {
  clearTimeout(nbSaveT);
  const go = () => {
    if (!nbCur || !token || !F) return;
    const title = $('#nbTitle').value.trim().slice(0, 100) || 'Без назви', html = nbClean(nbSerialize());
    $('#nbStatus').textContent = 'Зберігаю…';
    F.updateDoc(F.doc(db, 'public', token, 'notebook', nbCur), { title, html, stickers: nbStk, updated: F.serverTimestamp() })
      .then(() => { $('#nbStatus').textContent = 'Збережено ✓'; }).catch(e => { $('#nbStatus').textContent = ''; toast('Не збереглося: ' + e.message); });
  };
  now ? go() : (nbSaveT = setTimeout(go, 900), $('#nbStatus').textContent = '✏️');
}
$('#nbNew').onclick = async () => {
  if (!token || !F) return;
  nbSave(true); nbBoardOn = false;
  const ref = F.doc(F.collection(db, 'public', token, 'notebook'));
  try { await F.setDoc(ref, { title: 'Нова тема', html: '', created: F.serverTimestamp(), updated: F.serverTimestamp() }); }
  catch (e) { return toast('Не вдалося створити тему: ' + e.message); }
  nbCur = ref.id; meNotebook[nbCur] = meNotebook[nbCur] || { title: 'Нова тема', html: '' };
  nbLoad(); renderNotebook();
  $('#nbTitle').focus(); $('#nbTitle').select();
};
$('#nbList').onclick = e => {
  const b = e.target.closest('[data-nb]');
  if (!b || (b.dataset.nb === nbCur && !nbBoardOn)) return;
  if (!nbBoardOn) nbSave(true);
  nbBoardOn = false; nbCur = b.dataset.nb; nbLoad(); renderNotebook();
};
$('#nbDel').onclick = async () => {
  if (!nbCur) return;
  if (!await ask(`Видалити тему «${$('#nbTitle').value.trim() || 'Без назви'}»?`, 'Усі записи, код і наліпки цієї теми зникнуть назавжди.') || !nbCur) return;
  clearTimeout(nbSaveT);
  const id = nbCur; nbCur = null;
  run(F.deleteDoc(F.doc(db, 'public', token, 'notebook', id)).then(() => toast('Тему видалено')));
  delete meNotebook[id]; renderNotebook(); if (nbCur) nbLoad();
};
$('#nbTitle').addEventListener('input', () => nbSave());
$('#nbText').addEventListener('input', () => nbSave());
// панель: кнопки не забирають фокус, щоб форматування застосувалось до виділеного
$('#nbBar').addEventListener('mousedown', e => { if (e.target.closest('[data-cmd],[data-color],[data-nbcode]')) e.preventDefault(); });
$('#nbBar').addEventListener('click', e => {
  if (e.target.closest('[data-nbcode]')) return nbInsertCode();
  const c = e.target.closest('[data-cmd]'), col = e.target.closest('[data-color]');
  if (!c && !col) return;
  if (document.activeElement?.closest?.('.nb-code')) return; // форматування — для записів, не для коду
  $('#nbText').focus();
  document.execCommand('styleWithCSS', false, !/dent$/.test(c?.dataset.cmd || '')); // відступ — тегом, не стилем (стилі чистить nbClean)
  if (c) document.execCommand(c.dataset.cmd);
  if (col) document.execCommand('foreColor', false, col.dataset.color);
  nbSave();
});
// без вставки й перетягування (і на телефоні — через beforeinput), без копіювання з зошита
const nbNoPaste = e => { e.preventDefault(); toast('✍️ Вставляти не можна — запиши своїми словами, так краще запам\'ятовується'); };
['nbText', 'nbTitle'].forEach(id => {
  const el = $('#' + id);
  el.addEventListener('paste', nbNoPaste);
  el.addEventListener('drop', nbNoPaste);
  el.addEventListener('beforeinput', e => { if (/^insertFrom(Paste|Drop|PasteAsQuotation|YankRing)$/.test(e.inputType)) nbNoPaste(e); });
  ['copy', 'cut'].forEach(ev => el.addEventListener(ev, e => e.preventDefault()));
});
$('#nbText').addEventListener('dragstart', e => e.preventDefault());
// Блок коду: підсвітка під час набору, Tab — 4 пробіли, Enter — зберігає відступ (+4 після «:» чи «{»), мова, видалення
const nbType = (ta, text) => { ta.focus(); if (!document.execCommand('insertText', false, text)) ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); };
// Пари: ( [ { " ' ` — друга з'являється сама, курсор між ними; виділений текст обгортається; «)» перед «)» просто перескакує; Backspace між порожньою парою видаляє обидві
const NB_PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
const NB_CLOSE = new Set([')', ']', '}', '"', "'", '`']);
function nbPairKey(e, ta) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
  const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, prev = v[a - 1] || '', next = v[b] || '';
  if (e.key === 'Backspace' && a === b && a > 0 && NB_PAIRS[prev] === next) { ta.setSelectionRange(a - 1, a + 1); nbType(ta, ''); return true; }
  if (a === b && NB_CLOSE.has(e.key) && next === e.key) { ta.setSelectionRange(a + 1, a + 1); return true; } // закриваюча вже стоїть — перескочити
  const close = NB_PAIRS[e.key];
  if (!close) return false;
  if (a !== b) { const sel = v.slice(a, b); nbType(ta, e.key + sel + close); ta.setSelectionRange(a + 1, a + 1 + sel.length); return true; }
  const quote = close === e.key;
  if (quote && (/\w/.test(prev) || prev === '\\')) return false; // don't, it's — апостроф усередині слова
  if (next && !/[\s)\]};,:]/.test(next)) return false; // перед словом пару не додаємо
  nbType(ta, e.key + close); ta.setSelectionRange(a + 1, a + 1); return true;
}
// Блок коду (зошит і «Додатки»): підсвітка, мова, запуск, видалення, Tab/Enter з відступами; save — як зберігати
function codeEvents(root, save) {
  root.addEventListener('input', e => { const w = e.target.closest?.('.nb-code'); if (w) nbCodeSync(w); });
  root.addEventListener('change', e => {
    const w = e.target.closest('.nb-code');
    if (!w || e.target.tagName !== 'SELECT') return;
    w.dataset.lang = e.target.value; nbCodeSync(w); save();
  });
  root.addEventListener('click', async e => {
    const run = e.target.closest('.nb-run');
    if (run) return runCode(run.closest('.nb-code'));
    const x = e.target.closest('.nb-code-x');
    if (!x) return;
    if (runBox === x.closest('.nb-code')) runStop(runBox, '');
    if (x.closest('.nb-code').querySelector('.nb-code-b textarea').value.trim() && !await ask('Видалити блок коду?', 'Код з цього блоку зникне.')) return;
    x.closest('.nb-code').remove(); save();
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.closest?.('.nb-code')) { e.preventDefault(); return runCode(e.target.closest('.nb-code')); }
    const ta = e.target.closest?.('.nb-code-b textarea');
    if (!ta) return;
    const v = ta.value, a = ta.selectionStart, ls = v.lastIndexOf('\n', a - 1) + 1, line = v.slice(ls, a);
    if (nbPairKey(e, ta)) e.preventDefault();
    else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); nbType(ta, '    '); }
    else if (e.key === 'Tab') { e.preventDefault(); const sp = v.slice(ls).match(/^ {1,4}/)?.[0].length || 0; if (sp) { ta.setSelectionRange(ls, ls + sp); nbType(ta, ''); } }
    else if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      const ind = line.match(/^\s*/)[0], open = /[:{([]\s*$/.test(line), nx = v[a] || '';
      if (open && /[)\]}]/.test(nx) && NB_PAIRS[line.trimEnd().slice(-1)] === nx) { nbType(ta, '\n' + ind + '    \n' + ind); ta.setSelectionRange(a + 1 + ind.length + 4, a + 1 + ind.length + 4); }
      else nbType(ta, '\n' + ind + (/[:{]\s*$/.test(line) ? '    ' : ''));
    }
    else return;
    nbCodeSync(ta.closest('.nb-code')); save();
  }, true);
}
codeEvents($('#nbText'), () => nbSave());
$('#nbText').addEventListener('keydown', e => { // записи: Tab / Shift+Tab — відступ (не в коді)
  if (e.key !== 'Tab' || e.target.closest?.('.nb-code')) return;
  e.preventDefault(); document.execCommand('styleWithCSS', false, false); document.execCommand(e.shiftKey ? 'outdent' : 'indent'); nbSave();
}, true);
$('#nbText').addEventListener('keydown', e => { // Ctrl+B / I / U — як у Word
  if (!(e.ctrlKey || e.metaKey) || e.target.closest?.('.nb-code')) return;
  const k = { b: 'bold', i: 'italic', u: 'underline' }[e.key.toLowerCase()] || { 'и': 'bold', 'ш': 'italic', 'г': 'underline' }[e.key.toLowerCase()];
  if (k) { e.preventDefault(); document.execCommand(k); nbSave(); }
});

// ---------- 🧩 Додатки: редактори коду (той самий блок, що в зошиті; код у public/{код}/apps/{мова}), палітра, посилання ----------
let meApps = {}, meAppsReady = false;
const APPS = [
  { id: 'py', ic: '🐍', name: 'Python', bg: 'radial-gradient(circle at 100% 100%, #FFD43B, transparent 50%), linear-gradient(135deg, #234E7A, #3776AB 60%, #4B8BBE)', sub: 'Пиши й запускай код прямо тут — зберігається автоматично. Ctrl+Enter — запустити. Можна малювати черепашкою: import turtle 🐢',
    start: 'name = input("Як тебе звати? ")\nprint("Привіт,", name, "👋")\n\nfor i in range(1, 6):\n    print(i, "×", i, "=", i * i)\n' },
  { id: 'lua', ic: '🟦', name: 'Lua (Roblox)', bg: 'linear-gradient(135deg, #00A2FF, #0B1C3D)', sub: 'Мова Roblox: змінні, цикли, функції, таблиці. Працює x += 1, wait(), warn(). Об’єкти Roblox (game, workspace) — лише в самій Studio.',
    start: '-- Збираємо монети 🪙\nlocal coins = 0\nfor i = 1, 5 do\n    coins += 10\n    print("Монет:", coins)\nend\n\nlocal function greet(player)\n    return "Вітаю, " .. player .. "!"\nend\nprint(greet("Builder"))\n' },
  { id: 'c', ic: '🅲', name: 'C', bg: 'linear-gradient(135deg, #283593, #5C6BC0 55%, #A8B9CC)', sub: 'Справжній компілятор GCC для мови C: printf, scanf, масиви, функції, вказівники. Компілюється за 1–3 с через інтернет.',
    start: '#include <stdio.h>\n\nint main(void) {\n    char name[50];\n    printf("Як тебе звати? ");\n    scanf("%49s", name);\n    printf("Привіт, %s!\\n", name);\n\n    for (int i = 1; i <= 5; i++)\n        printf("%d x %d = %d\\n", i, i, i * i);\n    return 0;\n}\n' },
  { id: 'cpp', ic: '➕', name: 'C++', bg: 'linear-gradient(135deg, #00599C, #659AD2)', sub: 'Справжній компілятор GCC: string, vector, функції, класи. Компілюється за 1–3 с через інтернет.',
    start: '#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string name;\n    cout << "Як тебе звати? ";\n    cin >> name;\n    cout << "Привіт, " << name << "!" << endl;\n    for (int i = 1; i <= 5; i++)\n        cout << i << " x " << i << " = " << i * i << endl;\n    return 0;\n}\n' },
  { id: 'web', lang: 'html', ic: '🌐', name: 'HTML і CSS', bg: 'linear-gradient(135deg, #E34F26, #F06529 45%, #264DE4)', sub: 'Пиши сторінку — поруч одразу видно результат. Працює й JavaScript у <script>.',
    start: '<!DOCTYPE html>\n<html>\n<head>\n  <style>\n    body { font-family: sans-serif; text-align: center; background: #FFF4E6; }\n    h1 { color: #E34F26; }\n    .btn { padding: 12px 24px; border: 0; border-radius: 12px; background: #264DE4; color: white; font-size: 18px; }\n  </style>\n</head>\n<body>\n  <h1>Моя перша сторінка 🚀</h1>\n  <p>Зміни текст чи колір — і одразу побачиш результат.</p>\n  <button class="btn" onclick="alert(\'Привіт!\')">Натисни мене</button>\n</body>\n</html>\n' },
  { id: 'pix', ic: '👾', name: 'Піксель-арт', bg: 'linear-gradient(135deg, #FF4D9A, #7C4DFF 50%, #00C2FF)', sub: 'Малюй по клітинках — від 16×16 до 1000×1000, зі зразками новорічних та інших малюнків. Ліва кнопка малює, права стирає. Здавай як ДЗ одним натисканням.' },
  { id: 'pal', ic: '🎨', name: 'Палітра', bg: 'linear-gradient(135deg, #FF6B6B, #FFD93D, #6BCB77, #4D96FF)', sub: 'Гармонійні кольори для сайту чи дизайну й перевірка, чи читається текст на фоні.' },
  { id: 'links', ic: '🔗', name: 'Посилання на ресурси', bg: 'linear-gradient(135deg, #9B5CFF, #E0408A)', sub: 'Програми й сервіси, з якими працюємо на уроках.' },
];
const APP_TAG = { py: 'Мова програмування', lua: 'Скрипти для Roblox', c: 'Мова C · GCC', cpp: 'Компілятор GCC', web: 'Сайт наживо', pix: 'Малюнок по клітинках', pal: 'Кольори й контраст', links: 'Scratch, Figma, ШІ та інші' };
let appOpen = '';
// 🧩 Головна «Додатків»: розділи «Програмування» (вікна редактора з кодом), «Творчість» (живі мініатюри), посилання — смугою
const AH_FILE = { py: 'main.py', lua: 'script.lua', c: 'main.c', cpp: 'main.cpp', web: 'index.html' };
const AH_PIX = ['.11..11.', '12111111', '12111111', '11111111', '.111111.', '..1111..', '...11...', '........']; // піксельне сердечко, 2 — відблиск
function appsHomeHtml() {
  const code = APPS.filter(a => a.start), art = APPS.filter(a => !a.start && a.id !== 'links'), links = APPS.find(a => a.id === 'links');
  const pix = AH_PIX.join('').split('').map((c, i) => `<i${c !== '.' ? ` class="on${c}"` : ''}></i>`).join('');
  const prev = { pix: `<div class="ah-pix">${pix}</div>`, pal: `<div class="ah-pal">${['#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF', '#9B5CFF'].map(c => `<i style="background:${c}"><small>${c}</small></i>`).join('')}</div>` };
  return `<div class="ah-hello"><h3>🧩 Додатки</h3><p class="muted small">Пиши код, малюй і підбирай кольори — усе зберігається само</p></div>
    <p class="ah-sec">💻 Програмування <small>справжні мови — запускай прямо тут</small></p>
    <div class="ah-codes">${code.map((a, i) => `<button class="ah-go ah-code" data-app="${a.id}" style="--bg:${a.bg}">
      <span class="ah-bar"><s></s><s></s><s></s><code>${AH_FILE[a.id] || a.id}</code><em>твій код</em></span>
      <pre data-pv="${a.id}" data-n="${i ? 4 : 7}"></pre>
      <span class="ah-foot"><i>${a.ic}</i><b>${a.name}</b><small>${APP_TAG[a.id]}</small><span class="ah-run">▶</span></span></button>`).join('')}</div>
    <p class="ah-sec">🎨 Творчість</p>
    <div class="ah-arts">${art.map(a => `<button class="ah-go ah-art" data-app="${a.id}" style="--bg:${a.bg}">${prev[a.id] || `<span class="ah-big">${a.ic}</span>`}
      <span class="ah-foot"><i>${a.ic}</i><b>${a.name}</b><small>${APP_TAG[a.id]}</small></span></button>`).join('')}</div>
    ${links ? `<button class="ah-go ah-links" data-app="links" style="--bg:${links.bg}"><i>${links.ic}</i><span><b>${links.name}</b><small>${APP_TAG.links}</small></span><em>→</em></button>` : ''}`;
}
function renderApps() {
  const box = $('#meApps');
  if (!me || !meAppsReady) return;
  if (!box.firstChild) {
    box.innerHTML = `<div class="apps-home">${appsHomeHtml()}</div>
      <div class="apps-run" hidden><button class="apps-back">← Усі додатки</button>
      <div class="apps-h"><span class="apps-ic"></span><div><h3></h3><p class="muted small"></p></div><span class="apps-st" id="appSt"></span></div>
      <div class="ed-bar" hidden><span>🎨 Тема</span>${ED_THEMES.map(([k, n]) => `<button class="ed-t ed-${k}" data-ed="${k}" title="${n}"><i></i>${n}</button>`).join('')}
        <span class="ed-fs"><span>Шрифт</span><button data-fs="-1" aria-label="Менший шрифт">A−</button><b id="edFs"></b><button data-fs="1" aria-label="Більший шрифт">A+</button></span></div>
      <div class="apps-body"></div></div>
      <div class="apps-splash" hidden aria-hidden="true"><i></i><b></b><span><s></s></span></div>`;
  }
  // у вікнах-редакторах на головній — перші рядки власного коду учня (або стартового)
  box.querySelectorAll('.ah-code pre').forEach(pre => { const a = APPS.find(x => x.id === pre.dataset.pv), code = meApps[a.id]?.code;
    const html = nbHi((code || a.start).split('\n').slice(0, pre.dataset.n).join('\n'), a.lang || a.id);
    if (pre.innerHTML !== html) pre.innerHTML = html;
    pre.closest('.ah-code').classList.toggle('mine', !!code); });
  // код, змінений з іншого пристрою (якщо тут не редагують)
  box.querySelectorAll('.app-code').forEach(w => { const d = meApps[w.dataset.app], ta = w.querySelector('.nb-code-b textarea');
    if (d && !w._dirty && ta !== document.activeElement && ta.value !== d.code) { ta.value = d.code; nbCodeSync(w); appDlSync(w); } });
}
// Запуск як у справжньому додатку: заставка з іконкою й смужкою завантаження, поки під нею готується редактор
function appLaunch(id) {
  const a = APPS.find(x => x.id === id), sp = $('#meApps .apps-splash');
  if (!a || !sp.hidden) return;
  sp.style.setProperty('--bg', a.bg); sp.querySelector('i').textContent = a.ic; sp.querySelector('b').textContent = a.name;
  sp.hidden = false;
  const fast = matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => {
    appShow(id); window.scrollTo(0, $('#meApps').getBoundingClientRect().top + scrollY - 90);
    sp.classList.add('out');
    setTimeout(() => { sp.hidden = true; sp.classList.remove('out'); }, 350);
  }, fast ? 150 : 1000);
}
// 🙋 Учень застряг: код (і остання помилка) летить викладачу в чат як блок коду з номерами рядків
function appHelp(w) {
  const code = w.querySelector('.nb-code-b textarea').value.trimEnd(), b = w.querySelector('.nb-help');
  if (!code.trim()) return toast('Спершу напиши трохи коду');
  if (!token || !F || b.disabled) return;
  const e = w._err, text = '```' + w.dataset.lang + (e?.line ? ':' + e.line : '') + '\n' + code.slice(0, 15000) + '\n```\n' + (e ? e.t : '🙋 Допоможіть, будь ласка, з цим кодом');
  b.disabled = true;
  postMsg(token, 'student', text.slice(0, 20000)).then(() => toast('Код надіслано викладачу в чат 📨'), err => toast('Не надіслано: ' + errText(err))).finally(() => { b.disabled = false; });
}
function appHome() {
  const box = $('#meApps'); appOpen = '';
  box.querySelector('.apps-run').hidden = true; box.querySelector('.apps-home').hidden = false;
}
function appShow(id) {
  const box = $('#meApps'), a = APPS.find(x => x.id === id), body = box.querySelector('.apps-body'), code = !!a.start;
  appOpen = id; box.querySelector('.apps-home').hidden = true; box.querySelector('.apps-run').hidden = false;
  const ic = box.querySelector('.apps-ic'); ic.textContent = a.ic; ic.style.background = a.bg;
  box.querySelector('.apps-h h3').textContent = a.name; box.querySelector('.apps-h p').textContent = a.sub; $('#appSt').textContent = '';
  box.querySelector('.ed-bar').hidden = !code;
  [...body.children].forEach(x => { x.hidden = x.dataset.app !== id; });
  let el = body.querySelector(`[data-app="${id}"]`);
  if (!el) {
    if (code) { el = nbCodeEl(a.lang || id, meApps[id]?.code ?? a.start); el.classList.add('app-code'); el.querySelector('.nb-code-h select').hidden = true;
      el.querySelector('.nb-run').insertAdjacentHTML('beforebegin', `<button type="button" class="nb-dl" title="Завантажити програму файлом ${AH_FILE[id] || ''}">⬇ <span>Файл</span></button><button type="button" class="nb-help" title="Надіслати код (і помилку, якщо є) викладачу в чат">🙋 <span>Показати викладачу</span></button>`);
      appDlSync(el);
      if (id === 'web') webMount(el); }
    else { el = document.createElement('div'); if (id === 'pix') pixMount(el); else { el.innerHTML = id === 'pal' ? palHtml() : linksHtml(); if (id === 'pal') palDraw(el); } }
    el.dataset.app = id; body.append(el);
    if (code && typeof lxBar === 'function') lxBar(el, id); // lab.js: задачі, історія, поділитися, картинка
    if (id === 'pix') pixDraw(el); // тепер полотно вже на екрані — товщина сітки рахується від справжнього розміру
  }
  edApply();
}
// ⬇ Завантажити програму файлом (main.py, main.cpp…); порожній код завантажити не можна
function appDlSync(w) { const b = w.querySelector('.nb-dl'); if (b) b.disabled = !w.querySelector('.nb-code-b textarea').value.trim(); }
function appDownload(w) {
  const code = w.querySelector('.nb-code-b textarea').value;
  if (!code.trim()) return toast('Файл порожній — спершу напиши програму');
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([code], { type: 'text/plain;charset=utf-8' }));
  a.href = url; a.download = AH_FILE[w.dataset.app] || 'program.txt';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(`Збережено файл ${a.download} 💾`);
}
function appSave(w) {
  w = w?.closest ? w.closest('.app-code') : null;
  if (w) appDlSync(w);
  if (!w || !token || !F) return;
  const id = w.dataset.app;
  w._dirty = true; w._ver = (w._ver || 0) + 1; $('#appSt').textContent = '✏️';
  clearTimeout(w._t);
  w._t = setTimeout(() => {
    const code = w.querySelector('.nb-code-b textarea').value.slice(0, 100000), ver = w._ver;
    if (typeof lxSnap === 'function') lxSnap(id, code); // 🕰 машина часу (lab.js)
    F.setDoc(F.doc(db, 'public', token, 'apps', id), { code, updated: F.serverTimestamp() })
      .then(() => { if (w._ver === ver) w._dirty = false; if (appOpen === id && w._ver === ver) $('#appSt').textContent = '✓ збережено'; }, e => { $('#appSt').textContent = ''; toast(errText(e)); });
  }, 900);
}
codeEvents($('#meApps'), () => appSave(document.activeElement));
// 🌐 HTML і CSS: праворуч — сторінка наживо (iframe без доступу до сайту: лише allow-scripts, без same-origin)
function webPreview(w, now) {
  clearTimeout(w._pv);
  w._pv = setTimeout(() => { const f = w.querySelector('.web-pv iframe'); if (f) f.srcdoc = w.querySelector('.nb-code-b textarea').value; }, now ? 0 : 350);
}
function webMount(w) {
  w.querySelector('.nb-code-b').insertAdjacentHTML('afterend', `<div class="web-pv"><div class="web-pv-h"><span>👀 Результат</span><button type="button" class="web-full" title="На весь екран">⤢</button></div>
    <iframe title="Результат: твоя сторінка" sandbox="allow-scripts allow-modals"></iframe></div>`);
  webPreview(w, true);
}

// 👾 Піксель-арт — редактор як у дорослих програмах: інструменти зліва, налаштування зверху, навігація / шари / палітра справа.
// Полотно від 1×1 до 1000×1000, шари, масштаб, лінійки з номерами, сітка з лініями кожні 5 і 10 клітинок. Зразки — у pixart.js (PIX_ART).
// У apps/pix зберігаємо компактно: спільна палітра + «скільки клітинок підряд» (RLE) для кожного шару
const PIX_COLORS = ['#000000', '#4A4A4A', '#9E9E9E', '#D9D9D9', '#FFFFFF', '#5D4037', '#8D6E63', '#FFE0B2', '#FFCC80', '#B71C1C', '#E53935', '#F48FB1', '#EC407A', '#F8BBD0', '#FF7043', '#FB8C00',
  '#FFB300', '#FDD835', '#FFF59D', '#C0CA33', '#7CB342', '#2E7D32', '#A5D6A7', '#26A69A', '#26C6DA', '#81D4FA', '#1E88E5', '#3949AB', '#1A237E', '#8E24AA', '#CE93D8', '#6D4C41'];
const PIX_MAX = 1000, PIX_R = 28, PIX_HEX = /^#[0-9A-F]{6}$/i, PIX_LMAX = 10; // PIX_R — ширина лінійок з номерами
const PIX_TH = { bar: '#262830', ink: '#E6E8F0', mute: '#8F95AB', line: '#3D404B' };
const PIX_TOOLS = [['pen', '✏️', 'Олівець', 'B'], ['eraser', '🧽', 'Гумка', 'E'], ['line', '📏', 'Лінія', 'L'], ['rect', '⬜', 'Прямокутник', 'R'], ['ellipse', '⭕', 'Еліпс', 'O'],
  ['fill', '🪣', 'Заливка', 'G'], ['pick', '💧', 'Піпетка — взяти колір', 'I'], ['move', '✥', 'Перемістити шар', 'M'], ['hand', '✋', 'Рука — рухати полотно (або пробіл)', 'H']];
const pix = { w: 16, h: 16, L: [], a: 0, ln: 1, lk: 0, tool: 'pen', c: '#E53935', c2: '#FFFFFF', size: 1, mx: false, my: false, rce: true, sfill: false, fall: false, grid: true,
  undo: [], redo: [], v: null, hov: null, rhov: null, ref: null, ghost: true, cur: null, prev: null, pimg: null, space: false };
const pixBlank = (w, h) => Array(w * h).fill('');
// окреме маленьке полотно, де 1 клітинка = 1 піксель; на екран його розтягуємо без згладжування
function pixImg(o) {
  const c = document.createElement('canvas'); c.width = o.w; c.height = o.h;
  const g = c.getContext('2d'), im = g.createImageData(o.w, o.h), rgb = {};
  o.px.forEach((col, i) => { if (!col) return; im.data.set(rgb[col] || (rgb[col] = [1, 3, 5].map(k => parseInt(col.slice(k, k + 2), 16))), i * 4); im.data[i * 4 + 3] = 255; });
  g.putImageData(im, 0, 0);
  return c;
}
const pixLayer = (name, px, vis = true) => { const l = { name, vis, px: px || pixBlank(pix.w, pix.h) }; l.img = pixImg({ w: pix.w, h: pix.h, px: l.px }); return l; };
const pixAL = () => pix.L[pix.a];
// колір, який видно в клітинці: верхній видимий шар, що там намальований
const pixAt = i => { for (let k = pix.L.length - 1; k >= 0; k--) { const l = pix.L[k]; if (l.vis && l.px[i]) return l.px[i]; } return ''; };
const pixHas = () => pix.L.some(l => l.px.some(Boolean));
function pixEnc() {
  const pal = [], idx = new Map();
  const rle = px => {
    const out = []; let prev = -1, cnt = 0;
    const flush = () => { if (cnt) out.push(prev.toString(36) + (cnt > 1 ? '*' + cnt.toString(36) : '')); };
    for (const c of px) {
      let k = 0;
      if (c) { k = idx.get(c); if (k === undefined) { pal.push(c); k = pal.length; idx.set(c, k); } }
      if (k === prev) cnt++; else { flush(); prev = k; cnt = 1; }
    }
    flush();
    return out.join('.');
  };
  const L = pix.L.map(l => ({ n: l.name, v: l.vis ? 1 : 0, d: rle(l.px) }));
  return JSON.stringify({ v: 3, w: pix.w, h: pix.h, a: pix.a, pal, L });
}
// → { w, h, a, L: [{ name, vis, px }] } або null, якщо дані зіпсовані
function pixDec(s) {
  try {
    const d = JSON.parse(s);
    const unrle = (str, pal, n) => {
      const px = [];
      for (const t of String(str).split('.')) {
        const [k, m0] = t.split('*'), ki = parseInt(k, 36), m = m0 ? parseInt(m0, 36) : 1, c = ki ? pal[ki - 1] : '';
        if (c === undefined || !(m > 0) || px.length + m > n) return null;
        for (let i = 0; i < m; i++) px.push(c);
      }
      return px.length === n ? px : null;
    };
    if (d.v === 2 || d.v === 3) {
      const { w, h, pal } = d;
      if (![w, h].every(n => Number.isInteger(n) && n >= 1 && n <= PIX_MAX) || !Array.isArray(pal) || !pal.every(c => PIX_HEX.test(c))) return null;
      const src = d.v === 2 ? [{ n: 'Шар 1', v: 1, d: d.d }] : d.L;
      if (!Array.isArray(src) || !src.length || src.length > PIX_LMAX) return null;
      const L = src.map(l => ({ name: String(l.n || 'Шар').slice(0, 30), vis: l.v !== 0, px: unrle(l.d, pal, w * h) }));
      if (L.some(l => !l.px)) return null;
      return { w, h, a: Number.isInteger(d.a) && d.a >= 0 && d.a < L.length ? d.a : L.length - 1, L };
    }
    if ((d.n === 16 || d.n === 32) && Array.isArray(d.px) && d.px.length === d.n * d.n) return { w: d.n, h: d.n, a: 0, L: [{ name: 'Шар 1', vis: true, px: d.px.map(c => PIX_HEX.test(c) ? c : '') }] }; // старий формат
  } catch {}
  return null;
}
function pixState(o) { // завантажити розшифрований малюнок у редактор
  if (o.w !== pix.w || o.h !== pix.h) pix.v = null;
  pix.w = o.w; pix.h = o.h; pix.L = o.L.map(l => pixLayer(l.name, l.px, l.vis)); pix.a = o.a; pix.ln = pix.L.length + 1; pix.lk++;
}
console.assert((() => {
  const s = { w: pix.w, h: pix.h, L: pix.L, a: pix.a };
  Object.assign(pix, { w: 4, h: 2, a: 1, L: [{ name: 'A', vis: true, px: ['', '#FF0000', '#FF0000', '', '#00FF00', '', '', ''] }, { name: 'B', vis: false, px: ['#00FF00', '', '', '', '', '', '', '#FF0000'] }] });
  const o = pixDec(pixEnc()), ok = o && o.w === 4 && o.a === 1 && o.L[0].px.join() === pix.L[0].px.join() && o.L[1].px.join() === pix.L[1].px.join() && !o.L[1].vis
    && pixDec('{"v":2,"w":2,"h":1,"pal":["#FF0000"],"d":"1.0"}').L[0].px.join() === '#FF0000,' && pixDec('{"v":3,"w":2,"h":1,"pal":[],"L":[{"d":"0*3"}]}') === null && pixDec('{"n":16,"px":[]}') === null;
  Object.assign(pix, s); return ok;
})(), 'pixEnc/pixDec');
function pixSetCell(l, i, c) {
  l.px[i] = c;
  const g = l.img.getContext('2d'), x = i % pix.w, y = i / pix.w | 0;
  if (c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); } else g.clearRect(x, y, 1, 1);
}
// у штриху запамʼятовуємо лише змінені клітинки — відміна не копіює весь мільйон клітинок
function pixPaintCell(i, c) { const cur = pix.cur, l = cur ? cur.l : pixAL(); if (l.px[i] === c) return; if (cur && !cur.d.has(i)) cur.d.set(i, l.px[i]); pixSetCell(l, i, c); }
const pixBegin = () => { pix.cur = { l: pixAL(), d: new Map() }; };
function pixEnd() { const u = pix.cur; pix.cur = null; if (u && u.d.size) { pixUndoPush(u); pix.lk++; pixSave(); } }
function pixCancel() { const u = pix.cur; if (u) u.d.forEach((c, i) => pixSetCell(u.l, i, c)); pix.cur = null; }
// відміна: { l, d } — клітинки шару; { l, px } — весь шар; { all } — шари й розмір. Повертає зворотну дію (для «Вперед»)
const pixSnap = () => ({ w: pix.w, h: pix.h, a: pix.a, L: pix.L.slice(), vis: pix.L.map(l => l.vis) });
function pixApply(u) {
  if (u.all) { const inv = { all: pixSnap() }, s = u.all; if (s.w !== pix.w || s.h !== pix.h) pix.v = null; Object.assign(pix, { w: s.w, h: s.h, a: s.a, L: s.L }); s.L.forEach((l, i) => { l.vis = s.vis[i]; }); return inv; }
  if (u.px) { const inv = { l: u.l, px: u.l.px }; u.l.px = u.px; u.l.img = pixImg({ w: pix.w, h: pix.h, px: u.px }); return inv; }
  const inv = { l: u.l, d: new Map() }; u.d.forEach((c, i) => { inv.d.set(i, u.l.px[i]); pixSetCell(u.l, i, c); }); return inv;
}
const pixUndoPush = u => { pix.undo.push(u); if (pix.undo.length > 60) pix.undo.shift(); pix.redo = []; };
function pixUndo() { const u = pix.undo.pop(); if (!u) return; pix.redo.push(pixApply(u)); pix.lk++; pixSave(); }
function pixRedo() { const u = pix.redo.pop(); if (!u) return; pix.undo.push(pixApply(u)); pix.lk++; pixSave(); }
function pixLoad() {
  let o = pixDec(meApps.pix?.code || '');
  try { const l = JSON.parse(localStorage.getItem('rozklad-pix-' + token) || 'null'); if (l && (!o || l.t > (meApps.pix?.updated?.toMillis?.() || 0))) o = pixDec(l.s) || o; } catch {}
  pix.w = o?.w || 16; pix.h = o?.h || 16;
  pixState(o || { w: 16, h: 16, a: 0, L: [{ name: 'Шар 1', vis: true, px: pixBlank(16, 16) }] });
  pix.undo = []; pix.redo = []; pix.ref = null;
  const rid = localStorage.getItem('rozklad-pixref'), art = typeof PIX_ART !== 'undefined' && PIX_ART.find(t => t.id === rid);
  if (art) pixRefSet(art);
}
function pixSave() {
  clearTimeout(pix.t);
  if (!token || !F) return;
  $('#appSt').textContent = '✏️';
  pix.t = setTimeout(() => {
    const s = pixEnc(), big = s.length > 900000, key = 'rozklad-pix-' + token;
    // shortcut: дуже детальний малюнок (>900 КБ) не влазить у документ Firestore — тримаємо його лише на цьому пристрої
    try { if (big) localStorage.setItem(key, JSON.stringify({ t: Date.now(), s })); else localStorage.removeItem(key); }
    catch { if (big) { $('#appSt').textContent = ''; return toast('Малюнок завеликий, щоб його зберегти — зменш розмір полотна'); } }
    if (big) { $('#appSt').textContent = '💾 на цьому пристрої'; if (!pix.bigWarn) { pix.bigWarn = 1; toast('Малюнок дуже детальний — зберігаю його на цьому пристрої (у хмару він не влазить)'); } return; }
    F.setDoc(F.doc(db, 'public', token, 'apps', 'pix'), { code: s, updated: F.serverTimestamp() })
      .then(() => { if (appOpen === 'pix') $('#appSt').textContent = '✓ збережено'; }, e => { $('#appSt').textContent = ''; toast(errText(e)); });
  }, 900);
}
// заливка активного шару: сусідні клітинки того самого кольору, або (all) — усі такі клітинки шару
function pixFill(i, c, all) {
  const w = pix.w, h = pix.h, px = pixAL().px, from = px[i];
  if (from === c) return;
  if (all) { for (let k = 0; k < px.length; k++) if (px[k] === from) pixPaintCell(k, c); return; }
  const st = [i];
  while (st.length) {
    const k = st.pop();
    if (px[k] !== from) continue;
    pixPaintCell(k, c);
    const x = k % w, y = k / w | 0;
    if (x > 0) st.push(k - 1); if (x < w - 1) st.push(k + 1); if (y > 0) st.push(k - w); if (y < h - 1) st.push(k + w);
  }
}
function pixSeg(a, b, f) {
  let { x: x0, y: y0 } = a; const dx = Math.abs(b.x - x0), dy = -Math.abs(b.y - y0), sx = x0 < b.x ? 1 : -1, sy = y0 < b.y ? 1 : -1; let e = dx + dy;
  for (;;) { f(x0, y0); if (x0 === b.x && y0 === b.y) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
// фігури: клітинки лінії, прямокутника чи еліпса між двома точками
function pixShape(t, a, b, fill) {
  const out = [];
  if (t === 'line') { pixSeg(a, b, (x, y) => out.push([x, y])); return out; }
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  const rx = (x1 - x0 + 1) / 2, ry = (y1 - y0 + 1) / 2, cx = x0 + rx - .5, cy = y0 + ry - .5;
  const inn = t === 'rect' ? (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 : (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.02;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inn(x, y) && (fill || !inn(x - 1, y) || !inn(x + 1, y) || !inn(x, y - 1) || !inn(x, y + 1))) out.push([x, y]);
  return out;
}
console.assert(pixShape('rect', { x: 0, y: 0 }, { x: 2, y: 2 }).length === 8 && pixShape('rect', { x: 0, y: 0 }, { x: 2, y: 2 }, true).length === 9 && pixShape('line', { x: 0, y: 0 }, { x: 3, y: 1 }).length === 4 && pixShape('ellipse', { x: 0, y: 0 }, { x: 4, y: 4 }, true).length === 21, 'pixShape');
// пензель потрібного розміру + дзеркало: одна клітинка → кілька
function pixStamp(x, y, f) {
  const s = pix.size, o = (s - 1) >> 1, w = pix.w, h = pix.h;
  for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) {
    const X = x - o + dx, Y = y - o + dy;
    if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
    f(X, Y); if (pix.mx) f(w - 1 - X, Y); if (pix.my) f(X, h - 1 - Y); if (pix.mx && pix.my) f(w - 1 - X, h - 1 - Y);
  }
}
function pixShift(px, dx, dy) {
  const w = pix.w, h = pix.h, out = pixBlank(w, h);
  for (let y = 0; y < h; y++) { const sy = y - dy; if (sy < 0 || sy >= h) continue; for (let x = 0; x < w; x++) { const sx = x - dx; if (sx >= 0 && sx < w) out[y * w + x] = px[sy * w + sx]; } }
  return out;
}
// PNG: кожна клітинка — квадрат, без сітки; bg — для ДЗ (білий фон), для завантаження — прозорий
function pixPng(bg) {
  const s = Math.max(1, Math.floor(1024 / Math.max(pix.w, pix.h))), c = document.createElement('canvas'); c.width = pix.w * s; c.height = pix.h * s;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  g.imageSmoothingEnabled = false; pix.L.forEach(l => { if (l.vis) g.drawImage(l.img, 0, 0, c.width, c.height); });
  return c;
}
// ---- вигляд: z — розмір клітинки в px, ox/oy — де на полотні клітинка (0, 0) ----
const pixFitZ = (cv, o) => Math.max(.05, Math.min((cv.clientWidth - PIX_R - 10) / o.w, (cv.clientHeight - PIX_R - 10) / o.h));
const pixZ = (cv, o, z) => { const f = pixFitZ(cv, o); return Math.min(Math.max(z, f), Math.max(f, 64)); };
function pixClamp(cv, v, o) {
  const W = cv.clientWidth, H = cv.clientHeight, aw = W - PIX_R, ah = H - PIX_R;
  v.z = pixZ(cv, o, v.z);
  const iw = o.w * v.z, ih = o.h * v.z;
  v.ox = iw <= aw ? PIX_R + (aw - iw) / 2 : Math.min(PIX_R, Math.max(W - iw, v.ox));
  v.oy = ih <= ah ? PIX_R + (ah - ih) / 2 : Math.min(PIX_R, Math.max(H - ih, v.oy));
  v.W = W; v.H = H; v.fz = pixFitZ(cv, o);
  return v;
}
const pixFit = (cv, o) => pixClamp(cv, { z: 0, ox: 0, oy: 0 }, o);
function pixZoom(cv, v, o, f, mx, my) { const nz = pixZ(cv, o, v.z * f), k = nz / v.z; v.ox = mx - (mx - v.ox) * k; v.oy = my - (my - v.oy) * k; v.z = nz; pixClamp(cv, v, o); }
// зразок поруч: той самий масштаб і зсув, якщо розміри збігаються — тоді клітинки стоять навпроти одна одної
function pixRefView(el) {
  const cv = el.querySelector('.pix-cv'), rc = el.querySelector('.pix-cv2'), o = pix.ref;
  if (o.w === pix.w && o.h === pix.h && rc.clientWidth === cv.clientWidth && rc.clientHeight === cv.clientHeight && pix.v) return pix.v;
  if (!pix.rv || pix.rv.W !== rc.clientWidth || pix.rv.H !== rc.clientHeight || pix.rv.id !== o.id) { pix.rv = pixFit(rc, o); pix.rv.id = o.id; }
  return pix.rv;
}
// створюємо лише при першому малюванні: на ПК без 2D-полотна (getContext → null) сайт не має падати при завантаженні
let PIX_CHK = null;
const pixChk = () => PIX_CHK || (PIX_CHK = (() => { const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 2, 2); g.fillStyle = '#EEF0F6'; g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1); return c; })());
// o: { w, h, imgs } — шари знизу вгору
function pixPaint(cv, o, v, ghost, hv, mirror) {
  const d = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight, R = PIX_R, th = PIX_TH;
  if (!W || !H) return;
  if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
  const g = cv.getContext('2d'), { z, ox, oy } = v, iw = o.w * z, ih = o.h * z;
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
  const x0 = Math.max(0, Math.floor((R - ox) / z)), x1 = Math.min(o.w, Math.ceil((W - ox) / z)), y0 = Math.max(0, Math.floor((R - oy) / z)), y1 = Math.min(o.h, Math.ceil((H - oy) / z));
  g.save(); g.beginPath(); g.rect(R, R, W - R, H - R); g.clip();
  if (z >= 3) { const p = g.createPattern(pixChk(), 'repeat'); p.setTransform(new DOMMatrix([z, 0, 0, z, ox, oy])); g.fillStyle = p; } else g.fillStyle = '#FFFFFF';
  g.fillRect(ox, oy, iw, ih);
  if (ghost) { g.globalAlpha = .3; g.drawImage(ghost, ox, oy, iw, ih); g.globalAlpha = 1; }
  o.imgs.forEach(im => g.drawImage(im, ox, oy, iw, ih));
  if (hv) { g.fillStyle = 'rgba(108, 92, 231, .13)'; g.fillRect(ox + hv.x * z, oy, z, ih); g.fillRect(ox, oy + hv.y * z, iw, z); }
  // сітка: тонка — кожна клітинка, темніша — кожні 5, фіолетова — кожні 10 (рахувати як у зошиті в клітинку)
  if (pix.grid) for (const [s, need, col, lw] of [[1, 5, 'rgba(60, 70, 100, .2)', 1], [5, 3, 'rgba(60, 70, 100, .5)', 1], [10, .8, z >= 5 ? 'rgba(108, 92, 231, .85)' : 'rgba(108, 92, 231, .5)', z >= 5 ? 1.5 : 1]]) {
    if (z < need) continue;
    const off = Math.round(lw * d) % 2 ? .5 / d : 0, P = q => Math.round(q * d) / d + off;
    g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
    for (let k = Math.ceil(x0 / s) * s; k <= x1; k += s) { const p = P(ox + k * z); g.moveTo(p, Math.max(R, oy)); g.lineTo(p, Math.min(H, oy + ih)); }
    for (let k = Math.ceil(y0 / s) * s; k <= y1; k += s) { const p = P(oy + k * z); g.moveTo(Math.max(R, ox), p); g.lineTo(Math.min(W, ox + iw), p); }
    g.stroke();
  }
  if (mirror) { // лінії дзеркала по центру
    g.setLineDash([6, 4]); g.strokeStyle = '#FF5B7F'; g.lineWidth = 2; g.beginPath();
    if (mirror.x) { g.moveTo(ox + iw / 2, oy); g.lineTo(ox + iw / 2, oy + ih); }
    if (mirror.y) { g.moveTo(ox, oy + ih / 2); g.lineTo(ox + iw, oy + ih / 2); }
    g.stroke(); g.setLineDash([]);
  }
  g.strokeStyle = 'rgba(160, 170, 200, .6)'; g.lineWidth = 1; g.strokeRect(Math.round(ox) - .5, Math.round(oy) - .5, Math.round(iw) + 1, Math.round(ih) + 1);
  if (hv && z >= 4) { g.strokeStyle = '#7C6CFF'; g.lineWidth = 2; g.strokeRect(ox + hv.x * z - 1, oy + hv.y * z - 1, z + 2, z + 2); }
  g.restore();
  // лінійки з номерами стовпчиків і рядків (з 1); номер під курсором — у фіолетовій плашці
  g.fillStyle = th.bar; g.fillRect(0, 0, W, R); g.fillRect(0, 0, R, H);
  g.font = '600 10px Onest, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const st = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(s => s * z >= String(Math.max(o.w, o.h)).length * 6.5 + 5) || 1000;
  const lab = (n, x, y, on) => {
    if (on) { const tw = g.measureText(n).width + 8; g.fillStyle = '#7C6CFF'; g.fillRect(x - tw / 2, y - 8, tw, 16); g.fillStyle = '#FFFFFF'; }
    else g.fillStyle = n % 10 === 0 ? th.ink : th.mute;
    g.fillText(n, x, y);
  };
  g.save(); g.beginPath(); g.rect(R, 0, W - R, R); g.clip();
  for (let k = x0; k < x1; k++) { const n = k + 1, on = hv && hv.x === k; if (on || (n % st === 0 || (n === 1 && st >= 5)) && !(hv && Math.abs(hv.x - k) * z < 22)) lab(n, ox + (k + .5) * z, R / 2, on); }
  g.restore(); g.save(); g.beginPath(); g.rect(0, R, R, H - R); g.clip();
  for (let k = y0; k < y1; k++) { const n = k + 1, on = hv && hv.y === k; if (on || (n % st === 0 || (n === 1 && st >= 5)) && !(hv && Math.abs(hv.y - k) * z < 16)) lab(n, R / 2, oy + (k + .5) * z, on); }
  g.restore();
  g.strokeStyle = th.line; g.lineWidth = 1; g.beginPath(); g.moveTo(R - .5, 0); g.lineTo(R - .5, H); g.moveTo(0, R - .5); g.lineTo(W, R - .5); g.stroke();
}
const pixSame = () => pix.ref && pix.ref.w === pix.w && pix.ref.h === pix.h;
// 🧭 навігація: весь малюнок зменшено, рамка — що зараз видно на полотні
function pixNav(root) {
  const m = root.querySelector('.pxe-mini'), cv = root.querySelector('.pix-cv');
  if (!m || !m.clientWidth || !pix.v) return;
  const d = window.devicePixelRatio || 1, W = m.clientWidth, H = m.clientHeight;
  if (m.width !== Math.round(W * d) || m.height !== Math.round(H * d)) { m.width = Math.round(W * d); m.height = Math.round(H * d); }
  const g = m.getContext('2d'), k = Math.min((W - 8) / pix.w, (H - 8) / pix.h), x0 = (W - pix.w * k) / 2, y0 = (H - pix.h * k) / 2, v = pix.v;
  g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#1B1C22'; g.fillRect(0, 0, W, H); g.fillStyle = '#FFFFFF'; g.fillRect(x0, y0, pix.w * k, pix.h * k);
  g.imageSmoothingEnabled = k < 1; pix.L.forEach(l => { if (l.vis) g.drawImage(l.img, x0, y0, pix.w * k, pix.h * k); });
  const vx = Math.max(0, (PIX_R - v.ox) / v.z), vy = Math.max(0, (PIX_R - v.oy) / v.z), vw = Math.min(pix.w, (cv.clientWidth - v.ox) / v.z) - vx, vh = Math.min(pix.h, (cv.clientHeight - v.oy) / v.z) - vy;
  g.strokeStyle = '#FF5B7F'; g.lineWidth = 2; g.strokeRect(x0 + vx * k, y0 + vy * k, vw * k, vh * k);
  m._t = { k, x0, y0 };
}
function pixLayers(root) {
  const box = root.querySelector('.pxe-ll');
  if (box._k === pix.lk) return;
  box._k = pix.lk;
  box.innerHTML = pix.L.map((l, i) => [l, i]).reverse().map(([l, i]) => `<div class="pxe-li${i === pix.a ? ' on' : ''}" data-lsel="${i}"><button type="button" data-lvis="${i}" title="${l.vis ? 'Сховати' : 'Показати'} шар">${l.vis ? '👁' : '🚫'}</button><canvas width="32" height="32"></canvas><span>${esc(l.name)}</span></div>`).join('');
  box.querySelectorAll('canvas').forEach((c, j) => {
    const l = pix.L[pix.L.length - 1 - j], g = c.getContext('2d'), k = Math.min(32 / pix.w, 32 / pix.h);
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 32, 32); g.imageSmoothingEnabled = k < 1; g.drawImage(l.img, (32 - pix.w * k) / 2, (32 - pix.h * k) / 2, pix.w * k, pix.h * k);
  });
}
function pixOpts(root) {
  const t = pix.tool, box = root.querySelector('.pxe-ot');
  if (box.dataset.t === t) return;
  box.dataset.t = t;
  const chk = (k, txt, title = '') => `<label class="pxe-ck" title="${title}"><input type="checkbox" data-opt="${k}"${pix[k] ? ' checked' : ''}> ${txt}</label>`;
  const brush = ['pen', 'eraser', 'line', 'rect', 'ellipse'].includes(t), draw = ['pen', 'line', 'rect', 'ellipse', 'fill'].includes(t);
  box.innerHTML = `<b class="pxe-tn">${PIX_TOOLS.find(x => x[0] === t)[2].split(' —')[0]}:</b>`
    + (brush ? `<label class="pxe-sl">Розмір <input type="range" data-opt="size" min="1" max="10" value="${pix.size}"><b>${pix.size}</b></label>${chk('mx', '↔ Дзеркало', 'Малює одразу й навпроти — зліва-справа')}${chk('my', '↕ Дзеркало', 'Малює одразу й навпроти — згори-знизу')}` : '')
    + (t === 'rect' || t === 'ellipse' ? chk('sfill', 'Заливка', 'Зафарбувати фігуру всередині') : '')
    + (t === 'fill' ? chk('fall', 'Замінити цей колір усюди', 'Перефарбувати всі клітинки цього кольору на шарі, навіть не поруч') : '')
    + (draw ? chk('rce', 'Права кнопка стирає', 'Інакше права кнопка малює другим кольором') : '')
    + ({ pick: '<span class="pxe-hint">Клікни на колір у малюнку · права кнопка — другий колір</span>', move: '<span class="pxe-hint">Тягни, щоб зсунути весь активний шар</span>', hand: '<span class="pxe-hint">Тягни, щоб рухати полотно · коліщатко — масштаб</span>' }[t] || '');
}
function pixDraw(root = $('#meApps .apps-body > [data-app="pix"]')) {
  if (!root) return;
  const cv = root.querySelector('.pix-cv');
  if (!cv || !cv.clientWidth) return;
  // полотно змінило розмір (зʼявився зразок, повернули телефон): якщо був «весь малюнок» — показуємо весь знову
  if (!pix.v || pix.v.W !== cv.clientWidth || pix.v.H !== cv.clientHeight) pix.v = pix.v && pix.v.z > pix.v.fz * 1.01 ? pixClamp(cv, pix.v, pix) : pixFit(cv, pix);
  const same = pixSame(), rp = root.querySelector('.pix-ref'), rcw = root.querySelector('.pxe-refc');
  root.querySelector('.pxe-stage').classList.toggle('two', !!pix.ref);
  rp.hidden = rcw.hidden = !pix.ref;
  const imgs = pix.L.filter(l => l.vis).map(l => l.img);
  if (pix.prev) imgs.push(pix.pimg);
  pixPaint(cv, { w: pix.w, h: pix.h, imgs }, pix.v, same && pix.ghost ? pix.ref.img : null, pix.hov, (pix.mx || pix.my) && ['pen', 'eraser', 'line', 'rect', 'ellipse'].includes(pix.tool) ? { x: pix.mx, y: pix.my } : null);
  if (pix.ref) {
    const rc = rcw.querySelector('.pix-cv2');
    if (rp.dataset.id !== pix.ref.id) {
      rp.dataset.id = pix.ref.id;
      rp.querySelector('.pix-ref-t').textContent = `🖼 ${pix.ref.name} · ${pix.ref.w}×${pix.ref.h}`;
      rp.querySelector('.pix-ref-cols').innerHTML = [...new Set(pix.ref.px.filter(Boolean))].slice(0, 48).map(c => `<button type="button" data-pixc="${c}" style="--c:${c}" title="Колір зразка ${c}"></button>`).join('');
    }
    if (rc.clientWidth) pixPaint(rc, { w: pix.ref.w, h: pix.ref.h, imgs: [pix.ref.img] }, pixRefView(root), null, same ? pix.hov : pix.rhov);
    rp.querySelector('[data-pixghost]').checked = pix.ghost;
    rp.querySelector('[data-pixghost]').disabled = !same;
    let ok = 0, need = 0, extra = 0;
    if (same) pix.ref.px.forEach((r, i) => { const m = pixAt(i); if (r) { need++; if (m === r) ok++; } else if (m) extra++; });
    rp.querySelector('.pix-ref-m').innerHTML = !same ? `⚠️ Розмір полотна інший — зроби ${pix.ref.w}×${pix.ref.h}, щоб звіряти`
      : ok === need && !extra ? '🎉 <b>Готово!</b> Точнісінько як зразок'
      : `✅ <b>${ok}</b> з ${need} клітинок${extra ? ` · ❌ зайвих: ${extra}` : ''}`;
  }
  const h = pix.hov || (!same && pix.rhov), col = h && (pix.hov ? pixAt(h.y * pix.w + h.x) : pix.ref.px[h.y * pix.ref.w + h.x]);
  root.querySelector('.pxe-xy').innerHTML = h ? `X: <b>${h.x + 1}</b> Y: <b>${h.y + 1}</b>${col ? ` <i style="--c:${col}"></i>` : ''}` : 'X: – Y: –';
  root.querySelector('.pxe-wh').textContent = `Ширина: ${pix.w} · Висота: ${pix.h}`;
  root.querySelector('.pxe-tip').textContent = matchMedia('(pointer: coarse)').matches ? '☝️ Палець — малювати · два пальці — рухати й збільшувати' : '🖱 Ліва — малювати · права — стерти · коліщатко — масштаб · пробіл — рухати';
  const fit = pixFitZ(cv, pix), mz = Math.max(fit, 64);
  root.querySelector('.pxe-zm b').textContent = Math.round(pix.v.z / fit * 100) + '%';
  const zr = root.querySelector('[data-pixzr]'); if (document.activeElement !== zr) zr.value = mz > fit ? Math.round(Math.log(pix.v.z / fit) / Math.log(mz / fit) * 100) : 0;
  cv.style.cursor = pix.tool === 'hand' || pix.space ? 'grab' : pix.tool === 'move' ? 'move' : 'crosshair';
  root.querySelectorAll('[data-pixtool]').forEach(b => b.classList.toggle('on', b.dataset.pixtool === pix.tool));
  root.querySelectorAll('[data-pixc]').forEach(b => b.classList.toggle('on', b.dataset.pixc === pix.c));
  root.querySelector('.pix-sz').textContent = `${pix.w}×${pix.h}`;
  root.querySelector('[data-pixgrid]').classList.toggle('on', pix.grid);
  root.querySelector('[data-pixundo]').disabled = !pix.undo.length;
  root.querySelector('[data-pixredo]').disabled = !pix.redo.length;
  root.querySelector('.pxe-c1').style.setProperty('--c', pix.c); root.querySelector('.pxe-c2').style.setProperty('--c', pix.c2);
  root.querySelector('[data-pixown]').value = pix.c.toLowerCase(); root.querySelector('[data-pixown2]').value = pix.c2.toLowerCase();
  pixOpts(root); pixLayers(root); pixNav(root);
}
const pixHtml = () => `<div class="pix pxe">
  <div class="pxe-menu">
    <button type="button" data-pixsize title="Розмір полотна — до 1000×1000">📐 <span>Розмір</span> <b class="pix-sz"></b></button>
    ${typeof PIX_ART !== 'undefined' ? '<button type="button" class="pxe-hot" data-pixart>🖼 <span>Приклади</span></button>' : ''}
    <button type="button" data-pixundo title="Назад (Ctrl+Z)">↶ <span>Назад</span></button><button type="button" data-pixredo title="Вперед (Ctrl+Y)">↷ <span>Вперед</span></button>
    <button type="button" data-pixgrid title="Сітка">▦ <span>Сітка</span></button><button type="button" data-pixclear title="Очистити активний шар">🗑 <span>Очистити</span></button>
    <span class="pxe-sp"></span>
    <button type="button" data-pixpng title="Завантажити PNG">💾 <span>PNG</span></button><button type="button" class="pxe-sub" data-pixsub>📤 Здати як ДЗ</button>
  </div>
  <div class="pxe-opts"><div class="pxe-ot"></div><span class="pxe-xy"></span></div>
  <div class="pxe-tools">
    <div class="pxe-tg">${PIX_TOOLS.map(([k, i, t, key]) => `<button type="button" data-pixtool="${k}" title="${t} (${key})">${i}</button>`).join('')}</div>
    <div class="pxe-cc"><label class="pxe-c2" title="Другий колір (права кнопка, якщо вона не стирає)"><input type="color" data-pixown2></label><label class="pxe-c1" title="Основний колір"><input type="color" data-pixown></label><button type="button" data-pixswap title="Поміняти кольори (X)">⇄</button></div>
  </div>
  <div class="pxe-stage">
    <div class="pix-main"><canvas class="pix-cv" aria-label="Полотно для піксель-арту"></canvas><span class="pxe-wh"></span></div>
    <div class="pxe-refc" hidden><canvas class="pix-cv pix-cv2" aria-label="Зразок — торкнись клітинки, щоб узяти її колір"></canvas><span class="pxe-wh2">🖼 Зразок — клікни клітинку, щоб узяти колір</span></div>
    <p class="pxe-tip"></p>
  </div>
  <div class="pxe-side">
    <section class="pxe-nav"><h5>🧭 Навігація</h5><canvas class="pxe-mini"></canvas>
      <div class="pxe-zm"><button type="button" data-pixz="-1" title="Зменшити">−</button><input type="range" data-pixzr min="0" max="100" aria-label="Масштаб"><button type="button" data-pixz="1" title="Збільшити">+</button><button type="button" data-pixz="0" title="Показати весь малюнок">⊡</button><b></b></div></section>
    <section class="pix-ref" hidden>
      <h5><span class="pix-ref-t"></span><button type="button" class="pix-ref-x" data-pixrefx title="Сховати зразок">✕</button></h5>
      <div class="pix-ref-m"></div>
      <label class="pxe-ck"><input type="checkbox" data-pixghost> 👻 Підказка під моїм малюнком</label>
      <div class="pix-ref-cols"></div>
    </section>
    <section class="pxe-lay"><h5>🗂 Шари <span><button type="button" data-lop="add" title="Новий шар">＋</button><button type="button" data-lop="dup" title="Копія шару">⧉</button><button type="button" data-lop="up" title="Вище">▲</button><button type="button" data-lop="dn" title="Нижче">▼</button><button type="button" data-lop="del" title="Видалити шар">🗑</button></span></h5><div class="pxe-ll"></div></section>
    <section class="pxe-pal"><h5>🎨 Палітра <small>ліва — основний, права — другий</small></h5><div class="pxe-pc">${PIX_COLORS.map(c => `<button type="button" data-pixc="${c}" style="--c:${c}" aria-label="Колір ${c}"></button>`).join('')}</div></section>
  </div>
</div>`;
async function pixResize(w, h) {
  if (w === pix.w && h === pix.h) return;
  let lost = false;
  for (const l of pix.L) for (let i = 0; i < l.px.length && !lost; i++) lost = !!l.px[i] && (i % pix.w >= w || (i / pix.w | 0) >= h);
  if (lost && !await ask(`Зменшити до ${w}×${h}?`, 'Частина малюнка за межами нового розміру зникне. Повернути можна кнопкою ↶.', 'Зменшити')) return;
  const snap = pixSnap(), ow = pix.w, oh = pix.h;
  const L = pix.L.map(l => { const px = pixBlank(w, h); for (let y = 0; y < Math.min(h, oh); y++) for (let x = 0; x < Math.min(w, ow); x++) px[y * w + x] = l.px[y * ow + x]; return { name: l.name, vis: l.vis, px }; });
  pixState({ w, h, a: pix.a, L }); pixUndoPush({ all: snap }); pixSave();
}
function pixLayerOp(op) {
  const snap = pixSnap(), L = pix.L.slice(), a = pix.a;
  if (op === 'add' || op === 'dup') { if (L.length >= PIX_LMAX) return toast(`Максимум ${PIX_LMAX} шарів`); L.splice(a + 1, 0, pixLayer(op === 'dup' ? L[a].name + ' копія' : 'Шар ' + ++pix.ln, op === 'dup' ? L[a].px.slice() : null)); pix.a = a + 1; }
  else if (op === 'del') { if (L.length < 2) return toast('Має лишитись хоча б один шар'); L.splice(a, 1); pix.a = Math.max(0, a - 1); }
  else if (op === 'up' && a < L.length - 1) { [L[a], L[a + 1]] = [L[a + 1], L[a]]; pix.a = a + 1; }
  else if (op === 'dn' && a > 0) { [L[a], L[a - 1]] = [L[a - 1], L[a]]; pix.a = a - 1; }
  else return;
  pix.L = L; pixUndoPush({ all: snap }); pix.lk++; pixSave();
}
const pixArtCache = {};
const pixArtGet = t => pixArtCache[t.id] || (pixArtCache[t.id] = t.make());
function pixRefSet(art) {
  const o = pixArtGet(art);
  pix.ref = { id: art.id, name: art.name, w: o.w, h: o.h, px: o.px, img: pixImg(o) }; pix.rv = null;
  try { localStorage.setItem('rozklad-pixref', art.id); } catch {}
}
function pixGallery(el) {
  let d = $('#pixArtDlg');
  const draw = cat => {
    d.querySelectorAll('[data-pgcat]').forEach(b => b.classList.toggle('on', b.dataset.pgcat === cat));
    const body = d.querySelector('.pix-gal-b'); body.innerHTML = '';
    [[1, 'Малі · 16×16', 'Швидко й легко — для розминки'], [2, 'Великі · 32×32', 'Більше деталей і кольорів'], [3, 'Важкі · 64–100 клітинок', 'Для справжніх майстрів: плавні переходи кольорів і сотні клітинок']].forEach(([lv, t, sub]) => {
      const list = PIX_ART.filter(a => a.cat === cat && a.lv === lv);
      if (!list.length) return;
      body.insertAdjacentHTML('beforeend', `<h4 class="pix-gal-h">${'★'.repeat(lv)} ${t} <small>${sub}</small></h4><div class="pix-gal-g" data-lv="${lv}"></div>`);
      const g = body.lastElementChild;
      list.forEach(a => {
        const o = pixArtGet(a), n = o.px.filter(Boolean).length, cols = new Set(o.px.filter(Boolean)).size, card = document.createElement('div');
        card.className = 'pix-gc';
        card.innerHTML = `<div class="pix-gc-i"></div><b>${esc(a.name)}</b><small>${o.w}×${o.h} · ${n} клітинок · ${cols} кольорів</small><div class="pix-gc-a"><button type="button" class="btn" data-pgref="${a.id}">✏️ Малювати поруч</button><button type="button" class="ghost" data-pgopen="${a.id}" title="Відкрити копію, щоб розфарбувати чи змінити">📥 Відкрити</button></div>`;
        const im = pixImg(o); im.className = 'pix-gc-cv'; card.firstElementChild.append(im);
        g.append(card);
      });
    });
  };
  if (!d) {
    d = document.createElement('dialog'); d.id = 'pixArtDlg'; d.className = 'wide pix-gal';
    d.innerHTML = `<button type="button" class="x" aria-label="Закрити">✕</button><h3>🖼 Приклади малюнків</h3>
      <p class="muted small">«Малювати поруч» — зразок стане біля полотна з тими самими номерами клітинок: наводь на клітинку — і побачиш її в обох. «Відкрити» — копія малюнка на твоєму полотні.</p>
      <div class="pix-gal-t"><button type="button" data-pgcat="ny">🎄 Новорічні</button><button type="button" data-pgcat="fun">🐱 Інші</button></div><div class="pix-gal-b"></div>`;
    document.body.append(d);
    d.querySelector('.x').onclick = () => d.close();
    d.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.pgcat) return draw(b.dataset.pgcat);
      const id = b.dataset.pgref || b.dataset.pgopen, art = id && PIX_ART.find(a => a.id === id);
      if (!art) return;
      const o = pixArtGet(art), root = d._el, keep = b.dataset.pgref && o.w === pix.w && o.h === pix.h;
      if (!keep && pixHas() && !await ask(b.dataset.pgref ? `Нове полотно ${o.w}×${o.h}?` : `Відкрити «${art.name}»?`, 'Твій теперішній малюнок зникне з полотна. Повернути можна кнопкою ↶.', b.dataset.pgref ? 'Почати' : 'Відкрити', false)) return;
      if (!keep) { const snap = pixSnap(); pixState({ w: o.w, h: o.h, a: 0, L: [{ name: b.dataset.pgref ? 'Шар 1' : art.name, vis: true, px: b.dataset.pgref ? pixBlank(o.w, o.h) : o.px.slice() }] }); pixUndoPush({ all: snap }); pixSave(); }
      if (b.dataset.pgref) pixRefSet(art); else { pix.ref = null; localStorage.removeItem('rozklad-pixref'); }
      d.close(); pixDraw(root);
      requestAnimationFrame(() => pixDraw(root)); // друга колонка зʼявилась — перерахувати розміри
    });
  }
  d._el = el;
  draw(pix.ref ? PIX_ART.find(a => a.id === pix.ref.id)?.cat || 'ny' : 'ny');
  d.showModal();
}
function pixSizeDlg(el) {
  let d = $('#pixSizeDlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'pixSizeDlg';
    d.innerHTML = `<form method="dialog"><button type="button" class="x" aria-label="Закрити">✕</button><h3>📐 Розмір полотна</h3>
      <div class="pix-szf"><label>Ширина<input type="number" name="w" min="1" max="${PIX_MAX}" required></label><span>×</span><label>Висота<input type="number" name="h" min="1" max="${PIX_MAX}" required></label></div>
      <p class="muted small">Від 1 до ${PIX_MAX} клітинок. Намальоване залишиться у верхньому лівому куті.</p>
      <div class="pix-szp">${[[16, 16], [32, 32], [64, 64], [100, 100], [8, 8], [24, 24], [48, 48], [64, 32], [128, 128], [200, 150], [500, 500], [1000, 1000]].map(([w, h]) => `<button type="button" data-sz="${w}x${h}">${w}×${h}</button>`).join('')}</div>
      <button class="btn" value="ok">Готово</button></form>`;
    document.body.append(d);
    d.querySelector('.x').onclick = () => d.close();
    d.querySelector('.pix-szp').onclick = e => { const b = e.target.closest('[data-sz]'); if (!b) return; const [w, h] = b.dataset.sz.split('x'); d.querySelector('[name=w]').value = w; d.querySelector('[name=h]').value = h; };
    d.querySelector('form').onsubmit = () => {
      const f = d.querySelector('form'), w = Math.round(+f.elements.w.value), h = Math.round(+f.elements.h.value);
      if (w >= 1 && h >= 1 && w <= PIX_MAX && h <= PIX_MAX) pixResize(w, h).then(() => pixDraw(d._el));
    };
  }
  d._el = el;
  d.querySelector('[name=w]').value = pix.w; d.querySelector('[name=h]').value = pix.h;
  d.showModal();
}
function pixMount(el) {
  pixLoad(); el.innerHTML = pixHtml();
  const cv = el.querySelector('.pix-cv'), rc = el.querySelector('.pix-cv2'), mini = el.querySelector('.pxe-mini');
  let raf = 0, mode = null, last = null, pan = null, pinch = null, col = '', sh = null, mv = null;
  const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; pixDraw(el); }); };
  const pts = new Map();
  // html{zoom} на великих моніторах: екранні px миші ≠ CSS px полотна — ділимо на справжній масштаб
  const pos = (c, e) => { const r = c.getBoundingClientRect(), k = r.width / c.clientWidth || 1; return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; };
  const objOf = c => c === cv ? pix : pix.ref, viewOf = c => c === cv ? pix.v : pixRefView(el);
  const rawCell = (c, p) => { const v = viewOf(c); return { x: Math.floor((p.x - v.ox) / v.z), y: Math.floor((p.y - v.oy) / v.z) }; };
  const cellOf = (c, p) => { const o = objOf(c), q = rawCell(c, p); return p.x < PIX_R || p.y < PIX_R || q.x < 0 || q.y < 0 || q.x >= o.w || q.y >= o.h ? null : q; };
  const put = q => pixStamp(q.x, q.y, (x, y) => pixPaintCell(y * pix.w + x, col));
  // попередній вигляд фігури: окреме прозоре полотно поверх шарів, поки кнопку не відпустили
  const preview = () => {
    if (!pix.pimg || pix.pimg.width !== pix.w || pix.pimg.height !== pix.h) { pix.pimg = document.createElement('canvas'); pix.pimg.width = pix.w; pix.pimg.height = pix.h; }
    const g = pix.pimg.getContext('2d'); g.clearRect(0, 0, pix.w, pix.h); g.fillStyle = col || 'rgba(255, 255, 255, .85)';
    pixShape(sh.t, sh.a, sh.b, pix.sfill).forEach(([x, y]) => pixStamp(x, y, (X, Y) => g.fillRect(X, Y, 1, 1)));
    pix.prev = true;
  };
  const hiddenLayer = () => { if (pixAL().vis) return false; toast('Цей шар прихований — увімкни 👁, щоб малювати на ньому'); return true; };
  const down = (c, e) => {
    if (c === rc && !pix.ref) return;
    e.preventDefault(); c.setPointerCapture?.(e.pointerId);
    const p = pos(c, e); pts.set(e.pointerId, p);
    if (pts.size === 2) {
      if (mode === 'draw') pixCancel();
      if (mode === 'shape') pix.prev = false;
      if (mode === 'move' && mv) { mv.l.px = mv.px0; mv.l.img = pixImg({ w: pix.w, h: pix.h, px: mv.px0 }); }
      const [a, b] = [...pts.values()];
      pinch = { c, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v: { ...viewOf(c) } }; mode = 'pinch'; return redraw();
    }
    if (pts.size > 2) return;
    if (c === rc) { // зразок лише для перегляду: клік бере колір, перетягування рухає
      const q = cellOf(rc, p), rcol = q && pix.ref.px[q.y * pix.ref.w + q.x];
      if (rcol) { if (e.button === 2) pix.c2 = rcol; else { pix.c = rcol; if (!['pen', 'fill', 'line', 'rect', 'ellipse'].includes(pix.tool)) pix.tool = 'pen'; } }
      mode = 'pan'; pan = { p, v: { ...viewOf(c) } }; return redraw();
    }
    if (e.button === 1 || pix.space || pix.tool === 'hand') { mode = 'pan'; pan = { p, v: { ...pix.v } }; return; }
    if (e.button !== 0 && e.button !== 2) return;
    const t = pix.tool, q = cellOf(cv, p);
    col = t === 'eraser' ? '' : e.button === 2 ? (pix.rce ? '' : pix.c2) : pix.c;
    if (t === 'pick') { const c2 = q && pixAt(q.y * pix.w + q.x); if (c2) { if (e.button === 2) pix.c2 = c2; else { pix.c = c2; pix.tool = 'pen'; } } return redraw(); }
    if (t === 'move') { if (hiddenLayer()) return; mode = 'move'; mv = { l: pixAL(), px0: pixAL().px, a: rawCell(cv, p), dx: 0, dy: 0 }; return; }
    if (!q || hiddenLayer()) return;
    if (t === 'fill') { pixBegin(); pixFill(q.y * pix.w + q.x, col, pix.fall); pixEnd(); return redraw(); }
    if (t === 'line' || t === 'rect' || t === 'ellipse') { mode = 'shape'; sh = { t, a: q, b: q }; preview(); return redraw(); }
    mode = 'draw'; pixBegin(); last = q; put(q); redraw();
  };
  const move = (c, e) => {
    if (c === rc && !pix.ref) return;
    const p = pos(c, e);
    if (pts.has(e.pointerId)) pts.set(e.pointerId, p);
    if (mode === 'pinch' && pts.size >= 2) {
      const [a, b] = [...pts.values()], v = viewOf(pinch.c), o = objOf(pinch.c), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const nz = pixZ(pinch.c, o, pinch.v.z * (Math.hypot(a.x - b.x, a.y - b.y) || 1) / pinch.d), k = nz / pinch.v.z;
      v.z = nz; v.ox = m.x - (pinch.m.x - pinch.v.ox) * k; v.oy = m.y - (pinch.m.y - pinch.v.oy) * k; pixClamp(pinch.c, v, o);
      return redraw();
    }
    if (mode === 'pan') { const v = viewOf(c); v.ox = pan.v.ox + p.x - pan.p.x; v.oy = pan.v.oy + p.y - pan.p.y; pixClamp(c, v, objOf(c)); return redraw(); }
    if (mode === 'move') {
      const q = rawCell(cv, p), dx = q.x - mv.a.x, dy = q.y - mv.a.y;
      if (dx !== mv.dx || dy !== mv.dy) { mv.dx = dx; mv.dy = dy; mv.l.px = pixShift(mv.px0, dx, dy); mv.l.img = pixImg({ w: pix.w, h: pix.h, px: mv.l.px }); }
    }
    const q = cellOf(c, p);
    if (mode === 'draw' && q) { pixSeg(last || q, q, (x, y) => put({ x, y })); last = q; } else if (mode === 'draw') last = null;
    if (mode === 'shape' && c === cv) {
      const r = rawCell(cv, p), b = { x: Math.max(0, Math.min(pix.w - 1, r.x)), y: Math.max(0, Math.min(pix.h - 1, r.y)) };
      if (b.x !== sh.b.x || b.y !== sh.b.y) { sh.b = b; preview(); }
    }
    if (c === cv || pixSame()) { pix.hov = q; pix.rhov = null; } else { pix.rhov = q; pix.hov = null; }
    redraw();
  };
  const up = (c, e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (mode === 'draw') pixEnd();
    if (mode === 'shape') { pix.prev = false; pixBegin(); pixShape(sh.t, sh.a, sh.b, pix.sfill).forEach(([x, y]) => put({ x, y })); pixEnd(); }
    if (mode === 'move' && (mv.dx || mv.dy)) { pixUndoPush({ l: mv.l, px: mv.px0 }); pix.lk++; pixSave(); }
    if (!pts.size) { mode = null; last = null; } else if (mode === 'pinch') mode = 'hold'; // другий палець ще на екрані — нічого не малюємо
    else mode = 'hold';
    redraw();
  };
  [cv, rc].forEach(c => {
    c.onpointerdown = e => down(c, e);
    c.onpointermove = e => move(c, e);
    c.onpointerup = c.onpointercancel = e => up(c, e);
    c.onpointerleave = e => { if (e.pointerType === 'mouse' && !pts.size) { pix.hov = pix.rhov = null; redraw(); } };
    c.oncontextmenu = e => e.preventDefault(); // права кнопка — гумка, без меню браузера
    c.addEventListener('wheel', e => { if (c === rc && !pix.ref) return; e.preventDefault(); const p = pos(c, e); pixZoom(c, viewOf(c), objOf(c), e.deltaY < 0 ? 1.25 : .8, p.x, p.y); redraw(); }, { passive: false });
  });
  // навігація: клік чи перетягування по мінікарті переносить туди полотно
  const navGo = e => { const t = mini._t; if (!t) return; const p = pos(mini, e), x = (p.x - t.x0) / t.k, y = (p.y - t.y0) / t.k, v = pix.v;
    v.ox = PIX_R + (cv.clientWidth - PIX_R) / 2 - x * v.z; v.oy = PIX_R + (cv.clientHeight - PIX_R) / 2 - y * v.z; pixClamp(cv, v, pix); redraw(); };
  mini.onpointerdown = e => { e.preventDefault(); mini.setPointerCapture?.(e.pointerId); mini._d = true; navGo(e); };
  mini.onpointermove = e => { if (mini._d) navGo(e); };
  mini.onpointerup = mini.onpointercancel = () => { mini._d = false; };
  new ResizeObserver(redraw).observe(cv);
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox' || e.target.isContentEditable;
  const KEYS = Object.fromEntries(PIX_TOOLS.map(t => ['Key' + t[3], t[0]]));
  document.addEventListener('keydown', e => {
    if (appOpen !== 'pix' || typing(e) || document.querySelector('dialog[open]') || !el.isConnected) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (e.code === 'Space') { e.preventDefault(); if (!pix.space) { pix.space = true; redraw(); } return; }
    if (ctrl && (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey))) { e.preventDefault(); pixRedo(); return redraw(); }
    if (ctrl && e.code === 'KeyZ') { e.preventDefault(); pixUndo(); return redraw(); }
    if (ctrl || e.altKey) return;
    if (KEYS[e.code]) { pix.tool = KEYS[e.code]; return redraw(); }
    if (e.code === 'KeyX') { [pix.c, pix.c2] = [pix.c2, pix.c]; return redraw(); }
    if (e.code === 'BracketLeft' || e.code === 'BracketRight') { pix.size = Math.max(1, Math.min(10, pix.size + (e.code === 'BracketRight' ? 1 : -1))); el.querySelector('.pxe-ot').dataset.t = ''; return redraw(); }
  });
  document.addEventListener('keyup', e => { if (e.code === 'Space' && pix.space) { pix.space = false; redraw(); } });
  el.addEventListener('contextmenu', e => { const b = e.target.closest('[data-pixc]'); if (!b) return; e.preventDefault(); pix.c2 = b.dataset.pixc; pixDraw(el); });
  el.onclick = async e => {
    const b = e.target.closest('button, [data-lsel]');
    if (!b) return;
    if (b.dataset.pixtool) pix.tool = b.dataset.pixtool;
    if (b.dataset.pixc) { pix.c = b.dataset.pixc; if (['eraser', 'pick', 'hand', 'move'].includes(pix.tool)) pix.tool = 'pen'; }
    if (b.matches('[data-pixswap]')) [pix.c, pix.c2] = [pix.c2, pix.c];
    if (b.matches('[data-pixgrid]')) pix.grid = !pix.grid;
    if (b.matches('[data-pixundo]')) pixUndo();
    if (b.matches('[data-pixredo]')) pixRedo();
    if (b.matches('[data-pixclear]') && pixAL().px.some(Boolean) && await ask('Очистити шар?', `Зникне все намальоване на шарі «${pixAL().name}». Повернути можна кнопкою ↶.`, 'Очистити')) { const l = pixAL(); pixUndoPush({ l, px: l.px }); l.px = pixBlank(pix.w, pix.h); l.img = pixImg({ w: pix.w, h: pix.h, px: l.px }); pix.lk++; pixSave(); }
    if (b.dataset.lop) pixLayerOp(b.dataset.lop);
    if (b.dataset.lvis) { const l = pix.L[+b.dataset.lvis]; l.vis = !l.vis; pix.lk++; pixSave(); }
    else if (b.dataset.lsel) { pix.a = +b.dataset.lsel; pix.lk++; }
    if (b.matches('[data-pixsize]')) return pixSizeDlg(el);
    if (b.matches('[data-pixart]')) return pixGallery(el);
    if (b.matches('[data-pixrefx]')) { pix.ref = null; localStorage.removeItem('rozklad-pixref'); requestAnimationFrame(() => pixDraw(el)); }
    if (b.dataset.pixz) { const f = +b.dataset.pixz; if (f) pixZoom(cv, pix.v, pix, f > 0 ? 1.5 : 1 / 1.5, cv.clientWidth / 2 + PIX_R / 2, cv.clientHeight / 2 + PIX_R / 2); else pix.v = pixFit(cv, pix); }
    if (b.matches('[data-pixpng]')) { const a = document.createElement('a'); a.href = pixPng().toDataURL('image/png'); a.download = `pixel-art-${iso(new Date())}.png`; a.click(); return; }
    if (b.matches('[data-pixsub]')) return pixSubmit();
    pixDraw(el);
  };
  el.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.opt === 'size') { pix.size = +t.value; t.nextElementSibling.textContent = t.value; return redraw(); }
    if (t.matches('[data-pixzr]')) { const fit = pixFitZ(cv, pix), mz = Math.max(fit, 64), z = fit * (mz / fit) ** (t.value / 100); pixZoom(cv, pix.v, pix, z / pix.v.z, cv.clientWidth / 2 + PIX_R / 2, cv.clientHeight / 2 + PIX_R / 2); return redraw(); }
    if (t.matches('[data-pixown]')) { pix.c = t.value.toUpperCase(); if (['eraser', 'pick', 'hand', 'move'].includes(pix.tool)) pix.tool = 'pen'; return redraw(); }
    if (t.matches('[data-pixown2]')) { pix.c2 = t.value.toUpperCase(); return redraw(); }
  });
  el.addEventListener('change', e => {
    const t = e.target;
    if (t.type === 'checkbox' && t.dataset.opt) { pix[t.dataset.opt] = t.checked; return redraw(); }
    if (t.matches('[data-pixghost]')) { pix.ghost = t.checked; redraw(); }
  });
  pixDraw(el);
}
// «Здати як ДЗ»: малюнок кладемо файлом у звичайну форму здачі останнього ДЗ — учень може дописати коментар
function pixSubmit() {
  if (!pixHas()) return toast('Спершу намалюй щось 🎨');
  const note = (me.notes || []).find(x => x.homework);
  if (!note) return toast('Зараз немає ДЗ, яке можна здати. Можеш завантажити малюнок кнопкою «💾 PNG»');
  pixPng('#FFFFFF').toBlob(blob => {
    const f = $('#subForm'), dt = new DataTransfer();
    f.reset();
    dt.items.add(new File([blob], `pixel-art-${iso(new Date())}.png`, { type: 'image/png' }));
    f.elements['file'].files = dt.files;
    f.dataset.hw = note.date;
    $('#subTask').textContent = note.homework;
    $('#subDlg').showModal();
  }, 'image/png');
}
// 🎨 Оформлення редактора: тема й розмір шрифту — у браузері учня, спільні для всіх мов
const ED_THEMES = [['night', 'Ніч'], ['light', 'Світла'], ['monokai', 'Монокай'], ['ocean', 'Океан'], ['matrix', 'Матриця'], ['candy', 'Цукерка']];
const edPref = () => { let o = {}; try { o = JSON.parse(localStorage.getItem('rozklad-ed') || '{}'); } catch {}
  return { t: ED_THEMES.some(x => x[0] === o.t) ? o.t : 'night', fs: Math.min(24, Math.max(12, +o.fs || 14)) }; };
function edApply() {
  const o = edPref(), box = $('#meApps');
  box.querySelectorAll('.app-code').forEach(w => { w.dataset.ed = o.t; w.style.setProperty('--fs', o.fs + 'px'); });
  document.querySelectorAll('.nb-code.ed-th').forEach(w => { w.dataset.ed = o.t; const b = w.querySelector('.nb-th'); if (b) b.textContent = o.t === 'light' ? '🌙' : '☀️'; }); // і в «Зошиті»
  box.querySelectorAll('[data-ed]').forEach(b => b.classList.toggle('on', b.dataset.ed === o.t));
  $('#edFs').textContent = o.fs;
}
$('#meApps').addEventListener('click', e => {
  const ap = e.target.closest('.ah-go');
  if (ap) return appLaunch(ap.dataset.app);
  if (e.target.closest('.apps-back')) return appHome();
  if (e.target.closest('.web-full')) return e.target.closest('.web-pv').querySelector('iframe').requestFullscreen?.();
  const dl = e.target.closest('.nb-dl');
  if (dl) return appDownload(dl.closest('.app-code'));
  const hb = e.target.closest('.nb-help');
  if (hb) return appHelp(hb.closest('.app-code'));
  const t = e.target.closest('[data-ed]'), f = e.target.closest('[data-fs]');
  if (t || f) {
    const o = edPref();
    if (t) o.t = t.dataset.ed;
    if (f) o.fs = Math.min(24, Math.max(12, o.fs + 2 * f.dataset.fs));
    try { localStorage.setItem('rozklad-ed', JSON.stringify(o)); } catch {}
    return edApply();
  }
  palClick(e);
});
$('#meApps').addEventListener('input', e => {
  if (!e.target.closest('.nb-code-b')) return palInput(e);
  appSave(e.target);
  const w = e.target.closest('.app-code[data-app="web"]');
  if (w) webPreview(w);
});

// 🎨 Палітра: гармонії від базового кольору + перевірка контрасту (WCAG)
const hsl2hex = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase(); };
const hex2hsl = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, h = !d ? 0 : mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round((h * 60 + 360) % 360), Math.round(s * 100), Math.round(l * 100)]; };
const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
console.assert(hsl2hex(0, 100, 50) === '#FF0000' && hex2hsl('#FF0000').join() === '0,100,50' && Math.round(contrast('#000000', '#FFFFFF')) === 21, 'palette math');
const PAL_MODES = [['analog', 'Аналогова'], ['compl', 'Контрастна'], ['triad', 'Тріада'], ['mono', 'Відтінки'], ['pastel', 'Пастель']];
const pal = { base: '#4D96FF', mode: 'analog', fg: '#FFFFFF', bg: '#3D5AFE' };
const palColors = () => { const [h, s, l] = hex2hsl(pal.base), H = d => (h + d + 360) % 360;
  return { analog: [[H(-40), s, l], [H(-20), s, l], [h, s, l], [H(20), s, l], [H(40), s, l]],
    compl: [[h, s, Math.min(90, l + 25)], [h, s, l], [h, s, Math.max(12, l - 25)], [H(180), s, l], [H(180), s, Math.min(90, l + 25)]],
    triad: [[h, s, l], [H(120), s, l], [H(240), s, l], [h, Math.max(10, s - 40), 92], [h, Math.min(100, s), 18]],
    mono: [[h, s, 92], [h, s, 75], [h, s, l], [h, s, Math.max(10, l - 22)], [h, s, Math.max(5, l - 40)]],
    pastel: [[h, 70, 85], [H(60), 70, 85], [H(120), 70, 85], [H(200), 70, 85], [H(290), 70, 85]] }[pal.mode].map(c => hsl2hex(...c)); };
const palHtml = () => `<div class="pal">
  <div class="pal-top"><label class="pal-base">Базовий колір <input type="color" data-pal="base" value="${pal.base}"></label>
    <div class="pal-modes">${PAL_MODES.map(([k, n]) => `<button data-palmode="${k}">${n}</button>`).join('')}</div>
    <button class="btn sm" data-palrnd>🎲 Випадкова</button></div>
  <div class="pal-sw"></div>
  <p class="muted small">Натисни на колір — його код скопіюється, і його можна вставити у Figma, Canva чи CSS.</p>
  <h4 class="pal-h">👀 Чи читається текст?</h4>
  <div class="pal-cc"><label>Текст <input type="color" data-pal="fg" value="${pal.fg}"></label><label>Фон <input type="color" data-pal="bg" value="${pal.bg}"></label>
    <div class="pal-prev"><b>Заголовок сайту</b><span>Звичайний текст, який мають легко прочитати всі 👓</span></div>
    <div class="pal-res"></div></div></div>`;
function palDraw(root = $('#meApps .apps-body > [data-app="pal"]')) {
  if (!root) return;
  root.querySelectorAll('[data-palmode]').forEach(b => b.classList.toggle('on', b.dataset.palmode === pal.mode));
  root.querySelector('[data-pal="base"]').value = pal.base;
  root.querySelector('.pal-sw').innerHTML = palColors().map(c => `<button data-copy="${c}" style="background:${c};color:${contrast(c, '#FFFFFF') > 2.6 ? '#fff' : '#14213D'}"><b>${c}</b><small>копіювати</small></button>`).join('');
  const r = contrast(pal.fg, pal.bg), pv = root.querySelector('.pal-prev');
  pv.style.color = pal.fg; pv.style.background = pal.bg;
  root.querySelector('.pal-res').innerHTML = `<strong>${r.toFixed(1)} : 1</strong><span>${r >= 7 ? '✅ Відмінно — читається всіма' : r >= 4.5 ? '✅ Добре читається' : r >= 3 ? '⚠️ Лише для великого тексту (заголовків)' : '❌ Погано читається — зроби різницю між кольорами більшою'}</span>`;
}
function palClick(e) {
  const m = e.target.closest('[data-palmode]'), c = e.target.closest('[data-copy]');
  if (m) { pal.mode = m.dataset.palmode; return palDraw(); }
  if (e.target.closest('[data-palrnd]')) { pal.base = hsl2hex(Math.random() * 360 | 0, 55 + Math.random() * 35 | 0, 45 + Math.random() * 15 | 0); return palDraw(); }
  if (c) return copyText(c.dataset.copy, `Скопійовано ${c.dataset.copy}`);
}
function palInput(e) {
  const k = e.target.dataset?.pal;
  if (k) { pal[k] = e.target.value.toUpperCase(); palDraw(); }
}

// 🔗 Посилання: програми з уроків; ті, що для курсу учня, — першими
const LINKS = [
  ['🐱', 'Scratch', 'Ігри й анімації з блоків', 'https://scratch.mit.edu/projects/editor/', /scratch/i],
  ['🟦', 'Roblox Studio', 'Створення ігор у Roblox', 'https://create.roblox.com/', /roblox/i],
  ['🎮', 'Kodu Game Lab', '3D-ігри без коду', 'https://www.kodugamelab.com/', /kodu/i],
  ['🧩', 'Construct 3', 'Ігри в браузері', 'https://editor.construct.net/', /construct/i],
  ['🧊', 'Tinkercad', '3D-моделювання', 'https://www.tinkercad.com/', /tinkercad|3d/i],
  ['⚡', 'Arduino в Tinkercad', 'Схеми й програмування плат', 'https://www.tinkercad.com/circuits', /arduino/i],
  ['🎬', 'CapCut', 'Монтаж відео онлайн', 'https://www.capcut.com/editor', /capcut|відео/i],
  ['✏️', 'Figma', 'Дизайн сайтів і додатків', 'https://www.figma.com/', /figma|дизайн/i],
  ['🖼️', 'Canva', 'Графічний дизайн', 'https://www.canva.com/', /графічн/i],
  ['🌐', 'Wix', 'Сайт без коду', 'https://www.wix.com/', /wix/i],
  ['📝', 'WordPress', 'Сайти й блоги', 'https://wordpress.com/', /wordpress/i],
  ['🤖', 'Claude', 'ШІ-помічник · лише 18+', 'https://claude.ai/', /штучн/i],
  ['💬', 'ChatGPT', 'ШІ-помічник · 13+ зі згоди батьків', 'https://chatgpt.com/', /штучн/i],
];
const linksHtml = () => { const c = me?.course || '', mine = LINKS.filter(l => l[4].test(c)), rest = LINKS.filter(l => !l[4].test(c));
  const card = ([ic, n, d, u]) => `<a class="lnk-c" href="${u}" target="_blank" rel="noopener"><i>${ic}</i><b>${n}</b><small>${d}</small><em>↗</em></a>`;
  return `${mine.length ? `<p class="label">⭐ Для твого курсу</p><div class="lnk-grid">${mine.map(card).join('')}</div><p class="label lbl-gap">Інші</p>` : ''}<div class="lnk-grid">${rest.map(card).join('')}</div>`; };

// ---------- Відеовідгуки: учень записує (30 с – 2 хв), шматки до 896 000 символів base64 у public/{код}/vidData; викладач схвалює ----------
const VID_CHUNK = 896000, VID_MAX_BYTES = 8 * 1024 * 1024, VID_MAX_SEC = 120;
const VID_ST = { new: '⏳ На перевірці', ok: '✅ Схвалено', no: '↩ Не підійшло' };
let vidBlob = null, vidDur = 0, vidRec = null;
function renderVidTeaser() {
  const box = $('#vidTeaser'), list = Object.values(meVids), pend = list.find(x => x.status === 'new'), ok = list.filter(x => x.status === 'ok').length;
  box.hidden = !me;
  if (!me) return;
  const html = pend ? `<span>🎬</span><div><b>Відеовідгук на перевірці</b><small>Щойно викладач перегляне — отримаєш +${VID_XP_TEXT()}</small></div>`
    : `<span>🎬</span><div><b>${ok ? 'Запиши ще один відеовідгук' : 'Запиши відеовідгук про навчання'}</b><small>+${VID_XP_TEXT()}${ok ? ` · вже схвалено: ${ok}` : ''}</small></div><button class="btn sm" data-vidopen>Записати</button>`;
  if (box._html !== html) box.innerHTML = box._html = html;
}
const VID_XP_TEXT = () => `${VIDEO_XP} XP і преміальний персонаж «Зірочка» ⭐`;
function vidReset() {
  vidBlob = null; vidDur = 0;
  const pv = $('#vidPrev'); pv.hidden = true; if (pv.src) { URL.revokeObjectURL(pv.src); pv.removeAttribute('src'); }
  $('#vidSend').hidden = true; $('#vidTimer').hidden = true; $('#vidRec').textContent = '⏺ Записати з камери';
}
const vidDuration = blob => new Promise(ok => {
  const v = document.createElement('video'); v.preload = 'metadata'; v.src = URL.createObjectURL(blob);
  v.onloadedmetadata = () => {
    // у записів MediaRecorder (webm) тривалість часто Infinity, поки не перемотати в кінець
    if (v.duration === Infinity) { v.currentTime = 1e9; v.ontimeupdate = () => { v.ontimeupdate = null; ok(v.duration); URL.revokeObjectURL(v.src); }; }
    else { ok(v.duration); URL.revokeObjectURL(v.src); }
  };
  v.onerror = () => ok(0);
});
function vidReady(blob, dur) {
  if (dur < VIDEO_MIN_SEC) return toast(`Відео має тривати щонайменше ${VIDEO_MIN_SEC} секунд (зараз ${Math.round(dur)} с)`);
  if (blob.size > VID_MAX_BYTES * 1.5) return toast('Відео завелике. Запиши коротше або прямо тут, через камеру');
  vidBlob = blob; vidDur = Math.round(dur);
  const pv = $('#vidPrev'); pv.src = URL.createObjectURL(blob); pv.hidden = false;
  $('#vidSend').hidden = false; $('#vidSend').textContent = `Надіслати викладачу (${vidDur} с)`;
}
document.addEventListener('click', e => {
  if (!e.target.closest('[data-vidopen]')) return;
  vidReset(); $('#vidDlg').showModal();
});
$('#vidDlg').addEventListener('close', () => { vidRec?.stop(); vidReset(); });
$('#vidRec').onclick = async () => {
  if (vidRec) return vidRec.stop();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Цей браузер не вміє записувати відео — обери готовий файл');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: true }); }
  catch { return toast('Немає доступу до камери або мікрофона'); }
  vidReset();
  const cam = $('#vidCam'); cam.srcObject = stream; cam.hidden = false;
  const mime = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  const r = vidRec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 500000, audioBitsPerSecond: 48000 }), chunks = [], t0 = Date.now();
  r.ondataavailable = ev => ev.data.size && chunks.push(ev.data);
  const tick = setInterval(() => {
    const sec = (Date.now() - t0) / 1000 | 0;
    $('#vidTimer').hidden = false;
    $('#vidTimer').textContent = `⏺ ${sec / 60 | 0}:${String(sec % 60).padStart(2, '0')}${sec < VIDEO_MIN_SEC ? ` · ще ${VIDEO_MIN_SEC - sec} с до мінімуму` : ' · можна зупиняти'}`;
    if (sec >= VID_MAX_SEC && r.state === 'recording') r.stop();
  }, 250);
  r.onstop = () => {
    clearInterval(tick); stream.getTracks().forEach(t => t.stop()); cam.srcObject = null; cam.hidden = true; vidRec = null;
    $('#vidRec').textContent = '⏺ Записати ще раз';
    const sec = (Date.now() - t0) / 1000;
    if (chunks.length) vidReady(new Blob(chunks, { type: chunks[0].type || r.mimeType || 'video/webm' }), sec);
  };
  r.start(1000);
  $('#vidRec').textContent = '⏹ Зупинити запис';
};
$('#vidFile').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  if (file.size > VID_MAX_BYTES) return toast('Файл більший за 8 МБ. Запиши відгук прямо тут, через камеру — він вийде легшим');
  vidReset();
  vidReady(file, await vidDuration(file));
};
// дані — після «;base64,»: у типі відео з камери є кома («codecs=vp8,opus»), тож ділити по першій комі не можна
const blobB64 = blob => new Promise((ok, bad) => { const fr = new FileReader(); fr.onload = () => { const u = String(fr.result), i = u.indexOf(';base64,'); ok(i < 0 ? '' : u.slice(i + 8)); }; fr.onerror = () => bad(fr.error); fr.readAsDataURL(blob); });
const vidMime = m => /^video\/[\w.+-]+$/.test(String(m || '').split(';')[0]) ? String(m).split(';')[0] : 'video/webm'; // без кодеків — у data: URL кома зайва
$('#vidSend').onclick = async () => {
  if (!vidBlob || !token || !F) return;
  const btn = $('#vidSend'); btn.disabled = true;
  try {
    const b64 = await blobB64(vidBlob), n = Math.ceil(b64.length / VID_CHUNK), id = F.doc(F.collection(db, 'public', token, 'vids')).id;
    if (b64.length < vidBlob.size) throw new Error('не вдалося прочитати відео, спробуй ще раз'); // base64 завжди ~4/3 розміру файлу
    if (n > 20) throw new Error('відео завелике');
    // спершу шматки, потім картка — викладач не побачить недовантажене відео
    for (let i = 0; i < n; i++) {
      btn.textContent = `Надсилаю… ${Math.round(i / n * 100)}%`;
      await F.setDoc(F.doc(db, 'public', token, 'vidData', `${id}_${i}`), { data: b64.slice(i * VID_CHUNK, (i + 1) * VID_CHUNK) });
    }
    await F.setDoc(F.doc(db, 'public', token, 'vids', id), { status: 'new', dur: vidDur, size: vidBlob.size, mime: (vidBlob.type || 'video/webm').slice(0, 60), chunks: n, created: F.serverTimestamp() });
    $('#vidDlg').close();
    toast('🎬 Відеовідгук надіслано! Після перевірки отримаєш нагороду');
  } catch (err) { toast('Не вдалося надіслати: ' + err.message); }
  btn.disabled = false; btn.textContent = 'Надіслати викладачу';
};
// Збирає відео з шматків (шлях — public/{код}/vidData або videoReviews/{id}/data)
const vidCache = {};
async function vidUrl(path, id, n, mime) {
  if (vidCache[id]) return vidCache[id];
  const parts = [];
  for (let i = 0; i < n; i++) parts.push((await F.getDoc(F.doc(db, ...path(i)))).data()?.data || '');
  const b64 = parts.join('');
  if (b64.length < 1000) throw new Error('broken'); // зіпсоване надсилання (стара помилка з комою в типі відео)
  const blob = await (await fetch(`data:${vidMime(mime)};base64,${b64}`)).blob();
  return vidCache[id] = URL.createObjectURL(blob);
}
// Обкладинка для глобуса на сайті: кадр на ~1-й секунді, до 640 px, JPEG (~40 КБ — вміщається в картку videoReviews)
const posterFrom = url => new Promise(ok => {
  const v = document.createElement('video'), done = d => { ok(d); v.removeAttribute('src'); v.load(); };
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  v.onloadeddata = () => { v.currentTime = Math.min(1, isFinite(v.duration) ? v.duration / 2 : 1); };
  v.onseeked = () => { try { const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); done(c.toDataURL('image/jpeg', .75)); } catch { done(''); } };
  v.onerror = () => done(''); setTimeout(() => done(''), 20000);
});
// Для вже опублікованих без обкладинки — робимо один раз, коли викладач відкриває список
const posterTried = new Set();
async function ensurePoster(x) {
  if (posterTried.has(x.id)) return;
  posterTried.add(x.id);
  try {
    const meta = (await F.getDoc(F.doc(db, 'videoReviews', x.id))).data();
    if (!meta) return;
    if (!meta.poster) {
      const url = await vidUrl(i => ['videoReviews', x.id, 'data', String(i)], 'pub-' + x.id, meta.chunks, meta.mime), poster = await posterFrom(url);
      if (!poster) return;
      await F.setDoc(F.doc(db, 'videoReviews', x.id), { poster }, { merge: true });
    }
    await F.updateDoc(F.doc(db, 'public', x.token, 'vids', x.id), { posterSet: true });
  } catch {}
}
// Публікація на сайт: шматки в videoReviews/{id}/data (по одному — пакет Firestore до 10 МБ), потім картка з обкладинкою
async function publishVid(tok, id, n, parts, mime, dur, edited, posterSrc) {
  for (let i = 0; i < parts.length; i++) await F.setDoc(F.doc(db, 'videoReviews', id, 'data', String(i)), { data: parts[i] });
  const st = students[n] || {}, poster = posterSrc ? await posterFrom(posterSrc) : '';
  await F.setDoc(F.doc(db, 'videoReviews', id), { name: n.split(' ')[0], aud: st.aud || '', course: st.course || '', mime: vidMime(mime), dur: Math.round(dur) || 0, chunks: parts.length, date: iso(new Date()), ...(poster ? { poster } : {}) });
  await F.updateDoc(F.doc(db, 'public', tok, 'vids', id), { pub: true, pubChunks: parts.length, edited, posterSet: !!poster });
}
const VID_PUB_MAX = 25 * 1024 * 1024; // змонтоване відео викладача — до 25 МБ
$('#vidList').addEventListener('change', async e => {
  const inp = e.target.closest('[data-vidpubfile]'), file = inp?.files[0];
  if (!file) return;
  inp.value = '';
  const id = inp.dataset.vidpubfile, tok = inp.dataset.tok, n = nameByToken(tok), lbl = inp.closest('label');
  if (file.size > VID_PUB_MAX) return toast('Файл більший за 25 МБ — збережіть відео з меншою якістю (720p)');
  try {
    lbl.firstChild.textContent = '⏳ Публікую… ';
    const b64 = await blobB64(file);
    if (b64.length < file.size) throw new Error('не вдалося прочитати файл');
    const parts = [];
    for (let i = 0; i < b64.length; i += VID_CHUNK) parts.push(b64.slice(i, i + VID_CHUNK));
    const fileUrl = URL.createObjectURL(file);
    await publishVid(tok, id, n, parts, file.type || 'video/mp4', await vidDuration(file), true, fileUrl);
    URL.revokeObjectURL(fileUrl);
    toast(`${n}: змонтоване відео опубліковано на сайті 🌐`);
  } catch (err) { toast(errText(err)); lbl.firstChild.textContent = '🌐 Опублікувати змонтоване… '; }
});
// Викладач: список відеовідгуків у вкладці «ДЗ»
// Картка учня (дизайн B): шухляди «Оплата / Батьки / Ще» — стан живе між перерендерами
document.addEventListener('click', e => {
  const b = e.target.closest('.stu [data-drw]'); if (!b) return;
  const a = b.closest('.stu'), n = b.dataset.n, k = stuDrw[n] === b.dataset.drw ? '' : b.dataset.drw;
  stuDrw[n] = k; a.dataset.drw = k;
  a.querySelectorAll('[data-drw]:not(.stu)').forEach(x => x.classList.toggle('on', !!k && x.dataset.drw === k));
});
// Панель «ДЗ»: вкладки (чекають / перевірені / відео / усі) + пошук учня. Створюється з JS — старий кешований index теж працює
let hwV = 'new', hwQ = '';
const hwOk = n => !hwQ || n.toLowerCase().includes(hwQ);
function hwpBar() {
  let b = $('#hwpBar');
  if (!b) {
    b = document.createElement('div'); b.id = 'hwpBar'; b.className = 'hwp-bar';
    b.innerHTML = `<div class="hwp-tabs">${[['new', '⏳ Чекають'], ['done', '✅ Перевірені'], ['vid', '🎬 Відео'], ['all', 'Усі']].map(([k, t]) => `<button type="button" data-hwv="${k}">${t} <b></b></button>`).join('')}</div><label class="search stu-search hwp-q"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input placeholder="Пошук учня…" autocomplete="off" aria-label="Пошук учня"></label>`;
    $('#tab-hw').prepend(b);
    b.onclick = e => { const x = e.target.closest('[data-hwv]'); if (x) { hwV = x.dataset.hwv; renderSubs(); renderVids(); } };
    b.querySelector('input').oninput = e => { hwQ = e.target.value.trim().toLowerCase(); renderSubs(); renderVids(); };
  }
  const S = Object.values(subs), V = Object.values(vids), c = { new: S.filter(x => x.status === 'new').length + V.filter(x => x.status === 'new').length, done: S.filter(x => x.status !== 'new').length, vid: V.length, all: S.length + V.length };
  b.querySelectorAll('[data-hwv]').forEach(x => { x.classList.toggle('on', x.dataset.hwv === hwV); x.querySelector('b').textContent = c[x.dataset.hwv] || ''; });
}
const hwWhen = t => t ? new Date(ms(t)).toLocaleString('uk', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'щойно';
function renderVids() {
  const list = Object.values(vids).sort((a, b) => (b.status === 'new') - (a.status === 'new') || ms(b.created) - ms(a.created));
  const fresh = list.filter(x => x.status === 'new').length;
  if (fresh) { $('#hwCount').hidden = false; $('#hwCount').textContent = (+$('#hwCount').textContent || 0) + fresh; }
  const show = list.filter(x => (hwV === 'vid' || hwV === 'all' || (hwV === 'new' && x.status === 'new')) && hwOk(nameByToken(x.token)));
  const html = show.length ? `<h4 class="sep">🎬 Відеовідгуки${fresh ? ` · нових ${fresh}` : ''}</h4>` + show.slice(0, fresh + 20).map(x => {
    const n = nameByToken(x.token), isNew = x.status === 'new';
    const head = `<b>${esc(n)}</b> <small>🎬 ${hwWhen(x.created)} · ${x.dur} с · ${(x.size / 1048576).toFixed(1)} МБ${x.pub ? ` · 🌐 на сайті${x.edited ? ' (змонтоване)' : ''}` : x.status === 'ok' ? ' · ще не на сайті' : ''}</small>`;
    return `<div class="sub st-${x.status === 'ok' ? 'ok' : x.status === 'no' ? 'redo' : 'new'} vid-item${isNew ? '' : ' hwp-c'}">${faceOf(n)}
      <${isNew ? 'div' : 'details'} class="who">${isNew ? head : `<summary>${head}<span class="hwp-st">${VID_ST[x.status] || ''}</span></summary>`}
        <div class="sub-att">
          <button class="ghost link-btn" data-vidplay="${x.id}" data-tok="${esc(x.token)}">▶ Переглянути</button>
          <button class="ghost link-btn" data-viddl="${x.id}" data-tok="${esc(x.token)}">⬇️ Зберегти відео</button>
          ${x.status === 'new' ? `<button class="primary" data-vidok="${x.id}" data-tok="${esc(x.token)}">✅ Схвалити (+${VIDEO_XP} XP учню)</button><button class="ghost" data-vidno="${x.id}" data-tok="${esc(x.token)}">↩ Не підійшло</button>` : ''}
          ${x.status === 'ok' && !x.pub ? `<label class="ghost link-btn">🌐 Опублікувати змонтоване…<input type="file" accept="video/*" data-vidpubfile="${x.id}" data-tok="${esc(x.token)}" hidden></label>
            <button class="ghost link-btn" data-vidpuborig="${x.id}" data-tok="${esc(x.token)}">Опублікувати оригінал</button>` : ''}
          ${x.status === 'ok' && x.pub ? `<button class="ghost link-btn danger" data-vidunpub="${x.id}" data-tok="${esc(x.token)}">Прибрати з сайту</button>` : ''}
          <button class="ghost link-btn danger" data-viddel="${x.id}" data-tok="${esc(x.token)}">🗑 Видалити</button></div>
        <div class="vid-box" id="vb-${x.id}"></div></${isNew ? 'div' : 'details'}></div>`;
  }).join('') : '';
  const box = $('#vidList');
  if (box._html !== html) box.innerHTML = box._html = html;
  list.filter(x => x.pub && !x.posterSet).forEach(ensurePoster); // обкладинка для глобуса на сайті
}
$('#vidList').onclick = async e => {
  const b = e.target.closest('[data-vidplay],[data-vidok],[data-vidno],[data-vidunpub],[data-vidredo],[data-viddl],[data-vidpuborig],[data-viddel]');
  if (!b || b.disabled) return;
  const id = b.dataset.vidplay || b.dataset.vidok || b.dataset.vidno || b.dataset.vidunpub || b.dataset.vidredo || b.dataset.viddl || b.dataset.vidpuborig || b.dataset.viddel, tok = b.dataset.tok, x = vids[id + '@' + tok], n = nameByToken(tok);
  if (!x) return;
  const src = () => vidUrl(i => ['public', tok, 'vidData', `${id}_${i}`], id, x.chunks, x.mime);
  b.disabled = true;
  try {
    if (b.dataset.vidplay) {
      b.textContent = 'Завантажую…';
      try { $('#vb-' + id).innerHTML = `<video src="${await src()}" controls playsinline class="vid-player"></video>`; b.remove(); }
      catch (err) {
        if (err.message !== 'broken') throw err;
        $('#vb-' + id).innerHTML = `<p class="vid-broken">⚠️ Це відео не збереглося через технічну помилку на сайті (вже виправлено). Попросіть учня записати ще раз — нагорода його дочекається.</p>
          <button class="ghost link-btn" data-vidredo="${id}" data-tok="${esc(tok)}">📩 Попросити перезаписати</button>`;
        b.remove();
      }
      return;
    }
    if (b.dataset.vidredo) {
      await F.updateDoc(F.doc(db, 'public', tok, 'vids', id), { status: 'no' });
      notifyStudent(n, 'review', `🎬 Вибач, твоє відео не збереглося через технічну помилку на сайті — її вже виправлено. Запиши, будь ласка, ще раз: +${VIDEO_XP} XP і «Зірочка» чекають на тебе 🙏`);
      return toast(`${n}: попросили перезаписати`);
    }
    if (b.dataset.vidno) {
      await F.updateDoc(F.doc(db, 'public', tok, 'vids', id), { status: 'no' });
      notifyStudent(n, 'review', 'Відеовідгук не підійшов 🙁 Спробуй записати ще раз: 30 секунд – 2 хвилини, у тихому місці');
      return toast('Позначено «не підійшло»');
    }
    if (b.dataset.viddel) { // перше натискання — питаємо, друге (протягом 8 с) — видаляємо назавжди
      if (!await ask('Видалити відеовідгук назавжди?', x.status === 'ok' ? 'Відео зникне і з кабінету, і з сайту. Бонус учню лишиться.' : 'Відео зникне назавжди.')) return;
      b.textContent = 'Видаляю…';
      if (x.pub) { for (let i = 0; i < (x.pubChunks ?? x.chunks); i++) await F.deleteDoc(F.doc(db, 'videoReviews', id, 'data', String(i))); await F.deleteDoc(F.doc(db, 'videoReviews', id)); }
      for (let i = 0; i < x.chunks; i++) await F.deleteDoc(F.doc(db, 'public', tok, 'vidData', `${id}_${i}`));
      await F.deleteDoc(F.doc(db, 'public', tok, 'vids', id)); // картку — останньою: якщо щось обірветься, запис лишиться в списку й можна повторити
      delete vidCache[id];
      return toast('Відеовідгук видалено');
    }
    if (b.dataset.viddl) { // оригінал учня — файлом на компʼютер, щоб змонтувати
      b.textContent = '⏳ Готую файл…';
      const a = document.createElement('a'), ext = vidMime(x.mime).includes('mp4') ? 'mp4' : 'webm';
      a.href = await src(); a.download = `vidguk-${n.replace(/[^\p{L}\d]+/gu, '-')}-${x.created ? iso(new Date(ms(x.created))) : iso(new Date())}.${ext}`;
      document.body.append(a); a.click(); a.remove();
      b.textContent = '⬇️ Зберегти відео';
      return toast('Відео збережено в «Завантаження»');
    }
    if (b.dataset.vidunpub) { // прибирає лише копію на сайті; оригінал учня лишається
      for (let i = 0; i < (x.pubChunks ?? x.chunks); i++) await F.deleteDoc(F.doc(db, 'videoReviews', id, 'data', String(i)));
      await F.deleteDoc(F.doc(db, 'videoReviews', id));
      await F.updateDoc(F.doc(db, 'public', tok, 'vids', id), { pub: false });
      return toast('Прибрано з сайту (оригінал учня лишився)');
    }
    if (b.dataset.vidpuborig) { // опублікувати як є — копія шматків оригіналу
      b.textContent = 'Публікую…';
      const parts = [];
      for (let i = 0; i < x.chunks; i++) parts.push((await F.getDoc(F.doc(db, 'public', tok, 'vidData', `${id}_${i}`))).data()?.data || '');
      if (parts.join('').length < 1000) return toast('Оригінал зіпсований — опублікуйте змонтований файл');
      await publishVid(tok, id, n, parts, x.mime, x.dur, false, await src());
      return toast(`${n}: відеовідгук опубліковано на сайті`);
    }
    // схвалення: лише статус і нагорода учню; на сайт — окремою кнопкою (оригінал або змонтований файл)
    await F.updateDoc(F.doc(db, 'public', tok, 'vids', id), { status: 'ok' });
    await F.setDoc(F.doc(db, 'public', tok, 'gifts', 'video-' + id), { created: F.serverTimestamp() });
    notifyStudent(n, 'badge', `🎬 Відеовідгук схвалено! +${VIDEO_XP} XP і персонаж «Зірочка» ⭐ — вдягни його у вкладці «Персонаж»`);
    toast(`${n}: схвалено, бонус нараховано. Тепер можна зберегти відео, змонтувати й опублікувати`);
  } catch (err) { toast(errText(err)); }
  finally { b.disabled = false; }
};

// ---------- ДЗ: учень здає (текст, посилання, файл), викладач перевіряє ----------
const safeUrl = u => /^https?:\/\/\S+$/i.test(u || '') ? u : '';
const ST_LABEL = { new: '⏳ На перевірці', ok: '✅ Зараховано', redo: '↩ Треба доопрацювати' };
const subLine = x => `<div class="sub-line st-${x.status}"><b>${ST_LABEL[x.status] || ''}${x.score != null ? ` · оцінка ${esc(x.score)}` : ''}</b>
  <small class="muted">${x.created ? new Date(ms(x.created)).toLocaleDateString('uk', { day: 'numeric', month: 'short' }) : ''}${x.file ? ' · 📎 ' + esc(x.file) : ''}${safeUrl(x.link) ? ' · 🔗 посилання' : ''}</small>
  ${x.comment ? `<p>💬 ${esc(x.comment)}</p>` : ''}</div>`;
const readData = file => new Promise((ok, bad) => {
  if (file.size > 650000) return bad(new Error('файл завеликий (до 650 КБ). Завантаж його на Google Диск і додай посилання'));
  const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => bad(r.error); r.readAsDataURL(file);
});
$('#meHw').onclick = e => {
  const b = e.target.closest('[data-submit]');
  if (!b) return;
  const f = $('#subForm'), note = (me.notes || []).find(x => x.date === b.dataset.submit), w = (me.works || []).find(x => x.id === b.dataset.submit);
  f.dataset.hw = b.dataset.submit;
  $('#subTask').textContent = w ? `${WORK[w.type]?.[1] || 'Робота'}: ${w.topic || ''}${w.task ? '\n' + w.task : ''}` : note?.homework || '';
  const dr = meDrafts[b.dataset.submit];
  if (dr) { f.elements['text'].value = dr.text || ''; f.elements['link'].value = dr.link || ''; }
  if (typeof glApply === 'function') glApply($('#subDlg'));
  $('#subDlg').showModal();
};
$('#subForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, el = f.elements, text = el['text'].value.trim().slice(0, 20000), link = el['link'].value.trim().slice(0, 500), file = el['file'].files[0];
  if (link && !safeUrl(link)) return toast('Посилання має починатися з https://');
  if (!text && !link && !file) return toast('Додай відповідь, посилання або файл');
  if (!token || !F) return;
  const btn = f.querySelector('button.btn');
  btn.disabled = true;
  try {
    const data = file ? (file.type.startsWith('image/') ? await compress(file) : await readData(file)) : '';
    const id = F.doc(F.collection(db, 'public', token, 'subs')).id, bt = F.writeBatch(db);
    if (data) bt.set(F.doc(db, 'public', token, 'subData', id), { data });
    bt.set(F.doc(db, 'public', token, 'subs', id), { hw: f.dataset.hw, text, link, file: file ? file.name.slice(0, 200) : '', status: 'new', created: F.serverTimestamp() });
    if (meDrafts[f.dataset.hw]) bt.delete(F.doc(db, 'public', token, 'drafts', f.dataset.hw));
    await bt.commit();
    $('#subDlg').close(); f.reset();
    toast(isWork(f.dataset.hw) ? 'Роботу надіслано на перевірку 📬' : 'ДЗ надіслано на перевірку 📬');
  } catch (err) { toast('Не вдалося надіслати: ' + err.message); }
  btn.disabled = false;
};

// токен → імʼя: індекс перебудовується, коли прийшов новий знімок students (новий обʼєкт)
let tokIdx = null, tokSrc = null;
const tokIndex = () => {
  if (tokSrc !== students) { tokSrc = students; tokIdx = { t: {}, p: {} }; for (const [n, st] of Object.entries(students)) { if (st.token) tokIdx.t[st.token] ??= n; if (st.ptok) tokIdx.p[st.ptok] ??= n; } }
  return tokIdx;
};
const nameByToken = tok => tokIndex().t[tok] || 'Учень';
const nameByPtok = tok => tokIndex().p[tok] || 'учня';
function renderSubs() {
  const list = Object.values(subs).sort((a, b) => (b.status === 'new') - (a.status === 'new') || ms(b.created) - ms(a.created));
  const fresh = list.filter(x => x.status === 'new').length;
  $('#hwCount').hidden = !fresh;
  $('#hwCount').textContent = fresh; // renderVids далі додає нові відеовідгуки
  hwpBar();
  const show = list.filter(x => (hwV === 'all' || (hwV === 'new' ? x.status === 'new' : hwV === 'done' && x.status !== 'new')) && hwOk(nameByToken(x.token)));
  const newV = Object.values(vids).some(x => x.status === 'new' && hwOk(nameByToken(x.token)));
  $('#subsList').innerHTML = !list.length && hwV !== 'vid' ? '<p class="empty">Поки ніхто не здав ДЗ. Учні надсилають його з кабінету: вкладка «Домашні».</p>'
    : hwV === 'vid' ? '' : !show.length ? (hwV === 'new' && !newV ? `<p class="empty">Усе перевірено 🎉 Нових робіт немає.</p>` : hwV === 'new' ? '' : '<p class="empty">Нічого не знайдено.</p>')
    : (show.length ? `<h4 class="sep">📝 Домашні та роботи · ${show.length}</h4>` : '') + show.slice(0, fresh + 40).map(x => {
    const n = nameByToken(x.token), w = isWork(x.hw) ? students[n]?.works?.[x.hw] : null, task = w ? w.task : notes[`${x.hw}_${n}`]?.homework, url = safeUrl(x.link), isNew = x.status === 'new';
    const head = `<b>${esc(n)}</b> <small>здано ${hwWhen(x.created)} · ${isWork(x.hw) ? `${WORK[x.hw[0]][0]} ${WORK[x.hw[0]][1]}${w ? ': ' + esc(w.topic || '') : ''}` : `ДЗ від ${longDate(x.hw)}`}</small>`;
    return `<div class="sub st-${x.status}${isNew ? '' : ' hwp-c'}">
      ${faceOf(n)}
      <${isNew ? 'div' : 'details'} class="who">${isNew ? head : `<summary>${head}<span class="hwp-st">${ST_LABEL[x.status]}${x.score != null ? ` · ${esc(x.score)}${w ? '/' + (w.max || 12) : ''}` : ''}</span></summary>`}
        ${task ? `<p class="nprev">Завдання: ${esc(task)}</p>` : ''}
        ${x.text ? `<p class="sub-text">${linkify(x.text)}</p>` : ''}
        <div class="sub-att">${url ? `<a class="ghost link-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">🔗 Відкрити посилання</a>` : ''}
          ${x.file ? `<button class="ghost link-btn" data-file="${x.id}" data-tok="${esc(x.token)}" data-fname="${esc(x.file)}">📎 ${esc(x.file)}</button>` : ''}</div>
        ${!isNew && x.comment ? `<p class="sub-res">💬 ${esc(x.comment)}</p>` : ''}
      </${isNew ? 'div' : 'details'}>
      ${x.status === 'new' ? `<form class="review" data-sub="${x.id}" data-tok="${esc(x.token)}">
        ${isWork(x.hw) ? `<input name="score" type="number" min="0" max="${w?.max || 100}" step="0.5" placeholder="Бали${w ? ' з ' + (w.max || 12) : ''}" aria-label="Бали" class="score-in">` : ''}
        <input name="comment" maxlength="500" placeholder="Коментар учню (необов'язково)" aria-label="Коментар">
        <button class="ghost" data-st="redo">↩ Доопрацювати</button><button class="primary" data-st="ok">✅ Зарахувати</button></form>` : ''}
    </div>`;
  }).join('');
}
$('#subsList').onsubmit = e => {
  e.preventDefault();
  const f = e.target, st = e.submitter?.dataset.st || 'ok', comment = f.elements['comment'].value.trim().slice(0, 500), n = nameByToken(f.dataset.tok);
  const sc = f.elements['score']?.value, sx = subs[f.dataset.sub + '@' + f.dataset.tok], wk = isWork(sx?.hw) ? sx.hw : null;
  run(F.updateDoc(F.doc(db, 'public', f.dataset.tok, 'subs', f.dataset.sub), { status: st, comment, reviewed: F.serverTimestamp(), ...(sc !== undefined && sc !== '' ? { score: +sc } : {}) }).then(() => {
    const what = wk ? WORK[wk[0]][1] : 'ДЗ', xp = wk ? XP[WORK[wk[0]][2]] : XP.hw;
    notifyStudent(n, 'review', st === 'ok' ? `${wk ? { p: 'Практичну роботу', e: 'Екзаменаційну роботу' }[wk[0]] : 'ДЗ'} зараховано ✅ +${xp} XP${sc ? ` · оцінка ${sc}` : ''}${comment ? ` · ${comment}` : ''}` : `${what}: треба доопрацювати ↩${comment ? `: ${comment}` : ''}`);
    toast(`${n}: ${ST_LABEL[st].toLowerCase()}`);
    // 👾 екзамен зараховано = бос переможений: одразу пропонуємо сертифікат курсу
    if (st === 'ok' && wk?.[0] === 'e' && certDue(n)) setTimeout(() => { if (confirm(`👾 ${n} переміг(ла) фінального боса!\nВидати сертифікат курсу «${students[n].course || 'без курсу'}»?`)) openCertIssue(n); }, 400);
  }));
};
// Екзамен зараховано, а сертифіката за поточний курс ще немає
function certDue(n) {
  const st = students[n] || {}, tok = st.token;
  if (!tok || (st.certs || []).some(c => c.course === (st.course || ''))) return false;
  return Object.values(subs).some(x => x.token === tok && x.status === 'ok' && isWork(x.hw) && x.hw[0] === 'e');
}
$('#subsList').onclick = e => subFile(e.target.closest('[data-file]'));
function subFile(b) {
  if (!b) return;
  run(F.getDoc(F.doc(db, 'public', b.dataset.tok, 'subData', b.dataset.file)).then(d => {
    const data = d.data()?.data;
    if (typeof data !== 'string' || !data.startsWith('data:')) return toast('Файл не знайдено');
    const a = document.createElement('a'); a.href = data; a.download = b.dataset.fname || 'dz'; a.click();
  }));
}
// 📚 Усі ДЗ учня одним списком (і роботи): що задано, що здано, оцінка, коментар, відповідь
let hwAllF = 'all';
function openHwAll(n) {
  const st = students[n] || {}, today = tzParts(BASE_TZ, Date.now()).date, byHw = {}, tries = {};
  for (const x of Object.values(subs)) if (x.token && x.token === st.token) { tries[x.hw] = (tries[x.hw] || 0) + 1; if (!byHw[x.hw] || ms(x.created) > ms(byHw[x.hw].created)) byHw[x.hw] = x; }
  const last = notesOf(n).reduce((a, x) => x.date > a ? x.date : a, ''); // ДЗ з останнього уроку ще не прострочене
  const items = [...notesOf(n).filter(x => x.homework).map(x => ({ id: x.date, date: x.date, ic: '📚', title: x.topic || 'Домашнє завдання', task: x.homework })),
    ...Object.entries(st.works || {}).map(([id, w]) => ({ id, date: w.date || '', ic: WORK[w.type]?.[0] || '🛠', title: `${WORK[w.type]?.[1] || 'Робота'}${w.topic ? ': ' + w.topic : ''}`, task: w.task || '', max: w.max || 12 }))]
    .map(x => ({ ...x, sub: byHw[x.id], n: tries[x.id] || 0, k: byHw[x.id]?.status || (x.date >= last ? 'wait' : 'none') })).sort((a, b) => b.date.localeCompare(a.date));
  const cnt = k => items.filter(x => k === 'all' || x.k === k).length;
  const F_ = [['all', 'Усі'], ['none', '❌ Не здано'], ['new', '⏳ На перевірці'], ['redo', '↩ Доопрацювати'], ['ok', '✅ Зараховано']];
  const list = items.filter(x => hwAllF === 'all' || x.k === hwAllF);
  const dlg = $('#hwAllDlg') || Object.assign(document.createElement('dialog'), { id: 'hwAllDlg', className: 'ts-dlg pf-dlg' });
  if (!dlg.isConnected) { document.body.append(dlg); dlg.addEventListener('click', e => {
    const f = e.target.closest('[data-hwf]'); if (f) { hwAllF = f.dataset.hwf; return openHwAll(dlg.dataset.n); }
    subFile(e.target.closest('[data-file]'));
  }); }
  dlg.dataset.n = n;
  const pct = items.length ? Math.round(items.filter(x => x.sub).length / items.length * 100) : 0;
  dlg.innerHTML = `<form method="dialog" class="pf hwa">
    <header class="pf-hd">${faceOf(n)}<div><h3>📚 Домашні завдання</h3><p>${esc(n)} · задано ${items.length}, здано ${items.filter(x => x.sub).length} (${pct}%)</p></div><button class="x" value="close" aria-label="Закрити">✕</button></header>
    <div class="hwa-f">${F_.map(([k, t]) => `<button type="button" class="${hwAllF === k ? 'on' : ''}" data-hwf="${k}">${t} <b>${cnt(k)}</b></button>`).join('')}</div>
    ${list.length ? `<ol class="hwa-l">${list.map(x => { const s = x.sub, url = s && safeUrl(s.link);
      return `<li class="hwa-${x.k}"><div class="hwa-top"><time>${x.date ? shortDate(x.date) : '—'}</time><b>${x.ic} ${esc(x.title)}</b>
        <span class="hwa-st">${s ? ST_LABEL[s.status] || '' : x.k === 'wait' ? '🕒 Ще не здано' : '❌ Не здано'}${s?.score != null ? ` · ${esc(s.score)}${x.max ? ' з ' + x.max : ''}` : ''}</span></div>
        ${x.task ? `<p class="hwa-task">${linkify(x.task, true)}</p>` : ''}
        ${s ? `<details><summary>Здано ${new Date(ms(s.created)).toLocaleString('uk', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${x.n > 1 ? ` · спроб: ${x.n}` : ''}${s.comment ? ' · є коментар' : ''}</summary>
          ${s.text ? `<p class="sub-text">${linkify(s.text)}</p>` : ''}
          <div class="sub-att">${url ? `<a class="ghost link-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">🔗 Посилання</a>` : ''}${s.file ? `<button type="button" class="ghost link-btn" data-file="${s.id}" data-tok="${esc(s.token)}" data-fname="${esc(s.file)}">📎 ${esc(s.file)}</button>` : ''}</div>
          ${s.comment ? `<p class="hwa-com">💬 ${esc(s.comment)}</p>` : ''}</details>` : ''}</li>`; }).join('')}</ol>`
      : `<p class="pf-mute">${items.length ? 'У цьому фільтрі порожньо' : 'Учневі ще не задавали домашніх завдань'}</p>`}
  </form>`;
  if (!dlg.open) dlg.showModal();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-hwall]'); if (b && isTeacher) { e.preventDefault(); hwAllF = 'all'; $('#profDlg')?.open && $('#profDlg').close(); openHwAll(b.dataset.hwall); } });
document.addEventListener('keydown', e => { const b = e.target.closest?.('.pf-kpi-go'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); b.click(); } });

// ---------- Медалі: видача викладачем ----------
function openAwards(n) {
  const dlg = $('#awardDlg'), own = new Set(students[n]?.badges || []);
  dlg.dataset.name = n;
  $('#awardTitle').textContent = `Медалі: ${n}`;
  $('#awardGrid').innerHTML = [...new Set(MEDALS.filter(m => m[3] !== 'Автоматичні').map(m => m[3]))].map(c => `<p class="muted small cat">${c}</p>
    <div class="medals">${BADGES.filter(b => MEDAL[b].c === c).map(b => medalHtml(b, own.has(b) ? 'on' : 'lock', 'button', ` data-medal="${esc(b)}"`)).join('')}</div>`).join('');
  if (!dlg.open) dlg.showModal();
}
$('#awardGrid').onclick = e => {
  const b = e.target.closest('[data-medal]');
  if (!b) return;
  const n = $('#awardDlg').dataset.name, m = b.dataset.medal, has = (students[n]?.badges || []).includes(m);
  run(F.setDoc(F.doc(db, 'students', n), { badges: has ? F.arrayRemove(m) : F.arrayUnion(m), ...(has ? {} : { praisedAt: iso(new Date()) }) }, { merge: true }).then(() => {
    if (!has) { notifyStudent(n, 'badge', `Нова медаль: ${m} (+${XP.medal} XP)`); toast(`${n} отримує медаль ${m}`); }
  }));
};

// ---------- Сертифікати: викладач позначає завершений курс → сертифікат створюється сам ----------
const COURSES = ['Розробка ігор у Scratch', 'Розробка ігор у Roblox Studio', 'Розробка ігор у Kodu Game Lab', 'Розробка ігор у Construct 3',
  'Відеомонтаж у CapCut', 'Створення сайтів на Wix', 'Створення сайтів на WordPress', 'Створення сайтів: HTML, CSS, JavaScript', 'Веб-дизайн у Figma',
  'Штучний інтелект', '3D-моделювання в Tinkercad', 'Arduino в Tinkercad', "Комп'ютерна грамотність (базова інформатика)",
  'Програмування на Python', 'Програмування на C++', 'Графічний дизайн'];
$('#courses').innerHTML = COURSES.map(c => `<option value="${esc(c)}">`).join('');
// Вибір курсу — плитками (усі курси видно завжди; datalist з підставленим поточним курсом показував лише його)
const CI_IC = [['Scratch', '🐱'], ['Roblox', '🧱'], ['Kodu', '🤖'], ['Construct', '🕹️'], ['CapCut', '🎬'], ['Wix', '🌐'], ['WordPress', '📰'], ['HTML', '💻'], ['Figma', '🎨'],
  ['інтелект', '🧠'], ['3D', '🧊'], ['Arduino', '🔌'], ['грамотність', '🖱️'], ['Python', '🐍'], ['C++', '➕'], ['дизайн', '✏️']];
const ciIc = c => (CI_IC.find(([k]) => c.includes(k)) || [, '🎓'])[1];
function certPreview() {
  const f = $('#certForm'), n = f.dataset.name, pick = f.querySelector('[name=pick]:checked')?.value || '';
  const other = pick === '__other', inp = f.elements['course'];
  inp.hidden = !other; inp.required = other;
  const course = (other ? inp.value.trim() : pick) || 'Назва курсу';
  $('#certPrev').innerHTML = certSvg(n, { course, date: iso(new Date()), lessons: progress(recordsBy()[n] || []).present });
}
function openCertIssue(n) {
  const f = $('#certForm'), st = students[n] || {}, certs = st.certs || [], done = new Set(certs.map(c => c.course));
  f.reset(); f.dataset.name = n;
  $('#certWho').textContent = n;
  const les = progress(recordsBy()[n] || []).present;
  $('#certMeta').textContent = `${les} ${plural(les, 'урок', 'уроки', 'уроків')} пройдено${certs.length ? ` · уже ${certs.length} ${plural(certs.length, 'сертифікат', 'сертифікати', 'сертифікатів')}` : ''}`;
  const cur = COURSES.includes(st.course) ? st.course : '';
  const list = cur ? [cur, ...COURSES.filter(c => c !== cur)] : COURSES; // поточний курс — першим і вибраним
  $('#certPick').innerHTML = list.map((c, i) => `<label class="ci-opt${c === cur ? ' cur' : ''}${done.has(c) ? ' done' : ''}"><input type="radio" name="pick" value="${esc(c)}"${(cur ? c === cur : i === 0) ? ' checked' : ''}>
      <span>${ciIc(c)} ${esc(c)}${c === cur ? '<em>зараз</em>' : done.has(c) ? '<em>✓ виданий</em>' : ''}</span></label>`).join('')
    + `<label class="ci-opt ci-own"><input type="radio" name="pick" value="__other"><span>✏️ Інший курс</span></label>`;
  $('#certList').innerHTML = certs.length ? `<p class="ci-lbl">Уже видані</p><div class="ci-thumbs">${certs.map((c, i) => `<button type="button" class="ci-th" data-showcert="${i}">${certSvg(n, c)}<small>${esc(c.course)} · ${longDate(c.date)}</small></button>`).join('')}</div>` : '';
  certPreview();
  $('#certIssue').showModal();
}
$('#certForm').addEventListener('change', certPreview);
$('#certForm').addEventListener('input', e => { if (e.target.name === 'course') certPreview(); });
$('#certList').onclick = e => { const b = e.target.closest('[data-showcert]'), n = $('#certForm').dataset.name; if (b) openCert(n, students[n].certs[+b.dataset.showcert]); };
$('#certForm').onsubmit = e => {
  e.preventDefault();
  const pick = e.target.querySelector('[name=pick]:checked')?.value || '';
  const n = e.target.dataset.name, course = (pick === '__other' ? e.target.elements['course'].value : pick).trim().slice(0, 80);
  if (!course) return;
  const cert = { course, date: iso(new Date()), lessons: progress(recordsBy()[n] || []).present };
  run(F.setDoc(F.doc(db, 'students', n), { certs: F.arrayUnion(cert) }, { merge: true }).then(() => {
    notifyStudent(n, 'cert', `Вітаю! Ти завершив(ла) курс «${course}» — сертифікат уже в кабінеті 🎓`);
    $('#certIssue').close(); e.target.reset();
    openCert(n, cert);
  }));
};
const certNo = (n, c) => 'BS-' + [...`${n}|${c.course}|${c.date}`].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7).toString(36).toUpperCase().padStart(7, '0');
function certSvg(n, c) {
  const F1 = "font-family=\"Unbounded, 'Segoe UI', Arial, sans-serif\"", F2 = "font-family=\"Onest, 'Segoe UI', Arial, sans-serif\"";
  const nameSize = n.length > 22 ? 44 : 60, len = c.course.length + 2, courseSize = len > 40 ? 26 : len > 30 ? 30 : 36; // довгі назви не вилазять за рамку
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1123 794" width="1123" height="794">
  <defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F6BFF"/><stop offset=".5" stop-color="#7A4DFF"/><stop offset="1" stop-color="#12C2A0"/></linearGradient>
  <radialGradient id="cm" cx=".35" cy=".3"><stop offset="0" stop-color="#FFF3B0"/><stop offset=".6" stop-color="#FFD23F"/><stop offset="1" stop-color="#C98B00"/></radialGradient></defs>
  <rect width="1123" height="794" fill="#fff"/>
  <path d="M0 0H1123V150Q560 230 0 120Z" fill="url(#cg)" opacity=".08"/>
  <rect x="26" y="26" width="1071" height="742" rx="30" fill="none" stroke="url(#cg)" stroke-width="10"/>
  <rect x="50" y="50" width="1023" height="694" rx="20" fill="none" stroke="#D9DFF5" stroke-width="2"/>
  <rect x="526" y="76" width="70" height="70" rx="22" fill="url(#cg)"/>
  <text x="561" y="124" text-anchor="middle" ${F1} font-size="38" font-weight="700" fill="#fff">B</text>
  <text x="561" y="182" text-anchor="middle" ${F2} font-size="20" font-weight="700" letter-spacing="8" fill="#4A5578">BALAN STUDY</text>
  <text x="561" y="270" text-anchor="middle" ${F1} font-size="66" font-weight="700" fill="url(#cg)">СЕРТИФІКАТ</text>
  <text x="561" y="322" text-anchor="middle" ${F2} font-size="24" fill="#4A5578">цим підтверджується, що</text>
  <text x="561" y="${400 + (60 - nameSize) / 3}" text-anchor="middle" ${F1} font-size="${nameSize}" font-weight="700" fill="#0F1733">${esc(n)}</text>
  <path d="M311 428H811" stroke="#D9DFF5" stroke-width="2"/>
  <text x="561" y="476" text-anchor="middle" ${F2} font-size="24" fill="#4A5578">успішно завершив(ла) курс</text>
  <text x="561" y="534" text-anchor="middle" ${F1} font-size="${courseSize}" font-weight="700" fill="#3D5AFE">«${esc(c.course)}»</text>
  ${c.lessons ? `<text x="561" y="578" text-anchor="middle" ${F2} font-size="20" fill="#4A5578">${c.lessons} ${plural(c.lessons, 'заняття', 'заняття', 'занять')} індивідуально 1:1</text>` : ''}
  <circle cx="561" cy="660" r="48" fill="url(#cm)" stroke="#C98B00" stroke-width="4"/><text x="561" y="676" text-anchor="middle" font-size="44">🎓</text>
  <text x="150" y="650" ${F2} font-size="18" fill="#4A5578">Дата видачі</text>
  <text x="150" y="680" ${F2} font-size="22" font-weight="700" fill="#0F1733">${longDate(c.date)} ${c.date.slice(0, 4)}</text>
  <text x="973" y="650" text-anchor="end" ${F2} font-size="18" fill="#4A5578">Номер</text>
  <text x="973" y="680" text-anchor="end" ${F2} font-size="22" font-weight="700" fill="#0F1733">${certNo(n, c)}</text>
</svg>`;
}
function openCert(n, c) {
  if (!c) return;
  $('#certBox').innerHTML = certSvg(n, c);
  $('#certDl').onclick = () => downloadPng(certSvg(n, c), `Сертифікат ${n} — ${c.course}.png`);
  $('#certDlg').showModal();
}
async function downloadPng(svg, file) {
  try {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = 2246; cv.height = 1588;
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = file; a.click();
  } catch (e) { toast('Не вдалося зберегти: ' + e.message); }
}

// ---------- Сповіщення ----------
// Викладач пише в public/{код}/notifs: ДЗ, медаль, перевірка ДЗ, сертифікат. Чат і рівень беруться з наявних даних.
function notifyStudent(n, type, text) {
  const tok = students[n]?.token;
  if (tok) run(F.addDoc(F.collection(db, 'public', tok, 'notifs'), { type, text: text.slice(0, 300), created: F.serverTimestamp() }));
}
const N_ICON = { sched: '📅', hw: '📚', badge: '🏅', review: '📝', cert: '🎓', contest: '🏆', report: '📊', proj: '🚀' }, N_GO = { proj: 'me-comm', sched: 'me-home', hw: 'me-hw', badge: 'me-awards', review: 'me-hw', cert: 'me-awards', contest: 'me-home', report: 'me-home' };
function feed() {
  const out = [];
  if (me) {
    for (const [id, c] of refFriends(refCode(token))) if (c.result === 'yes') out.push({ id: 'ref' + id, t: Date.parse(c.date + 'T12:00'), icon: '🎉', text: `${c.student} почав(ла) займатися — тобі +${money(REF_BONUS)}!`, go: 'me-friends' });
    if (nikFor() && !meGifts[nikId()]) { const ev = giftEv(); out.push({ id: ev.id, t: Date.parse(ev.from + 'T08:00'), icon: ev.ic, text: ev.hi + ' Відкрий його на «Огляді»', go: 'me-home' }); }
    for (const [id, x] of Object.entries(meNotifs)) out.push({ id, t: ms(x.created), icon: N_ICON[x.type] || '🔔', text: x.text, go: N_GO[x.type] || 'me-home' });
    for (const [id, m] of Object.entries(meMsgs)) if (m.by === 'teacher') out.push({ id, t: ms(m.created), icon: '💬', text: `Викладач: ${msgText(m)}`, go: 'me-chat' });
  } else if (isTeacher) {
    for (const [id, m] of Object.entries(msgs)) if (m.by === 'student') out.push({ id, t: ms(m.created), icon: '💬', text: `${nameByToken(m.token)}: ${msgText(m)}`, go: 'tab:chats', chat: nameByToken(m.token) });
    else if (m.by === 'parent') { const n = nameByPtok(m.token.slice(2)); out.push({ id, t: ms(m.created), icon: '👪', text: `Батьки ${n}: ${msgText(m)}`, go: 'tab:chats', chat: 'g:' + n }); }
    for (const x of Object.values(subs)) out.push({ id: x.id, t: ms(x.created), icon: '📬', text: `${nameByToken(x.token)} здав(ла) ДЗ`, go: 'tab:hw' });
    for (const [id, r] of Object.entries(requests)) out.push({ id, t: ms(r.created), icon: '📝', text: `Заявка: ${r.name}, ${shortSlot(`${r.date} ${r.hour}`)}`, go: 'tab:requests' });
    for (const x of realRatings()) out.push({ id: 'r' + x.id + x.token, t: ms(x.created), icon: '⭐', text: `${nameByToken(x.token)} оцінив(ла) урок ${shortDay(x.date)}: ${'★'.repeat(x.stars)}${x.comment ? ' · ' + x.comment : ''}`, go: 'tab:stats' });
    for (const x of Object.values(spins)) out.push({ id: x.id + x.token, t: ms(x.created), icon: '🎡', text: `${nameByToken(x.token)} виграв(ла): ${PRIZES[x.prize]?.t || ''}`, go: 'tab:students' });
  }
  if (typeof pjFeed === 'function') out.push(...pjFeed());
  return out.sort((a, b) => b.t - a.t).slice(0, 60);
}
const seenKey = () => 'rozklad-seen-' + (me ? token : 'teacher');
const getSeen = () => { try { return +localStorage.getItem(seenKey()) || 0; } catch { return 0; } };
const loadedAt = Date.now(), pushed = new Set();
function renderBell() {
  const items = feed(), seen = getSeen(), unread = items.filter(x => x.t > seen).length;
  $('#bell').hidden = !me && !isTeacher;
  $('#bellCount').hidden = !unread;
  $('#bellCount').textContent = unread > 9 ? '9+' : unread;
  if ($('#notifDlg').open) {
    $('#notifList').innerHTML = items.length ? items.map((x, i) => `<button class="nitem${x.t > (+$('#notifDlg').dataset.seen || 0) ? ' new' : ''}" data-i="${i}">
      <span>${x.icon}</span><span><b>${esc(x.text)}</b><small>${x.t ? new Date(x.t).toLocaleString('uk', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</small></span></button>`).join('')
      : '<p class="empty">Поки сповіщень немає</p>';
    $('#notifOn').hidden = !('Notification' in window) || Notification.permission !== 'default';
  }
  // нове після відкриття сторінки → спливашка, а якщо вкладка у фоні — системне сповіщення
  for (const x of items) {
    if (x.t <= loadedAt || pushed.has(x.id)) continue;
    pushed.add(x.id);
    if (document.visibilityState === 'visible') toast(`${x.icon} ${x.text}`);
    else systemNotify(`${x.icon} ${x.text}`, x.id);
  }
  // новий рівень учня
  if (me && token) {
    const lvl = myGrowth().lvl, k = 'rozklad-lvl-' + token;
    let was = 0; try { was = +localStorage.getItem(k) || 0; } catch {}
    if (lvl > was) {
      // перші секунди дані ще догружаються — рівень лише запам'ятовуємо, без вітання
      if (was && Date.now() - loadedAt > 6000) { toast(`🎉 Новий рівень ${lvl}! Ти тепер ${rank(lvl)}`); systemNotify(`🎉 Новий рівень ${lvl}!`, 'lvl' + lvl); }
      try { localStorage.setItem(k, lvl); } catch {}
    }
  }
}
function systemNotify(body, tag) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const opt = { body, tag, icon: 'icon-192.png', badge: 'icon-192.png' };
  navigator.serviceWorker?.getRegistration().then(r => r ? r.showNotification('Balan Study', opt) : new Notification('Balan Study', opt)).catch(() => {});
}
function askNotif() {
  if (!('Notification' in window)) return toast('Цей браузер не підтримує сповіщення. На iPhone спершу додай сайт на головний екран');
  if (Notification.permission === 'denied') return toast('Сповіщення заблоковані — дозволь їх у налаштуваннях браузера для цього сайту');
  Notification.requestPermission().then(p => { if (p === 'granted') systemNotify('Сповіщення увімкнено 👌', 'hello'); render(); });
}
$('#bell').onclick = () => {
  const dlg = $('#notifDlg'), items = feed();
  dlg.dataset.seen = getSeen();
  try { localStorage.setItem(seenKey(), Math.max(getSeen(), ...items.map(x => x.t), 0)); } catch {}
  dlg.showModal();
  render();
};
$('#notifOn').onclick = askNotif;
$('#notifList').onclick = e => {
  const b = e.target.closest('[data-i]');
  if (!b) return;
  const x = feed()[+b.dataset.i];
  $('#notifDlg').close();
  if (!x) return;
  if (x.chat) { chatName = x.chat; openChat(); }
  if (x.go.startsWith('tab:')) { setView(x.go); if (matchMedia('(min-width: 761px)').matches) $('#panel').scrollIntoView(); return; }
  setView(x.go === 'me-chat' ? 'chat' : 'profile');
  if (x.go !== 'me-chat') showTab($('#me .tabs'), x.go);
  if (matchMedia('(min-width: 761px)').matches) $('#me').scrollIntoView();
};

// ---------- Відгуки: учень оцінює урок 1–5 зірок, викладач бачить середнє в статистиці ----------
const shortDay = d => parseIso(d).toLocaleDateString('uk', { day: 'numeric', month: 'short' });
const avgRating = list => ({ rate: list.length ? list.reduce((a, x) => a + x.stars, 0) / list.length : 0, rated: list.length });
console.assert(avgRating([{ stars: 5 }, { stars: 4 }]).rate === 4.5 && avgRating([]).rate === 0, 'avgRating()');
// Оцінка дня у «Відмітках» (якщо уроків кілька — остання)
const rateOf = (n, date) => Object.values(ratings).filter(x => x.token === students[n]?.token && x.date === date).sort((a, b) => ms(b.created) - ms(a.created))[0];
const starsHtml = n => `<span class="rev-stars" aria-label="${n} з 5">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
const revSeen = () => { try { return +localStorage.getItem('rozklad-rev-seen') || 0; } catch { return 0; } };
function renderNewRevs() {
  const list = realRatings().filter(x => ms(x.created) > revSeen()).sort((a, b) => ms(b.created) - ms(a.created));
  const box = $('#newRevs');
  box.hidden = !list.length;
  if (!list.length) return;
  box.innerHTML = `<div class="nr-head"><b>⭐ ${list.length === 1 ? 'Новий відгук' : `Нові відгуки · ${list.length}`}</b><button class="ghost link-btn" data-revseen>Прочитано ✓</button></div>
    ${list.slice(0, 5).map(x => { const n = nameByToken(x.token); return `<div class="nr">${faceOf(n)}<div>
      <p><b>${esc(n)}</b> ${starsHtml(x.stars)} <small class="muted">урок ${shortDay(x.date)} · ${new Date(ms(x.created)).toLocaleString('uk', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></p>
      ${x.comment ? `<blockquote>${esc(x.comment)}</blockquote>` : '<small class="muted">без коментаря</small>'}</div></div>`; }).join('')}
    ${list.length > 5 ? `<p class="muted small">Ще ${list.length - 5} — у «Статистиці»</p>` : ''}`;
}
$('#newRevs').onclick = e => {
  if (!e.target.closest('[data-revseen]')) return;
  try { localStorage.setItem('rozklad-rev-seen', Math.max(...Object.values(ratings).map(x => ms(x.created)), Date.now())); } catch {}
  render();
};
const REVIEW_MIN = 40; // коротші коментарі («ок», «супер») не дають XP і не йдуть на сайт
const revId = x => refCode(x.token) + '_' + x.id; // без коду кабінету в id
const revOk = x => x.stars === 5 && (x.comment || '').trim().length >= REVIEW_MIN;
function syncReviews() {
  if (!reviewsPub) return; // чекаємо, поки завантажиться reviews/, щоб не перезаписувати зайве
  for (const x of realRatings()) {
    if (!revOk(x) || !students[nameByToken(x.token)]) continue;
    const id = revId(x), cur = reviewsPub[id] || {};
    const data = { name: nameByToken(x.token).split(' ')[0], text: x.comment.trim().slice(0, 300), date: x.date, stars: 5, aud: students[nameByToken(x.token)].aud || '' };
    if (cur.name === data.name && cur.text === data.text && cur.date === data.date && (cur.aud || '') === data.aud) continue;
    reviewsPub[id] = { ...cur, ...data };
    run(F.setDoc(F.doc(db, 'reviews', id), data, { merge: true }));
  }
}
function reviewsHtml() {
  const all = realRatings().sort((a, b) => b.date.localeCompare(a.date) || ms(b.created) - ms(a.created)), a = avgRating(all);
  if (!all.length) return '<h4 class="sep">Відгуки учнів</h4><p class="empty">Ще немає відгуків. Учні оцінюють урок у кабінеті після відмітки «Був».</p>';
  // зведення: середня й розподіл зірок; коментарі — картками-цитатами, оцінки без тексту — компактними «таблетками»
  const dist = [5, 4, 3, 2, 1].map(k => [k, all.filter(x => x.stars === k).length]), top = Math.max(1, ...dist.map(d => d[1]));
  const withText = all.filter(x => (x.comment || '').trim()).slice(0, 10), plain = all.filter(x => !(x.comment || '').trim()).slice(0, 14);
  const pubBtn = x => revOk(x) && reviewsPub ? `<button class="rv-pub${reviewsPub[revId(x)]?.hidden ? '' : ' on'}" data-revhide="${esc(revId(x))}" title="${reviewsPub[revId(x)]?.hidden ? 'Сховано з balanstudy.com.ua — натисни, щоб показати' : 'Показується на balanstudy.com.ua — натисни, щоб сховати'}">${reviewsPub[revId(x)]?.hidden ? '🙈 Сховано' : '🌐 На сайті'}</button>` : '';
  return `<h4 class="sep">Відгуки учнів</h4>
    <div class="rv-sum">
      <div class="rv-big"><strong>${a.rate.toFixed(1)}</strong>${starsHtml(Math.round(a.rate))}<small>${a.rated} ${plural(a.rated, 'оцінка', 'оцінки', 'оцінок')}</small></div>
      <div class="rv-dist">${dist.map(([k, c]) => `<div><span>${k}★</span><i><b style="width:${c / top * 100}%"></b></i><small>${c}</small></div>`).join('')}</div>
    </div>
    ${withText.length ? `<div class="rv-cards">${withText.map(x => { const n = nameByToken(x.token); return `<figure class="rv-card s${x.stars}">
      <header>${faceOf(n)}<div><b>${esc(n)}</b><small>урок ${shortDay(x.date)}</small></div>${starsHtml(x.stars)}</header>
      <blockquote>${esc(x.comment)}</blockquote>${pubBtn(x)}</figure>`; }).join('')}</div>` : ''}
    ${plain.length ? `<p class="label lbl-gap">Оцінки без коментаря</p><div class="rv-chips">${plain.map(x => `<span class="rv-chip s${x.stars}"><b>${esc(nameByToken(x.token))}</b> ${'★'.repeat(x.stars)}<small>${shortDay(x.date)}</small></span>`).join('')}</div>` : ''}
    <p class="muted small">🌐 Оцінки 5★ з коментарем від ${REVIEW_MIN} символів автоматично з'являються на balanstudy.com.ua (лише ім'я). Кнопкою на картці відгук можна сховати.</p>`;
}
// Картка оцінки перемальовується лише коли змінюється урок — щоб не стерти обрані зірки й текст
// Урок, який можна оцінити: щойно минув за розкладом (останні 3 дні) або відмічений «Був» за 7 днів; пропущені — ні
let meRatingsReady = false;
// Оцінка належить конкретній відмітці «Був» (id). Старі оцінки «на день» (id = дата) зараховуємо лише одному уроку того дня.
// Ключ уроку: id відмітки, а якщо кабінет ще в старому форматі без id — «дата_номер уроку в цей день»
const sameDay = x => (me.history || []).filter(h => h.date === x.date && h.status === 'present').reverse();
const rkey = x => x.id || `${x.date}_${sameDay(x).indexOf(x)}`;
function ratingFor(x) {
  if (x.id && meRatings[x.id]) return meRatings[x.id];
  const fb = meRatings[`${x.date}_${sameDay(x).indexOf(x)}`];
  if (fb) return fb;
  const old = meRatings[x.date];
  return old && !old.date && (me.history || []).find(h => h.date === x.date && h.status === 'present') === x ? old : null;
}
// Неоцінені уроки «Був» за 7 днів, найновіший перший
const unrated = () => { const today = tzParts(BASE_TZ, Date.now()).date;
  return (me.history || []).filter(x => x.status === 'present' && x.date >= addDays(today, -7) && !ratingFor(x)); };
const rateCandidate = () => unrated()[0];
// Обов'язкова оцінка: найсвіжіший урок «Був» за 7 днів без оцінки — вікно не закривається, поки не поставлять зірки
const mustRate = () => { const today = tzParts(BASE_TZ, Date.now()).date, last = (me.history || []).find(x => x.status === 'present');
  return last && last.date >= addDays(today, -7) && !ratingFor(last) && !justRated.has(rkey(last)) ? last : null; };
const justRated = new Set(); // щойно надіслані оцінки — поки база не підтвердила, вікно не відкриваємо знову
const RATE_HINT = ['', 'Зовсім не сподобалось 😕', 'Могло бути краще 🤔', 'Нормально 🙂', 'Добре! 😊', 'Супер! 🤩'];
const myReviewCount = () => me ? goodReviews(Object.entries(meRatings).map(([id, x]) => ({ ...x, id, token }))).length : 0;
const nextReviewXp = () => myReviewCount() ? XP.reviewNext : XP.review;
const XP_TIP = `<b>✍️ Напиши відгук про урок — отримай +<i class="rxp">${XP.review}</i> XP!</b>
  <span>2–3 речення: що робили і що сподобалось. Пиши грамотно, без помилок 🙂 Не впевнений — попроси ChatGPT або дорослих перевірити текст.</span><em></em>`;
// Лічильник під полем: скільки ще написати до бонусу XP (+50 за перший відгук, далі +15)
function xpCount(box, text) {
  const n = text.trim().length, em = box.querySelector('em');
  const v = nextReviewXp();
  box.querySelectorAll('.rxp').forEach(x => x.textContent = v);
  if (em) em.textContent = n >= REVIEW_MIN ? `✅ Чудово! За цей відгук отримаєш +${v} XP` : `Ще ${REVIEW_MIN - n} ${plural(REVIEW_MIN - n, 'символ', 'символи', 'символів')} до +${v} XP`;
  box.classList.toggle('ok', n >= REVIEW_MIN);
}
const starButtons = () => [1, 2, 3, 4, 5].map(i => `<button type="button" data-star="${i}" aria-label="${i} з 5">★</button>`).join('');
const sendRating = (id, date, stars, comment, xpNow = nextReviewXp()) => (justRated.add(id), run(F.setDoc(F.doc(db, 'public', token, 'ratings', id), { date, stars, comment: comment.trim().slice(0, 300), created: F.serverTimestamp() })
  .then(() => toast(revOk({ stars, comment }) ? `🎉 +${xpNow} XP за відгук! Дякую 💙` : stars >= 4 ? 'Дякую за відгук! 💙' : 'Дякую! Врахуємо, щоб наступний урок був кращим 💙'))));
// Спливне вікно після кожної відмітки «Був» — один раз на урок.
// Показуючи його, позначаємо «запитано» всі неоцінені уроки, щоб старі не вискакували чергою одне за одним.
function askRating(x, force, must = false) {
  const k = id => `rozklad-rateask-${token}-${id}`;
  $('#rateDlg').classList.toggle('must', must);
  if (must) try { unrated().forEach(u => localStorage.setItem(k(rkey(u)), 1)); } catch {} // після обов'язкової — без черги вікон за старі уроки
  $('#rateForm .muted.small').textContent = must ? 'Постав оцінку уроку, щоб продовжити 🙂 Це займе кілька секунд' : 'Твоя оцінка допомагає робити уроки ще цікавішими';
  if (!force) try { if (localStorage.getItem(k(rkey(x)))) return; unrated().forEach(u => localStorage.setItem(k(rkey(u)), 1)); } catch { return; }
  const f = $('#rateForm'), today = tzParts(BASE_TZ, Date.now()).date;
  f.dataset.id = rkey(x); f.dataset.date = x.date; f.dataset.v = ''; f.reset();
  $('#rateFace').innerHTML = avatarSvg(meAv(), myGrowth().lvl, 84);
  $('#rateTitle').textContent = `Як пройшов урок ${x.date === today ? 'сьогодні' : longDate(x.date)}${x.hour != null ? ` о ${hm(tzParts(tz, instant(x.date, x.hour * 60, BASE_TZ)).min)}` : ''}?`;
  $('#rateStars').innerHTML = starButtons();
  $('#rateHint').textContent = 'Обери від 1 до 5 зірок';
  $('#rateXp').hidden = true;
  $('#rateDlgSend').disabled = true;
  $('#rateDlg').showModal();
}
$('#rateDlg').addEventListener('cancel', e => { if ($('#rateDlg').classList.contains('must')) e.preventDefault(); }); // Esc не закриває обов'язкову оцінку
$('#rateStars').onclick = e => {
  const b = e.target.closest('[data-star]');
  if (!b) return;
  const v = +b.dataset.star;
  $('#rateForm').dataset.v = v;
  $('#rateStars').querySelectorAll('[data-star]').forEach(x => x.classList.toggle('on', +x.dataset.star <= v));
  $('#rateHint').textContent = RATE_HINT[v];
  $('#rateDlgSend').disabled = false;
  $('#rateXp').hidden = v !== 5;
  xpCount($('#rateXp'), $('#rateForm').elements['comment'].value);
};
$('#rateForm').elements['comment'].addEventListener('input', e => xpCount($('#rateXp'), e.target.value));
$('#rateForm').onsubmit = e => {
  e.preventDefault();
  const f = e.target, v = +f.dataset.v;
  if (!v || !token || !F) return;
  sendRating(f.dataset.id, f.dataset.date, v, f.elements['comment'].value);
  $('#rateDlg').close();
};

// Коментар можна дописати/змінити годину після оцінки (те саме перевіряють правила бази)
const COMMENT_MS = 3600e3;
const commentable = () => Object.entries(meRatings).map(([id, x]) => ({ ...x, id }))
  .filter(x => Date.now() - ms(x.created) < COMMENT_MS).sort((a, b) => ms(b.created) - ms(a.created))[0];
function renderRate() {
  const box = $('#rateBox'), x = rateCandidate();
  const must = meRatingsReady && !isTeacher ? mustRate() : null;
  if (must && !document.querySelector('dialog[open]')) askRating(must, true, true);
  else if (x && meRatingsReady && !isTeacher && !document.querySelector('dialog[open]')) askRating(x);
  const cm = x || isTeacher ? null : commentable();
  const key = x ? rkey(x) : cm ? 'c:' + cm.id : '';
  if (box.dataset.id === key) return;
  box.dataset.id = key;
  clearTimeout(renderRate.t);
  if (cm) { // зірки вже є — годину можна дописати чи змінити коментар
    renderRate.t = setTimeout(renderRate, ms(cm.created) + COMMENT_MS - Date.now() + 1000);
    box.hidden = false;
    box.innerHTML = `<p class="label">✍️ Додай коментар до уроку ${longDate(cm.date)} <span class="rated">${'★'.repeat(cm.stars)}</span></p>
      <p class="muted small">Можна до ${new Date(ms(cm.created) + COMMENT_MS).toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' })}, потім коментар закриється</p>
      <div class="rate-more"><p class="rate-xp"${cm.stars === 5 ? '' : ' hidden'}>${XP_TIP}</p><textarea id="cmText" maxlength="300" rows="2" placeholder="Що сподобалось або що покращити" aria-label="Коментар">${esc(cm.comment || '')}</textarea><button class="btn sm" id="cmSend" data-id="${esc(cm.id)}">Зберегти</button></div>`;
    xpCount(box.querySelector('.rate-xp'), cm.comment || '');
    return;
  }
  box.dataset.d = x ? x.date : '';
  box.dataset.v = '';
  box.hidden = !x;
  box.innerHTML = x ? `<p class="label">⭐ Як тобі урок ${longDate(x.date)}${x.hour != null ? ` о ${hm(tzParts(tz, instant(x.date, x.hour * 60, BASE_TZ)).min)}` : ''}?</p>
    <div class="stars" role="group" aria-label="Оцінка уроку">${starButtons()}</div>
    <div class="rate-more" hidden><p class="rate-xp" hidden>${XP_TIP}</p><textarea id="rateText" maxlength="300" rows="2" placeholder="Що сподобалось або що покращити (необов'язково)" aria-label="Коментар"></textarea><button class="btn sm" id="rateSend">Надіслати</button></div>` : '';
}
// «☆ Оцінити» в історії — те саме вікно, якщо спливне випадково закрили
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rate]');
  if (!b || !me) return;
  const x = (me.history || []).find(h => rkey(h) === b.dataset.rate);
  if (x) askRating(x, true);
});
$('#rateBox').addEventListener('input', e => { if (e.target.id === 'rateText' || e.target.id === 'cmText') xpCount($('#rateBox .rate-xp'), e.target.value); });
$('#rateBox').onclick = e => {
  const box = $('#rateBox'), st = e.target.closest('[data-star]'), cs = e.target.closest('#cmSend');
  if (cs && token && F) {
    const id = cs.dataset.id, comment = $('#cmText').value.trim().slice(0, 300), r = meRatings[id], xpNow = nextReviewXp(), was = r && revOk(r);
    cs.disabled = true;
    run(F.updateDoc(F.doc(db, 'public', token, 'ratings', id), { comment })
      .then(() => toast(r && !was && revOk({ stars: r.stars, comment }) ? `🎉 +${xpNow} XP за відгук! Дякую 💙` : 'Коментар збережено 💙'))
      .finally(() => { cs.disabled = false; }));
    return;
  }
  if (st) {
    box.dataset.v = st.dataset.star;
    box.querySelectorAll('[data-star]').forEach(b => b.classList.toggle('on', +b.dataset.star <= +st.dataset.star));
    box.querySelector('.rate-more').hidden = false;
    box.querySelector('.rate-xp').hidden = +st.dataset.star !== 5;
    xpCount(box.querySelector('.rate-xp'), $('#rateText').value);
    return;
  }
  if (!e.target.closest('#rateSend') || !+box.dataset.v || !token || !F) return;
  sendRating(box.dataset.id, box.dataset.d, +box.dataset.v, $('#rateText').value);
};

// ---------- Кабінет батьків: ?g=код. Дані в parents/{код} пише браузер викладача (як і кабінет учня) ----------
const P_TABS = [['home', 'Огляд', '<path d="M4 11 12 4l8 7M6 9.5V20h12V9.5"/>'], ['sched', 'Розклад', NAV_ICON.cal],
  ['study', 'Навчання', '<path d="M4 19V5.5A2.5 2.5 0 0 1 6.5 3H20v14H6.5A2.5 2.5 0 0 0 4 19.5 2.5 2.5 0 0 0 6.5 22H20"/>'],
  ['pay', 'Оплати', '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>'], ['chat', 'Чат', NAV_ICON.chat],
  ['ref', 'Знижки', '<path d="M4 11h16v9H4ZM3 7.5h18V11H3ZM12 7.5V20M12 7.5C10 3.5 7 3.5 7 5.5s3 2 5 2ZM12 7.5c2-4 5-4 5-2s-3 2-5 2Z"/>']];
if (parentId) { const h = location.hash.slice(1); if (P_TABS.some(t => t[0] === h)) pTab = h; }
let pSeen = 0;
try { pSeen = +localStorage.getItem('rozklad-pchat-' + parentId) || 0; } catch {}
const P_LABEL = { present: 'Відвідав(ла)', absent: 'Пропуск', excused: 'Перенесено' };
const HW_LABEL = { ok: 'Зараховано', new: 'На перевірці', redo: 'На доопрацюванні' };
const hwState = x => x.homework ? `<span class="pc-st ${x.hw || 'none'}">${HW_LABEL[x.hw] || 'Не здано'}</span>` : '';
const pTime = t => { const v = tzParts(tz, t); return { date: v.date, day: DAYS[dayIdx(parseIso(v.date))], time: `${hm(v.min)}–${hm(v.min + 60)}` }; };
// Таблиця; на телефоні рядки стають картками з підписами з data-l
const pTable = (cols, rows, empty) => rows.length ? `<div class="pc-tw"><table class="pc-t"><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(r => `<tr${r.cls ? ` class="${r.cls}"` : ''}>${r.cells.map((v, i) => `<td data-l="${cols[i]}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
  : `<p class="pc-none">${empty}</p>`;
const pRefUrl = () => `${location.origin}${location.pathname}?ref=${refCode(parentId)}`;
const P_REF_TEXT = `Рекомендую Balan Study — індивідуальні онлайн-заняття для дітей: програмування, створення ігор і сайтів. За посиланням можна записатися на пробний урок, а якщо продовжите — ${giftText()}:`;

function renderParent() {
  document.body.classList.add('parent-mode');
  $('#parent').hidden = false;
  const head = $('#pHead'), body = $('#pBody'), tabs = $('#pTabs');
  if (!parent) {
    tabs.hidden = $('#pChatBox').hidden = true;
    head.innerHTML = '';
    body.innerHTML = parent === null ? `<p class="pc-none">${configured ? 'Завантаження…' : 'Firebase не підключено'}</p>`
      : `<div class="pc-card pc-miss"><h2>Кабінет не знайдено</h2><p>Перевірте посилання або попросіть нове у викладача в <a href="${TG}" target="_blank" rel="noopener">Telegram @dmcbalan</a>.</p></div>`;
    return;
  }
  const p = parent, list = byTime(Object.entries(pMsgs).map(([id, m]) => ({ ...m, id }))).filter(m => !m.hideP);
  if (pTab === 'chat' && document.visibilityState === 'visible') markRead('g:' + parentId, list, 'parent');
  document.title = `${p.child} — кабінет батьків | Balan Study`;
  if (pTab === 'chat' && list.length && document.visibilityState === 'visible' && ms(list.at(-1).created) > pSeen) {
    pSeen = ms(list.at(-1).created);
    try { localStorage.setItem('rozklad-pchat-' + parentId, pSeen); } catch {}
  }
  const unread = list.filter(m => m.by === 'teacher' && ms(m.created) > pSeen).length;
  tabs.hidden = false;
  tabs.innerHTML = P_TABS.map(([k, t, i]) => `<button data-ptab="${k}"${k === pTab ? ' class="on" aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg><span>${t}</span>${k === 'chat' && unread ? `<b>${unread}</b>` : ''}</button>`).join('');
  head.innerHTML = `<div><p class="pc-kick">Кабінет батьків</p><h1>${esc(p.child)}</h1><p class="pc-sub">${p.course ? `Курс: ${esc(p.course)} · ` : ''}Індивідуальні онлайн-заняття · Balan Study</p></div>
    <button class="pc-tz" data-ptz title="Змінити часовий пояс">🌍 ${esc(tz === BASE_TZ ? 'Київський час' : `${tzName(tz)} · ${gmt(tz)}`)}</button>`;
  $('#pChatBox').hidden = pTab !== 'chat';
  const html = pTab === 'chat'
    ? `<p class="pc-note">Тут можна поставити питання про оплату, розклад чи успіхи дитини. Термінове — у <a href="${TG}" target="_blank" rel="noopener">Telegram @dmcbalan</a>.</p>`
    : { home: pHome, sched: pSched, study: pStudy, pay: pPay, ref: pRef }[pTab](p);
  if (body._html !== html) body.innerHTML = body._html = html;
  if (pTab === 'chat') renderMsgs($('#pChat'), list, 'parent', '', 'g:' + parentId);
}

function pHome(p) {
  const r = p.remaining ?? 0, next = myLessons(28, p.child).find(x => !x.cancelled), m = monthKey();
  const mon = (p.history || []).filter(x => x.date.startsWith(m)), last = (p.notes || [])[0], nt = next && pTime(next.t);
  const low = (p.paid || 0) > 0 && r <= 3, fc = low ? payForecast(r, myLessons(91, p.child).filter(x => !x.cancelled && x.kind !== 'trial' && x.t > Date.now()).map(x => ({ dt: x.dt, t: x.t }))) : {};
  const fcDay = x => { const v = tzParts(tz, x.t); return `${longDate(v.date)} (${DAYS[dayIdx(parseIso(v.date))].toLowerCase()})`; };
  const fz = p.freeze && tzParts(BASE_TZ, Date.now()).date < p.freeze.to ? p.freeze : null;
  return `${fz ? `<div class="pc-alert"><b>❄️ Абонемент заморожено до ${longDate(fz.to)}.</b> Заняття відновляться за постійним розкладом, уроки за цей час не списуються.</div>` : ''}${low ? `<div class="pc-alert"><b>${r > 0 ? `В абонементі залишилось ${r} ${lessonsWord(r)}.` : 'Оплачені заняття закінчились.'}</b>
      ${fc.last ? `Останнє оплачене заняття — <b>${fcDay(fc.last)}</b>. ` : ''}${fc.due ? `Поповніть абонемент до <b>${fcDay(fc.due)}</b>, щоб навчання йшло без перерви: ` : 'Щоб навчання йшло без перерви, поповніть абонемент: '}${PACKS.filter(x => x.n > 1).map(x => `${x.n} занять — ${money(x.sum)}`).join(', ')}.
      <button class="link" data-ptab="chat">Написати викладачу</button></div>` : ''}
    <div class="pc-top">
      <div class="pc-card pc-next"><p class="pc-lbl">Наступне заняття</p>
        ${next ? `<p class="pc-when">${nt.day}, ${longDate(nt.date)}</p><p class="pc-time">${nt.time}</p>
          ${next.kind !== 'regular' ? `<span class="pc-tag">${KIND[next.kind]}</span>` : ''}
          <p class="pc-muted">Заняття проходить у Google Meet. Кнопка входу з'являється в кабінеті дитини за 10 хвилин до початку.</p>`
          : '<p class="pc-when">Поки не заплановано</p>'}
        <button class="pc-more" data-ptab="sched">Увесь розклад →</button></div>
      <dl class="pc-facts">
        <div><dt>Залишилось в абонементі</dt><dd class="${r <= 0 ? 'bad' : r <= 2 ? 'warn' : ''}">${r} ${lessonsWord(r)}</dd></div>
        <div><dt>Проведено в ${monthIn(m)}</dt><dd>${mon.filter(x => x.status === 'present').length}</dd></div>
        <div><dt>Пропуски в ${monthIn(m)}</dt><dd>${mon.filter(x => x.status === 'absent').length}</dd></div>
        <div><dt>Усього занять</dt><dd>${p.present || 0}</dd></div>
        <div><dt>Поспіль без пропусків</dt><dd>${p.streak || 0}</dd></div>
        <div><dt>Рівень на платформі</dt><dd>${p.lvl || 1} · ${rank(p.lvl || 1)}</dd></div>
      </dl>
    </div>
    ${p.ctok ? `<section class="pc-sec pc-praise"><h2>💛 Слово підтримки · ${esc(p.child)}</h2>
      <p class="pc-muted">Натисніть — і дитина побачить це з анімацією, коли зайде у свій кабінет. Маленька похвала мотивує краще за будь-які бали.</p>
      <div class="pc-praise-btns">${PRAISE.map(([e, t], i) => `<button type="button" data-praise="${i}"><span>${e}</span>${esc(t)}</button>`).join('')}</div></section>` : ''}
    ${jarCard(p)}
    <section class="pc-sec"><h2>Останнє заняття</h2>
      ${last ? `<p><b>${longDate(last.date)}</b>${last.topic ? ` — ${esc(last.topic)}` : ''}</p>
        ${last.homework ? `<p class="pc-muted">Домашнє завдання: ${linkify(last.homework)} ${hwState(last)}</p>` : ''}` : '<p class="pc-muted">Записів про заняття ще немає.</p>'}
    </section>
    ${p.pid ? `<section class="pc-sec"><h2>Звіти й портфоліо</h2><div class="pc-links">
      ${[...new Set([shiftMonth(m, -1), m, ...(p.reports || [])])].sort().reverse().map(x => `<a href="${esc(reportUrl(p.pid, x))}" target="_blank" rel="noopener">Звіт за ${esc(monthName(x))}</a>`).join('')}
      <a href="${esc(folioUrl(p.pid))}" target="_blank" rel="noopener">Портфоліо робіт</a></div></section>` : ''}`;
}

function pSched(p) {
  const reg = Object.entries(lessons).filter(([, v]) => v === p.child).map(([k]) => k.split('-').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map(([d, h]) => pTime(instant(addDays(weekKey(), d), h * 60, BASE_TZ)));
  const rows = myLessons(28, p.child).map(x => {
    const v = pTime(x.t);
    return { cls: x.cancelled ? 'off' : '', cells: [longDate(v.date), v.day, v.time, x.kind === 'regular' ? `<span class="pc-reg-k">${KIND.regular}</span>` : `<span class="pc-tag">${KIND[x.kind] || ''}</span>`,
      x.cancelled ? (x.to ? `Перенесено на ${shortSlot(x.to)}` : 'Скасовано') : 'Заплановано'] };
  });
  return `<section class="pc-sec"><h2>Постійний розклад</h2>
      ${reg.length ? `<ul class="pc-reg">${reg.map(v => `<li><b>${v.day}</b><span>${v.time}</span></li>`).join('')}</ul>` : '<p class="pc-muted">Постійних занять немає — заняття призначаються окремо.</p>'}
    </section>
    <section class="pc-sec"><h2>Найближчі 4 тижні</h2>
      ${pTable(['Дата', 'День', 'Час', 'Тип', 'Статус'], rows, 'Найближчим часом занять не заплановано.').replace('class="pc-t"', 'class="pc-t cmp"')}
      <p class="pc-muted">Час указано: ${esc(tz === BASE_TZ ? 'за Києвом' : `${tzName(tz)} (${gmt(tz)})`)}. Перенести заняття можна, написавши викладачу в чат.</p>
    </section>`;
}

function pStudy(p) {
  const nb = Object.fromEntries((p.notes || []).map(x => [x.date, x]));
  const rows = (p.history || []).map(x => {
    const n = nb[x.date] || {}, when = x.hour != null ? pTime(instant(x.date, x.hour * 60, BASE_TZ)).time.slice(0, 5) : '';
    return { cells: [`${longDate(x.date)}${when ? ` <small>${when}</small>` : ''}${x.kind && x.kind !== 'regular' ? ` <span class="pc-tag">${KIND[x.kind]}</span>` : ''}`,
      `<span class="pc-st ${x.status}">${P_LABEL[x.status] || ''}</span>`, n.topic ? esc(n.topic) : '—', n.homework ? `${linkify(n.homework)} ${hwState(n)}` : '—'] };
  });
  const hwAll = (p.notes || []).filter(x => x.homework), hwOk = hwAll.filter(x => x.hw === 'ok').length, certs = p.certs || [];
  return `<dl class="pc-facts pc-row">
      <div><dt>Проведено занять</dt><dd>${p.present || 0}</dd></div>
      <div><dt>Домашніх зараховано</dt><dd>${hwOk} з ${hwAll.length}</dd></div>
      <div><dt>Медалей</dt><dd>${p.medals || 0}</dd></div>
      <div><dt>Сертифікатів</dt><dd>${certs.length}</dd></div>
    </dl>
    ${certs.length ? `<section class="pc-sec"><h2>Сертифікати</h2><ul class="pc-reg">${certs.map(c => `<li><b>«${esc(c.course)}»</b><span>${longDate(c.date)} ${c.date.slice(0, 4)}</span></li>`).join('')}</ul></section>` : ''}
    ${(p.works || []).length ? `<section class="pc-sec"><h2>Практичні та екзаменаційні роботи</h2>${pTable(['Дата', 'Робота', 'Тема', 'Оцінка'], p.works.map(w => ({ cells: [longDate(w.date), WORK[w.type]?.[1] || '', esc(w.topic || ''),
      w.score != null ? `<b>${esc(w.score)}</b> з ${w.max}` : `<span class="pc-st ${w.hw || 'none'}">${HW_LABEL[w.hw] || 'Не здано'}</span>`] })), '')}</section>` : ''}
    <section class="pc-sec"><h2>Журнал занять</h2>
      ${pTable(['Дата', 'Відвідування', 'Тема заняття', 'Домашнє завдання'], rows, 'Відміток про заняття ще немає.')}
    </section>`;
}

function pPay(p) {
  const r = p.remaining ?? 0, paid = p.paid || 0;
  const rows = (p.pays || []).map(x => ({ cells: [longDate(x.date) + ' ' + x.date.slice(0, 4), `${x.lessons} ${lessonsWord(x.lessons)}`, money(x.amount),
    x.disc === 100 ? 'Безкоштовно — за рекомендації' : x.disc ? `Знижка ${x.disc}% за рекомендацію` : ''] }));
  return `<dl class="pc-facts pc-row">
      <div><dt>Оплачено занять</dt><dd>${paid}</dd></div>
      <div><dt>Проведено з абонемента</dt><dd>${Math.max(0, paid - r)}</dd></div>
      <div><dt>Залишилось</dt><dd class="${r <= 0 ? 'bad' : r <= 2 ? 'warn' : ''}">${r}</dd></div>
    </dl>
    <section class="pc-sec"><h2>Історія оплат</h2>${pTable(['Дата', 'Абонемент', 'Сума', 'Примітка'], rows, 'Оплат ще не було.')}
      <p class="pc-muted">Списуються проведені заняття й пропуски без попередження. Заняття, перенесене заздалегідь, не списується.</p></section>
    <section class="pc-sec"><h2>Вартість</h2><ul class="pc-reg">${PACKS.map(x => `<li><b>${x.n} ${lessonsWord(x.n)}</b><span>${money(x.sum)}${x.n > 1 ? ` · ${money(x.sum / x.n)} за заняття` : ''}</span></li>`).join('')}</ul>
</section>
    <section class="pc-sec"><h2>Оплата карткою</h2><div class="adp-card">${payCard()}
      <p class="pc-muted"><b class="adp-warn">⚠️ Призначення платежу не пишіть — залиште поле порожнім.</b> Після оплати <button class="link" data-ptab="chat">напишіть у чат</button> — заняття додадуться до абонемента.</p></div></section>
    ${jarCard(p)}`;
}

function pRef(p) {
  const fr = refFriends(refCode(parentId)).sort((a, b) => b[1].date.localeCompare(a[1].date)), joined = fr.filter(([, c]) => c.result === 'yes').length;
  const used = p.pdUsed || 0, left = pDiscLeft(joined, used), url = pRefUrl();
  const steps = P_DISC.map((pct, i) => {
    const st = i < used ? ['used', 'Використано'] : i < joined ? ['open', 'Доступна'] : ['lock', 'Ще не відкрита'];
    return `<li class="${st[0]}"><span class="pc-step">${i + 1}</span><div><b>${pct === 100 ? `Абонемент на ${P_PACK.n} занять безкоштовно` : `−${pct}% на абонемент ${P_PACK.n} занять`}</b>
      <small>${['Перша', 'Друга', 'Третя'][i] || `${i + 1}-а`} рекомендація ·${pct === 100 ? `економія ${money(P_PACK.sum)}` : `${money(pPrice(pct))} замість ${money(P_PACK.sum)}`}</small></div><em>${st[1]}</em></li>`;
  }).join('');
  const rows = fr.map(([, c]) => ({ cells: [esc(c.student), longDate(c.date), c.result === 'yes' ? 'Почав(ла) займатися ✓' : c.done ? (c.result === 'think' ? 'Ще вирішує' : 'Не продовжив(ла)') : 'Пробний урок заплановано'] }));
  return `${left.length ? `<div class="pc-alert ok"><b>Вам доступна знижка: ${left[0] === 100 ? `абонемент на ${P_PACK.n} занять безкоштовно` : `−${left[0]}% на абонемент ${P_PACK.n} занять (${money(pPrice(left[0]))})`}.</b> Викладач застосує її під час наступної оплати.</div>` : ''}
    <section class="pc-sec"><h2>Знижки за рекомендацію</h2>
      <p>Порекомендуйте заняття знайомим. Коли рекомендована родина після пробного уроку починає займатися, ви отримуєте знижку на абонемент, а друг — ${giftText()}.</p>
      <ol class="pc-steps">${steps}</ol>
      <p class="pc-muted">Знижки відкриваються по черзі й застосовуються до наступних оплат абонемента на ${P_PACK.n} занять, одна знижка — одна оплата. Знижки не обмінюються на гроші.</p>
    </section>
    <section class="pc-sec"><h2>Ваше посилання</h2>
      <div class="pc-link"><input readonly value="${esc(url)}" aria-label="Посилання для рекомендації"><button class="btn sm" data-pshare>Поділитися</button></div>
      <div class="pc-links"><a target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(url)}&amp;text=${encodeURIComponent(P_REF_TEXT)}">Telegram</a>
        <a target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(P_REF_TEXT + ' ' + url)}">WhatsApp</a>
        <a target="_blank" rel="noopener" href="viber://forward?text=${encodeURIComponent(P_REF_TEXT + ' ' + url)}">Viber</a>
        <button class="link" data-pcopy>Копіювати посилання</button></div>
    </section>
    <section class="pc-sec"><h2>Рекомендовані родини</h2>${pTable(["Ім'я", 'Пробний урок', 'Статус'], rows, 'Поки нікого. Надішліть посилання знайомим — перша знижка відкриється після першої рекомендації.')}</section>`;
}

$('#parent').addEventListener('click', e => {
  const t = e.target.closest('[data-ptab]')?.dataset.ptab;
  if (t) {
    pTab = t;
    history.replaceState(null, '', location.pathname + location.search + (t === 'home' ? '' : '#' + t));
    render();
    if (t === 'chat') $('#pChat').scrollTop = $('#pChat').scrollHeight;
    return scrollTo(0, 0);
  }
  if (e.target.closest('[data-ptz]')) return $('#tzBtn').click();
  if (e.target.closest('[data-pcopy]')) return copyText(pRefUrl(), 'Посилання скопійовано');
  if (e.target.closest('[data-pshare]')) return navigator.share
    ? navigator.share({ title: 'Balan Study', text: P_REF_TEXT, url: pRefUrl() }).catch(() => {}) : copyText(pRefUrl(), 'Посилання скопійовано');
});

// ---------- Портфоліо: публічна сторінка ?p=код (окремий від коду кабінету, тож нею можна ділитися) ----------
const newCode = len => [...crypto.getRandomValues(new Uint8Array(len))].map(x => (x % 36).toString(36)).join('');
const folioUrl = pid => `${location.origin}${location.pathname}?p=${pid}`;
async function ensurePid(n) {
  const pid = newCode(10);
  await F.setDoc(F.doc(db, 'students', n), { pid }, { merge: true });
  students[n] = { ...students[n], pid };
  return pid;
}
// Дані портфоліо пише викладач (як і кабінет): рівень, медалі, сертифікати, персонаж
function syncFolio(n, st, recs) {
  const g = growthOf(n, recs), all = recs[n] || [], av = avatars[st.token];
  const data = { name: n, lvl: g.lvl, xp: g.xp, medals: g.medals, certs: st.certs || [], lessons: progress(all).present, since: all.length ? all.at(-1).date : '',
    avatar: av ? Object.fromEntries(Object.keys(AV_DEFAULT).map(k => [k, av[k] || AV_DEFAULT[k]])) : null, ref: st.token ? refCode(st.token) : '',
    bio: st.folioBio || '', skills: st.folioSkills || [],
    months: Object.fromEntries(reportMonths(st).map(m => [m, monthReport(n, st, recs, m)])) };
  const json = JSON.stringify(data);
  if (synced['p' + st.pid] === json) return;
  synced['p' + st.pid] = json;
  run(F.setDoc(F.doc(db, 'portfolio', st.pid), data));
}
// Роботи в портфоліо обирає викладач: копія фото з «Моїх робіт» учня
async function togglePub(n, id, tok) {
  const st = students[n] || {}, on = (st.pubWorks || []).includes(id);
  try {
    const pid = st.pid || await ensurePid(n), ref = F.doc(db, 'portfolio', pid, 'works', id);
    if (on) {
      await Promise.all([F.deleteDoc(ref), F.setDoc(F.doc(db, 'students', n), { pubWorks: F.arrayRemove(id) }, { merge: true })]);
      return toast('Роботу прибрано з портфоліо');
    }
    let image = imgCache[id];
    if (!image?.startsWith('data:')) image = (await F.getDoc(F.doc(db, 'public', tok, 'photoData', id))).data()?.image;
    if (!image?.startsWith('data:image/')) return toast('Фото ще не завантажилось, спробуй за секунду');
    await Promise.all([F.setDoc(ref, { image, caption: photos[id]?.caption || '', created: photos[id]?.created || F.serverTimestamp() }),
      F.setDoc(F.doc(db, 'students', n), { pubWorks: F.arrayUnion(id) }, { merge: true })]);
    toast('Робота в портфоліо 🌐');
  } catch (e) { toast(errText(e)); }
}
function shareFolio(url, name, what = 'портфоліо') {
  if (navigator.share) return navigator.share({ title: `${name} — ${what} | Balan Study`, url }).catch(() => {});
  copyText(url, `Посилання на ${what} скопійовано`);
}

function renderFolio() {
  document.body.classList.add('folio-mode');
  const box = $('#folio');
  box.hidden = false;
  if (folio === null) { box.innerHTML = `<p class="empty">${configured ? 'Завантаження портфоліо…' : 'Firebase не підключено'}</p>`; return; }
  if (!folio) { box.innerHTML = '<div class="folio-hero"><div><h1>Портфоліо не знайдено</h1><p class="lead">Перевір посилання або попроси нове у викладача.</p></div></div>'; return; }
  if (reportId) return renderReport(box);
  const f = folio, certs = f.certs || [], medals = f.medals || [];
  const works = Object.entries(folioWorks).filter(([, w]) => typeof w.image === 'string' && w.image.startsWith('data:image/')).sort((a, b) => ms(b[1].created) - ms(a[1].created));
  document.title = `${f.name} — портфоліо | Balan Study`;
  box.innerHTML = `
    <div class="folio-hero">
      <div class="av-big">${avatarSvg(f.avatar || AV_DEFAULT, f.lvl, 150)}</div>
      <div>
        <span class="badge">🌐 Портфоліо учня</span>
        <h1>${esc(f.name)}</h1>
        <p class="lead">Рівень ${f.lvl} · ${rank(f.lvl)}${f.since ? ` · навчається в Balan Study з ${longDate(f.since)} ${f.since.slice(0, 4)}` : ''}</p>
        ${f.bio ? `<p class="folio-bio">${esc(f.bio)}</p>` : ''}
        ${f.skills?.length ? `<div class="folio-skills">${f.skills.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
        <div class="nums">
          <div><b>${f.lessons || 0}</b><small>${plural(f.lessons || 0, 'заняття', 'заняття', 'занять')}</small></div>
          <div><b>${medals.length}</b><small>${plural(medals.length, 'медаль', 'медалі', 'медалей')}</small></div>
          ${certs.length ? `<div><b>${certs.length}</b><small>${plural(certs.length, 'сертифікат', 'сертифікати', 'сертифікатів')}</small></div>` : ''}
          ${works.length ? `<div><b>${works.length}</b><small>${plural(works.length, 'робота', 'роботи', 'робіт')}</small></div>` : ''}
        </div>
        <button class="btn ghost sm" data-fshare>📤 Поділитися</button>
      </div>
    </div>
    ${certs.length ? `<h2 class="fh">🎓 Сертифікати</h2><div class="folio-certs">${certs.map((c, i) => `<button class="folio-cert" data-fcert="${i}" aria-label="Сертифікат «${esc(c.course)}»">${certSvg(f.name, c)}</button>`).join('')}</div>` : ''}
    ${works.length ? `<h2 class="fh">🚀 Роботи <span>${works.length}</span></h2>${workCards(works.map(([, w]) => w))}` : ''}
    ${medals.length ? `<h2 class="fh">🏅 Медалі</h2><div class="medals">${medals.map(b => medalHtml(b)).join('')}</div>` : ''}
    ${folioCta(f)}`;
}
// Роботи: перша — велика, решта сіткою; натиск — перегляд на весь екран (data: URL у новій вкладці браузер блокує)
let folioShown = [];
const workCards = works => { folioShown = works;
  return `<div class="fw-grid${works.length === 1 ? ' one' : ''}">${works.map((w, i) => `<figure class="fw${i === 0 && works.length > 2 ? ' big' : ''}">
    <button class="fw-img" data-fw="${i}" aria-label="Переглянути «${esc(w.caption || 'Робота')}»"><img src="${w.image}" alt="${esc(w.caption || 'Робота')}" loading="lazy"></button>
    ${w.caption || safeUrl(w.link) ? `<figcaption>${w.caption ? `<b>${esc(w.caption)}</b>` : ''}${safeUrl(w.link) ? `<a href="${esc(w.link)}" target="_blank" rel="noopener">Відкрити проєкт ↗</a>` : ''}</figcaption>` : ''}</figure>`).join('')}</div>`; };
function openWork(i) {
  const w = folioShown[i];
  if (!w) return;
  $('#lbImg').src = w.image; $('#lbImg').alt = w.caption || 'Робота';
  $('#lbCap').innerHTML = `${w.caption ? `<b>${esc(w.caption)}</b>` : ''}${safeUrl(w.link) ? `<a class="btn sm" href="${esc(w.link)}" target="_blank" rel="noopener">Відкрити проєкт ↗</a>` : ''}`;
  $('#lbDlg').showModal();
}
$('#lbDlg').onclick = e => { if (e.target === $('#lbDlg') || e.target === $('#lbImg')) $('#lbDlg').close(); };

// ---------- Попап портфоліо для викладача: 1 про учня, 2 роботи на сторінці, 3 додати з «Моїх робіт» учня ----------
let folioDlgUnsub = null, folioDlgWorks = {}, folioDlgPending = false;
async function openFolioDlg(n) {
  try {
    const pid = students[n]?.pid || await ensurePid(n), dlg = $('#folioDlg');
    dlg.dataset.name = n;
    folioDlgUnsub?.();
    folioDlgWorks = {};
    folioDlgUnsub = F.onSnapshot(F.collection(db, 'portfolio', pid, 'works'), s => { folioDlgWorks = {}; s.forEach(d => folioDlgWorks[d.id] = d.data()); renderFolioDlg(); }, e => toast(errText(e)));
    renderFolioDlg();
    if (!dlg.open) dlg.showModal();
  } catch (e) { toast(errText(e)); }
}
$('#folioDlg').addEventListener('close', () => { folioDlgUnsub?.(); folioDlgUnsub = null; });
function renderFolioDlg() {
  const body = $('#folioBody'), n = $('#folioDlg').dataset.name, st = students[n] || {};
  if (!st.pid) return;
  // не перемальовуємо під час набору — інакше злетить курсор; доробимо, коли поле втратить фокус
  if (body.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) { folioDlgPending = true; return; }
  folioDlgPending = false;
  const url = folioUrl(st.pid), works = Object.entries(folioDlgWorks).sort((a, b) => ms(b[1].created) - ms(a[1].created));
  const pick = Object.entries(photos).filter(([id, p]) => p.token === st.token && !folioDlgWorks[id]).sort((a, b) => ms(b[1].created) - ms(a[1].created));
  $('#folioTitle').textContent = `🌐 Портфоліо · ${n}`;
  const html = `<div class="fd-link"><span>🔗</span><input readonly value="${esc(url)}" aria-label="Посилання на портфоліо"><button type="button" class="btn sm" data-fdcopy>Копіювати</button><a class="ghost link-btn" href="${esc(url)}" target="_blank" rel="noopener">Відкрити ↗</a></div>
    <section class="fd-step"><h4><i>1</i>Про учня</h4>
      <form class="fd-about" data-fdabout>
        <textarea name="bio" rows="2" maxlength="300" placeholder="Коротко: що любить створювати, що вже вміє. Напр.: «Створює ігри в Scratch, зараз вивчає Python»">${esc(st.folioBio || '')}</textarea>
        <div class="fd-row"><input name="skills" maxlength="200" placeholder="Навички через кому: Scratch, Python, Blender" value="${esc((st.folioSkills || []).join(', '))}"><button class="btn sm">Зберегти</button></div>
      </form></section>
    <section class="fd-step"><h4><i>2</i>Роботи на сторінці <span class="fd-n">${works.length}</span></h4>
      <p class="muted small">Дай кожній роботі назву — так батькам зрозуміло, що це. Посилання (Scratch, сайт, гра) — за бажанням.</p>
      <div class="fd-works">
        <label class="fd-add"><input type="file" accept="image/*" data-fdfile hidden><b>＋</b><span>Завантажити роботу</span><small>скриншот гри, сайту чи малюнок</small></label>
        ${works.map(([id, w]) => `<div class="fd-w" data-fdw="${id}"><div class="fd-thumb"><img src="${w.image}" alt=""><button type="button" class="fd-rm" data-fdrm title="Прибрати з портфоліо" aria-label="Прибрати з портфоліо">✕</button></div>
          <input data-fdcap value="${esc(w.caption || '')}" placeholder="Назва роботи" maxlength="120" aria-label="Назва роботи">
          <input data-fdlink value="${esc(w.link || '')}" placeholder="🔗 Посилання (необовʼязково)" maxlength="300" inputmode="url" aria-label="Посилання на проєкт"></div>`).join('')}
      </div></section>
    <section class="fd-step"><h4><i>3</i>Додати з «Моїх робіт» учня</h4>
      ${pick.length ? `<p class="muted small">Натисни на фото — і воно зʼявиться в портфоліо.</p><div class="fd-pick">${pick.map(([id, p]) => { loadImg(st.token, id); const src = imgCache[id], ok = src?.startsWith('data:');
        return `<button type="button" data-fdpick="${id}"${ok ? '' : ' disabled'} title="${esc(p.caption || 'Додати')}">${ok ? `<img src="${src}" alt="">` : '<span class="ph-wait"></span>'}<b>＋</b></button>`; }).join('')}</div>`
        : '<p class="muted small">Усі фото учня вже в портфоліо або учень ще нічого не надсилав. Учень надсилає роботи у вкладці «Мої роботи».</p>'}</section>`;
  if (body._html !== html) body.innerHTML = body._html = html;
}
$('#folioBody').addEventListener('focusout', () => setTimeout(() => folioDlgPending && renderFolioDlg(), 0));
$('#folioBody').onclick = async e => {
  const n = $('#folioDlg').dataset.name, st = students[n] || {};
  if (e.target.closest('[data-fdcopy]')) return copyText(folioUrl(st.pid), 'Посилання на портфоліо скопійовано');
  const pk = e.target.closest('[data-fdpick]');
  if (pk) { pk.disabled = true; return togglePub(n, pk.dataset.fdpick, st.token); }
  const rm = e.target.closest('[data-fdrm]'), id = rm?.closest('[data-fdw]')?.dataset.fdw;
  if (!id) return;
  if (!await ask('Прибрати роботу з портфоліо?', 'У «Моїх роботах» учня вона залишиться.', 'Прибрати')) return;
  if ((st.pubWorks || []).includes(id)) return togglePub(n, id, st.token);
  run(F.deleteDoc(F.doc(db, 'portfolio', st.pid, 'works', id)).then(() => toast('Роботу прибрано з портфоліо')));
};
$('#folioBody').onchange = async e => {
  const n = $('#folioDlg').dataset.name, st = students[n] || {}, t = e.target;
  if (t.matches('[data-fdfile]')) {
    const file = t.files[0]; t.value = '';
    if (!file) return;
    try {
      const ref = F.doc(F.collection(db, 'portfolio', st.pid, 'works'));
      await F.setDoc(ref, { image: await compress(file), caption: '', link: '', created: F.serverTimestamp() });
      toast('Роботу додано — тепер дай їй назву ✏️');
      setTimeout(() => $(`[data-fdw="${ref.id}"] [data-fdcap]`)?.focus(), 300);
    } catch (err) { toast('Не вдалося: ' + errText(err)); }
    return;
  }
  const w = t.closest('[data-fdw]');
  if (!w) return;
  let v = t.value.trim();
  if (t.matches('[data-fdlink]') && v && !/^https?:\/\//i.test(v)) v = t.value = 'https://' + v;
  if (t.matches('[data-fdlink]') && v && !safeUrl(v)) return toast('Посилання виглядає неправильно');
  run(F.setDoc(F.doc(db, 'portfolio', st.pid, 'works', w.dataset.fdw), { [t.matches('[data-fdlink]') ? 'link' : 'caption']: v }, { merge: true }).then(() => toast('Збережено ✓')));
};
$('#folioBody').onsubmit = e => {
  e.preventDefault();
  const n = $('#folioDlg').dataset.name, f = e.target;
  const skills = f.elements['skills'].value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 12).map(x => x.slice(0, 30));
  run(F.setDoc(F.doc(db, 'students', n), { folioBio: f.elements['bio'].value.trim().slice(0, 300), folioSkills: skills }, { merge: true }).then(() => toast('Збережено — зʼявиться на сторінці портфоліо ✓')));
};

const folioCta = f => `
    <div class="folio-cta">
      <div><h2>Хочете, щоб ваша дитина теж створювала ігри, сайти й 3D-моделі?</h2>
      <p>Індивідуальні онлайн-заняття 1:1 з програмування, створення ігор, сайтів і відеомонтажу.</p></div>
      <div class="folio-btns">${/^[a-z0-9]{4,12}$/.test(f.ref || '') ? `<a class="btn" href="${location.pathname}?ref=${f.ref}">🎁 Хочу так само — пробний урок</a>` : ''}
        <a class="btn ${f.ref ? 'ghost' : ''}" href="https://balanstudy.com.ua/" target="_blank" rel="noopener">Дізнатися про заняття</a></div>
      ${f.ref ? `<p class="small">Запис за запрошенням ${esc(f.name)} — ${giftText()}, якщо продовжите 🎁</p>` : ''}
    </div>`;

// ---------- Звіт для батьків за місяць: ?p=код портфоліо&r=РРРР-ММ (дані рахує браузер викладача, як і портфоліо) ----------
const reportId = (v => /^\d{4}-\d{2}$/.test(v || '') ? v : null)(new URLSearchParams(location.search).get('r'));
const MONTH_IN = ['січні', 'лютому', 'березні', 'квітні', 'травні', 'червні', 'липні', 'серпні', 'вересні', 'жовтні', 'листопаді', 'грудні'];
const monthIn = m => MONTH_IN[+m.slice(5, 7) - 1];
const reportUrl = (pid, m) => `${folioUrl(pid)}&r=${m}`;
// минулий і поточний місяць — завжди, плюс місяці, за які викладач зберіг звіт (до 6)
const reportMonths = st => [...new Set([shiftMonth(monthKey(), -1), monthKey(), ...Object.keys(st.reports || {})])].sort().slice(-6);
// рівень і медалі станом на початок дня `upto` (медалі без дати — ручні й сертифікати — рахуються як давні)
function growthAt(n, recs, upto) {
  const st = students[n] || {}, tok = st.token, t = parseIso(upto).getTime() - 12 * 3600e3, before = x => ms(x.created) < t;
  const pr = progress((recs[n] || []).filter(x => x.date < upto));
  return growth({ present: pr.present, best: pr.best, manual: st.badges || [], certs: st.certs || [],
    subsList: tok ? Object.values(subs).filter(x => x.token === tok && before(x)) : [],
    spinsList: tok ? Object.values(spins).filter(x => x.token === tok && before(x)) : [],
    gifts: tok ? Object.values(gifts).filter(x => x.token === tok && before(x)).map(x => [x.id, x]) : [],
    reviews: tok ? goodReviews(Object.values(ratings).filter(x => x.token === tok && x.date < upto)) : [] });
}
function monthReport(n, st, recs, m) {
  const start = m + '-01', end = shiftMonth(m, 1) + '-01', a = growthAt(n, recs, start), b = growthAt(n, recs, end);
  return { lessons: (recs[n] || []).filter(x => x.date >= start && x.date < end && x.status === 'present').length,
    topics: notesOf(n).filter(x => x.date >= start && x.date < end && x.topic).reverse().slice(0, 20).map(x => ({ date: x.date, topic: x.topic })),
    hw: b.hwOk - a.hwOk, xp: b.xp - a.xp, lvl: b.lvl, medals: b.medals.filter(x => !a.medals.includes(x)), comment: st.reports?.[m] || '' };
}
console.assert(monthIn('2026-11') === 'листопаді' && monthIn('2026-02') === 'лютому', 'monthIn()');

function renderReport(box) {
  const f = folio, m = reportId, r = f.months?.[m];
  if (!r) {
    box.innerHTML = `<div class="folio-hero"><div><h1>Звіт ще не готовий</h1><p class="lead">Звіту за ${esc(monthName(m))} немає. А поки <a href="?p=${esc(folioId)}">відкрийте портфоліо</a>.</p></div></div>`;
    return;
  }
  const t0 = parseIso(m + '-01').getTime() - 12 * 3600e3, t1 = parseIso(shiftMonth(m, 1) + '-01').getTime() - 12 * 3600e3;
  const works = Object.values(folioWorks).filter(w => typeof w.image === 'string' && w.image.startsWith('data:image/') && ms(w.created) >= t0 && ms(w.created) < t1)
    .sort((a, b) => ms(a.created) - ms(b.created));
  const topics = r.topics || [], medals = r.medals || [], num = (v, one, few, many) => `<div><b>${v}</b><small>${plural(v, one, few, many)}</small></div>`;
  document.title = `${f.name}: що вивчено в ${monthIn(m)} | Balan Study`;
  box.innerHTML = `
    <div class="folio-hero rep-hero">
      <div class="av-big">${avatarSvg(f.avatar || AV_DEFAULT, r.lvl || f.lvl, 150)}</div>
      <div>
        <span class="badge">📊 Звіт за ${esc(monthName(m))}</span>
        <h1>${esc(f.name)}</h1>
        <p class="lead">Що вивчено в ${monthIn(m)} · рівень ${r.lvl || f.lvl}, ${rank(r.lvl || f.lvl)}</p>
        <div class="nums">
          ${num(r.lessons, 'заняття', 'заняття', 'занять')}
          ${topics.length ? num(topics.length, 'нова тема', 'нові теми', 'нових тем') : ''}
          ${r.hw > 0 ? num(r.hw, 'домашка', 'домашки', 'домашок') : ''}
          ${medals.length ? num(medals.length, 'нова медаль', 'нові медалі', 'нових медалей') : ''}
          ${r.xp > 0 ? `<div><b>+${r.xp}</b><small>XP</small></div>` : ''}
        </div>
        <button class="btn ghost sm" data-fshare>📤 Поділитися</button>
      </div>
    </div>
    ${r.comment ? `<blockquote class="rep-quote"><p>${esc(r.comment)}</p><span>Дмитро Балан, викладач Balan Study</span></blockquote>` : ''}
    ${topics.length ? `<h2 class="fh">📚 Що вивчили</h2><ol class="rep-topics">${topics.map(x => `<li><time>${longDate(x.date)}</time><span>${esc(x.topic)}</span></li>`).join('')}</ol>` : ''}
    ${works.length ? `<h2 class="fh">🚀 Роботи місяця</h2>${workCards(works)}` : ''}
    ${medals.length ? `<h2 class="fh">🏅 Нові медалі</h2><div class="medals">${medals.map(b => medalHtml(b)).join('')}</div>` : ''}
    ${!r.lessons && !topics.length && !works.length ? '<p class="empty">У цьому місяці занять ще не було.</p>' : ''}
    <p class="rep-more"><a class="ghost link-btn" href="?p=${esc(folioId)}">🌐 Усе портфоліо: роботи, медалі, сертифікати →</a></p>
    ${folioCta(f)}`;
}

// Вікно «Звіт» у картці учня (викладач)
function openReport(n) {
  const f = $('#repForm'), cur = monthKey(), prev = shiftMonth(cur, -1);
  f.dataset.name = n;
  $('#repTitle').textContent = `Звіт для батьків: ${n}`;
  // на початку місяця логічніше звітувати за минулий
  const pick = +tzParts(BASE_TZ, Date.now()).date.slice(8) <= 10 ? prev : cur;
  f.elements['m'].innerHTML = [prev, cur].map(k => `<option value="${k}"${k === pick ? ' selected' : ''}>${monthName(k)}</option>`).join('');
  fillReport();
  $('#repDlg').showModal();
}
function fillReport() {
  const f = $('#repForm'), n = f.dataset.name, m = f.elements['m'].value, st = students[n] || {}, r = monthReport(n, st, recordsBy(), m);
  f.elements['comment'].value = st.reports?.[m] || '';
  $('#repStats').innerHTML = `<span>✅ ${r.lessons} ${lessonsWord(r.lessons)}</span><span>📚 тем: ${r.topics.length}</span><span>📬 ДЗ: ${r.hw}</span>`
    + `<span>🏅 нових медалей: ${r.medals.length}</span><span>⭐ +${r.xp} XP</span>`;
}
$('#repForm').elements['m'].onchange = fillReport;
async function saveReport() {
  const f = $('#repForm'), n = f.dataset.name, m = f.elements['m'].value, comment = f.elements['comment'].value.trim().slice(0, 1000);
  const fresh = !(m in (students[n]?.reports || {}));
  const pid = students[n]?.pid || await ensurePid(n);
  await F.setDoc(F.doc(db, 'students', n), { reports: { [m]: comment } }, { merge: true });
  if (fresh) notifyStudent(n, 'report', students[n]?.aud === 'adults' ? `Звіт за ${monthName(m)} готовий` : `Звіт за ${monthName(m)} готовий — покажи батькам!`);
  return reportUrl(pid, m);
}
$('#repForm').onsubmit = async e => {
  e.preventDefault();
  try { const url = await saveReport(); $('#repDlg').close(); copyText(url, 'Посилання на звіт скопійовано — надішли батькам'); }
  catch (err) { toast(errText(err)); }
};
$('#repForm').onclick = async e => {
  if (e.target.closest('[data-reptext]')) { const f = $('#repForm'); return copyText(msgReport(f.dataset.name, f.elements['m'].value), 'Текст звіту скопійовано — встав у Telegram/Viber'); }
  if (!e.target.closest('[data-repopen]')) return;
  const w = open('', '_blank'); // вікно — одразу, поки браузер вважає це натисканням
  try { const url = await saveReport(); if (w) w.location = url; else location.href = url; }
  catch (err) { w?.close(); toast(errText(err)); }
};

// Кабінет: картка останнього звіту на «Огляді»
// 💳 Дорослий учень: оплата (картка, вартість, історія) і банка «На мрію» — те, що дітям показує кабінет батьків
function renderMeAdult() {
  const box = $('#meAdult');
  if (!box) return;
  box.hidden = me.aud !== 'adults';
  if (box.hidden) return;
  const r = me.remaining ?? 0, paid = me.paid || 0;
  const pays = me.pays || [];
  const html = `<section class="adp"><header class="adp-hd"><h3>💳 Оплата навчання</h3><span class="adp-left ${r <= 0 ? 'bad' : r <= 3 ? 'warn' : ''}">Залишилось: <b>${r}</b> ${lessonsWord(r)}</span></header>
    ${r <= 3 ? `<p class="adp-due ${r <= 0 ? 'bad' : ''}">${r <= 0 ? '⏰ Абонемент закінчився — поповніть його, щоб наступне заняття відбулося за розкладом.' : `⏰ Час поповнити абонемент — ${r === 1 ? 'лишилося останнє заняття' : `лишилося ${r} ${lessonsWord(r)}`}. Оплатіть заздалегідь, щоб навчання йшло без пауз і затримок.`}</p>` : ''}
    <div class="adp-grid">
      <div class="adp-card">${payCard()}
        <p><b class="adp-warn">⚠️ Призначення платежу не пишіть — залиште поле порожнім.</b> Після оплати напишіть у <button class="link" data-gotab="me-chat">чат</button> — заняття додадуться до абонемента.</p></div>
      <div class="adp-price"><small>Вартість</small><ul>${PACKS.filter(x => x.n > 1).map(x => { const sum = x.n === 20 && me.price20 || x.sum, save = x.n * PACKS[0].sum - sum;
        return `<li><b>${x.n} ${lessonsWord(x.n)}</b><span>${money(sum)}<small>${money(sum / x.n)} за заняття</small>${save > 0 ? `<small class="adp-save">економія ${money(save)}</small>` : ''}</span></li>`; }).join('')}</ul>
        <p class="muted small">Оплачено ${paid}, проведено ${Math.max(0, paid - r)}. Списуються проведені заняття й пропуски без попередження; перенесене заздалегідь — ні.</p></div>
    </div>
    <details class="adp-hist"${pays.length ? '' : ' hidden'}><summary>Історія оплат (${pays.length})</summary><ul>${pays.map(x => `<li><span>${longDate(x.date)} ${x.date.slice(0, 4)}</span><b>${x.lessons} ${lessonsWord(x.lessons)}</b><span>${money(x.amount)}</span>${x.disc ? `<small>${x.disc === 100 ? 'безкоштовно — за рекомендації' : `знижка ${x.disc}%`}</small>` : ''}</li>`).join('')}</ul></details>
    <div class="adp-jar"><span class="adp-jar-ic" aria-hidden="true">🫙</span><div><b>Банка «На мрію»</b><p>Якщо вам подобається навчання, можна підтримати викладача будь-якою сумою. Це зовсім необов’язково — але дуже приємно 💛</p></div>
      <a class="jar-btn" href="${JAR_URL}" target="_blank" rel="noopener">💛 Поповнити банку</a></div></section>`;
  if (box._html !== html) box.innerHTML = box._html = html;
}
function renderMeReport() {
  renderMeAdult();
  // дорослий учень (група «Дорослі» в картці учня): без дитячих вкладок, запрошення друзів і підказок для батьків
  const adult = me.aud === 'adults';
  document.body.classList.toggle('adult', adult);
  const m = (me.reports || []).at(-1), box = $('#meReport'), show = !!(me.pid && m && m >= shiftMonth(monthKey(), -1));
  box.hidden = !show;
  box.innerHTML = show ? `<div class="folio-link rep-link"><span>📊</span><div><b>Звіт за ${esc(monthName(m))}</b><small class="muted">${adult ? 'Що вивчено за місяць, теми, завдання й відгук викладача' : 'Що ти вивчив(ла) за місяць, медалі й відгук викладача — покажи батькам'}</small></div>
    <a class="ghost link-btn" href="${esc(reportUrl(me.pid, m))}" target="_blank" rel="noopener">Відкрити</a><button class="btn sm" data-sharereport="${m}">Поділитися</button></div>` : '';
}
$('#meReport').onclick = e => { const b = e.target.closest('[data-sharereport]'); if (b) shareFolio(reportUrl(me.pid, b.dataset.sharereport), me.name, `звіт за ${monthName(b.dataset.sharereport)}`); };
$('#folio').onclick = e => {
  const c = e.target.closest('[data-fcert]');
  if (c) return openCert(folio.name, folio.certs[+c.dataset.fcert]);
  const fw = e.target.closest('[data-fw]');
  if (fw) return openWork(+fw.dataset.fw);
  if (e.target.closest('[data-fshare]')) shareFolio(location.href, folio.name, reportId ? `звіт за ${monthName(reportId)}` : 'портфоліо');
};

// ---------- Челендж місяця: contest/{YYYY-MM} (тема), entries/{id фото} (робота), images/{id} (фото), entries/{id}/votes/{глядач} ----------
// Роботу на публічну сторінку додає лише викладач (фото дітей — тільки після перевірки)
const monthKey = () => tzParts(BASE_TZ, Date.now()).date.slice(0, 7);
const contestId = (() => { const v = new URLSearchParams(location.search).get('c'); return v === null ? null : /^\d{4}-\d{2}$/.test(v) ? v : monthKey(); })();
let contest = {}, contestEntries = {}, contestVotes = {}, contestMonth = contestId || monthKey(), contestUnsub = [];
// Один голос за роботу з одного браузера. shortcut: інший браузер = ще голос; для серйозних призів — вхід через Google
const voterId = (() => {
  let v = ''; try { v = localStorage.getItem('rozklad-voter') || ''; } catch {}
  if (!/^[a-z0-9]{16,40}$/.test(v)) {
    v = Array.from(crypto.getRandomValues(new Uint8Array(14)), b => (b % 36).toString(36)).join('') + Date.now().toString(36);
    try { localStorage.setItem('rozklad-voter', v); } catch {}
  }
  return v;
})();
// Рейтинг: середня оцінка, «притягнута» до 3★ на перших голосах, — одна п'ятірка не обганяє десять четвірок
function contestStats(id) {
  const v = Object.values(contestVotes[id] || {}).map(x => x.stars).filter(s => s >= 1 && s <= 5), n = v.length, sum = v.reduce((a, b) => a + b, 0);
  return { n, avg: n ? sum / n : 0, score: (sum + 9) / (n + 3) };
}
console.assert((() => { contestVotes = { a: { x: { stars: 5 } }, b: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, { stars: 4 }])) };
  const r = contestStats('b').score > contestStats('a').score && contestStats('a').avg === 5; contestVotes = {}; return r; })(), 'contestStats()');
function watchEntries(m) {
  contestUnsub.forEach(u => u()); contestUnsub = []; contestEntries = {}; contestVotes = {}; contestMonth = m;
  const vs = {};
  if (m !== monthKey()) contestUnsub.push(F.onSnapshot(F.doc(db, 'contest', m), d => { contest[m] = d.exists() ? d.data() : null; render(); }, () => { contest[m] = null; render(); }));
  contestUnsub.push(F.onSnapshot(F.collection(db, 'contest', m, 'entries'), s => {
    contestEntries = {}; s.forEach(d => contestEntries[d.id] = d.data());
    for (const id of Object.keys(contestEntries)) vs[id] ||= F.onSnapshot(F.collection(db, 'contest', m, 'entries', id, 'votes'),
      v => { contestVotes[id] = {}; v.forEach(x => contestVotes[id][x.id] = x.data()); render(); }, () => {});
    render();
  }, () => {}));
  contestUnsub.push(() => Object.values(vs).forEach(u => u()));
}
function loadContestImg(id) {
  const k = 'c' + id;
  if (imgCache[k]) return;
  imgCache[k] = 'loading';
  F.getDoc(F.doc(db, 'contest', contestMonth, 'images', id)).then(d => {
    const s = d.data()?.image;
    imgCache[k] = isData(s) && s.startsWith('data:image/') ? s : 'none';
    render();
  }).catch(() => { imgCache[k] = 'none'; });
}
const contestList = () => Object.entries(contestEntries).map(([id, e]) => ({ id, ...e, ...contestStats(id) })).sort((a, b) => b.score - a.score || b.n - a.n);
const contestUrl = m => location.origin + location.pathname + '?c=' + m;

// Публічна галерея ?c=місяць
function renderContest() {
  document.body.classList.add('folio-mode');
  const box = $('#folio'), m = contestId, c = contest[m];
  box.hidden = false;
  if (c === undefined) { box.innerHTML = '<p class="empty">Завантаження челенджу…</p>'; return; }
  if (!c) { box.innerHTML = '<div class="folio-hero"><div><h1>Челенджу ще немає</h1><p class="lead">Зазирни трохи пізніше 🙂</p></div></div>'; return; }
  const open = !c.winner, list = contestList();
  const html = `<div class="contest-hero"><span class="ch-cup">🏆</span><div><small>Челендж місяця · ${monthName(m)}</small><h1>${esc(c.title)}</h1>
      ${c.desc ? `<p class="lead">${esc(c.desc)}</p>` : ''}
      <p>${open ? 'Оцінюй роботи зірочками ⭐ Автор найкращої отримає медаль «Учень місяця» 👑' : `👑 Учень місяця — <b>${esc(c.winnerName || '')}</b>. Дякуємо всім, хто голосував!`}</p>
      <button class="btn sm" data-sharecontest>Поділитися</button></div></div>
    ${list.length ? `<div class="contest-grid">${list.map(e => contestCard(e, open, c.winner)).join('')}</div>` : '<p class="empty">Роботи учнів з\'являться тут зовсім скоро 🎨</p>'}
    <div class="folio-cta">
      <div><h2>Хочете, щоб ваша дитина теж створювала ігри й брала участь у челенджах?</h2>
      <p>Індивідуальні онлайн-заняття 1:1 з програмування, створення ігор, сайтів і відеомонтажу.</p></div>
      <div class="folio-btns"><a class="btn" href="${location.pathname}${myRef() ? '?ref=' + myRef() : ''}" data-trialgo>🎁 Пробний урок</a>
        <a class="btn ghost" href="https://balanstudy.com.ua/" target="_blank" rel="noopener">Дізнатися про заняття</a></div>
    </div>`;
  if (box._html !== html) box.innerHTML = box._html = html;
}
function contestCard(e, open, winner) {
  loadContestImg(e.id);
  const src = imgCache['c' + e.id], mine = contestVotes[e.id]?.[voterId]?.stars || 0;
  return `<article class="centry${e.id === winner ? ' win' : ''}">
    ${src?.startsWith('data:image/') ? `<a href="${src}" target="_blank"><img src="${src}" alt="${esc(e.caption || 'Робота')}" loading="lazy"></a>` : '<div class="ph-wait"></div>'}
    <div class="ce-body"><b>${e.id === winner ? '👑 ' : ''}${esc(e.name)}</b>${e.caption ? `<small>${esc(e.caption)}</small>` : ''}
      <div class="stars" role="group" aria-label="Оцінка роботи">${[1, 2, 3, 4, 5].map(s => `<button data-vote="${e.id}" data-s="${s}" class="${s <= mine ? 'on' : ''}"${mine || !open ? ' disabled' : ''} aria-label="${s} з 5">★</button>`).join('')}</div>
      <small class="muted">${e.n ? `★ ${e.avg.toFixed(1)} · ${e.n} ${plural(e.n, 'голос', 'голоси', 'голосів')}` : 'Ще немає оцінок — будь першим!'}${mine ? ` · твоя оцінка ${mine}★` : ''}</small></div></article>`;
}
$('#folio').addEventListener('click', e => {
  if (!contestId) return;
  if (e.target.closest('[data-sharecontest]')) {
    const t = `Проголосуй за роботи учнів Balan Study 🏆 «${contest[contestId]?.title || ''}»`;
    return navigator.share ? navigator.share({ title: 'Челендж місяця', text: t, url: location.href }).catch(() => {}) : copyText(location.href, 'Посилання скопійовано');
  }
  if (e.target.closest('[data-trialgo]')) { e.preventDefault(); location.href = e.target.closest('a').href + (e.target.closest('a').href.includes('?') ? '&' : '?') + 'trial=1'; return; }
  const v = e.target.closest('[data-vote]');
  if (!v || v.disabled || !F) return;
  const id = v.dataset.vote, stars = +v.dataset.s;
  (contestVotes[id] ||= {})[voterId] = { stars }; // одразу показати
  render();
  F.setDoc(F.doc(db, 'contest', contestId, 'entries', id, 'votes', voterId), { stars, created: F.serverTimestamp() })
    .then(() => toast('Дякуємо за голос ⭐')).catch(err => { delete contestVotes[id][voterId]; render(); toast(err?.code === 'permission-denied' ? 'Ти вже голосував(ла) за цю роботу або голосування закрито' : errText(err)); });
});

// Учень: картка челенджу на «Огляді»
function renderContestMe() {
  const m = monthKey(), c = contest[m], box = $('#contestMe');
  box.hidden = !c;
  if (!c) return;
  const sent = Object.values(mePhotos).some(p => (p.caption || '').startsWith('🏆') && iso(new Date(ms(p.created) || Date.now())).slice(0, 7) === m);
  const inGallery = Object.values(contestEntries).length && Object.keys(contestEntries).some(id => mePhotos[id]);
  const html = `<span class="ch-cup">🏆</span><div><small>Челендж місяця</small><b>${esc(c.title)}</b>${c.desc ? `<details class="ch-more"><summary>📋 Що зробити у твоєму курсі</summary><p class="ch-desc">${esc(c.desc)}</p></details>` : ''}
    <p class="small">${c.winner ? `👑 Учень місяця — ${esc(c.winnerName || '')}` : inGallery ? '✅ Твоя робота в галереї! Поклич рідних і друзів проголосувати' : sent ? '⏳ Роботу надіслано — викладач додасть її в галерею' : c.desc ? '' : 'Зроби роботу, сфотографуй або зроби скриншот і надішли — найкраща отримає медаль «Учень місяця» 👑'}</p>
    <div class="ch-btns">${c.winner ? '' : `<button class="btn sm" data-contestsend>📷 ${sent ? 'Надіслати ще' : 'Надіслати роботу'}</button>`}<a class="ghost link-btn" href="?c=${m}" target="_blank" rel="noopener">Галерея й голосування ↗</a></div></div>`;
  if (box._html !== html) box.innerHTML = box._html = html;
}
$('#contestMe').addEventListener('click', e => {
  if (!e.target.closest('[data-contestsend]')) return;
  showTab($('#me .tabs'), 'me-photos');
  openMw(`🏆 ${contest[monthKey()]?.title || ''}`.slice(0, 200));
});

// Викладач: фото учня → на челендж і назад
async function toggleContest(n, id, tok) {
  const m = monthKey(), key = `${m}/${id}`, st = students[n] || {}, on = (st.contestEntries || []).includes(key);
  try {
    const eRef = F.doc(db, 'contest', m, 'entries', id), iRef = F.doc(db, 'contest', m, 'images', id), bt = F.writeBatch(db);
    if (on) {
      (await F.getDocs(F.collection(db, 'contest', m, 'entries', id, 'votes'))).forEach(d => bt.delete(d.ref));
      bt.delete(eRef); bt.delete(iRef);
      bt.set(F.doc(db, 'students', n), { contestEntries: F.arrayRemove(key) }, { merge: true });
      await bt.commit();
      return toast('Роботу прибрано з челенджу');
    }
    let image = imgCache[id];
    if (!isData(image)) image = (await F.getDoc(F.doc(db, 'public', tok, 'photoData', id))).data()?.image;
    if (!isData(image) || !image.startsWith('data:image/')) return toast('Фото ще не завантажилось, спробуй за секунду');
    let caption = (photos[id]?.caption || '').replace(/^🏆\s*/, '');
    if (caption === contest[m]?.title) caption = '';
    bt.set(iRef, { image });
    bt.set(eRef, { name: n.split(' ')[0], caption: caption.slice(0, 200), created: F.serverTimestamp() });
    bt.set(F.doc(db, 'students', n), { contestEntries: F.arrayUnion(key) }, { merge: true });
    await bt.commit();
    toast('Робота на челенджі 🏆');
  } catch (e) { toast(errText(e)); }
}

// Готові теми челенджу: кожен курс робить своє — тож можна порівнювати гру, сайт і відео в одній галереї
const CONTEST_END = 'Надішли скриншот, фото або посилання на роботу до кінця місяця. Найкраща робота — «Учень місяця» 👑';
const CONTEST_IDEAS = [
  ['Зимове диво ❄️', ['Кожен робить зимову роботу у своєму курсі:',
    '🎮 Ігри (Scratch, Roblox, Kodu, Construct) — гра чи анімація про зиму',
    '🐍 Python / C++ — програма-привітання або міні-гра «Сніжки»',
    '🌐 Сайти — новорічна сторінка-листівка',
    '🎨 Figma — дизайн святкової листівки',
    '🎬 CapCut — зимове відео до 30 секунд',
    '🤖 ШІ — зимова казка або картинка, створена з ШІ',
    '🧊 Tinkercad / Arduino — 3D-сніговик, ялинка чи гірлянда, що блимає',
    '💻 Інформатика — презентація «Мій ідеальний зимовий день»']],
  ['Моя мрія 🚀', ['Покажи свою мрію у своєму курсі:',
    '🎮 Ігри — герой іде до мрії, а на шляху перешкоди',
    '🐍 Python / C++ — тест «Яка професія тобі пасує?»',
    '🌐 Сайти — сторінка про твою мрію',
    '🎨 Figma — постер або екран застосунку мрії',
    '🎬 CapCut — відео «Ким я хочу стати»',
    '🤖 ШІ — картинка тебе в майбутньому',
    '🧊 Tinkercad / Arduino — модель будинку, машини чи робота мрії',
    '💻 Інформатика — презентація про свою мрію']],
  ['Корисна штука 💡', ['Зроби щось, що допоможе людям або тобі самому:',
    '🎮 Ігри — гра, яка чогось навчає (таблиця множення, англійські слова)',
    '🐍 Python / C++ — калькулятор, планувальник чи генератор паролів',
    '🌐 Сайти — сторінка для притулку тварин або гуртка',
    '🎨 Figma — дизайн корисного застосунку',
    '🎬 CapCut — відеоінструкція «Як зробити…»',
    '🤖 ШІ — розумні підказки для навчання',
    '🧊 Tinkercad / Arduino — корисний гаджет або 3D-модель',
    '💻 Інформатика — пам\'ятка «Безпека в інтернеті»']],
  ['Мій улюблений герой 🦸', ['Створи роботу про свого улюбленого героя — з книжки, мультика чи вигаданого:',
    '🎮 Ігри — гра з цим героєм',
    '🐍 Python / C++ — текстова пригода героя',
    '🌐 Сайти — фан-сторінка героя',
    '🎨 Figma — постер або комікс',
    '🎬 CapCut — трейлер про героя',
    '🤖 ШІ — комікс або казка з ШІ',
    '🧊 Tinkercad / Arduino — 3D-фігурка героя',
    '💻 Інформатика — презентація-досьє героя']],
].map(([t, lines]) => ({ t, d: [...lines, '', CONTEST_END].join('\n') }));
console.assert(CONTEST_IDEAS.every(x => x.t.length <= 80 && x.d.length <= 800), 'CONTEST_IDEAS fit');
// Викладач: тема місяця, роботи з оцінками, переможець
function renderContestAdmin() {
  const m = contestMonth, c = contest[m], el = $('#contestAdmin'), list = contestList();
  const html = `<h4 class="sep">🏆 Челендж місяця</h4>
    <form class="contest-form"><label class="fl">Місяць<select name="m">${[...new Set([m, ...[-1, 0, 1, 2, 3].map(n => shiftMonth(monthKey(), n))])].sort().map(k => `<option value="${k}"${k === m ? ' selected' : ''}>${monthName(k)}</option>`).join('')}</select></label>
      <label class="fl">Готова тема для всіх курсів<select name="preset"><option value="">— обрати, і поля заповняться —</option>${CONTEST_IDEAS.map((x, i) => `<option value="${i}">${esc(x.t)}</option>`).join('')}</select></label>
      <label class="fl">Тема<input name="title" maxlength="80" value="${esc(c?.title || '')}" placeholder="Напр.: Зроби гру про зиму" required></label>
      <label class="fl">Опис (необов'язково)<textarea name="desc" maxlength="800" rows="6" placeholder="Що зробити, до якого числа">${esc(c?.desc || '')}</textarea></label>
      <div class="actions"><button class="btn sm">${c ? 'Зберегти' : 'Оголосити челендж'}</button>
        ${c ? `<a class="ghost link-btn" href="?c=${m}" target="_blank" rel="noopener">Галерея ↗</a><button type="button" class="ghost link-btn" data-copycontest>🔗 Посилання для батьків</button>` : ''}</div></form>
    ${!c ? '<p class="muted small">Після оголошення всі учні отримають сповіщення, а на головній з\'явиться банер «Голосуй».</p>'
      : list.length ? `<ul class="contest-admin">${list.map(e => `<li><b>${e.id === c.winner ? '👑 ' : ''}${esc(e.name)}</b><small>${esc(e.caption || '')}</small>
          <span>★ ${e.n ? e.avg.toFixed(1) : '—'} · ${e.n} ${plural(e.n, 'голос', 'голоси', 'голосів')}</span>${c.winner ? '' : `<button class="ghost link-btn" data-winner="${e.id}">👑 Переможець</button>`}</li>`).join('')}</ul>`
      : '<p class="muted small">Робіт ще немає. Учні надсилають їх з кабінету («🏆 Надіслати роботу»), а ти додаєш кнопкою «🏆 На челендж» у фото учня («Учні» → 📷).</p>'}`;
  if (el._html !== html) el.innerHTML = el._html = html;
}
$('#contestAdmin').addEventListener('change', e => {
  if (e.target.name === 'm' && /^\d{4}-\d{2}$/.test(e.target.value)) watchEntries(e.target.value);
  const idea = e.target.name === 'preset' && CONTEST_IDEAS[e.target.value];
  if (idea) { const f = e.target.form; f.elements['title'].value = idea.t; f.elements['desc'].value = idea.d; }
});
$('#contestAdmin').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, m = f.elements['m'].value, title = f.elements['title'].value.trim().slice(0, 80), desc = f.elements['desc'].value.trim().slice(0, 800);
  if (!/^\d{4}-\d{2}$/.test(m) || !title) return toast('Вкажи місяць і тему');
  const isNew = !contest[m];
  run(F.setDoc(F.doc(db, 'contest', m), { title, desc }, { merge: true }).then(() => {
    toast(isNew ? 'Челендж оголошено 🏆' : 'Збережено');
    if (isNew && m === monthKey()) for (const [n, st] of Object.entries(students))
      if (st.token && !isArchived(n)) notifyStudent(n, 'contest', `Новий челендж місяця: «${title}» 🏆 Надішли свою роботу!`);
  }));
});
$('#contestAdmin').addEventListener('click', async e => {
  if (e.target.closest('[data-copycontest]')) return copyText(`Голосуйте за роботи учнів Balan Study 🏆 «${contest[contestMonth]?.title || ''}»\n${contestUrl(contestMonth)}`, 'Посилання скопійовано — надішли в чат батькам');
  const w = e.target.closest('[data-winner]');
  if (!w) return;
  if (!await ask('Обрати переможця?', 'Голосування закриється, учень отримає медаль «Учень місяця 👑».', 'Обрати', false)) return;
  const m = contestMonth, id = w.dataset.winner, key = `${m}/${id}`, ent = contestEntries[id];
  const n = Object.keys(students).find(k => (students[k].contestEntries || []).includes(key)), medal = 'Учень місяця 👑';
  const bt = F.writeBatch(db);
  bt.set(F.doc(db, 'contest', m), { winner: id, winnerName: ent?.name || '' }, { merge: true });
  if (n) bt.set(F.doc(db, 'students', n), { badges: F.arrayUnion(medal) }, { merge: true });
  run(bt.commit().then(() => {
    if (n) notifyStudent(n, 'badge', `Ти — Учень місяця 👑 Твоя робота перемогла в челенджі «${contest[m]?.title || ''}» (+${XP.medal} XP)`);
    toast('Переможця оголошено 👑');
  }));
});

// ---------- Ялинка (листопад–січень) — стоїть у «Моєму домі», прикраси відкриваються з рівнями ----------
const isWinter = () => [11, 12, 1].includes(+tzParts(BASE_TZ, Date.now()).date.slice(5, 7));
const ORN = [['ball', 'Кулька', 1], ['bell', 'Дзвіночок', 2], ['candy', 'Льодяник', 3], ['flake', 'Сніжинка', 4], ['gift', 'Подарунок', 5], ['heart', 'Сердечко', 6]];
const ORN_C = ['#E5364F', '#FFD23F', '#3D8BFF', '#9B5CFF', '#12C2A0', '#FF8A3D'];
const TREE_TIERS = [[150, 30, 95, 110, 205, 110], [150, 70, 75, 170, 225, 170], [150, 120, 55, 240, 245, 240], [150, 170, 35, 300, 265, 300]];
let meTree = { items: [], lights: true }, treeTool = 'ball', treeColor = 0;
const inTri = (x, y, [ax, ay, bx, by, cx, cy]) => { const s = (px, py, qx, qy, rx, ry) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry), d1 = s(x, y, ax, ay, bx, by), d2 = s(x, y, bx, by, cx, cy), d3 = s(x, y, cx, cy, ax, ay); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
const onTree = (x, y) => TREE_TIERS.some(t => inTri(x, y, t));
console.assert(onTree(150, 200) && !onTree(20, 50) && !onTree(150, 345), 'onTree()');
function ornSvg(o, i) {
  const { x, y } = o, c = ORN_C[o.c] || ORN_C[0], k = `data-orn="${i}"`;
  switch (o.t) {
    case 'top': return `<path ${k} class="top" d="M150 6l6.5 13.5 15 2-11 10.4 2.7 14.7L150 39.6l-13.2 7 2.7-14.7-11-10.4 15-2Z" fill="#FFD23F" stroke="#C98B00" stroke-width="2"/>`;
    case 'ball': return `<g ${k}><rect x="${x - 2.5}" y="${y - 13}" width="5" height="4" fill="#C9A227"/><circle cx="${x}" cy="${y}" r="9" fill="${c}"/><circle cx="${x - 3}" cy="${y - 3}" r="2.5" fill="#fff" opacity=".6"/></g>`;
    case 'bell': return `<g ${k}><path d="M${x - 8} ${y + 6}Q${x - 8} ${y - 9} ${x} ${y - 9}Q${x + 8} ${y - 9} ${x + 8} ${y + 6}Z" fill="${c}"/><circle cx="${x}" cy="${y + 8}" r="2.5" fill="#C9A227"/></g>`;
    case 'candy': return `<g ${k} fill="none" stroke-width="4" stroke-linecap="round"><path d="M${x + 3} ${y + 11}V${y - 3}a5 5 0 0 0-10 0" stroke="#fff"/><path d="M${x + 3} ${y + 11}V${y - 3}a5 5 0 0 0-10 0" stroke="${c}" stroke-dasharray="3 3"/></g>`;
    case 'flake': return `<g ${k} stroke="#fff" stroke-width="2.2" stroke-linecap="round"><circle cx="${x}" cy="${y}" r="10" fill="transparent" stroke="none"/><path d="M${x} ${y - 9}V${y + 9}M${x - 8} ${y - 4.5}L${x + 8} ${y + 4.5}M${x - 8} ${y + 4.5}L${x + 8} ${y - 4.5}"/></g>`;
    case 'gift': { const rb = o.c === 1 || o.c === 5 ? '#E5364F' : '#FFD23F'; // на жовтій/помаранчевій коробці жовта стрічка зливалась; хрест робив з коробки прапор
      return `<g ${k}><rect x="${x - 9}" y="${y - 5}" width="18" height="13" rx="1.5" fill="${c}"/><rect x="${x - 10.5}" y="${y - 8}" width="21" height="5" rx="1.5" fill="${c}"/><rect x="${x - 10.5}" y="${y - 3.5}" width="21" height="1.5" fill="#000" opacity=".18"/>
        <rect x="${x - 2}" y="${y - 8}" width="4" height="16" fill="${rb}"/><path d="M${x} ${y - 8}C${x - 3} ${y - 15} ${x - 10} ${y - 13} ${x - 7} ${y - 9}C${x - 5} ${y - 7} ${x - 2} ${y - 8} ${x} ${y - 8}C${x + 3} ${y - 15} ${x + 10} ${y - 13} ${x + 7} ${y - 9}C${x + 5} ${y - 7} ${x + 2} ${y - 8} ${x} ${y - 8}Z" fill="${rb}"/></g>`; }
    case 'heart': return `<path ${k} d="M${x} ${y + 8}L${x - 8} ${y - 1}A4.5 4.5 0 0 1 ${x} ${y - 5}A4.5 4.5 0 0 1 ${x + 8} ${y - 1}Z" fill="${c}"/>`;
  }
  return '';
}
// Дані з бази пише учень — перед показом лишаємо лише відомі прикраси з числами в межах ялинки
const cleanTree = items => (Array.isArray(items) ? items : []).filter(o => o && (o.t === 'top' || ORN.some(r => r[0] === o.t))).slice(0, 80)
  .map(o => ({ t: o.t, x: Math.max(0, Math.min(300, Math.round(+o.x) || 0)), y: Math.max(0, Math.min(360, Math.round(+o.y) || 0)), c: Math.max(0, Math.min(ORN_C.length - 1, Math.round(+o.c) || 0)) }));
function treeSvg(items, lights) {
  const garland = [[105, 100, 195, 100], [88, 160, 212, 160], [70, 228, 230, 228], [52, 288, 248, 288]].map(([x1, y1, x2, y2], r) =>
    `<path d="M${x1} ${y1 - 8}Q150 ${y1 + 10} ${x2} ${y2 - 8}" fill="none" stroke="#C9A227" stroke-width="1.2" opacity=".7"/>` +
    Array.from({ length: 7 }, (_, i) => { const t = (i + .5) / 7, x = x1 + (x2 - x1) * t, y = y1 - 8 + 18 * 2 * t * (1 - t) * 1.1; return `<circle class="lt${lights ? ' on' : ''}" style="--d:${((i + r) % 3) * .4}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="${ORN_C[(i + r) % ORN_C.length]}"/>`; }).join('')).join('');
  return `<svg class="tree" viewBox="0 0 300 360" role="img" aria-label="Ялинка">
    <ellipse cx="150" cy="335" rx="135" ry="18" fill="#fff" opacity=".85"/>
    <rect x="135" y="296" width="30" height="38" rx="4" fill="#8B5A2B"/>
    ${TREE_TIERS.slice().reverse().map(([ax, ay, bx, by, cx, cy], i) => `<path d="M${ax} ${ay}L${bx} ${by}Q150 ${by + 14} ${cx} ${cy}Z" fill="${['#0E7A4F', '#12935F', '#17A86C', '#1FBF7A'][i]}"/>`).join('')}
    ${garland}${items.map(ornSvg).join('')}</svg>`;
}
function renderTree(g) {
  $('#treeTabBtn')?.remove(); // старий index.html із кешу: окремої вкладки більше немає
  const box = $('#meTree');
  if (!box) return;
  box.hidden = !isWinter();
  if (box.hidden) return;
  const items = cleanTree(meTree.items), lights = meTree.lights !== false;
  const html = `<div class="tree-wrap"><div class="tree-stage">${treeSvg(items, lights)}</div>
    <div class="tree-side"><h3>Ялинка в моєму домі 🎄</h3><p class="muted small">Вона стоїть у твоїй кімнаті — наряджай тут. Обери прикрасу й торкнись ялинки, щоб повісити. Торкнись прикраси — і вона зникне. Нові прикраси відкриваються з рівнями!</p>
      <div class="tree-tools">${ORN.map(([t, name, need]) => `<button class="av-opt${treeTool === t ? ' on' : ''}" data-tool="${t}"${g.lvl < need ? ` disabled title="Відкриється на рівні ${need}"` : ''}>
        <svg viewBox="-14 -14 28 28" width="26" height="26">${ornSvg({ t, x: 0, y: 0, c: treeColor }, -1)}</svg>${esc(name)}${g.lvl < need ? ` <small>🔒 ${need}</small>` : ''}</button>`).join('')}</div>
      <div class="tree-colors">${ORN_C.map((c, i) => `<button class="${i === treeColor ? 'on' : ''}" data-color="${i}" style="background:${c}" aria-label="Колір ${i + 1}"></button>`).join('')}</div>
      <div class="tree-acts"><button class="ghost link-btn" data-top>${items.some(o => o.t === 'top') ? '⭐ Зняти зірку' : '⭐ Зірка на верхівку'}</button>
        <button class="ghost link-btn" data-lights>${lights ? '💡 Вимкнути гірлянду' : '💡 Увімкнути гірлянду'}</button>
        <button class="ghost link-btn danger" data-clear>Зняти все</button></div>
      <p class="muted small">Прикрас: ${items.length} з 60</p></div></div>`;
  if (box._html !== html) box.innerHTML = box._html = html;
}
let treeSave;
function saveTree() {
  meTree = { items: cleanTree(meTree.items), lights: meTree.lights !== false };
  render();
  clearTimeout(treeSave);
  treeSave = setTimeout(() => token && F && run(F.setDoc(F.doc(db, 'public', token, 'tree', 'me'), meTree)), 600);
}
$('#meTree').addEventListener('click', e => {
  const items = meTree.items = cleanTree(meTree.items);
  const tool = e.target.closest('[data-tool]'), col = e.target.closest('[data-color]');
  if (tool) { if (!tool.disabled) treeTool = tool.dataset.tool; return render(); }
  if (col) { treeColor = +col.dataset.color; return render(); }
  if (e.target.closest('[data-lights]')) { meTree.lights = meTree.lights === false; return saveTree(); }
  if (e.target.closest('[data-clear]')) { meTree.items = []; return saveTree(); }
  if (e.target.closest('[data-top]')) { meTree.items = items.some(o => o.t === 'top') ? items.filter(o => o.t !== 'top') : [...items, { t: 'top', x: 150, y: 26, c: 1 }]; return saveTree(); }
  const orn = e.target.closest('[data-orn]');
  if (orn && +orn.dataset.orn >= 0) { items.splice(+orn.dataset.orn, 1); return saveTree(); }
  const svg = e.target.closest('svg.tree');
  if (!svg) return;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse()), x = Math.round(p.x), y = Math.round(p.y);
  const ground = treeTool === 'gift' && y > 300 && y < 352 && x > 20 && x < 280;
  if (!onTree(x, y) && !ground) return toast(treeTool === 'gift' ? 'Подарунки — на ялинку або під неї 🎁' : 'Вішай прикраси на ялинку 🎄');
  if (items.length >= 60) return toast('Ялинка вже повна! Зніми щось, щоб повісити нове');
  items.push({ t: treeTool, x, y, c: treeColor });
  saveTree();
});

// ---------- Сніг (листопад–січень); вимикається в налаштуваннях і внизу сторінки ----------
// Без вибору користувача поважаємо «Зменшити рух» (часто вмикає енергозбереження на телефоні); явне «увімкнути» — сильніше
const snowOn = () => { let v = null; try { v = localStorage.getItem('rozklad-snow'); } catch {} return v ? v !== '0' : !matchMedia('(prefers-reduced-motion: reduce)').matches; };
function snow() {
  const cv = $('#snow'), on = isWinter() && snowOn() && !parentId; // кабінет батьків — строгий, без снігу
  $('#snowBtn').hidden = !isWinter();
  $('#snowBtn').textContent = snowOn() ? '❄️ Вимкнути сніг' : '❄️ Увімкнути сніг';
  cv.hidden = !on;
  if (!on) { cancelAnimationFrame(snow.raf); snow.raf = 0; return; }
  if (snow.raf) return;
  let g = null; try { g = cv.getContext('2d'); } catch {}
  if (!g) { cv.hidden = true; return; } // старі відеодрайвери (Windows 7) — без снігу, але сайт працює
  let w, h;
  const size = () => { w = cv.width = innerWidth; h = cv.height = innerHeight; };
  size();
  if (!snow.resize) addEventListener('resize', snow.resize = () => size());
  const flakes = Array.from({ length: innerWidth < 760 ? 45 : 90 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 2.2 + .8, s: Math.random() * .6 + .35, d: Math.random() * 6.3 }));
  const tick = () => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = darkNow() ? 'rgba(255,255,255,.8)' : 'rgba(120,150,220,.55)';
    for (const f of flakes) {
      f.y += f.s; f.d += .012; f.x += Math.sin(f.d) * .4;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      g.beginPath(); g.arc(f.x, f.y, f.r, 0, 6.3); g.fill();
    }
    snow.raf = requestAnimationFrame(tick);
  };
  tick();
}
const toggleSnow = () => { try { localStorage.setItem('rozklad-snow', snowOn() ? '0' : '1'); } catch {} snow(); render(); };
$('#snowBtn').onclick = toggleSnow;
try { snow(); } catch (e) { console.error(e); }

$('#tab-stats').addEventListener('click', e => {
  const b = e.target.closest('[data-revhide]');
  if (!b || !reviewsPub) return;
  const id = b.dataset.revhide, hidden = !reviewsPub[id]?.hidden;
  run(F.setDoc(F.doc(db, 'reviews', id), { hidden }, { merge: true }).then(() => toast(hidden ? 'Відгук сховано з сайту' : 'Відгук знову на сайті')));
});

// ---------- PWA ----------
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
let installEvt;
$('#snav').onclick = e => { const b = e.target.closest('[data-view]'); if (b) setView(b.dataset.view); };
$('.bnav').onclick = e => {
  const b = e.target.closest('[data-view]');
  if (!b) return;
  // у викладача чати живуть у його кабінеті
  setView(b.dataset.view);
};
$('#setList').onclick = e => {
  const a = e.target.closest('[data-set]')?.dataset.set;
  if (a?.startsWith('go:')) return setView(a.slice(3));
  if (a === 'notif') askNotif();
  if (a === 'theme') { $('#theme').click(); render(); }
  if (a === 'tz') $('#tzBtn').click();
  if (a === 'install') $('#install').click();
  if (a === 'snow') toggleSnow();
  if (a === 'tg') window.open(TG, '_blank', 'noopener');
  if (a === 'logout') forget();
  if (a === 'backup') downloadBackup();
  if (a === 'tset') openTSet();
  if (a === 'teacher') $('#login').click();
};
$('#signinForm').onsubmit = e => {
  e.preventDefault();
  const v = e.target.elements['code'].value.trim();
  const code = (v.match(/[?&]s=([a-z0-9]+)/i)?.[1] || v).toLowerCase();
  if (!/^[a-z0-9]{4,32}$/.test(code)) return toast('Перевір код: лише латинські літери й цифри');
  try { localStorage.setItem('rozklad-login', code); } catch {}
  location.href = location.pathname + '?s=' + code + '#profile';
};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#install').hidden = false; });
$('#install').onclick = () => { installEvt?.prompt(); $('#install').hidden = true; };

// ---------- Firebase ----------
let token = new URLSearchParams(location.search).get('s');
// Збережений код підставляємо лише у встановленому застосунку (він стартує без ?s=);
// у браузері особиста сторінка відкривається тільки за посиланням з ?s=
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// Плюс код, яким учень сам увійшов через «Профіль», — його пам'ятаємо і в браузері
try { token ? localStorage.setItem('rozklad-token', token) : token = (standalone && localStorage.getItem('rozklad-token')) || localStorage.getItem('rozklad-login'); } catch {}
if (parentId) token = null; // у кабінеті батьків не підписуємось на кабінет дитини (і не ставимо їй «в мережі»)
try { meSeen = +localStorage.getItem('rozklad-chat-' + token) || 0; } catch {}

{ const h = decodeURIComponent(location.hash.slice(1)); if (h.startsWith('code=')) window.lxHash0 = location.hash; setView(VIEWS.includes(h) ? h : token ? 'profile' : 'schedule'); } // учень за посиланням — одразу в кабінет

if (!configured) {
  lessons = { ...SEED };
  bootLessons = true;
  $('#setup').hidden = false;
  $('#login').onclick = () => toast('Спочатку підключи Firebase у config.js');
  render();
} else {
  render(); // каркас тижня одразу, дані підтягнуться зі snapshot
  const V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-firestore.js'), import(V + 'firebase-auth.js')])
    .then(([App, Fs, A]) => {
      F = Fs;
      const app = fbApp = App.initializeApp(FIREBASE_CONFIG);
      db = F.getFirestore(app);
      const auth = A.getAuth(app);
      const sub = (name, set, onErr) => F.onSnapshot(F.collection(db, name), s => {
        const m = {}; s.forEach(d => m[d.id] = d.data()); set(m); render();
      }, onErr || (e => toast(e.message)));

      F.onSnapshot(F.collection(db, 'lessons'), s => {
        lessons = {}; lessonFreeze = {}; bootLessons = true;
        s.forEach(d => { const x = d.data(); lessons[d.id] = x.student; if (x.frozenTo) lessonFreeze[d.id] = { from: x.frozenFrom || '', to: x.frozenTo }; });
        render();
      }, e => toast('Не вдалося завантажити розклад: ' + e.message));
      sub('changes', m => changes = m);

      if (token) F.onSnapshot(F.doc(db, 'public', token), d => {
        me = d.exists() ? d.data() : null;
        meMissing = !d.exists();
        if (meMissing) try { if (localStorage.getItem('rozklad-login') === token) localStorage.removeItem('rozklad-login'); } catch {}
        if (me && !$('#search').value) $('#search').value = me.name;
        render();
      }, () => {});
      if (token) F.onSnapshot(F.collection(db, 'public', token, 'photos'), s => {
        mePhotos = {}; s.forEach(d => mePhotos[d.id] = d.data()); render();
      }, () => {});
      if (token) F.onSnapshot(F.collection(db, 'public', token, 'messages'), s => {
        meMsgs = {}; s.forEach(d => meMsgs[d.id] = d.data({ serverTimestamps: 'estimate' })); render();
      }, () => {});
      const mine = (name, set) => token && F.onSnapshot(F.collection(db, 'public', token, name), s => {
        const m = {}; s.forEach(d => m[d.id] = d.data({ serverTimestamps: 'estimate' })); set(m); render();
      }, () => {});
      mine('subs', m => meSubs = m);
      mine('spins', m => meSpins = m);
      mine('gifts', m => meGifts = m);
      mine('eggs', m => { meEggs = m; meEggsReady = true; });
      mine('typ', m => { meTyp = m; window.typRefresh?.forEach(f => f()); });
      mine('mouse', m => { meMs = m; window.typRefresh?.forEach(f => f()); });
      mine('train', m => { meTrain = m; meTrainReady = true; window.typRefresh?.forEach(f => f()); });
      mine('vids', m => meVids = m);
      mine('weekly', m => meWeekly = m);
      mine('notebook', m => { meNotebook = m; meNotebookReady = true; });
      mine('praise', m => mePraise = m);
      mine('notifs', m => meNotifs = m);
      mine('avatar', m => meAvatar = m.me || {});
      mine('shop', m => { if (typeof meShop !== 'undefined') meShop = m.me || {}; });
      // захищений гаманець: якщо правила дозволяють читати — працюємо через нього (kSrv), інакше kids.js лишається в локальному режимі
      mine('wallet', m => { if (typeof meWallet !== 'undefined') meWallet = m.me || null; });
      mine('claims', m => { if (typeof meClaims !== 'undefined') { meClaims = m; kSrv = true; } });
      mine('apps', m => { meApps = m; meAppsReady = true; });
      mine('trade', m => meTrade = m);
      mine('mood', m => meMood = m.me || null);
      mine('drafts', m => meDrafts = m);
      mine('hints', m => { if (typeof meHints !== 'undefined') meHints = m; });
      mine('frz', m => meFrz = m);
      if (typeof pjSub === 'function') pjSub();
      if (token) F.onSnapshot(F.collection(db, 'trades'), s => { plTrades = {}; s.forEach(d => plTrades[d.id] = { ...d.data({ serverTimestamps: 'estimate' }), id: d.id }); render(); }, () => {});
      mine('tree', m => { if (m.me) meTree = m.me; });
      if (token) F.onSnapshot(F.collection(db, 'reviews'), s => { reviewsPub = {}; s.forEach(d => reviewsPub[d.id] = d.data()); render(); }, () => {});
      mine('ratings', m => { meRatings = m; meRatingsReady = true; });
      if (token) F.onSnapshot(F.doc(db, 'board', 'main'), d => { board = d.data() || { list: [] }; render(); }, () => {});
      // «я в мережі»: раз на хвилину, поки кабінет відкритий на екрані
      const beat = () => document.visibilityState === 'visible' && (token && me || parentId && parent)
        && F.setDoc(F.doc(db, ...(token ? ['public', token] : ['parents', parentId]), 'presence', 'me'), { at: F.serverTimestamp() }).catch(() => {});
      setInterval(beat, 60_000);
      document.addEventListener('visibilitychange', beat);
      beat.first = setInterval(() => { if (me || parent) { beat(); clearInterval(beat.first); if (me && pushOn()) enablePush(true); } }, 1000); // токен FCM буває оновлюється — освіжаємо тихо
      F.onSnapshot(F.doc(db, 'contest', monthKey()), d => { contest[monthKey()] = d.exists() ? d.data() : null; render(); }, () => { contest[monthKey()] = null; render(); });
      if (contestId) watchEntries(contestId);
      if (parentId) {
        F.onSnapshot(F.doc(db, 'parents', parentId), d => { parent = d.exists() ? d.data() : false; render(); }, () => { parent = false; render(); });
        F.onSnapshot(F.collection(db, 'parents', parentId, 'messages'), s => {
          pMsgs = {}; s.forEach(d => pMsgs[d.id] = d.data({ serverTimestamps: 'estimate' })); render();
        }, () => {});
      }
      if (folioId) {
        F.onSnapshot(F.doc(db, 'portfolio', folioId), d => { folio = d.exists() ? d.data() : false; render(); }, () => { folio = false; render(); });
        F.onSnapshot(F.collection(db, 'portfolio', folioId, 'works'), s => { folioWorks = {}; s.forEach(d => folioWorks[d.id] = d.data()); render(); }, () => {});
      }

      let unsub = [];
      A.onAuthStateChanged(auth, user => {
        unsub.forEach(u => u()); unsub = [];
        syncPublic.ready = false;
        isTeacher = !!user && user.email === TEACHER_EMAIL;
        document.body.classList.toggle('teacher', isTeacher);
        $('#login').textContent = user ? 'Вийти' : 'Вхід для викладача';
        if (user && !isTeacher) toast('Цей акаунт не має доступу до редагування');
        if (!isTeacher && curView.startsWith('tab:')) setView('schedule');
        if (isTeacher && !contestId) watchEntries(contestMonth);
        if (isTeacher) {
          // public/ оновлюємо лише після того, як завантажились і учні, і відмітки
          const loaded = new Set();
          const mark = n => { loaded.add(n); syncPublic.ready = ['students', 'attendance', 'notes', 'payments'].every(x => loaded.has(x)); };
          unsub = [
            sub('students', m => { students = m; mark('students'); }),
            sub('attendance', m => { attendance = m; mark('attendance'); }),
            sub('notes', m => { notes = m; mark('notes'); }),
            sub('payments', m => { payments = m; mark('payments'); }),
            sub('requests', m => requests = m),
            F.onSnapshot(F.collection(db, 'trades'), s => { tTrades = {}; s.forEach(d => tTrades[d.id] = { ...d.data({ serverTimestamps: 'estimate' }), id: d.id }); render(); }, e => toast(e.message)),
            // метадані всіх фото учнів (самі картинки вантажаться лише при перегляді)
            F.onSnapshot(F.collectionGroup(db, 'photos'), s => {
              photos = {}; s.forEach(d => photos[d.id] = { ...d.data(), token: d.ref.parent.parent.id }); photosFresh = !s.metadata.fromCache; render();
            }, e => toast(e.message)),
            ...['subs', 'spins', 'avatar', 'ratings', 'presence', 'gifts', 'vids', 'eggs', 'typ', 'mouse', 'train', 'trade', 'claims', 'mood', 'frz', 'weekly'].map(name => F.onSnapshot(F.collectionGroup(db, name), s => {
              const m = {};
              s.forEach(d => m[d.id + '@' + d.ref.parent.parent.id] = { ...d.data({ serverTimestamps: 'estimate' }), id: d.id, token: d.ref.parent.parent.id, root: d.ref.parent.parent.parent.id });
              if (name === 'subs') subs = m;
              if (name === 'spins') spins = Object.fromEntries(Object.entries(m).map(([k, x]) => [k, { ...x, week: x.id }]));
              if (name === 'gifts') gifts = m;
              if (name === 'eggs') eggs = m;
              if (name === 'typ') typs = m;
              if (name === 'mouse') mss = m;
              if (name === 'train') trains = m;
              if (name === 'weekly') wklys = m;
              if (name === 'vids') vids = m;
              if (name === 'trade') tProofs = m;
              if (name === 'claims') tClaims = m;
              if (name === 'mood') moods = Object.fromEntries(Object.values(m).filter(x => x.id === 'me').map(x => [x.token, x]));
              if (name === 'frz') { frzs = {}; Object.values(m).forEach(x => /^\d{4}-\d{2}-\d{2}$/.test(x.d || '') && ((frzs[x.token] ||= {})[x.d] = 1)); }
              if (name === 'presence') presence = Object.fromEntries(Object.values(m).filter(x => x.id === 'me').map(x => [(x.root === 'parents' ? 'g:' : '') + x.token, ms(x.at)]));
              if (name === 'ratings') ratings = Object.fromEntries(Object.entries(m).map(([k, x]) => [k, { ...x, date: x.date || x.id }]));
              if (name === 'avatar') avatars = Object.fromEntries(Object.values(m).map(x => [x.token, x]));
              render();
            }, e => toast(e.message))),
            F.onSnapshot(F.collection(db, 'reviews'), s => { reviewsPub = {}; s.forEach(d => reviewsPub[d.id] = d.data()); render(); }, e => toast(e.message)),
            F.onSnapshot(F.doc(db, 'board', 'main'), d => { board = d.data() || null; boardReady = true; render(); }, e => toast(e.message)),
            F.onSnapshot(F.collectionGroup(db, 'messages'), s => {
              msgs = {}; s.forEach(d => msgs[d.id] = { ...d.data({ serverTimestamps: 'estimate' }), token: (d.ref.parent.parent.parent.id === 'parents' ? 'g:' : '') + d.ref.parent.parent.id }); render();
            }, e => toast(e.message)),
          ];
          if (typeof pjSubT === 'function') pjSubT();
        }
        render();
      });

      $('#login').onclick = () => auth.currentUser
        ? A.signOut(auth)
        : A.signInWithPopup(auth, new A.GoogleAuthProvider()).catch(e => toast(e.message));
    })
    .catch(e => toast('Firebase не завантажився: ' + e.message));
}

// ---------- Мова сайту: Google Translate через cookie googtrans (оригінал — українська) ----------
// shortcut: машинний переклад усієї сторінки; якщо треба вивірений текст — окремі словники i18n
const LANGS = { uk: 'Українська', ru: 'Русский', en: 'English', de: 'Deutsch', pl: 'Polski', fr: 'Français', es: 'Español', it: 'Italiano',
  pt: 'Português', nl: 'Nederlands', cs: 'Čeština', sk: 'Slovenčina', ro: 'Română', hu: 'Magyar', bg: 'Български', el: 'Ελληνικά',
  sv: 'Svenska', da: 'Dansk', no: 'Norsk', fi: 'Suomi', et: 'Eesti', lv: 'Latviešu', lt: 'Lietuvių', hr: 'Hrvatski', sl: 'Slovenščina', sr: 'Српски', ga: 'Gaeilge' };
const siteLang = document.cookie.match(/(?:^|;\s*)googtrans=\/uk\/([\w-]+)/)?.[1] || 'uk';
$('#lang').innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === siteLang ? ' selected' : ''}>${v}</option>`).join('');
$('#langCode').textContent = siteLang.toUpperCase();
$('#lang').onchange = e => {
  const v = e.target.value, gone = v === 'uk' ? '; expires=Thu, 01 Jan 1970 00:00:00 GMT' : '';
  // Google ставить cookie і на домен, і на .домен — ставимо/чистимо всі варіанти
  for (const d of ['', '; domain=' + location.hostname, '; domain=.' + location.hostname.replace(/^www\./, '')])
    document.cookie = `googtrans=/uk/${v}; path=/${d}${gone}`;
  location.reload();
};
// своє меню мов замість системного списку select (той лишається прихованим і робить саму зміну мови)
function langMenu(open) {
  let m = $('#lgm');
  if (!open) { if (m) m.hidden = true; $('.lang')?.setAttribute('aria-expanded', 'false'); return; }
  if (!m) {
    m = document.createElement('div'); m.id = 'lgm'; m.className = 'lgm notranslate'; m.setAttribute('role', 'menu');
    m.innerHTML = `<p class="lgm-h"><b>🌐 Мова сайту</b><small>Language · переклад автоматичний</small></p><div class="lgm-g">${Object.entries(LANGS).map(([k, v]) =>
      `<button type="button" role="menuitemradio" aria-checked="${k === siteLang}" class="${k === siteLang ? 'on' : ''}" data-lg="${k}"><i>${k.toUpperCase()}</i><span>${v}</span>${k === siteLang ? '<em>✓</em>' : ''}</button>`).join('')}</div>`;
    m.addEventListener('click', e => { const b = e.target.closest('[data-lg]'); if (!b) return; langMenu(false); if (b.dataset.lg === siteLang) return; $('#lang').value = b.dataset.lg; $('#lang').dispatchEvent(new Event('change')); });
    $('.hdr-in').append(m);
  }
  // позиція — у CSS-пікселях шапки (offset*), а не з getBoundingClientRect: на великих моніторах html{zoom} інакше зсуває меню за екран
  const lg = $('.lang'), hd = $('.hdr-in'), z = lg.getBoundingClientRect().height / (lg.offsetHeight || 1) || 1;
  m.hidden = false;
  m.style.right = Math.max(0, Math.min(hd.clientWidth - m.offsetWidth, hd.clientWidth - lg.offsetLeft - lg.offsetWidth)) + 'px';
  m.style.maxHeight = Math.max(200, (innerHeight - lg.getBoundingClientRect().bottom) / z - 24) + 'px';
  lg.setAttribute('aria-expanded', 'true');
  (m.querySelector('.on') || m.querySelector('button')).focus({ preventScroll: true });
}
$('.lang').setAttribute('aria-haspopup', 'menu');
$('.lang').addEventListener('click', e => { e.preventDefault(); langMenu($('#lgm')?.hidden !== false); });
$('.lang').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); langMenu(true); } });
$('.lang').tabIndex = 0;
document.addEventListener('click', e => { if (!e.target.closest('#lgm, .lang')) langMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#lgm') && !$('#lgm').hidden) { langMenu(false); $('.lang').focus(); } });
addEventListener('resize', () => langMenu(false));
if (siteLang !== 'uk') {
  window.gtInit = () => new google.translate.TranslateElement({ pageLanguage: 'uk', autoDisplay: false }, 'gt');
  const sc = document.createElement('script');
  sc.src = 'https://translate.google.com/translate_a/element.js?cb=gtInit';
  sc.onerror = () => toast('Переклад недоступний — перевір інтернет');
  document.head.append(sc);
}
