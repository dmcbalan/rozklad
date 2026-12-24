// Дитячий кабінет: Balan Coins, місії, події місяця, магазин курсорів, карта навчання, «Усі розділи», налаштування Огляду, «Що нового».
// Окремий файл, щоб не роздувати app.js; користується його глобальними (me, token, meSubs, myGrowth, render…).
// Покупки й нагороди — у public/{код}/shop/me; поки правила не опубліковані, працює локально (localStorage), без помилок.

const K_VER = '5.5', K_VER_DATE = 'грудень 2026';
const K_NEWS = [
  ['🔍', 'Код крок за кроком', 'У блоці Python натисни «🔍 Кроки»: програма йде по рядку, а ти бачиш змінні, списки клітинками й скільки разів крутився цикл.'],
  ['💡', 'Підказки до задачі дня', 'Застряг? Натяк — 1 🪙, прибрати зайву відповідь — 2 🪙, показати відповідь — 4 🪙.'],
  ['📖', 'Глосарій', 'Підкреслені слова в домашньому завданні можна натиснути — побачиш, що вони означають.'],
  ['📝', 'Чернетки ДЗ', 'Не встиг доробити? Натисни «Відкласти» — відповідь збережеться, і ти продовжиш пізніше.'],
  ['🌗', 'Тема редактора', 'Кнопка ☀️ / 🌙 у блоці коду перемикає світлий і темний редактор — окремо від теми сайту.'],
  ['😄', 'Настрій дня', 'На «Огляді» обери, як ти сьогодні, — викладач побачить це перед уроком.'],
  ['💃', 'Танці й рамки', 'У «Персонажі» нові вкладки: танці відкриваються з рівнем, рамки «Вогонь», «Лід» і «Веселка» — за серію та рівень. Їх видно в рейтингу!'],
  ['🎟️', 'Місячна лотерея', '7 уроків поспіль — і отримаєш квиток: до 150 XP, 100 монет, легендарна картка або набір «Комета» для персонажа.'],
  ['🧊', 'Заморозка серії', 'Пропустив урок з поважної причини? Заморозка врятує серію. Її можна виграти на колесі або купити за 60 монет.'],
  ['🪜', 'Сходинки програміста', 'У «Нагородах»: перший цикл, перша функція і перша гра — відкриваються самі, коли пишеш код.'],
  ['🌍', 'Спільнота', 'Нова вкладка: проєкти учнів, лайки й коментарі, стрічка активності і хто зараз онлайн. Покажи свою роботу — кожен лайк дає тобі +5 XP!'],
  ['🎴', 'Нові картки', 'Колекція тепер про комп’ютери: від мишки й дискети до ENIAC. Твої картки залишились — у них новий вигляд і назви.'],
  ['🗑', 'Мої роботи', 'Роботу тепер можна видалити, а найновіша показується великою.'],
  ['🎄', 'Подарунок від Санти', 'Миколай уже приходив, тепер черга Санти! На «Огляді» чекає новорічна коробка: XP або рідкісні речі для персонажа — оленячі роги чи снігова куля.'],
  ['🏡', 'Ялинка у твоєму домі', 'Ялинка тепер стоїть у кімнаті персонажа. Наряджай її у вкладці «Мій дім» — прикраси видно прямо в інтер’єрі.'],
  ['🎟️', 'Сезони', 'Кожні два місяці — новий сезон зі стежкою з 30 нагород на «Карті»: монети, картки й речі для дому. Зараз — «Зимове королівство».'],
  ['🎴', 'Колекційні картки', 'За кожен урок випадає картка: оператори, алгоритми, відомі програмісти. Дублікати можна обміняти з однокласниками.'],
  ['🐣', 'Улюбленець', 'Обери тваринку: вона вилупиться з яйця, ростиме з кожним уроком і сумуватиме, коли ти пропускаєш.'],
  ['🏡', 'Мій дім', 'Облаштуй кімнату персонажа: меблі за монети, шпалери, підлога і сезонні речі.'],
  ['🎨', 'Новий логотип', 'Літера B з віконцями розкладу і золотою крапкою — твоїм наступним уроком. А на свята вона вдягла шапочку.'],
  ['🗺️', 'Карта навчання', 'Твій курс тепер — 7 світів і фінальний бос. Проходь уроки, відкривай світи, збирай зірки й скрині з монетами.'],
  ['🪙', 'Balan Coins', 'Нова валюта: монети нараховуються за досвід і за місії. Витрачай їх у магазині.'],
  ['🖱️', 'Магазин курсорів', 'Ракета, меч, чарівна паличка, піксельна стрілка й інші. Курсор видно на комп’ютері.'],
  ['🎯', 'Місії', 'Щодня і щотижня — короткі завдання з нагородою. Серед них «Задача дня» на кмітливість.'],
  ['🎄', 'Адвент-календар', 'У грудні щодня відкривай нове віконце. А кожного місяця тепер буде своя подія.'],
  ['📌', 'Усі розділи', 'Кнопка з усіма розділами кабінету. Улюблені можна закріпити на Огляді.'],
  ['🧩', 'Свій Огляд', 'Ховай і переставляй блоки на головній так, як зручно тобі.'],
  ['⌨️', 'Редактор коду', 'Дужки й лапки закриваються самі, а курсор більше не стрибає під час набору.'],
  ['🧸', 'Персонаж і стилі', 'Знову змінюються з першого натискання.'],
  ['📚', 'Великі домашні', 'Навіть дуже довге завдання більше не ховає кнопку «Здати».'],
];
const K_COIN_XP = 5; // 1 монета за кожні 5 XP
const K_CURSORS = [
  ['', 'Звичайний', 0, null],
  ['pencil', 'Олівець', 30, [2, 2], '<path d="M3 3l5 13 13 13 6-6L14 10z" fill="#FFC94D" stroke="#3A2A00" stroke-width="1.5" stroke-linejoin="round"/><path d="M3 3l5 13 6-6z" fill="#F7D9B5" stroke="#3A2A00" stroke-width="1.5" stroke-linejoin="round"/><path d="M3 3l2.5 6.5 4-4z" fill="#333"/><path d="M21 29l6-6 2 2-6 6z" fill="#FF7A9A" stroke="#3A2A00" stroke-width="1.5"/>'],
  ['neon', 'Неон', 40, [3, 2], '<path d="M3 2v24l6-6 4 9 4-2-4-9h9z" fill="#0B1020" stroke="#22E5FF" stroke-width="2" stroke-linejoin="round"/><path d="M3 2v24l6-6 4 9 4-2-4-9h9z" fill="none" stroke="#22E5FF" stroke-width="5" stroke-opacity=".25" stroke-linejoin="round"/>'],
  ['pixel', 'Піксельна', 50, [2, 2], '<g fill="#111" shape-rendering="crispEdges"><rect x="2" y="2" width="3" height="24"/><rect x="5" y="5" width="3" height="18"/><rect x="8" y="8" width="3" height="12"/><rect x="11" y="11" width="3" height="9"/><rect x="14" y="14" width="3" height="6"/><rect x="17" y="17" width="3" height="3"/><rect x="11" y="20" width="3" height="6"/><rect x="14" y="23" width="3" height="6"/></g><g fill="#7CFF6B" shape-rendering="crispEdges"><rect x="5" y="8" width="3" height="12"/><rect x="8" y="11" width="3" height="6"/></g>'],
  ['gold', 'Золота', 60, [3, 2], '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3A8"/><stop offset=".5" stop-color="#F5B700"/><stop offset="1" stop-color="#B8860B"/></linearGradient></defs><path d="M3 2v24l6-6 4 9 4-2-4-9h9z" fill="url(#g)" stroke="#5A4000" stroke-width="1.5" stroke-linejoin="round"/>'],
  ['snow', 'Сніжинка', 70, [3, 2], '<path d="M3 2v24l6-6 4 9 4-2-4-9h9z" fill="#fff" stroke="#2F6BFF" stroke-width="1.6" stroke-linejoin="round"/><g stroke="#5BC0EB" stroke-width="1.6" stroke-linecap="round"><path d="M24 20v10M19 25h10M20.5 21.5l7 7M27.5 21.5l-7 7"/></g>'],
  ['rainbow', 'Веселка', 80, [3, 2], '<defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF4D4D"/><stop offset=".25" stop-color="#FFB020"/><stop offset=".5" stop-color="#3DDC84"/><stop offset=".75" stop-color="#3D7BFF"/><stop offset="1" stop-color="#B14DFF"/></linearGradient></defs><path d="M3 2v24l6-6 4 9 4-2-4-9h9z" fill="url(#r)" stroke="#1B1B3A" stroke-width="1.5" stroke-linejoin="round"/>'],
  ['wand', 'Чарівна паличка', 100, [6, 6], '<path d="M11 11l18 18" stroke="#2B2140" stroke-width="4" stroke-linecap="round"/><path d="M11 11l18 18" stroke="#8C6BFF" stroke-width="2" stroke-linecap="round"/><path d="M6 0l1.6 4.2L12 4.5 8.6 7.3l1.1 4.4L6 9.3l-3.7 2.4 1.1-4.4L0 4.5l4.4-.3z" fill="#FFD43B" stroke="#7A5A00" stroke-width="1"/>'],
  ['sword', 'Меч', 120, [2, 2], '<path d="M2 2l4 1 15 15-3 3L3 6z" fill="#DDE6F5" stroke="#3A4560" stroke-width="1.4" stroke-linejoin="round"/><path d="M16 23l7-7 2 2-7 7z" fill="#C98A2B" stroke="#4A3000" stroke-width="1.4"/><path d="M22 24l6 6" stroke="#6B3E12" stroke-width="3.5" stroke-linecap="round"/><circle cx="29" cy="29" r="2" fill="#FFD43B" stroke="#4A3000"/>'],
  ['rocket', 'Ракета', 150, [3, 3], '<path d="M3 3c8-1 16 2 20 8l-12 12C5 19 2 11 3 3z" fill="#F1F4FA" stroke="#2B3550" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="#3D7BFF" stroke="#2B3550" stroke-width="1.2"/><path d="M3 3c3 0 6 1 8 2L5 11C4 8 3 6 3 3z" fill="#FF5A5A"/><path d="M23 11l3 7-5-1zM11 23l7 3-1-5z" fill="#FF5A5A" stroke="#2B3550" stroke-width="1.2" stroke-linejoin="round"/><path d="M17 17l8 8" stroke="#FFB020" stroke-width="4" stroke-linecap="round"/><path d="M17 17l6 6" stroke="#FFE066" stroke-width="2" stroke-linecap="round"/>'],
];
const kCurUrl = c => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${c[4]}</svg>`)}") ${c[3][0]} ${c[3][1]}, auto`;
const kCurImg = c => c[4] ? `<svg viewBox="0 0 32 32" aria-hidden="true">${c[4]}</svg>` : '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 2v24l6-6 4 9 4-2-4-9h9z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>';

// ---------- Сховище: shop/me + локальна копія ----------
let meShop = {}, meWallet = null, meClaims = {}, kSrv = false, kBusy = false;
const kLocKey = () => 'rozklad-shop-' + token;
function kShop() {
  let l = {}; try { l = JSON.parse(localStorage.getItem(kLocKey())) || {}; } catch {}
  const r = meShop || {};
  if (kSrv) return { bought: meWallet?.bought || [], claimed: Object.fromEntries(Object.entries(meClaims).map(([k, v]) => [k, v.n || 0])),
    cursor: r.cursor ?? l.cursor ?? '', pins: r.pins || l.pins || [], home: r.home || l.home || [], pet: r.pet || l.pet || {}, room: r.room || l.room || {} };
  return { bought: [...new Set([...(l.bought || []), ...(r.bought || [])])], claimed: { ...l.claimed, ...r.claimed },
    cursor: r.cursor ?? l.cursor ?? '', pins: r.pins || l.pins || [], home: r.home || l.home || [], pet: r.pet || l.pet || {}, room: r.room || l.room || {} };
}
function kSave(patch) {
  const s = { ...kShop(), ...patch };
  try { localStorage.setItem(kLocKey(), JSON.stringify(s)); } catch {}
  meShop = s;
  const { bought, claimed, ...view } = s; // у захищеному режимі покупки й нагороди живуть у wallet/claims, тут лише вигляд
  if (token && F && db) F.setDoc(F.doc(db, 'public', token, 'shop', 'me'), kSrv ? view : s).catch(() => {}); // правила ще не опубліковані — лишається локально
  render();
}
const kPrice = id => K_CURSORS.find(c => c[0] === id)?.[2] || (typeof HM_PRICE !== 'undefined' && HM_PRICE[id]) || (FRZ_SHOP.includes(id) ? FRZ_PRICE : 0); // HM_PRICE — меблі з play.js
const kSum = o => Object.values(o || {}).reduce((a, v) => a + (+v || 0), 0);
const kCoins = (g = myGrowth(), s = kShop()) => kSrv
  ? (me?.xpc ?? Math.floor((g.xp - (me?.test ? TEST_XP : 0)) / K_COIN_XP) + (me?.test ? 100000 : 0)) + (meWallet?.earned || 0) - (meWallet?.spent || 0)
  : (me?.test ? 100000 : 0) + Math.floor((g.xp - (me?.test ? TEST_XP : 0)) / K_COIN_XP) + kSum(s.claimed) - s.bought.reduce((a, id) => a + kPrice(id), 0);
function kClaim(id, n) {
  const s = kShop();
  if (s.claimed[id] || kBusy) return;
  const fx = n ? `+${n} 🪙` : '🎁 Твоє!';
  if (!kSrv) { kSave({ claimed: { ...s.claimed, [id]: n } }); return kFx(fx); }
  // захищено: документ нагороди + гаманець одним записом; правила перевіряють, що нагорода справжня
  const w = meWallet || {}, bt = F.writeBatch(db);
  const tk = id.startsWith('tr:') ? Object.keys(meTrain).find(x => x.startsWith(id.slice(3) + '-'))?.slice(11) : ''; // який тренажер — правилам досить однієї перевірки
  bt.set(F.doc(db, 'public', token, 'claims', id), { n, created: F.serverTimestamp(), ...(tk ? { k: tk } : {}) });
  bt.set(F.doc(db, 'public', token, 'wallet', 'me'), { earned: (w.earned || 0) + n, spent: w.spent || 0, bought: w.bought || [], last: id });
  kBusy = true;
  bt.commit().then(() => { meClaims = { ...meClaims, [id]: { n } }; meWallet = { earned: (w.earned || 0) + n, spent: w.spent || 0, bought: w.bought || [], last: id }; kFx(fx); })
    .catch(() => toast('Нагороду поки не зараховано. Онови сторінку й спробуй ще раз'))
    .finally(() => { kBusy = false; render(); });
}
function kFx(text) {
  const el = document.createElement('div');
  el.className = 'k-fx'; el.textContent = text;
  document.body.append(el); setTimeout(() => el.remove(), 1400);
}

// ---------- Дати ----------
const kToday = () => tzParts(BASE_TZ, Date.now()).date;
const kWeek = (d = kToday()) => addDays(d, -dayIdx(parseIso(d)));
const kInWeek = (d, w = kWeek()) => d >= w && d < addDays(w, 7);
const kDay = x => { const t = ms(x?.created); return t ? tzParts(BASE_TZ, t).date : ''; };

// ---------- Задача дня ----------
const K_QUIZ = [
  ['Що виведе Python: print(2 + 3 * 2)?', ['10', '8', '7'], 1],
  ['Який блок у Scratch повторює дії без кінця?', ['повторити 10', 'завжди', 'чекати 1'], 1],
  ['Скільки разів виконається цикл for i in range(3)?', ['2', '3', '4'], 1],
  ['Який тег HTML робить найбільший заголовок?', ['<h6>', '<p>', '<h1>'], 2],
  ['Що таке змінна?', ['Коробка з назвою, де зберігається значення', 'Помилка в програмі', 'Назва комп’ютера'], 0],
  ['Як у Python перевірити, що x дорівнює 5?', ['x = 5', 'x == 5', 'x => 5'], 1],
  ['Яка властивість CSS змінює колір тексту?', ['color', 'background', 'font-size'], 0],
  ['Що робить блок «якщо… то» у Scratch?', ['Повторює дії', 'Виконує дії, лише коли умова правдива', 'Зупиняє гру'], 1],
  ['Скільки буде 7 // 2 у Python?', ['3.5', '3', '4'], 1],
  ['Як назвати помилку в програмі?', ['Баг', 'Біт', 'Байт'], 0],
  ['Що виведе print("ab" * 3)?', ['ababab', 'ab3', 'Помилка'], 0],
  ['Яка клавіша зазвичай запускає програму в редакторі?', ['F5', 'Esc', 'Tab'], 0],
  ['Скільки біт в одному байті?', ['4', '8', '16'], 1],
  ['Що означає «if» українською?', ['поки', 'якщо', 'для'], 1],
  ['Який список у Python правильний?', ['(1, 2, 3)', '[1, 2, 3]', '{1: 2: 3}'], 1],
  ['Що робить len("кіт")?', ['Повертає 3', 'Повертає «кіт»', 'Видаляє слово'], 0],
  ['Яким символом у Python пишуть коментар?', ['//', '#', '<!--'], 1],
  ['Який колір вийде з red + blue у RGB?', ['Зелений', 'Пурпуровий', 'Жовтий'], 1],
  ['Що буде, якщо в Scratch натиснути зелений прапорець?', ['Запуск проєкту', 'Збереження', 'Видалення спрайта'], 0],
  ['Що з цього — цикл?', ['while', 'print', 'input'], 0],
  ['Скільки буде 10 % 3 у Python?', ['1', '3', '0'], 0],
  ['Який пароль найнадійніший?', ['12345', 'qwerty', 'Kit!Mars_2026'], 2],
  ['Що робить функція input() у Python?', ['Виводить текст', 'Чекає, що введе користувач', 'Рахує числа'], 1],
  ['Яка координата центру сцени Scratch?', ['x: 0, y: 0', 'x: 240, y: 180', 'x: 100, y: 100'], 0],
  ['Що виведе print(len([1, 2, 3, 4]))?', ['3', '4', '10'], 1],
  ['Що таке алгоритм?', ['Набір кроків для розв’язання задачі', 'Вірус', 'Тип монітора'], 0],
  ['Що повертає 5 > 3?', ['True', 'False', '2'], 0],
  ['Як у JavaScript вивести повідомлення у вікні?', ['alert("Привіт")', 'print("Привіт")', 'echo "Привіт"'], 0],
];
// 💡 Підказки до задачі дня (у тому ж порядку, що K_QUIZ): 1 — натяк, 2 — прибирає зайву відповідь, 3 — показує правильну
const K_QUIZ_HINT = ['Спершу множення, потім додавання — як у математиці.', 'Шукай блок, у якого немає числа повторень.', 'range(3) дає числа 0, 1, 2. Порахуй їх.',
  'Що менше число після h, то більший заголовок.', 'Згадай рядок score = 0: тут щось зберігається під назвою.', 'Один знак = означає «поклади значення», а для порівняння потрібно два.',
  'Назва властивості — просто англійське слово «колір».', '«Якщо» — значить не завжди, а лише за певної умови.', '// — ділення без остачі: дробову частину відкидаємо.',
  'Так англійською називають жучка.', 'Множення тексту на число повторює його.', 'Це функціональна клавіша у верхньому ряду клавіатури.',
  'Байта вистачає на одну літеру: це 2 × 2 × 2 біти.', 'Згадай if x > 5: — «… x більше 5».', 'Список у Python пишуть у квадратних дужках.',
  'len рахує довжину — скільки символів у слові.', 'Цей символ ще називають «решітка» або «хештег».', 'Червоний і синій разом дають колір, схожий на фіолетовий.',
  'Зелений — колір «старт», як на світлофорі.', 'Це слово перекладається як «поки».', '% — остача від ділення: 10 = 3 × 3 + ?',
  'Надійний пароль довгий і має різні символи.', 'Англійське input означає «ввід».', 'Центр — це місце, де обидві координати нульові.',
  'Порахуй, скільки чисел у списку.', 'Рецепт пирога — теж приклад цього.', 'Порівняння відповідає «так» чи «ні» англійською.', 'Alert англійською — «тривога», так називають вікно з повідомленням.'];
console.assert(K_QUIZ_HINT.length === K_QUIZ.length, 'K_QUIZ_HINT');
const K_HINT_PRICE = [0, 1, 2, 4]; // як у правилах (walletStep, h:дата-рівень)
let meHints = {};
const kHintLv = d => [1, 2, 3].filter(L => meHints[d + '-' + L]).length;
// списати монети за підказку: документ hints/{дата-рівень} + гаманець одним записом
function kHintBuy(d, L, done) {
  const id = d + '-' + L, price = K_HINT_PRICE[L];
  if (!kSrv || !token || !F) return toast('Підказки запрацюють, щойно завантажиться твій гаманець. Онови сторінку');
  if (kBusy) return;
  if (kCoins() < price) return toast(`Потрібно ще ${price - kCoins()} 🪙`);
  const w = meWallet || {}, nw = { earned: w.earned || 0, spent: (w.spent || 0) + price, bought: w.bought || [], last: 'h:' + id }, bt = F.writeBatch(db);
  bt.set(F.doc(db, 'public', token, 'hints', id), { created: F.serverTimestamp() });
  bt.set(F.doc(db, 'public', token, 'wallet', 'me'), nw);
  kBusy = true;
  bt.commit().then(() => { meHints = { ...meHints, [id]: {} }; meWallet = nw; done(); })
    .catch(() => toast('Підказку не відкрито. Спробуй ще раз'))
    .finally(() => { kBusy = false; render(); });
}
const kQuizOf = d => K_QUIZ[Math.abs([...d].reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7)) % K_QUIZ.length];

// ---------- Події місяця ----------
// [емодзі, назва, опис мети, тип прогресу, ціль, нагорода]
const K_SEASON = [
  ['❄️', 'Зимовий марафон', 'Відвідай 4 уроки за січень', 'lessons', 4, 40],
  ['💌', 'Місяць дружби', 'Здай 3 домашні завдання за лютий', 'hw', 3, 40],
  ['🌱', 'Весняний старт', 'Пройди тренажери 4 дні за березень', 'train', 4, 40],
  ['🥚', 'Полювання на пасхалки', 'Знайди 5 пасхалок за квітень', 'eggs', 5, 50],
  ['🚀', 'Космічний травень', 'Відвідай 5 уроків за травень', 'lessons', 5, 50],
  ['☀️', 'Літній квест', 'Розв’яжи 5 задач дня за червень', 'quiz', 5, 40],
  ['🏖️', 'Літо коду', 'Пройди тренажери 4 дні за липень', 'train', 4, 40],
  ['🎒', 'Готуємось до школи', 'Відвідай 4 уроки за серпень', 'lessons', 4, 40],
  ['📚', 'Шкільний старт', 'Здай 3 домашні завдання за вересень', 'hw', 3, 40],
  ['🎃', 'Хелловін-баги', 'Розв’яжи 5 задач дня за жовтень', 'quiz', 5, 50],
  ['🕵️', 'Таємниці програмування', 'Розв’яжи 6 задач дня за листопад', 'quiz', 6, 50],
  ['🎄', 'Новорічний марафон', 'Відвідай 4 уроки за грудень', 'lessons', 4, 50],
];
function kCount(kind, from, to) { // скільки зроблено в проміжку дат [from, to)
  const inR = d => d && d >= from && d < to;
  if (kind === 'lessons') return (me.history || []).filter(x => x.status === 'present' && inR(x.date)).length;
  if (kind === 'hw') return Object.values(meSubs).filter(x => inR(kDay(x))).length;
  if (kind === 'train') return new Set([...Object.keys(meTrain).map(k => k.slice(0, 10)), ...Object.keys(meTyp), ...Object.keys(meMs)].filter(inR)).size;
  if (kind === 'eggs') return Object.keys(meEggs).filter(inR).length;
  if (kind === 'quiz') return Object.keys(kShop().claimed).filter(k => k.startsWith('q:') && inR(k.slice(2))).length;
  return 0;
}

// ---------- Місії ----------
function kMissions() {
  const d = kToday(), w = kWeek(d), m = d.slice(0, 7), s = kShop(), next = addDays(d, 1), mEnd = m.slice(0, 5) + String(+m.slice(5) + 1).padStart(2, '0');
  const se = K_SEASON[+m.slice(5) - 1], monthEnd = +m.slice(5) === 12 ? (+m.slice(0, 4) + 1) + '-01' : mEnd;
  const list = [
    { g: 'day', id: 'q:' + d, ic: '🧩', t: 'Задача дня', sub: 'Одна відповідь — і монети твої', n: 5, quiz: true, done: !!s.claimed['q:' + d] },
    { g: 'day', id: 'tr:' + d, ic: '🎯', t: 'Пройди один тренажер', sub: 'Будь-який у розділі «Тренажери»', n: 5, go: 'me-typing', done: kCount('train', d, next) > 0 },
    meEggsReady && { g: 'day', id: 'egg:' + d, ic: '🥚', t: 'Знайди пасхалку дня', sub: 'Вона ховається десь на сторінці', n: 5, done: !!meEggs[d] },
    { g: 'week', id: 'hw:' + w, ic: '📚', t: 'Здай домашнє завдання', sub: 'Цього тижня', n: 15, go: 'me-hw', done: kCount('hw', w, addDays(w, 7)) > 0 },
    { g: 'week', id: 'les:' + w, ic: '🎓', t: 'Будь на уроці', sub: 'Цього тижня', n: 10, go: 'me-lessons', done: kCount('lessons', w, addDays(w, 7)) > 0 },
    { g: 'week', id: 'rep:' + w, ic: '🔁', t: 'Повтори попередню тему', sub: 'Відкрий зошит і переглянь нотатки', n: 5, go: 'me-notebook', done: !!s.claimed['rep:' + w], self: true },
    se && (() => { const c = kCount(se[3], m + '-01', monthEnd + '-01'); return { g: 'month', id: 'se:' + m, ic: se[0], t: se[1], sub: se[2], n: se[5], prog: [Math.min(c, se[4]), se[4]], done: c >= se[4] }; })(),
  ].filter(Boolean);
  return list.map(x => ({ ...x, got: !!s.claimed[x.id] }));
}
function kMissionsHtml() {
  const list = kMissions(), G = { day: 'Сьогодні', week: 'Цей тиждень', month: 'Подія місяця' };
  const left = list.filter(x => !x.got).length;
  const row = x => `<li class="km-r${x.got ? ' km-got' : x.done ? ' km-done' : ''}">
    <span class="km-ic">${x.ic}</span>
    <div class="km-tx"><b>${x.t}</b><small>${x.sub}</small>${x.prog ? `<span class="km-bar" style="--p:${x.prog[0] / x.prog[1] * 100}%"><i></i></span><small class="km-pg">${x.prog[0]} з ${x.prog[1]}</small>` : ''}</div>
    ${x.got ? '<span class="km-ok">✓ Отримано</span>'
      : x.quiz ? `<button class="km-btn" data-kquiz>Розв’язати · +${x.n} 🪙</button>`
      : x.done || x.self ? `<button class="km-btn km-take" data-kclaim="${x.id}" data-n="${x.n}"${x.self ? ` data-kgo="${x.go}"` : ''}>${x.self && !x.done ? 'Зроблено' : 'Забрати'} +${x.n} 🪙</button>`
      : `<span class="km-rw">+${x.n} 🪙</span>${x.go ? `<button class="km-go" data-gotab="${x.go}" aria-label="Перейти">→</button>` : ''}`}
  </li>`;
  return `<section class="km" id="kMis">
    <header class="km-hd"><h3>🎯 Місії</h3><span>${left ? `${left} ${plural(left, 'активна', 'активні', 'активних')}` : 'Усе виконано'}</span></header>
    ${['day', 'week', 'month'].map(g => { const xs = list.filter(x => x.g === g); return xs.length ? `<p class="km-g">${G[g]}</p><ul>${xs.map(row).join('')}</ul>` : ''; }).join('')}
    ${kAdventHtml()}
  </section>`;
}
// Адвент-календар: 1–24 грудня, віконце відкривається лише свого дня
function kAdventHtml() {
  const d = kToday();
  if (d.slice(5, 7) !== '12') return '';
  const s = kShop(), y = d.slice(0, 4), day = +d.slice(8);
  return `<div class="kadv"><p class="km-g">🎄 Адвент-календар</p><div class="kadv-g">${Array.from({ length: 24 }, (_, i) => {
    const n = i + 1, id = `adv:${y}-12-${pad(n)}`, got = s.claimed[id], now = n === day;
    return `<button class="kadv-d${got ? ' got' : now ? ' now' : n < day ? ' miss' : ''}" ${now && !got ? `data-kclaim="${id}" data-n="5"` : 'disabled'} aria-label="${n} грудня">${got ? '🎁' : n}</button>`;
  }).join('')}</div></div>`;
}
function kOpenQuiz() {
  const d = kToday(), [q, opts, ok] = kQuizOf(d), dlg = $('#kDlg');
  dlg.innerHTML = `<form method="dialog" class="kq"><header><h3>🧩 Задача дня</h3><button class="x" value="close" aria-label="Закрити">✕</button></header>
    <p class="kq-q">${esc(q)}</p><div class="kq-o">${opts.map((o, i) => `<button type="button" data-kans="${i}">${esc(o)}</button>`).join('')}</div><p class="kq-res" aria-live="polite"></p><div class="kq-h"></div></form>`;
  const hints = () => {
    const lv = kHintLv(d), box = dlg.querySelector('.kq-h'), done = !!kShop().claimed['q:' + d] || dlg.querySelector('.kq-o').dataset.done;
    const wrong = opts.findIndex((_, i) => i !== ok);
    dlg.querySelectorAll('[data-kans]').forEach(b => { const i = +b.dataset.kans; b.disabled = lv >= 2 && i === wrong; b.classList.toggle('kq-good', lv >= 3 && i === ok); });
    box.innerHTML = (lv >= 1 ? `<p class="kq-tip">💡 ${esc(K_QUIZ_HINT[K_QUIZ.findIndex(x => x[0] === q)] || '')}</p>` : '')
      + (lv >= 2 ? '<p class="kq-tip">✂️ Одну неправильну відповідь прибрано</p>' : '') + (lv >= 3 ? '<p class="kq-tip">🔑 Правильну відповідь підсвічено</p>' : '')
      + (lv < 3 && !done ? `<button type="button" class="kq-hb" data-khint="${lv + 1}">${['💡 Натяк', '✂️ Прибрати зайву відповідь', '🔑 Показати відповідь'][lv]} · ${K_HINT_PRICE[lv + 1]} 🪙</button><small>Підказка ${lv + 1} з 3</small>` : '');
  };
  hints();
  dlg.onclick = e => {
    const h = e.target.closest('[data-khint]');
    if (h) return kHintBuy(d, +h.dataset.khint, hints);
    const b = e.target.closest('[data-kans]');
    if (!b || dlg.querySelector('.kq-o').dataset.done) return;
    const right = +b.dataset.kans === ok;
    b.classList.add(right ? 'ok' : 'bad');
    if (right) { dlg.querySelector('.kq-o').dataset.done = 1; dlg.querySelector('.kq-res').textContent = 'Правильно. +5 🪙'; kClaim('q:' + d, 5); setTimeout(() => dlg.open && dlg.close(), 1200); }
    else dlg.querySelector('.kq-res').textContent = 'Не зовсім. Спробуй ще раз.';
  };
  dlg.showModal();
}

// ---------- Магазин курсорів ----------
function kShopHtml() {
  const s = kShop(), c = kCoins();
  return `<section class="ksh" id="kShopBox"><header class="km-hd"><h3>🖱️ Магазин курсорів</h3><span class="k-coin">🪙 ${c}</span></header>
    <p class="ksh-hint">Монети — за досвід (1 🪙 за ${K_COIN_XP} XP) і за місії. Курсор видно на комп’ютері.</p>
    <div class="ksh-g">${K_CURSORS.map(x => { const own = !x[2] || s.bought.includes(x[0]), on = s.cursor === x[0];
      return `<button class="ksh-i${on ? ' on' : ''}${own ? '' : c < x[2] ? ' poor' : ''}" data-kcur="${x[0]}">${kCurImg(x)}<b>${x[1]}</b><small>${on ? '✓ обрано' : own ? 'обрати' : `🪙 ${x[2]}`}</small></button>`; }).join('')}</div></section>`;
}
function kCursorClick(id) {
  const s = kShop(), c = K_CURSORS.find(x => x[0] === id);
  if (!c) return;
  if (!c[2] || s.bought.includes(id)) return kSave({ cursor: id });
  kBuy(id, c[2], `курсор «${c[1]}»`, () => kSave({ cursor: id }));
}
// Покупка за монети (курсори, меблі): у захищеному режимі — один крок гаманця, ціну перевіряють правила
function kBuy(id, price, name, done) {
  if (kCoins() < price) return toast(`Потрібно ще ${price - kCoins()} 🪙. Виконуй місії й заробляй досвід`);
  if (!confirm(`Купити ${name} за ${price} 🪙?`)) return;
  if (!kSrv) { kSave({ bought: [...kShop().bought, id] }); done(); return kFx('🛍️ Куплено'); }
  if (kBusy) return;
  const w = meWallet || {}, nw = { earned: w.earned || 0, spent: (w.spent || 0) + price, bought: [...(w.bought || []), id], last: id };
  kBusy = true;
  F.setDoc(F.doc(db, 'public', token, 'wallet', 'me'), nw)
    .then(() => { meWallet = nw; done(); kFx('🛍️ Куплено'); })
    .catch(() => toast('Покупка не пройшла. Можливо, монети ще не оновились — зайди пізніше'))
    .finally(() => { kBusy = false; render(); });
}

// ---------- Карта навчання ----------
const K_LPW = 6; // уроків на світ
const K_WORLD_IC = ['🌱', '🏝️', '🌋', '❄️', '🌌', '🏰', '🚀'];
const K_MAP = {
  'Scratch': ['Перші кроки й рух', 'Образи та анімація', 'Події й повідомлення', 'Цикли та умови', 'Змінні й рахунок', 'Клони та рівні', 'Власна гра'],
  'Roblox': ['Інтерфейс Studio', 'Будуємо світ', 'Перші скрипти Lua', 'Події й дотики', 'Оббі-паркур', 'Інтерфейс гри', 'Публікація гри'],
  'Kodu': ['Світ і рельєф', 'Персонажі', 'Правила «коли — тоді»', 'Сторінки поведінки', 'Рахунок і життя', 'Рівні', 'Власна гра'],
  'Construct': ['Макети й спрайти', 'Поведінки', 'Події та дії', 'Змінні', 'Анімації й звук', 'Рівні та меню', 'Гра для браузера'],
  'CapCut': ['Інтерфейс і нарізка', 'Переходи', 'Текст і субтитри', 'Музика й звук', 'Ефекти й фільтри', 'Кольорокорекція', 'Власний ролик'],
  'Wix': ['Перша сторінка', 'Шаблони й блоки', 'Зображення та стиль', 'Меню й сторінки', 'Форми', 'Мобільна версія', 'Публікація сайту'],
  'WordPress': ['Встановлення й адмінка', 'Теми', 'Записи й сторінки', 'Меню та віджети', 'Плагіни', 'Форми й SEO', 'Публікація сайту'],
  'HTML': ['Теги HTML', 'Стилі CSS', 'Flexbox і сітки', 'Адаптивність', 'Перші скрипти JS', 'Події та DOM', 'Власний сайт'],
  'Figma': ['Фрейми й фігури', 'Текст і кольори', 'Компоненти', 'Auto Layout', 'Прототип', 'Дизайн-система', 'Макет сайту'],
  'Штучний': ['Що таке ШІ', 'Промпти', 'Зображення з ШІ', 'ШІ для навчання', 'Чат-боти', 'Безпека й етика', 'Власний ШІ-проєкт'],
  '3D': ['Фігури й площина', 'Групування', 'Отвори та вирізи', 'Точні розміри', 'Складні моделі', 'Підготовка до друку', 'Власна модель'],
  'Arduino': ['Плата й макетка', 'Світлодіоди', 'Кнопки', 'Датчики', 'Звук і мотори', 'Змінні й умови', 'Власний пристрій'],
  'грамотність': ['Комп’ютер і файли', 'Клавіатура й миша', 'Інтернет і безпека', 'Текстовий редактор', 'Таблиці', 'Презентації', 'Власний проєкт'],
  'Python': ['print і змінні', 'Числа та рядки', 'Умови if', 'Цикли', 'Списки', 'Функції', 'Гра на Python'],
  'C++': ['Перша програма', 'Типи даних', 'Умови', 'Цикли', 'Масиви', 'Функції', 'Власна програма'],
  'Графічний': ['Композиція', 'Колір', 'Шрифти', 'Логотип', 'Банери й пости', 'Айдентика', 'Портфоліо'],
};
const kMapOf = course => (Object.entries(K_MAP).find(([k]) => (course || '').includes(k)) || [, ['Старт', 'Основи', 'Практика', 'Творчість', 'Проєкти', 'Майстерність', 'Великий проєкт']])[1];
// Уроки для карти: якщо викладач вказав пройдені світи — від них плюс нові уроки після цього, інакше всі відвідані
const kMapLessons = (m = me) => m.test ? Math.max(m.present || 0, 7 * K_LPW)
  : m.map ? m.map.w * K_LPW + Math.max(0, (m.present || 0) - (m.map.p || 0)) : m.present || 0;
console.assert(kMapLessons({ present: 20 }) === 20 && kMapLessons({ present: 20, map: { w: 3, p: 18 } }) === 20 && kMapLessons({ present: 5, map: { w: 5, p: 5 } }) === 30, 'kMapLessons');
function kMapHtml() {
  const g = myGrowth(), present = kMapLessons(), worlds = kMapOf(me.course), s = kShop();
  const works = (me.works || []).slice().sort((a, b) => a.date.localeCompare(b.date)), prac = works.filter(w => w.type !== 'e'), exam = works.filter(w => w.type === 'e').at(-1);
  const subOf = w => w && Object.values(meSubs).filter(x => x.hw === w.id).sort((a, b) => ms(b.created) - ms(a.created))[0];
  const cur = Math.min(Math.floor(present / K_LPW), worlds.length), stars = [];
  const html = worlds.map((t, i) => {
    const done = present >= (i + 1) * K_LPW, now = i === cur, p = now ? (present - i * K_LPW) / K_LPW : done ? 1 : 0;
    const w = prac[i], sb = subOf(w), okW = sb?.status === 'ok', top = okW && (sb.score == null || +sb.score >= (w.max || 12) * .8);
    const st = [done, okW, top]; stars.push(st.filter(Boolean).length);
    const chest = `map:${i}`, got = s.claimed[chest];
    return `<li class="kmap-w ${done ? 'done' : now ? 'now' : 'lock'}" style="--i:${i}">
      <span class="kmap-ic">${done || now ? K_WORLD_IC[i] : '🔒'}</span>
      <div class="kmap-b"><small>Світ ${i + 1}</small><b>${esc(t)}</b>
        <span class="kmap-st" aria-label="Зірок: ${st.filter(Boolean).length} з 3">${st.map(x => x ? '★' : '☆').join('')}</span>
        ${now ? `<span class="km-bar" style="--p:${p * 100}%"><i></i></span><small>${present - i * K_LPW} з ${K_LPW} уроків</small>` : ''}
        <small class="kmap-pr">${w ? `🛠 ${esc(w.topic || 'Практична робота')} · ${sb ? ST_LABEL[sb.status] : 'не здано'}` : done ? '🛠 Практична — у викладача' : '🛠 Практична робота в кінці світу'}</small>
        ${done ? (got ? '<span class="km-ok">🎁 Скриню відкрито</span>' : `<button class="km-btn km-take" data-kclaim="${chest}" data-n="20">🎁 Відкрити скриню +20 🪙</button>`) : ''}
        ${now ? `<span class="kmap-me">${avatarSvg(meAv(), g.lvl, 44)}</span>` : ''}
      </div></li>`;
  }).join('');
  const bossDone = subOf(exam)?.status === 'ok', bossOpen = cur >= worlds.length, bk = 'map:boss';
  const total = stars.reduce((a, x) => a + x, 0);
  return `<div class="kmap"><header class="kmap-hd"><div><h3>🗺️ Карта навчання</h3><p>${me.course ? esc(me.course) : 'Твій курс'} · ${worlds.length} світів і фінальний бос</p></div><span class="k-coin">⭐ ${total} з ${worlds.length * 3}</span></header>
    <p class="ksh-hint">Кожні ${K_LPW} уроків — новий світ. Зірки: пройти світ, здати практичну, отримати 80% балів. Наприкінці — екзамен-бос.</p>
    <ol class="kmap-l">${html}
      <li class="kmap-w boss ${bossDone ? 'done' : bossOpen ? 'now' : 'lock'}"><span class="kmap-ic">${bossOpen || bossDone ? '👾' : '🔒'}</span>
        <div class="kmap-b"><small>Фінальний бос</small><b>${exam ? esc(exam.topic || 'Екзамен') : 'Екзаменаційна робота'}</b>
          <small class="kmap-pr">${bossDone ? 'Перемога. Сертифікат — у «Нагородах»' : bossOpen ? 'Відкрито: попроси викладача про екзамен' : `Відкриється після ${worlds.length * K_LPW} уроків`}</small>
          ${bossDone ? (s.claimed[bk] ? '<span class="km-ok">🏆 Нагороду отримано</span>' : `<button class="km-btn km-take" data-kclaim="${bk}" data-n="100">🏆 Забрати +100 🪙</button>`) : ''}</div></li>
    </ol></div>`;
}

// ---------- Усі розділи, закріплені, налаштування Огляду ----------
const kUiPro = () => { try { return localStorage.getItem('rozklad-ui') === 'pro'; } catch { return false; } };
const kTabs = () => [...document.querySelectorAll('#me .me-tabs button[data-tab]')].filter(b => !b.hidden).map(b => ({ id: b.dataset.tab, ic: b.querySelector('i')?.textContent || '•', t: [...b.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() }));
function kOpenAll() {
  const dlg = $('#kDlg'), pins = kShop().pins;
  dlg.innerHTML = `<form method="dialog" class="kall"><header><h3>Усі розділи</h3><button class="x" value="close" aria-label="Закрити">✕</button></header>
    <p class="ksh-hint">Натисни, щоб перейти. Шпилька закріплює розділ на Огляді.</p>
    <div class="kall-g">${kTabs().map(x => `<div class="kall-i"><button type="button" data-kto="${x.id}"><span>${x.ic}</span>${esc(x.t)}</button><button type="button" class="kall-pin${pins.includes(x.id) ? ' on' : ''}" data-kpin="${x.id}" aria-pressed="${pins.includes(x.id)}" aria-label="Закріпити «${esc(x.t)}»">📌</button></div>`).join('')}</div></form>`;
  dlg.onclick = e => {
    const to = e.target.closest('[data-kto]'), pin = e.target.closest('[data-kpin]');
    if (to) { dlg.close(); return to.dataset.kto === 'me-chat' ? setView('chat') : showTab($('#me .tabs'), to.dataset.kto); }
    if (pin) {
      const p = kShop().pins, id = pin.dataset.kpin, on = !p.includes(id);
      kSave({ pins: on ? [...p, id].slice(-8) : p.filter(x => x !== id) });
      pin.classList.toggle('on', on); pin.setAttribute('aria-pressed', on);
    }
  };
  if (!dlg.open) dlg.showModal();
}
const K_WIDGETS = [['pins', '📌 Закріплені розділи'], ['main', '🏠 Наступний урок, баланс, рівень'], ['mis', '🎯 Місії'], ['events', '🎁 Події та бонуси']];
const kHome = () => { const h = kShop().home || []; const ids = K_WIDGETS.map(x => x[0]); return [...h.filter(x => ids.includes(x.replace('-', ''))), ...ids.filter(id => !h.some(x => x.replace('-', '') === id))]; }; // «-id» — сховано
function kOpenHome() {
  const dlg = $('#kDlg');
  const draw = () => { const h = kHome(); dlg.innerHTML = `<form method="dialog" class="kall"><header><h3>Налаштувати Огляд</h3><button class="x" value="close" aria-label="Закрити">✕</button></header>
    <p class="ksh-hint">Стрілками змінюй порядок, перемикачем — показуй чи ховай.</p>
    <ol class="kh-l">${h.map((x, i) => { const id = x.replace('-', ''), on = x[0] !== '-'; return `<li><label class="ts-sw"><input type="checkbox" data-khon="${id}"${on ? ' checked' : ''}><span></span>${K_WIDGETS.find(w => w[0] === id)[1]}</label>
      <span><button type="button" data-kup="${i}" ${i ? '' : 'disabled'} aria-label="Вище">↑</button><button type="button" data-kdn="${i}" ${i < h.length - 1 ? '' : 'disabled'} aria-label="Нижче">↓</button></span></li>`; }).join('')}</ol>
    ${isWinter() ? `<label class="ts-sw kh-snow"><input type="checkbox" data-ksnow${snowOn() ? ' checked' : ''}><span></span>Святкові анімації (сніг)</label>` : ''}</form>`; };
  draw();
  dlg.onclick = e => {
    const up = e.target.closest('[data-kup]'), dn = e.target.closest('[data-kdn]');
    if (!up && !dn) return;
    const h = kHome(), i = +(up || dn).dataset[up ? 'kup' : 'kdn'], j = up ? i - 1 : i + 1;
    [h[i], h[j]] = [h[j], h[i]]; kSave({ home: h }); draw();
  };
  dlg.onchange = e => {
    if (e.target.matches('[data-ksnow]')) return toggleSnow();
    const id = e.target.dataset.khon; if (!id) return;
    kSave({ home: kHome().map(x => x.replace('-', '') === id ? (e.target.checked ? id : '-' + id) : x) });
  };
  if (!dlg.open) dlg.showModal();
}
function kOpenNews() {
  const dlg = $('#kDlg');
  try { localStorage.setItem('rozklad-news', K_VER); } catch {}
  dlg.innerHTML = `<form method="dialog" class="knews"><header><div><h3>Що нового</h3><p>Оновлення ${K_VER} · ${K_VER_DATE}</p></div><button class="x" value="close" aria-label="Закрити">✕</button></header>
    <ul>${K_NEWS.map(([e, t, d]) => `<li><span>${e}</span><div><b>${t}</b><p>${d}</p></div></li>`).join('')}</ul>
    <button class="km-btn knews-ok" value="close">Круто, дивлюсь</button></form>`;
  dlg.onclick = null;
  if (!dlg.open) dlg.showModal();
  render();
}
const kNewsSeen = () => { try { return localStorage.getItem('rozklad-news') === K_VER; } catch { return true; } };

// ---------- Групи вкладок: у меню 7 пунктів, усередині групи — рядок підвкладок ----------
// Кнопки-учасники лишаються в DOM (лише сховані класом), тож «Усі розділи», закріплені й data-gotab працюють як раніше.
const K_GROUPS = [['learn', '📚', 'Навчання', 215, ['me-lessons', 'me-hw', 'me-notebook', 'me-photos']], ['win', '🏆', 'Досягнення', 42, ['me-map', 'me-awards', 'me-board', 'me-cards']],
  ['world', '🧸', 'Мій світ', 15, ['me-avatar', 'me-house']], ['prac', '🎯', 'Практика', 355, ['me-typing', 'me-apps']]];
const kGrpLast = {};
function kGroups() {
  const bar = $('#me .me-tabs'), cur = bar?.querySelector('button[data-tab].on')?.dataset.tab;
  if (!bar) return;
  for (const [id, ic, name, h, ids] of K_GROUPS) {
    let g = bar.querySelector(`[data-kgrp="${id}"]`);
    if (!g) {
      const first = bar.querySelector(`button[data-tab="${ids[0]}"]`); if (!first) continue;
      first.insertAdjacentHTML('beforebegin', `<button type="button" class="k-grp" data-kgrp="${id}" style="--h:${h}"><i>${ic}</i>${name}</button>`);
      g = bar.querySelector(`[data-kgrp="${id}"]`);
      ids.forEach(t => bar.querySelector(`button[data-tab="${t}"]`)?.classList.add('k-sub'));
    }
    g.classList.toggle('on', ids.includes(cur));
    if (ids.includes(cur)) kGrpLast[id] = cur;
  }
  // рядок підвкладок над вмістом
  let row = $('#kSubs');
  if (!row) { bar.insertAdjacentHTML('afterend', '<div id="kSubs" class="k-subs" role="tablist"></div>'); row = $('#kSubs'); }
  const grp = K_GROUPS.find(g => g[4].includes(cur));
  const h = grp ? grp[4].map(t => bar.querySelector(`button[data-tab="${t}"]`)).filter(b => b && !b.hidden)
    .map(b => `<button type="button" role="tab" aria-selected="${b.dataset.tab === cur}" class="${b.dataset.tab === cur ? 'on' : ''}" data-ksub="${b.dataset.tab}">${b.innerHTML}</button>`).join('') : '';
  if (row._html !== h) { row.innerHTML = row._html = h; row.hidden = !h;
    const o = row.querySelector('.on'); if (o) row.scrollLeft = o.offsetLeft - (row.clientWidth - o.offsetWidth) / 2; }
}

// ---------- 🖥 Розширений вигляд: картка профілю й задача тижня в боковому меню, панель показників на «Огляді» (видно лише в ui-pro ≥1000px — CSS) ----------
function kProRender() {
  const bar = $('#me .me-tabs'), home = $('#tab-me-home');
  if (!bar || !home) return;
  if (!$('#kProCard')) bar.insertAdjacentHTML('afterbegin', '<div id="kProCard" class="kp-card"></div>');
  if (!$('#kProWk')) bar.insertAdjacentHTML('beforeend', '<div id="kProWk" class="kp-wk"></div>');
  if (!$('#kProKpi')) home.insertAdjacentHTML('afterbegin', '<div id="kProKpi" class="kp-kpi"></div>');
  const g = myGrowth(), st = me.streak || 0, r = me.remaining ?? 0, put = (id, h) => { const el = $(id); if (el._html !== h) el.innerHTML = el._html = h; };
  put('#kProCard', `<span class="kp-av">${avatarSvg(meAv(), g.lvl, 64)}<b>${g.lvl}</b></span><div class="kp-who"><b>${esc(me.name.split(/\s+/)[0])}</b><small>${esc(rank(g.lvl))}</small></div>
    <div class="kp-xp"><i style="width:${Math.round(g.rest / g.need * 100)}%"></i></div><small class="kp-xpt">${g.xp.toLocaleString('uk')} XP · до рівня ${g.lvl + 1}: ${g.need - g.rest}</small>`);
  put('#kProWk', typeof wkCard === 'function' ? wkCard(true) : '');
  const tile = (cls, ic, v, t, go) => `<button type="button" class="kp-t ${cls}"${go ? ` data-gotab="${go}"` : ''}><i aria-hidden="true">${ic}</i><b>${v}</b><span>${t}</span></button>`;
  put('#kProKpi', tile('fire', '🔥', st, `${plural(st, 'урок', 'уроки', 'уроків')} поспіль`, 'me-lessons') + tile('med', '🏅', g.medals.length, plural(g.medals.length, 'медаль', 'медалі', 'медалей'), 'me-awards')
    + tile('coin', '🪙', kCoins().toLocaleString('uk'), 'Balan Coins', 'me-avatar') + tile('les', '📚', r, `${plural(r, 'урок', 'уроки', 'уроків')} на абонементі`, 'me-lessons')
    + (typeof wkCard === 'function' ? wkCard() : ''));
}

// ---------- Малювання (викликає render() з app.js) ----------
function kidsRender() {
  if (!me) return;
  const s = kShop(), b = document.body, c = K_CURSORS.find(x => x[0] === s.cursor && x[4]);
  b.classList.toggle('kcur', !!c);
  if (c) b.style.setProperty('--kcur', kCurUrl(c)); else b.style.removeProperty('--kcur');
  for (const a of ['kids', 'teens', 'adults']) b.classList.toggle('aud-' + a, me.aud === a);
  b.classList.toggle('ui-pro', kUiPro()); // розширений вигляд (лише CSS, ≥1000px)
  kGroups();
  if (kUiPro()) kProRender();
  // шапка: монети, «Усі розділи», «Що нового»
  const hi = $('#meHi');
  if (hi && !hi.querySelector('.k-hi')) hi.insertAdjacentHTML('beforeend', '<div class="k-hi"></div>');
  const kh = hi?.querySelector('.k-hi');
  const khHtml = `<button class="k-coin" data-gotab="me-avatar" title="Balan Coins — магазин у «Персонаж»"><i class="k-cn" aria-hidden="true">B</i><b>${kCoins().toLocaleString('uk')}</b></button>`
    + `<button class="k-hb k-ui" data-kui style="--c1:#3D7BFF;--c2:#9B5CFF" title="${kUiPro() ? 'Повернути звичний вигляд' : 'Бокове меню і широкий кабінет'}"><i aria-hidden="true">${kUiPro() ? '📱' : '🖥️'}</i>${kUiPro() ? 'Спрощений вигляд' : 'Розширений вигляд'}</button>`
    + `<button class="k-hb" data-kall style="--c1:#12C2A0;--c2:#3D7BFF"><i aria-hidden="true">🧭</i>Усі розділи</button>`
    + `<button class="k-hb${kNewsSeen() ? '' : ' k-new'}" data-knews style="--c1:#FFB020;--c2:#FF3D71"><i aria-hidden="true">✨</i>Що нового</button>`;
  if (kh && kh._html !== khHtml) kh.innerHTML = kh._html = khHtml;
  // Огляд: закріплені + місії + порядок блоків
  const home = $('#tab-me-home');
  if (home && !home.hidden) {
    let pinsBox = $('#kPins'), misBox = $('#kMisBox');
    if (!pinsBox) { home.insertAdjacentHTML('afterbegin', '<div id="kPins"></div><div id="kMisBox"></div>'); pinsBox = $('#kPins'); misBox = $('#kMisBox'); }
    const tabs = kTabs(), pins = s.pins.map(id => tabs.find(t => t.id === id)).filter(Boolean);
    const pHtml = pins.length ? `<div class="kpins">${pins.map(x => `<button data-gotab="${x.id}"><span>${x.ic}</span>${esc(x.t)}</button>`).join('')}<button class="kpins-add" data-kall aria-label="Змінити закріплені">＋</button></div>` : '';
    if (pinsBox._html !== pHtml) pinsBox.innerHTML = pinsBox._html = pHtml;
    const mHtml = kMissionsHtml() + '<button class="kh-set" data-khome>⚙️ Налаштувати Огляд</button>';
    if (misBox._html !== mHtml) misBox.innerHTML = misBox._html = mHtml;
    const order = kHome(), el = { pins: [pinsBox], mis: [misBox], main: [$('#meMain'), $('#rateBox'), $('#meReport'), $('#meAdult')], events: [home.querySelector('.ov-events-h'), home.querySelector('.ov-events')] };
    order.forEach((x, i) => { const id = x.replace('-', ''), on = x[0] !== '-'; (el[id] || []).forEach(n => { if (!n) return; n.style.order = i * 5 + (el[id].indexOf(n)); n.classList.toggle('kw-hide', !on); }); });
  }
  // карта навчання і магазин
  const map = $('#tab-me-map');
  if (map && !map.hidden) { const ss = typeof ssHtml === 'function', h = (ss ? ssHtml() : '') + kMapHtml(), box = $('#meMap'); if (box._html !== h) { const prev = box.querySelector('.ss-trail')?.scrollLeft; box.innerHTML = box._html = h; if (ss) ssScroll(box, prev); } }
  const av = $('#tab-me-avatar');
  if (av && !av.hidden) {
    let sh = $('#kShopWrap');
    if (!sh) { av.insertAdjacentHTML('beforeend', '<div id="kShopWrap"></div>'); sh = $('#kShopWrap'); }
    const h = kShopHtml(); if (sh._html !== h) sh.innerHTML = sh._html = h;
  }
  if (typeof playRender === 'function') playRender(); // play.js: сезон, картки, улюбленець, дім
}
$('#me').addEventListener('click', e => {
  const t = e.target;
  const cl = t.closest('[data-kclaim]');
  if (cl) { kClaim(cl.dataset.kclaim, +cl.dataset.n); if (cl.dataset.kgo) showTab($('#me .tabs'), cl.dataset.kgo); return; }
  if (t.closest('[data-kquiz]')) return kOpenQuiz();
  const cur = t.closest('[data-kcur]');
  if (cur) return kCursorClick(cur.dataset.kcur);
  if (t.closest('[data-kall]')) return kOpenAll();
  const grp = t.closest('[data-kgrp]'), sb = t.closest('[data-ksub]');
  if (grp) { const g = K_GROUPS.find(x => x[0] === grp.dataset.kgrp); return showTab($('#me .tabs'), kGrpLast[g[0]] || g[4][0]); }
  if (sb) return showTab($('#me .tabs'), sb.dataset.ksub);
  if (t.closest('[data-kui]')) { try { localStorage.setItem('rozklad-ui', kUiPro() ? 'simple' : 'pro'); } catch {} return render(); }
  if (t.closest('[data-knews]')) return kOpenNews();
  if (t.closest('[data-khome]')) return kOpenHome();
});
