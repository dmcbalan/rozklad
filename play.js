// Сезон зі стежкою нагород (на «Карті»), колекційні картки з обміном, улюбленець і дім персонажа.
// Чесність: сезонні очки (sp) і зміни карток після обмінів (cx) рахує кабінет викладача й пише в public/{код}.
// Учень лише «просить» (claims — правила перевіряють; trade — підтверджує кабінет викладача), бо учні без входу й не можуть довести, хто вони, одне одному.

// ---------- спільне: однаковий «випадок» в учня й у викладача ----------
const plRnd = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const plLessons = m => m.test ? Math.max(m.present || 0, 42) : m.present || 0;
const plSt = { hmSlot: 'f1', hmTab: 'item', pet: '', petName: '' };
let meTrade = {}, plTrades = {};            // учень: свої підтвердження й усі пропозиції
let tTrades = {}, tProofs = {}, tClaims = {}; // викладач

// ---------- 🎟️ Сезон: 2 місяці, 30 щаблів ----------
const SS_STEP = 15, SS_TIERS = 30;
const SS_CARD = { 2: 'r', 6: 'r', 12: 'e', 16: 'r', 22: 'e', 26: 'e', 30: 'l' }, SS_ITEM = [4, 8, 14, 18, 24, 28];
// [назва, емодзі, колір 1, колір 2, пейзаж, 6 речей для дому за сезон: [id, назва, емодзі, місце w/f/c]]
const SEASONS = [
  ['Зимове королівство', '❄️', '#5BC0EB', '#2F6BFF', ['🌲', '⛄', '🏔️', '❄️', '🎄'], [['s0a', 'Сніговик', '⛄', 'f'], ['s0b', 'Ялинка', '🎄', 'f'], ['s0c', 'Сніжинка', '❄️', 'w'], ['s0d', 'Подарунки', '🎁', 'f'], ['s0e', 'Олень', '🦌', 'f'], ['s0f', 'Зірка', '🌟', 'c']]],
  ['Весняний сад', '🌸', '#FF8FB1', '#3DBE6B', ['🌷', '🌳', '🦋', '🌼', '🐝'], [['s1a', 'Тюльпани', '🌷', 'f'], ['s1b', 'Метелик', '🦋', 'w'], ['s1c', 'Веселка', '🌈', 'w'], ['s1d', 'Курчатко', '🐣', 'f'], ['s1e', 'Соняшник', '🌻', 'f'], ['s1f', 'Бджілка', '🐝', 'c']]],
  ['Острови скарбів', '🏝️', '#12C2A0', '#FFB020', ['🌴', '🏝️', '🐚', '⚓', '🦀'], [['s2a', 'Якір', '⚓', 'w'], ['s2b', 'Папуга', '🦜', 'f'], ['s2c', 'Мапа скарбів', '🗺️', 'w'], ['s2d', 'Мішок золота', '💰', 'f'], ['s2e', 'Пальма', '🌴', 'f'], ['s2f', 'Мушля', '🐚', 'f']]],
  ['Космічна станція', '🚀', '#6D28D9', '#00B8D9', ['🌍', '🌙', '⭐', '🛰️', '☄️'], [['s3a', 'НЛО', '🛸', 'c'], ['s3b', 'Місяць', '🌙', 'w'], ['s3c', 'Ракета', '🚀', 'f'], ['s3d', 'Прибулець', '👽', 'f'], ['s3e', 'Телескоп', '🔭', 'f'], ['s3f', 'Супутник', '🛰️', 'c']]],
  ['Кібер-місто', '🌃', '#FF3D71', '#00B8D9', ['🏙️', '🌃', '💾', '📡', '⚡'], [['s4a', 'Ігровий автомат', '🕹️', 'f'], ['s4b', 'Дискета', '💾', 'w'], ['s4c', 'Антена', '📡', 'f'], ['s4d', 'Нічне місто', '🌃', 'w'], ['s4e', 'Робот', '🤖', 'f'], ['s4f', 'Блискавка', '⚡', 'c']]],
  ['Чарівний замок', '🏰', '#9B5CFF', '#FF6B3D', ['🏰', '🍂', '🎃', '🦉', '🌙'], [['s5a', 'Гарбуз', '🎃', 'f'], ['s5b', 'Сова', '🦉', 'f'], ['s5c', 'Павутинка', '🕸️', 'w'], ['s5d', 'Кришталева куля', '🔮', 'f'], ['s5e', 'Дракон', '🐉', 'f'], ['s5f', 'Замок', '🏰', 'w']]],
];
// сезони: грудень–січень, лютий–березень, …, жовтень–листопад
function ssNow(d = tzParts(BASE_TZ, Date.now()).date) {
  const y = +d.slice(0, 4), m = +d.slice(5, 7), i = Math.floor(m % 12 / 2), sm = i ? i * 2 : 12, sy = m === 1 ? y - 1 : y;
  const p = n => String(n).padStart(2, '0');
  return { i, s: SEASONS[i], key: `${sy}-${p(sm)}`, m2: sm === 12 ? `${sy + 1}-01` : `${sy}-${p(sm + 1)}`,
    end: sm === 12 ? `${sy + 1}-02-01` : sm === 10 ? `${sy}-12-01` : `${sy}-${p(sm + 2)}-01` };
}
console.assert(ssNow('2026-12-18').key === '2026-12' && ssNow('2027-01-31').key === '2026-12' && ssNow('2027-01-31').m2 === '2027-01'
  && ssNow('2027-02-01').key === '2027-02' && ssNow('2026-11-30').end === '2026-12-01' && ssNow('2026-12-01').end === '2027-02-01', 'ssNow');
const ssN = t => t === 30 ? 100 : t % 10 === 0 ? 40 : t % 2 ? 10 : 0; // монети за щабель — так само в правилах
const ssId = (key, t) => `bp:${key}-${String(t).padStart(2, '0')}`;
const ssItemOf = id => { const m = /^bp:\d{4}-(\d{2})-(\d{2})$/.exec(id), j = m ? SS_ITEM.indexOf(+m[2]) : -1; return j < 0 ? null : SEASONS[(+m[1] % 12) / 2]?.[5][j] || null; };
console.assert(ssItemOf('bp:2026-12-04')[0] === 's0a' && ssItemOf('bp:2027-10-28')[0] === 's5f' && !ssItemOf('bp:2026-12-05'), 'ssItemOf');
function ssRew(t, s) {
  const n = ssN(t), q = SS_CARD[t], it = SS_ITEM.includes(t) ? s[5][SS_ITEM.indexOf(t)] : null;
  return { n, q, it, ic: t === 30 ? '👑' : it ? it[2] : q ? '🎴' : '🪙',
    txt: [n ? `${n} 🪙` : '', q ? `${CD_R[q][0].toLowerCase()} картка` : '', it ? `«${it[1]}» для дому` : ''].filter(Boolean).join(' + ') };
}
function ssHtml() {
  if (!me) return '';
  const ss = ssNow(), s = ss.s, sp = me.test ? SS_STEP * SS_TIERS : me.sp || 0, lv = Math.min(SS_TIERS, Math.floor(sp / SS_STEP)), cl = kShop().claimed;
  const left = Math.max(1, Math.round((parseIso(ss.end) - parseIso(tzParts(BASE_TZ, Date.now()).date)) / 864e5));
  const X = i => 46 + i * 88, Y = i => 96 + Math.round(Math.sin(i * .9) * 34), W = X(SS_TIERS) + 50;
  const pts = n => Array.from({ length: n + 1 }, (_, i) => `${X(i)},${Y(i)}`).join(' ');
  let ready = 0;
  const nodes = Array.from({ length: SS_TIERS }, (_, k) => {
    const t = k + 1, r = ssRew(t, s), id = ssId(ss.key, t), got = id in cl, ok = lv >= t, pos = `left:${X(t)}px;top:${Y(t)}px${r.q ? `;--q:${CD_R[r.q][1]}` : ''}`;
    const cls = `ss-n${t % 10 ? '' : ' big'}${r.q ? ' card' : ''}`, inner = `<span class="ss-ic">${r.ic}</span><small>${t}</small>`;
    if (ok && !got) { ready++; return `<button type="button" class="${cls} ready" style="${pos}" data-kclaim="${id}" data-n="${r.n}" title="Забрати: ${esc(r.txt)}" aria-label="Щабель ${t}: забрати ${esc(r.txt)}">${inner}</button>`; }
    return `<span class="${cls} ${got ? 'got' : 'lock'}" style="${pos}" title="Щабель ${t}: ${esc(r.txt)}${ok ? '' : ` · ще ${t * SS_STEP - sp} очок`}">${inner}${got ? '<em>✓</em>' : ''}</span>`;
  }).join('');
  const deco = Array.from({ length: 16 }, (_, k) => `<i style="left:${30 + k * 172 + Math.round(plRnd(ss.key + k) * 60)}px;top:${k % 2 ? 150 : 2}px">${s[4][k % s[4].length]}</i>`).join('');
  const p = lv >= SS_TIERS ? 100 : sp % SS_STEP / SS_STEP * 100;
  return `<section class="ss" style="--a:${s[2]};--b:${s[3]}">
    <header class="ss-hd"><span class="ss-em" aria-hidden="true">${s[1]}</span><div><small>Сезон · ще ${left} ${plural(left, 'день', 'дні', 'днів')}</small><h3>${s[0]}</h3></div>
      <div class="ss-lv"><b>${lv}</b><small>з ${SS_TIERS}</small></div></header>
    <div class="ss-bar"><span class="km-bar" style="--p:${p}%"><i></i></span><small>${sp} сезонних очок${lv < SS_TIERS ? ` · до щабля ${lv + 1} — ще ${(lv + 1) * SS_STEP - sp}` : ' · сезон пройдено!'}${ready ? ` · <b>🎁 можна забрати: ${ready}</b>` : ''}</small></div>
    <div class="ss-trail" tabindex="0" aria-label="Сезонна стежка"><div class="ss-in" style="width:${W}px">
      <div class="ss-deco" aria-hidden="true">${deco}</div>
      <svg class="ss-path" width="${W}" height="190" aria-hidden="true"><polyline points="${pts(SS_TIERS)}"/><polyline class="on" points="${pts(lv)}"/></svg>
      <span class="ss-start" style="left:${X(0)}px;top:${Y(0)}px">🚩</span>${nodes}
      <span class="ss-me av-live" data-k="${meAv().kind}" style="left:${X(lv)}px;top:${Y(lv)}px">${avatarSvg(meAv(), myGrowth().lvl, 58)}</span>
    </div></div>
    <div class="ss-nav"><button type="button" data-ssgo="-1" aria-label="Гортати назад">‹</button><span class="ss-rail" data-ssrail aria-hidden="true"><i></i></span><button type="button" data-ssgo="1" aria-label="Гортати вперед">›</button></div>
    <p class="ksh-hint">Сезонні очки — це досвід, зароблений у цьому сезоні: уроки, домашні, тренажери, медалі. Кожні ${SS_STEP} очок — новий щабель. Сезонні речі для дому й картки лишаються назавжди. Очки оновлюються, коли викладач відкриває журнал.</p>
  </section>`;
}
// стежка: уперше — до персонажа, після перемальовування (забрав приз) — там, де учень її залишив
function ssScroll(box, prev) {
  const tr = box.querySelector('.ss-trail'), m = box.querySelector('.ss-me');
  if (!tr || !m) return;
  tr.addEventListener('scroll', () => ssRail(box), { passive: true });
  if (prev != null) { tr.scrollLeft = prev; return ssRail(box); }
  requestAnimationFrame(() => { tr.scrollLeft = Math.max(0, parseFloat(m.style.left) - tr.clientWidth / 2); ssRail(box); });
}
// бігунок і стрілки повторюють положення стежки
function ssRail(box) {
  const tr = box.querySelector('.ss-trail'), i = box.querySelector('.ss-rail i'), max = tr.scrollWidth - tr.clientWidth;
  if (!i) return;
  const w = Math.max(12, tr.clientWidth / tr.scrollWidth * 100);
  i.style.setProperty('--w', w + '%'); i.style.setProperty('--l', (max > 0 ? tr.scrollLeft / max : 0) * (100 - w) + '%');
  box.querySelectorAll('[data-ssgo]').forEach(b => b.disabled = +b.dataset.ssgo < 0 ? tr.scrollLeft <= 2 : tr.scrollLeft >= max - 2);
}

// ---------- 🎴 Колекційні картки ----------
const CD_R = { c: ['Звичайна', '#8A96AB', '#D5DCE8'], r: ['Рідкісна', '#2F80FF', '#5BE1FF'], e: ['Епічна', '#9B5CFF', '#FF5BD8'], l: ['Легендарна', '#F0A000', '#FFE58A'] };
// id і кількість у кожній рідкості не змінювати: картку визначає її позиція в рідкості (cdPick) — інакше в учнів «переїдуть» колекції
const CARDS = [
  ['c1', 'c', '🖱️', 'Мишка', 'Перша комп’ютерна мишка (1964) була дерев’яною коробочкою з двома коліщатками.'],
  ['c2', 'c', '⌨️', 'Клавіатура', 'Розкладка QWERTY — ще з друкарських машинок: так важелі з літерами рідше заклинювало.'],
  ['c3', 'c', '🖥️', 'Монітор', 'Картинка складається з крихітних точок — пікселів. На екрані Full HD їх понад 2 мільйони.'],
  ['c4', 'c', '⚙️', 'Процесор', '«Мозок» комп’ютера. Виконує мільярди простих команд щосекунди.'],
  ['c5', 'c', '💾', 'Дискета', 'Вміщала лише 1,44 МБ — менше за одне фото з телефона. Її значок досі означає «Зберегти».'],
  ['c6', 'c', '💿', 'Компакт-диск', 'CD (1982) читає лазер. На нього влазить близько 700 МБ — приблизно 80 хвилин музики.'],
  ['c7', 'c', '🔌', 'USB', 'З’явився у 1996 році, щоб замінити купу різних роз’ємів одним.'],
  ['c8', 'c', '🖨️', 'Принтер', 'Струменевий принтер «стріляє» крихітними краплями фарби — тисячі за секунду.'],
  ['c9', 'c', '🎧', 'Навушники', 'Перетворюють електричний сигнал на коливання повітря, які ми чуємо як звук.'],
  ['c10', 'c', '📷', 'Вебкамера', 'Перша вебкамера (1991, Кембридж) стежила за кавоваркою, щоб не ходити до порожньої.'],
  ['c11', 'c', '🔋', 'Акумулятор', 'Літій-іонні батареї живлять телефони й ноутбуки. За їхній винахід дали Нобелівську премію 2019 року.'],
  ['c12', 'c', '📶', 'Wi-Fi', 'Передає інтернет радіохвилями. Роутер — це маленька радіостанція у твоїй квартирі.'],
  ['c13', 'c', '🔢', 'Біт і байт', 'Біт — це 0 або 1. Вісім бітів складають байт — якраз вистачає на одну літеру.'],
  ['c14', 'c', '⌚', 'Смарт-годинник', 'У сучасному годиннику більше обчислювальної потужності, ніж мав комп’ютер Apollo 11.'],
  ['r1', 'r', '💻', 'Ноутбук', 'Перший серійний портативний комп’ютер Osborne 1 (1981) важив 11 кілограмів.'],
  ['r2', 'r', '📱', 'Смартфон', 'Перший iPhone вийшов у 2007 році. Тепер смартфон — найпоширеніший комп’ютер на планеті.'],
  ['r3', 'r', '🎮', 'Ігрова консоль', 'Перша домашня консоль Magnavox Odyssey (1972) не мала навіть звуку.'],
  ['r4', 'r', '🗄️', 'Сервер', 'Комп’ютер, що працює цілодобово й обслуговує інших: зберігає сайти, ігри та пошту.'],
  ['r5', 'r', '☁️', 'Хмара', '«Хмара» — це сервери у величезних дата-центрах, де лежать твої фото й файли.'],
  ['r6', 'r', '🧊', '3D-принтер', 'Друкує речі шар за шаром з розплавленого пластику — як моделі з Tinkercad, тільки справжні.'],
  ['r7', 'r', '🥽', 'VR-шолом', 'Показує кожному оку окрему картинку — і мозок бачить об’ємний світ.'],
  ['r8', 'r', '🤖', 'Робот', 'Слово «робот» придумав чеський письменник Карел Чапек у 1920 році.'],
  ['r9', 'r', '🛰️', 'Супутник', 'GPS у телефоні визначає, де ти, за сигналами щонайменше чотирьох супутників.'],
  ['r10', 'r', '📡', 'Інтернет', 'Перше повідомлення мережі ARPANET (1969) мало бути «LOGIN», але система впала після «LO».'],
  ['e1', 'e', '📜', 'Ада Лавлейс', 'У 1843 році написала першу програму — для обчислювальної машини Беббіджа.'],
  ['e2', 'e', '🧠', 'Алан Тюрінг', 'У 1936 році описав «машину Тюрінга» — модель, на якій тримається вся інформатика.'],
  ['e3', 'e', '🐞', 'Ґрейс Гоппер', 'Створила один із перших компіляторів (1952) — програму, що перекладає код для машини.'],
  ['e4', 'e', '🐧', 'Лінус Торвальдс', 'У 1991 році, ще студентом, почав писати Linux. А згодом створив Git.'],
  ['e5', 'e', '🍏', 'Стів Возняк', 'У 1976 році власноруч зібрав Apple I — перший комп’ютер компанії Apple.'],
  ['e6', 'e', '🌐', 'Тім Бернерс-Лі', 'У 1989 році винайшов Всесвітню павутину — WWW.'],
  ['e7', 'e', '🌕', 'Маргарет Гамільтон', 'Керувала командою, яка написала програми для польоту Apollo 11 на Місяць.'],
  ['e8', 'e', '🌻', 'Катерина Ющенко', 'Українська вчена. У 1955 році створила «Адресну мову» — одну з перших мов програмування в світі.'],
  ['l1', 'l', '🏛️', 'МЕСМ', 'Перший комп’ютер у континентальній Європі. Київ, 1951 рік, команда Сергія Лебедєва.'],
  ['l2', 'l', '🦋', 'Перший баг', '1947 рік: у реле комп’ютера Mark II знайшли справжнього метелика-міль і вклеїли в журнал.'],
  ['l3', 'l', '🚀', 'Apollo 11', 'Комп’ютер, що допоміг сісти на Місяць у 1969 році, мав лише близько 4 КБ оперативної пам’яті.'],
  ['l4', 'l', '🏗️', 'ENIAC', 'Один із перших електронних комп’ютерів (1945). Важив майже 30 тонн і займав цілу кімнату.'],
];
console.assert(['c', 'r', 'e', 'l'].map(q => CARDS.filter(c => c[1] === q).length).join() === '14,10,8,4' && CARDS.every((c, i) => c[0] === c[1] + (CARDS.filter(x => x[1] === c[1]).indexOf(c) + 1)), 'CARDS ids');
const cdById = id => CARDS.find(c => c[0] === id);
const cdPick = (seed, q) => { const r = plRnd(seed); q = q || (r < .03 ? 'l' : r < .15 ? 'e' : r < .45 ? 'r' : 'c');
  const pool = CARDS.filter(c => c[1] === q); return pool[Math.floor(plRnd(seed + '#') * pool.length)][0]; };
// усі випадіння: [ключ, картка] — одна за кожен урок, за карткові щаблі сезону й легендарна з місячної лотереї (нагорода lotl:РРРР-ММ)
function cdDrops(tok, lessons, claimIds) {
  const out = [];
  for (let i = 1; i <= lessons; i++) out.push(['L' + i, cdPick(tok + ':' + i)]);
  for (const id of claimIds.slice().sort()) { const m = /^bp:\d{4}-\d{2}-(\d{2})$/.exec(id), q = m && SS_CARD[+m[1]]; if (q) out.push([id, cdPick(tok + ':' + id, q)]); else if (/^lotl:\d{4}-\d{2}$/.test(id)) out.push([id, cdPick(tok + ':' + id, 'l')]); }
  return out;
}
function cdOwned(tok, lessons, claimIds, cx) {
  const o = {};
  for (const [, c] of cdDrops(tok, lessons, claimIds)) o[c] = (o[c] || 0) + 1;
  for (const [c, d] of Object.entries(cx || {})) o[c] = (o[c] || 0) + d;
  return o;
}
console.assert(cdPick('x:1') === cdPick('x:1') && cdById(cdPick('y', 'l'))[1] === 'l' && cdOwned('t', 3, ['bp:2026-12-30', 'bp:2026-12-03'], { c1: 1 }).c1 >= 1
  && Object.values(cdOwned('t', 3, ['bp:2026-12-30', 'bp:2026-12-03'], {})).reduce((a, b) => a + b) === 4 && cdById(cdDrops('t', 0, ['lotl:2026-12'])[0][1])[1] === 'l', 'cards');
const plOwn = () => cdOwned(token, plLessons(me), Object.keys(kShop().claimed), me.cx);
const plRef = () => token ? refCode(token) : '';
const tradesMine = () => Object.values(plTrades).filter(t => t.a === plRef() || t.b === plRef()).sort((a, b) => ms(b.created) - ms(a.created));
// картки, «зарезервовані» у відкритих обмінах (щоб не пообіцяти одну картку двічі)
function cdReserved() {
  const r = {};
  for (const t of tradesMine()) {
    if (t.st) continue;
    const p = meTrade[t.id];
    if (t.a === plRef() && p?.ok !== false) r[t.give] = (r[t.give] || 0) + 1;
    if (t.b === plRef() && p?.ok) r[t.want] = (r[t.want] || 0) + 1;
  }
  return r;
}
const CD_ST = { c: 1, r: 2, e: 3, l: 4 };
const cdFace = (c, n = 1, big = false) => `<div class="cd cq-${c[1]}${big ? ' big' : ''}" style="--q:${CD_R[c[1]][1]};--q2:${CD_R[c[1]][2]}"><div class="cd-in">
  <span class="cd-hd"><i>#${String(CARDS.indexOf(c) + 1).padStart(2, '0')}</i></span><span class="cd-art"><span class="cd-ic">${c[2]}</span></span>
  <b>${esc(c[3])}</b><small>${'◆'.repeat(CD_ST[c[1]])} ${CD_R[c[1]][0]}</small>${big ? `<p>${esc(c[4])}</p>` : ''}</div>${n > 1 ? `<em>×${n}</em>` : ''}</div>`;
const cdBack = (big = false) => `<div class="cd cd-back${big ? ' big' : ''}"><div class="cd-in"><span class="cd-logo">B</span><small>Balan Study</small></div></div>`;
const cdSeenKey = () => 'rozklad-cards-' + token;
function cdNew() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(cdSeenKey())) || {}; } catch {}
  const bp = s.bp || [];
  return cdDrops(token, plLessons(me), Object.keys(kShop().claimed)).filter(([k]) => k[0] === 'L' ? +k.slice(1) > (s.L || 0) : !bp.includes(k));
}
function cdHtml() {
  const own = plOwn(), got = CARDS.filter(c => own[c[0]] > 0).length, nw = cdNew(), nm = id => esc(board?.list?.find(x => x.id === id)?.n || 'Учень');
  const cn = id => { const c = cdById(id); return c ? `${c[2]} ${esc(c[3])}` : '?'; };
  const tr = tradesMine().filter(t => !t.st || Date.now() - ms(t.done) < 3 * 864e5).map(t => {
    const inc = t.b === plRef(), p = meTrade[t.id], who = nm(inc ? t.a : t.b);
    const what = inc ? `<b>${who}</b> пропонує <b>${cn(t.give)}</b> за твою <b>${cn(t.want)}</b>` : `Ти пропонуєш <b>${who}</b> свою <b>${cn(t.give)}</b> за <b>${cn(t.want)}</b>`;
    let st;
    if (t.st === 'ok') st = '<span class="cd-ok">✅ Обмін відбувся</span>';
    else if (t.st === 'fail') st = '<span class="cd-no">❌ Не вийшло: однієї з карток уже немає</span>';
    else if (t.st || p?.ok === false) st = `<span class="cd-no">${inc ? 'Відхилено' : 'Скасовано'}</span>`;
    else if (inc && !p) st = (own[t.want] || 0) - (cdReserved()[t.want] || 0) > 0
      ? `<span class="cd-act"><button type="button" class="km-btn" data-cdok="${t.id}">✅ Прийняти</button><button type="button" class="km-btn ghost" data-cdno="${t.id}">Відхилити</button></span>`
      : `<span class="cd-act"><small class="muted">У тебе немає цієї картки</small><button type="button" class="km-btn ghost" data-cdno="${t.id}">Відхилити</button></span>`;
    else st = `<span class="cd-wait">⏳ ${inc ? 'Ти погодився(лась). Картки переїдуть, щойно викладач відкриє журнал' : `Чекаємо на ${who}`}</span>${inc ? '' : `<button type="button" class="km-btn ghost" data-cdno="${t.id}">Скасувати</button>`}`;
    return `<li class="${inc && !t.st && !p ? 'new' : ''}"><p>${inc ? '📩' : '📤'} ${what}</p>${st}</li>`;
  }).join('');
  const groups = ['l', 'e', 'r', 'c'].map(q => { const cs = CARDS.filter(c => c[1] === q);
    return `<h4 class="cd-gh" style="--q:${CD_R[q][1]}">${CD_R[q][0]} · ${cs.filter(c => own[c[0]] > 0).length} з ${cs.length}</h4>
      <div class="cd-g">${cs.map(c => `<button type="button" class="cd-b" data-cd="${c[0]}" aria-label="${own[c[0]] > 0 ? esc(c[3]) : 'Ще не відкрита картка'}">${own[c[0]] > 0 ? cdFace(c, own[c[0]]) : cdBack()}</button>`).join('')}</div>`; }).join('');
  return `<div class="cdx"><header class="km-hd"><h3>🎴 Колекційні картки</h3><span class="k-coin">${got} з ${CARDS.length}</span></header>
    <span class="km-bar" style="--p:${got / CARDS.length * 100}%"><i></i></span>
    <p class="ksh-hint">За кожен урок випадає картка, а ще — на сезонній стежці на «Карті». Дублікати можна обміняти з іншими учнями.</p>
    ${nw.length ? `<button type="button" class="cd-pack" data-cdpack><span>🎁</span><b>${nw.length} ${plural(nw.length, 'нова картка', 'нові картки', 'нових карток')}!</b><small>Натисни, щоб відкрити</small></button>` : ''}
    <div class="cd-top"><button type="button" class="km-btn" data-cdtrade>🔁 Запропонувати обмін</button></div>
    ${tr ? `<section class="cd-tr"><h4>Обміни</h4><ul>${tr}</ul></section>` : ''}
    ${groups}</div>`;
}
function cdOpenPack() {
  const nw = cdNew(), dlg = $('#kDlg'), show = nw.slice(0, 12);
  try { localStorage.setItem(cdSeenKey(), JSON.stringify({ L: plLessons(me), bp: Object.keys(kShop().claimed).filter(k => k.startsWith('bp:')) })); } catch {}
  dlg.innerHTML = `<form method="dialog" class="cd-dlg"><header><h3>🎁 Нові картки</h3><button class="x" value="close" aria-label="Закрити">✕</button></header>
    <div class="cd-pk">${show.map(([, id], i) => `<div class="cd-flip" style="--i:${i}"><div class="cd-fi">${cdBack()}${cdFace(cdById(id))}</div></div>`).join('')}</div>
    ${nw.length > show.length ? `<p class="muted small">…і ще ${nw.length - show.length}. Усі вже в колекції.</p>` : ''}
    <button class="km-btn" value="close">Круто!</button></form>`;
  dlg.onclick = null;
  if (!dlg.open) dlg.showModal();
  render();
}
function cdOpen(id) {
  const c = cdById(id), n = plOwn()[id] || 0, free = n - (cdReserved()[id] || 0), dlg = $('#kDlg');
  dlg.innerHTML = `<form method="dialog" class="cd-dlg"><header><h3>${n ? esc(c[3]) : 'Таємна картка'}</h3><button class="x" value="close" aria-label="Закрити">✕</button></header>
    <div class="cd-one">${n ? cdFace(c, n, true) : cdBack(true)}</div>
    <p class="muted small">${n ? `У тебе: ${n}${n > free ? ` (${n - free} в обміні)` : ''}` : `${CD_R[c[1]][0]} картка. Ще не випадала — можна попросити в обмін.`}</p>
    ${free > 1 ? `<button type="button" class="km-btn" data-cdtrade data-give="${id}">🔁 Обміняти дублікат</button>` : !n ? `<button type="button" class="km-btn" data-cdtrade data-want="${id}">🙏 Попросити в друга</button>` : '<p class="muted small">Обмінювати можна дублікати — коли їх від двох.</p>'}</form>`;
  dlg.onclick = null;
  if (!dlg.open) dlg.showModal();
}
function cdTradeForm(give = '', want = '') {
  const dlg = $('#kDlg'), own = plOwn(), res = cdReserved(), dup = CARDS.filter(c => (own[c[0]] || 0) - (res[c[0]] || 0) > 1);
  const mates = (board?.list || []).filter(x => x.id !== plRef()).sort((a, b) => a.n.localeCompare(b.n, 'uk'));
  const opt = (c, sel) => `<option value="${c[0]}"${sel === c[0] ? ' selected' : ''}>${c[2]} ${esc(c[3])} · ${CD_R[c[1]][0].toLowerCase()}${own[c[0]] ? ` (у тебе ${own[c[0]]})` : ''}</option>`;
  const body = !dup.length ? '<p>Поки немає дублікатів для обміну. Вони з’являться з новими уроками.</p>'
    : !mates.length ? '<p>Поки немає з ким мінятися: однокласники з’являться тут, коли будуть у «Рейтингу».</p>'
    : `<label class="cd-f">Віддаю<select name="give">${dup.map(c => opt(c, give)).join('')}</select></label>
      <label class="cd-f">Хочу отримати<select name="want">${CARDS.map(c => opt(c, want)).join('')}</select></label>
      <label class="cd-f">Кому<select name="to">${mates.map(x => `<option value="${x.id}">${esc(x.n)} · рівень ${x.lvl}</option>`).join('')}</select></label>
      <p class="muted small">Друг побачить пропозицію в себе у «Картках». Коли він погодиться, картки переїдуть після того, як викладач відкриє журнал.</p>
      <button type="button" class="km-btn" data-cdsend>📤 Надіслати пропозицію</button>`;
  dlg.innerHTML = `<form method="dialog" class="cd-dlg cd-form"><header><h3>🔁 Обмін картками</h3><button class="x" value="close" aria-label="Закрити">✕</button></header>${body}</form>`;
  dlg.onclick = e => {
    if (!e.target.closest('[data-cdsend]')) return;
    const f = dlg.querySelector('form'), g = f.give.value, w = f.want.value, to = f.to.value;
    if (g === w) return toast('Обери різні картки');
    if (!F || !db || !token) return toast('Немає зв’язку. Спробуй пізніше');
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7), bt = F.writeBatch(db);
    bt.set(F.doc(db, 'trades', id), { a: plRef(), b: to, give: g, want: w, created: F.serverTimestamp() });
    bt.set(F.doc(db, 'public', token, 'trade', id), { ok: true, created: F.serverTimestamp() });
    bt.commit().then(() => { dlg.close(); toast('Пропозицію надіслано'); }).catch(() => toast('Не вдалося надіслати. Спробуй пізніше'));
  };
  if (!dlg.open) dlg.showModal();
}
const cdAnswer = (id, ok) => F && db && token && F.setDoc(F.doc(db, 'public', token, 'trade', id), { ok, created: F.serverTimestamp() })
  .then(() => toast(ok ? 'Погоджено! Чекаємо на підтвердження' : 'Готово')).catch(() => toast('Не вийшло. Спробуй пізніше'));

// Викладач: перевіряє й проводить обміни (знає, чий який код, і рахує картки тим самим способом)
const plBusy = new Set();
function plSettle(recs) {
  if (!isTeacher || !F?.runTransaction) return;
  const byRef = {};
  for (const [n, st] of Object.entries(students)) if (st.token) byRef[refCode(st.token)] = [n, st.token];
  const now = Date.now(), tokClaims = tok => Object.values(tClaims).filter(x => x.token === tok).map(x => x.id);
  const mark = (t, st) => { plBusy.add(t.id); run(F.updateDoc(F.doc(db, 'trades', t.id), { st, done: F.serverTimestamp() })); };
  for (const t of Object.values(tTrades)) {
    if (plBusy.has(t.id)) continue;
    const A = byRef[t.a], B = byRef[t.b], pa = A && tProofs[t.id + '@' + A[1]], pb = B && tProofs[t.id + '@' + B[1]], age = now - ms(t.created);
    if (t.st) { // завершені — прибираємо за 3 дні
      if (now - ms(t.done) < 3 * 864e5) continue;
      plBusy.add(t.id); const bt = F.writeBatch(db);
      bt.delete(F.doc(db, 'trades', t.id)); if (pa) bt.delete(F.doc(db, 'public', A[1], 'trade', t.id)); if (pb) bt.delete(F.doc(db, 'public', B[1], 'trade', t.id));
      run(bt.commit()); continue;
    }
    // без підтвердження автора — підробка (через 10 хв), стара пропозиція — 14 днів
    if (!A || !B || A === B || !pa && age > 6e5 || age > 14 * 864e5 || pa?.ok === false || pb?.ok === false) { mark(t, 'no'); continue; }
    if (!pa?.ok || !pb?.ok) continue;
    plBusy.add(t.id);
    run(F.runTransaction(db, async tx => {
      const rt = F.doc(db, 'trades', t.id), ra = F.doc(db, 'students', A[0]), rb = F.doc(db, 'students', B[0]);
      const dt = await tx.get(rt), da = await tx.get(ra), dB = await tx.get(rb);
      if (!dt.exists() || dt.data().st) return;
      const sa = da.data() || {}, sb = dB.data() || {}, ca = { ...(sa.cx || {}) }, cb = { ...(sb.cx || {}) };
      const own = (n, tok, s, cx) => cdOwned(tok, plLessons({ present: progress(recs[n] || []).present, test: s.test }), tokClaims(tok), cx);
      const ok = t.give !== t.want && cdById(t.give) && cdById(t.want) && (own(A[0], A[1], sa, ca)[t.give] || 0) > 0 && (own(B[0], B[1], sb, cb)[t.want] || 0) > 0;
      if (ok) {
        const add = (o, k, d) => o[k] = (o[k] || 0) + d;
        add(ca, t.give, -1); add(ca, t.want, 1); add(cb, t.want, -1); add(cb, t.give, 1);
        tx.update(ra, { cx: ca }); tx.update(rb, { cx: cb });
      }
      tx.update(rt, { st: ok ? 'ok' : 'fail', done: F.serverTimestamp() });
    }));
  }
}

// ---------- 🐣 Улюбленець ----------
const PETS = [['dog', 'Цуценя', ['🐶', '🐶', '🐕', '🐕']], ['cat', 'Кошеня', ['🐱', '🐱', '🐈', '🐈']], ['bunny', 'Кролик', ['🐰', '🐰', '🐇', '🐇']], ['ham', 'Хом’ячок', ['🐹', '🐹', '🐹', '🐹']],
  ['fox', 'Лисеня', ['🦊', '🦊', '🦊', '🦊']], ['drag', 'Дракончик', ['🦎', '🦎', '🐲', '🐉']], ['bird', 'Пташка', ['🐣', '🐥', '🐤', '🐓']], ['turt', 'Черепашка', ['🐢', '🐢', '🐢', '🐢']]];
const PET_ST = [[0, 'Яйце'], [1, 'Малюк'], [4, 'Підліток'], [10, 'Дорослий'], [20, 'Легенда']];
const PET_SAY = { egg: ['Тук-тук… Я вилуплюсь після твого наступного уроку!'], joy: ['Сьогодні був урок — я аж підстрибую!', 'Ти молодець! Я росту разом з тобою', 'Ура-а-а!'],
  ok: ['Мені добре. Чекаю на наступний урок', 'Пограймось?', 'Я вже скучаю за уроком'], miss: ['Ти пропустив(ла) урок… Я сумую. Приходь на наступний!'], long: ['Давно не бачились. Я скучаю за тобою…'] };
function petInfo() {
  const p = kShop().pet;
  if (!p?.k || !me) return null;
  const P = PETS.find(x => x[0] === p.k) || PETS[0], L = Math.max(0, plLessons(me) - (p.p || 0));
  const s = PET_ST.reduce((a, x, i) => L >= x[0] ? i : a, 0);
  // настрій — за останнім уроком (пропуск із поважної причини не рахуємо)
  const today = tzParts(BASE_TZ, Date.now()).date, h = (me.history || []).filter(x => x.date <= today && (x.status === 'present' || x.status === 'absent')).sort((a, b) => b.date.localeCompare(a.date));
  const lastP = h.find(x => x.status === 'present');
  const mood = !s ? 'egg' : h[0]?.status === 'absent' ? 'miss' : h[0]?.date === today ? 'joy' : lastP && (parseIso(today) - parseIso(lastP.date)) / 864e5 > 14 ? 'long' : 'ok';
  return { ...p, P, L, s, next: PET_ST[s + 1], e: s ? P[2][s - 1] : '🥚', mood, sad: mood === 'miss' || mood === 'long', name: p.n || P[1] };
}
const petMini = () => { const p = petInfo(); return p ? `<span class="pet-mini${p.sad ? ' sad' : ''}${p.s ? '' : ' pet-egg'}" title="${esc(p.name)}" aria-hidden="true">${p.e}</span>` : ''; };
function petPanel() {
  const p = petInfo();
  if (!p) return `<section class="pet-pick"><h3>🥚 Обери улюбленця</h3><p class="muted small">Він житиме у твоєму домі, вилупиться після першого уроку, ростиме з кожним наступним і сумуватиме, коли ти пропускаєш.</p>
    <div class="pet-g">${PETS.map(([k, n, e]) => `<button type="button" class="pet-o${plSt.pet === k ? ' on' : ''}" data-petk="${k}" aria-pressed="${plSt.pet === k}"><span>${e[3]}</span><b>${n}</b></button>`).join('')}</div>
    <label class="pet-nm">Ім’я<input id="petName" maxlength="16" placeholder="Наприклад, Бублик" value="${esc(plSt.petName)}"></label>
    <button type="button" class="km-btn" data-petgo${plSt.pet ? '' : ' disabled'}>🥚 Взяти яйце</button></section>`;
  const nx = p.next, pr = nx ? (p.L - PET_ST[p.s][0]) / (nx[0] - PET_ST[p.s][0]) * 100 : 100;
  return `<section class="pet-card${p.sad ? ' sad' : ''}"><div class="pet-nest"><button type="button" class="pet-big${p.s ? '' : ' pet-egg'}" data-petpoke aria-label="Погладити">${p.e}</button></div>
    <div class="pet-txt"><h3>${esc(p.name)}</h3><p class="muted small">${p.P[1]} · ${PET_ST[p.s][1]} · ${p.L} ${plural(p.L, 'урок', 'уроки', 'уроків')} разом</p>
      <p class="pet-say">${p.sad ? '😢' : p.mood === 'joy' ? '🥳' : '💬'} ${PET_SAY[p.mood][0]}</p>
      ${nx ? `<span class="km-bar" style="--p:${pr}%"><i></i></span><small class="muted">До стадії «${nx[1]}» — ще ${nx[0] - p.L} ${plural(nx[0] - p.L, 'урок', 'уроки', 'уроків')}</small>` : '<small class="muted">👑 Найвища стадія!</small>'}
      <div class="pet-act"><button type="button" class="k-hb" data-petren style="--c1:#12C2A0;--c2:#3D7BFF"><i aria-hidden="true">✏️</i>Ім’я</button><button type="button" class="k-hb" data-petnew style="--c1:#FFB020;--c2:#FF3D71"><i aria-hidden="true">🔄</i>Інший улюбленець</button></div></div></section>`;
}

// ---------- 🏡 Дім ----------
// [id, назва, емодзі, місце (w — стіна, f — підлога, c — стеля, W — шпалери, F — підлога-покриття), ціна]
const HOME = [
  ['h-pic', 'Картина', '🖼️', 'w', 20], ['h-clock', 'Годинник', '🕰️', 'w', 20], ['h-map', 'Мапа світу', '🗺️', 'w', 30], ['h-dart', 'Мішень', '🎯', 'w', 25], ['h-guitar', 'Гітара', '🎸', 'w', 50], ['h-medal', 'Медаль', '🏅', 'w', 35],
  ['h-plant', 'Кактус', '🌵', 'f', 15], ['h-ball', 'М’яч', '⚽', 'f', 15], ['h-books', 'Стос книжок', '📚', 'f', 20], ['h-teddy', 'Плюшевий ведмедик', '🧸', 'f', 25], ['h-globe', 'Глобус', '🌍', 'f', 40],
  ['h-sofa', 'Диван', '🛋️', 'f', 60], ['h-bed', 'Ліжко', '🛏️', 'f', 60], ['h-game', 'Приставка', '🎮', 'f', 70], ['h-piano', 'Синтезатор', '🎹', 'f', 70], ['h-pc', 'Комп’ютер', '🖥️', 'f', 80],
  ['h-robot', 'Робот', '🤖', 'f', 90], ['h-rocket', 'Модель ракети', '🚀', 'f', 90], ['h-trophy', 'Великий кубок', '🏆', 'f', 120],
  ['h-bulb', 'Лампочка', '💡', 'c', 10], ['h-balloon', 'Кульки', '🎈', 'c', 25], ['h-lamp', 'Ліхтарик', '🏮', 'c', 30],
  ['h-wmint', 'М’ятні', '', 'W', 20], ['h-wstripe', 'Смужки', '', 'W', 30], ['h-wstar', 'Зірки', '', 'W', 40], ['h-wbrick', 'Цегла', '', 'W', 40], ['h-wspace', 'Космос', '', 'W', 80],
  ['h-fdark', 'Темне дерево', '', 'F', 20], ['h-ftile', 'Плитка', '', 'F', 30], ['h-fcarpet', 'Килим', '', 'F', 30], ['h-fgrass', 'Трава', '', 'F', 50],
];
const HM_PRICE = Object.fromEntries(HOME.map(x => [x[0], x[4]])); // так само у firestore.rules → prices()
const HM_SLOTS = [['c1', 'c', 50, 8], ['w1', 'w', 29, 38], ['w2', 'w', 50, 31], ['w3', 'w', 71, 38], ['f1', 'f', 25, 69], ['f2', 'f', 75, 69], ['f3', 'f', 13, 97], ['f4', 'f', 87, 97]]; // c — висить зі стелі, f — стоїть (низ предмета)
const hmSeason = () => Object.keys(kShop().claimed).map(ssItemOf).filter(Boolean);
const hmAll = () => [...HOME, ...hmSeason().map(x => [...x, 0])];
const hmOwns = (id, s = kShop()) => !id || s.bought.includes(id) || hmSeason().some(x => x[0] === id);
// Кімната — SVG у перспективі (точка сходу 200,37): стеля, 3 стіни зі шпалерами, підлога з дошками, вікно, двері, килимок, світло
const HM_WALL = { def: ['#FFF1DD'], mint: ['#D9F5E8'], stripe: ['#E9EEFF', '<rect width="9" height="18" fill="#3D5AFE" opacity=".13"/>', 18, 18], star: ['#2B2F6B', '<circle cx="5" cy="6" r="1.4" fill="#FFE58A"/><circle cx="19" cy="18" r=".9" fill="#fff"/><path d="M24 4l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="#fff" opacity=".8"/>', 28, 26],
  brick: ['#C4644A', '<path d="M0 .5H24M0 6.5H24M.5 0V6M12.5 6V12" stroke="#fff" stroke-opacity=".3"/>', 24, 12], space: ['#0D1236', '<circle cx="4" cy="5" r="1" fill="#fff"/><circle cx="22" cy="14" r=".7" fill="#fff"/><circle cx="14" cy="27" r="1.2" fill="#B9A6FF"/>', 30, 32] };
const HM_FLOOR = { def: ['#D9A066', '#B07A45'], dark: ['#7A4E2D', '#553219'], tile: ['#E9EEF6', '#B8C4D8'], carpet: ['#C2416B', '#A8345A'], grass: ['#62BF4F', '#4A9E3C'] };
function hmShell(r) {
  const w = HM_WALL[r.wall ? r.wall.slice(3) : 'def'] || HM_WALL.def, f = HM_FLOOR[r.floor ? r.floor.slice(3) : 'def'] || HM_FLOOR.def;
  const h = new Date().getHours(), night = h < 7 || h >= 19, lamp = !!r.c1;
  const fx = x => 200 + (x - 200) * 1.765; // дошка від задньої стіни (y 186) до краю (y 300) — до точки сходу
  const seams = f[0] === HM_FLOOR.carpet[0] ? '' : Array.from({ length: 9 }, (_, i) => { const x = 60 + i * 35; return `<line x1="${x}" y1="186" x2="${fx(x)}" y2="300"/>`; }).join('')
    + (r.floor === 'h-ftile' ? [200, 216, 236, 262, 294].map(y => `<line x1="0" y1="${y + (y < 250 ? 0 : 0)}" x2="400" y2="${y}"/>`).join('') : '');
  const pat = w[1] ? `<pattern id="hmP" width="${w[2]}" height="${w[3]}" patternUnits="userSpaceOnUse">${w[1]}</pattern>` : '';
  const wallFill = (pts, dark) => `<polygon points="${pts}" fill="${w[0]}"/>${pat ? `<polygon points="${pts}" fill="url(#hmP)"/>` : ''}${dark ? `<polygon points="${pts}" fill="#000" opacity="${dark}"/>` : ''}`;
  return `<svg class="hm-shell" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><defs>${pat}
      <linearGradient id="hmSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#0B1640' : '#5EC8FF'}"/><stop offset="1" stop-color="${night ? '#3B2C7A' : '#C9EEFF'}"/></linearGradient>
      <radialGradient id="hmGlow" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#FFF4C2" stop-opacity="${night ? .55 : .35}"/><stop offset=".6" stop-color="#FFF4C2" stop-opacity="0"/></radialGradient>
      <radialGradient id="hmRug"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <clipPath id="hmWin"><polygon points="12,50 46,47.6 46,113.2 12,130"/></clipPath></defs>
    <polygon points="0,0 400,0 340,24 60,24" fill="#F3EEE6"/><polygon points="0,0 400,0 340,24 60,24" fill="#000" opacity=".06"/>
    ${wallFill('60,24 340,24 340,186 60,186', 0)}${wallFill('0,0 60,24 60,186 0,250', .16)}${wallFill('400,0 340,24 340,186 400,250', .09)}
    <polygon points="60,186 340,186 400,250 400,300 0,300 0,250" fill="${f[0]}"/>
    <g stroke="${f[1]}" stroke-width="1.6" opacity=".8">${seams}</g>
    <polygon points="60,186 340,186 400,250 400,300 0,300 0,250" fill="url(#hmGlow)" opacity=".5"/>
    <g fill="#fff" opacity=".9"><rect x="60" y="179" width="280" height="7"/><polygon points="0,242 60,179 60,186 0,250"/><polygon points="400,242 340,179 340,186 400,250"/></g>
    <g clip-path="url(#hmWin)"><rect x="0" y="40" width="60" height="100" fill="url(#hmSky)"/>${night ? '<circle cx="36" cy="66" r="6" fill="#F5F3CE"/><circle cx="20" cy="80" r=".9" fill="#fff"/><circle cx="28" cy="100" r=".7" fill="#fff"/>' : '<circle cx="34" cy="66" r="7" fill="#FFD23F"/><ellipse cx="22" cy="98" rx="9" ry="4" fill="#fff" opacity=".9"/>'}</g>
    <polygon points="12,50 46,47.6 46,113.2 12,130" fill="none" stroke="#fff" stroke-width="3"/><path d="M29 48.8V121.6M12 90 46 80.4" stroke="#fff" stroke-width="2"/>
    <polygon points="8,44 18,43 18,138 8,142" fill="var(--acc2)" opacity=".85"/><polygon points="42,42 50,41.5 50,116 42,119" fill="var(--acc2)" opacity=".85"/>
    <polygon points="354,100 388,113.9 388,237.2 354,200.9" fill="#B9824F"/><polygon points="354,100 388,113.9 388,237.2 354,200.9" fill="none" stroke="#8A5A2E" stroke-width="2.5"/>
    <polygon points="359,112 383,121 383,152 359,140" fill="#000" opacity=".1"/><circle cx="381" cy="180" r="2.4" fill="#FFD23F"/>
    <ellipse cx="200" cy="262" rx="124" ry="27" fill="var(--acc)"/><ellipse cx="200" cy="262" rx="104" ry="21" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.5" stroke-dasharray="7 6"/><ellipse cx="200" cy="262" rx="124" ry="27" fill="url(#hmRug)"/>
    ${night ? '<rect width="400" height="300" fill="#10163A" opacity=".28"/>' : ''}
    ${lamp ? `<ellipse cx="200" cy="40" rx="230" ry="230" fill="url(#hmGlow)"/>` : ''}
  </svg>`;
}
function hmRoom() {
  const r = kShop().room || {}, all = hmAll(), p = petInfo();
  return `<div class="hm-room">${hmShell(r)}
    ${HM_SLOTS.map(([k, t, x, y]) => { const it = all.find(i => i[0] === r[k]), front = t === 'f' && y > 80;
      return `<button type="button" class="hm-s t-${t}${front ? ' front' : ''}${it ? ' full' : ''}${plSt.hmTab === 'item' && plSt.hmSlot === k ? ' on' : ''}" data-hmslot="${k}" style="left:${x}%;top:${y}%" aria-label="${it ? esc(it[1]) + ' — змінити' : 'Порожнє місце — поставити річ'}">${it ? `<span>${it[2]}</span>` : '<span>＋</span>'}</button>`; }).join('')}
    ${typeof isWinter === 'function' && isWinter() ? `<button type="button" class="hm-tree" data-hmtree aria-label="Ялинка — наряджати">${treeSvg(cleanTree(meTree.items), meTree.lights !== false)}</button>` : ''}
    <div class="hm-me av-live" data-k="${meAv().kind}">${avatarSvg(meAv(), myGrowth().lvl, 150)}</div>
    ${p ? `<button type="button" class="hm-pet${p.sad ? ' sad' : ''}${p.s ? '' : ' pet-egg'}" data-petpoke style="--sz:${[.8, .8, 1, 1.2, 1.4][p.s]}" aria-label="${esc(p.name)} — погладити">${p.e}</button>` : ''}
    <span class="hm-say" aria-live="polite"></span></div>`;
}
function hmEditor() {
  const s = kShop(), c = kCoins(), r = s.room || {}, tab = plSt.hmTab, slot = HM_SLOTS.find(x => x[0] === plSt.hmSlot) || HM_SLOTS[4];
  const type = tab === 'item' ? slot[1] : tab, cur = tab === 'item' ? r[slot[0]] : r[tab === 'W' ? 'wall' : 'floor'];
  const list = hmAll().filter(x => x[3] === type), place = { c: 'стелі', w: 'стіни', f: 'підлоги' }[type];
  const tile = ([id, name, e, t, price]) => { const own = hmOwns(id, s), on = (cur || '') === id;
    const pic = t === 'W' || t === 'F' ? `<i class="hm-sw ${t === 'W' ? 'hw' : 'hf'}-${id ? id.slice(3) : 'def'}"></i>` : `<span>${e}</span>`;
    return `<button type="button" class="hm-it${on ? ' on' : ''}${!own && c < price ? ' poor' : ''}" data-hmit="${id}">${pic}<b>${esc(name)}</b><small>${!id ? (on ? '✓ є' : '') : on ? '✓ є' : own ? (price ? 'поставити' : '🎟️ сезон') : `🪙 ${price}`}</small></button>`; };
  const extra = tab === 'W' ? [['', 'Світлі', '', 'W', 0]] : tab === 'F' ? [['', 'Дерево', '', 'F', 0]] : cur ? [['', 'Прибрати', '🧹', type, 0]] : [];
  return `<section class="hm-ed"><div class="avx-tabs" role="tablist">${[['item', '🛋️', 'Речі'], ['W', '🧱', 'Шпалери'], ['F', '▦', 'Підлога']].map(([k, i, n]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-hmtab="${k}"><i>${i}</i>${n}</button>`).join('')}</div>
    ${tab === 'item' ? `<p class="muted small">Місце: ${place}. Натисни «＋» у кімнаті, щоб обрати інше.</p>` : ''}
    <div class="hm-g">${[...extra, ...list].map(tile).join('')}</div>
    <p class="muted small">Ще речі — на сезонній стежці на «Карті» 🎟️. Монети — за досвід і місії.</p></section>`;
}
function hmHtml() {
  return `<div class="hm"><header class="km-hd"><h3>🏡 Мій дім</h3><span class="k-coin">🪙 ${kCoins()}</span></header>
    <div class="hm-grid"><div class="hm-l">${hmRoom()}</div><div class="hm-r">${petPanel()}${hmEditor()}</div></div></div>`;
}
function hmPick(id) {
  const s = kShop(), room = { ...(s.room || {}) }, tab = plSt.hmTab, key = tab === 'item' ? plSt.hmSlot : tab === 'W' ? 'wall' : 'floor';
  const put = () => { if (tab === 'item' && id) for (const k of Object.keys(room)) if (room[k] === id) delete room[k];
    if (id) room[key] = id; else delete room[key]; kSave({ room }); };
  if (hmOwns(id, s)) return put();
  const it = HOME.find(x => x[0] === id);
  if (it) kBuy(id, it[4], `«${it[1]}»`, put);
}
function petSay(box) {
  const p = petInfo(), say = box?.closest('.hm-room, .pet-card')?.querySelector('.hm-say, .pet-say');
  if (!p) return;
  const el = box.closest('.hm-room')?.querySelector('.hm-pet') || box;
  el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
  const l = PET_SAY[p.mood];
  if (say) say.textContent = (p.sad ? '😢 ' : '💬 ') + l[Math.floor(Math.random() * l.length)];
}

// ---------- 👋 Вхід у кабінет: персонаж вибігає, махає й вітається (раз за сесію браузера) ----------
function plHello() {
  if (plHello.done || $('#me')?.hidden) return;
  plHello.done = true;
  try { if (sessionStorage.getItem('rozklad-hello')) return; sessionStorage.setItem('rozklad-hello', '1'); } catch {}
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = meAv(), ss = ssNow(), ready = me.sp && Array.from({ length: Math.min(SS_TIERS, Math.floor((me.test ? 450 : me.sp) / SS_STEP)) }, (_, i) => ssId(ss.key, i + 1)).some(id => !(id in kShop().claimed));
  const pet = petInfo(), h = new Date().getHours();
  const say = ready ? 'На сезонній стежці на тебе чекає приз 🎁' : pet?.sad ? `${pet.name} за тобою скучив(ла) 🥺` : cdNew().length ? 'У тебе нові картки — глянь у «Досягненнях» 🎴'
    : ['Готовий(а) до нових пригод?', 'Сьогодні буде круто!', 'Радий тебе бачити!', 'Погнали вчитися й вигравати!'][Math.floor(Math.random() * 4)];
  const el = document.createElement('div');
  el.className = 'plhi'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="plhi-av av-live" data-k="${a.kind}">${avatarSvg(a, myGrowth().lvl, 170)}</div>
    <div class="plhi-say"><b>${h < 12 && h >= 5 ? 'Доброго ранку' : h >= 18 || h < 5 ? 'Добрий вечір' : 'Привіт'}, ${esc(me.name.trim().split(/\s+/)[0])}! 👋</b><span>${say}</span></div>`;
  el.onclick = () => el.remove();
  document.body.append(el);
  setTimeout(() => avSound(a.kind), 900); // браузер може не дати звук до першого натискання — тоді просто тихо
  setTimeout(() => el.classList.add('out'), 4200);
  setTimeout(() => el.remove(), 4800);
}

// ---------- малювання й кліки ----------
function playRender() {
  if (!me) return;
  plHello();
  for (const [tab, box, f] of [['#tab-me-house', '#meHouse', hmHtml], ['#tab-me-cards', '#meCards', cdHtml]]) {
    const t = $(tab), b = $(box);
    if (!t || t.hidden || !b) continue;
    const h = f(); if (b._html !== h) b.innerHTML = b._html = h;
  }
}
$('#me').addEventListener('input', e => { if (e.target.id === 'petName') plSt.petName = e.target.value; });
$('#me').addEventListener('click', e => {
  const t = e.target, d = k => t.closest(`[data-${k}]`);
  let x;
  if ((x = d('ssgo'))) { const tr = x.closest('.ss').querySelector('.ss-trail'); return tr.scrollBy({ left: x.dataset.ssgo * tr.clientWidth * .7, behavior: 'smooth' }); }
  if ((x = d('ssrail'))) { const tr = x.closest('.ss').querySelector('.ss-trail'), r = x.getBoundingClientRect();
    return tr.scrollTo({ left: (e.clientX - r.left) / r.width * tr.scrollWidth - tr.clientWidth / 2, behavior: 'smooth' }); }
  if ((x = d('hmslot'))) { plSt.hmSlot = x.dataset.hmslot; plSt.hmTab = 'item'; return render(); }
  if (d('hmtree')) return $('#meTree')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if ((x = d('hmtab'))) { plSt.hmTab = x.dataset.hmtab; return render(); }
  if ((x = d('hmit'))) return hmPick(x.dataset.hmit);
  if ((x = d('petk'))) { plSt.pet = x.dataset.petk; return render(); }
  if (d('petgo')) { if (!plSt.pet) return; kSave({ pet: { k: plSt.pet, n: plSt.petName.trim().slice(0, 16), p: plLessons(me) } }); return kFx('🥚 Яйце вже в домі!'); }
  if ((x = d('petpoke'))) return petSay(x);
  if (d('petren')) { const p = kShop().pet, v = prompt('Як звати улюбленця?', p.n || ''); if (v != null) kSave({ pet: { ...p, n: v.trim().slice(0, 16) } }); return; }
  if (d('petnew')) { if (confirm('Новий улюбленець почне з яйця, а цей піде жити до бабусі. Точно?')) { plSt.pet = ''; kSave({ pet: {} }); } return; }
  if (d('cdpack')) return cdOpenPack();
  if ((x = d('cdok'))) return cdAnswer(x.dataset.cdok, true);
  if ((x = d('cdno'))) return cdAnswer(x.dataset.cdno, false);
  if ((x = d('cd'))) return cdOpen(x.dataset.cd);
});
// кнопки в діалозі картки (діалог поза #me)
$('#kDlg')?.addEventListener('click', e => { const x = e.target.closest('[data-cdtrade]'); if (x) cdTradeForm(x.dataset.give, x.dataset.want); });
$('#me').addEventListener('click', e => { const x = e.target.closest('[data-cdtrade]'); if (x) cdTradeForm(x.dataset.give, x.dataset.want); });
