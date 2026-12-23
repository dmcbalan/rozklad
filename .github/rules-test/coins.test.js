// Перевірка правил гаманця Balan Coins в емуляторі Firestore
const fs = require('fs');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, setDoc, deleteDoc, writeBatch, serverTimestamp, getDoc } = require('firebase/firestore');

const RULES = require('path').join(__dirname, '../../firestore.rules');
const T = 'tok123', T2 = 'tokTest', T3 = 'tokLot', T4 = 'tokTr';
const iso = d => d.toISOString().slice(0, 10);
const today = iso(new Date()), old = '2026-01-05';
const ssKey = (() => { const d = new Date(), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, i = Math.floor(m % 12 / 2), sm = i ? i * 2 : 12; return `${m === 1 ? y - 1 : y}-${String(sm).padStart(2, '0')}`; })();
const monday = (() => { const d = new Date(); const k = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - k); return iso(d); })();

(async () => {
  const env = await initializeTestEnvironment({ projectId: 'demo-coins', firestore: { rules: fs.readFileSync(RULES, 'utf8'), host: '127.0.0.1', port: 8085 } });
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'public', T), { name: 'Аня', present: 13, xpc: 50, sp: 100 });
    await setDoc(doc(db, 'public', T, 'eggs', today), { created: new Date() });
    await setDoc(doc(db, 'public', T, 'train', today + '-typ'), { xp: 5, score: 1, created: new Date() });
    await setDoc(doc(db, 'public', T2), { name: 'Тест', present: 0, xpc: 100000, test: true });
    await setDoc(doc(db, 'public', T3), { name: 'Оля', present: 9, streak: 7, xpc: 0 });
    await setDoc(doc(db, 'public', T4), { name: 'Ліна', present: 1, xpc: 0 });
    await setDoc(doc(db, 'public', T3, 'wallet', 'me'), { earned: 0, spent: 60, bought: ['frz1'], last: 'frz1' });
    await setDoc(doc(db, 'public', T3, 'spins', monday), { prize: 11, created: new Date() });
    await setDoc(doc(db, 'public', T3, 'spins', '2026-01-05'), { prize: 2, created: new Date() });
    await setDoc(doc(db, 'projects', 'pr1'), { a: 'abc1234', n: 'Аня', title: 'Гра', cat: 'game', th: 'x', created: new Date() });
  });
  const db = env.unauthenticatedContext().firestore();
  let wallet = { earned: 0, spent: 0, bought: [], last: '' };
  let ok = 0, bad = 0;
  const res = async (name, expectOk, p) => {
    try { await (expectOk ? assertSucceeds(p) : assertFails(p)); ok++; console.log('  ✓', name); }
    catch (e) { bad++; console.log('  ✗', name, '—', e.message.split('\n')[0]); }
  };
  const claim = (tok, id, n, w = wallet) => { const b = writeBatch(db);
    b.set(doc(db, 'public', tok, 'claims', id), { n, created: serverTimestamp() });
    b.set(doc(db, 'public', tok, 'wallet', 'me'), { earned: w.earned + n, spent: w.spent, bought: w.bought, last: id }); return b.commit(); };
  const good = async (name, id, n) => { await res(name, true, claim(T, id, n)); wallet = { ...wallet, earned: wallet.earned + n, last: id }; };

  console.log('Нагороди:');
  await good('задача дня +5', 'q:' + today, 5);
  await res('та сама задача вдруге', false, claim(T, 'q:' + today, 5));
  await res('задача дня за стару дату', false, claim(T, 'q:' + old, 5));
  await res('задача дня з n=500', false, claim(T, 'q:' + iso(new Date(Date.now() + 864e5)), 500));
  await good('тренажер сьогодні (є запис)', 'tr:' + today, 5);
  await res('тренажер вчора (запису немає)', false, claim(T, 'tr:' + iso(new Date(Date.now() - 864e5)), 5));
  await good('пасхалка сьогодні', 'egg:' + today, 5);
  await good('ДЗ тижня', 'hw:' + monday, 15);
  await res('ДЗ тижня з n=100', false, claim(T, 'les:' + monday, 100));
  await good('скриня світу 1 (13 уроків ≥ 6)', 'map:0', 20);
  await good('скриня світу 2 (≥ 12)', 'map:1', 20);
  await res('скриня світу 3 (треба 18)', false, claim(T, 'map:2', 20));
  await res('бос (треба 42)', false, claim(T, 'map:boss', 100));
  await res('вигадана нагорода', false, claim(T, 'gift:1', 5));
  await res('гаманець без нагороди (+1000)', false, setDoc(doc(db, 'public', T, 'wallet', 'me'), { ...wallet, earned: wallet.earned + 1000, last: 'x' }));
  await res('нагорода без гаманця', false, setDoc(doc(db, 'public', T, 'claims', 'les:' + monday), { n: 10, created: serverTimestamp() }));
  await res('нагорода, а в гаманці більше', false, (() => { const b = writeBatch(db);
    b.set(doc(db, 'public', T, 'claims', 'les:' + monday), { n: 10, created: serverTimestamp() });
    b.set(doc(db, 'public', T, 'wallet', 'me'), { ...wallet, earned: wallet.earned + 999, last: 'les:' + monday }); return b.commit(); })());

  const bal = () => wallet.earned + 50 - wallet.spent; // xpc = 50
  console.log(`Покупки (баланс ${bal()}):`);
  const buy = (item, price, w = wallet) => setDoc(doc(db, 'public', T, 'wallet', 'me'), { earned: w.earned, spent: w.spent + price, bought: [...w.bought, item], last: item });
  await res('олівець за 30', true, buy('pencil', 30)); wallet = { ...wallet, spent: 30, bought: ['pencil'], last: 'pencil' };
  await res('олівець ще раз', false, buy('pencil', 30));
  const hint = (L, price, w = wallet, d = today) => { const b = writeBatch(db), id = d + '-' + L;
    b.set(doc(db, 'public', T, 'hints', id), { created: serverTimestamp() });
    b.set(doc(db, 'public', T, 'wallet', 'me'), { earned: w.earned, spent: w.spent + price, bought: w.bought, last: 'h:' + id }); return b.commit(); };
  await res('підказка 1 за 1 монету', true, hint(1, 1)); wallet = { ...wallet, spent: wallet.spent + 1, last: 'h:' + today + '-1' };
  await res('підказка 1 вдруге', false, hint(1, 1));
  await res('підказка 3 безкоштовно', false, hint(3, 0));
  await res('підказка 2 за 2 монети', true, hint(2, 2)); wallet = { ...wallet, spent: wallet.spent + 2, last: 'h:' + today + '-2' };
  await res('підказка за стару дату', false, hint(3, 4, wallet, old));
  await res('підказка без гаманця', false, setDoc(doc(db, 'public', T, 'hints', today + '-3'), { created: serverTimestamp() }));
  const draft = (id, v) => setDoc(doc(db, 'public', T, 'drafts', id), { text: 'чернетка', link: '', updated: serverTimestamp(), ...v });
  await res('чернетка ДЗ', true, draft(today));
  await res('чернетка із зайвим полем', false, draft(today, { x: 1 }));
  await res('чернетка 20001 символ', false, draft(today, { text: 'а'.repeat(20001) }));
  await res('видалити чернетку', true, deleteDoc(doc(db, 'public', T, 'drafts', today)));
  await res('ракета за 150 (не вистачає)', false, buy('rocket', 150));
  await res('ракета за 0', false, buy('rocket', 0));
  await res('товар без списання', false, setDoc(doc(db, 'public', T, 'wallet', 'me'), { ...wallet, bought: [...wallet.bought, 'gold'], last: 'gold' }));
  await res('неіснуючий товар', false, buy('tank', 1));
  await res('паличка за 100 (баланс ' + bal() + ')', bal() >= 100, buy('wand', 100));
  await res('зменшити spent', false, setDoc(doc(db, 'public', T, 'wallet', 'me'), { ...wallet, spent: 0, last: 'pencil' }));

  console.log('Сезон (sp = 100, тобто 6 щаблів):');
  await good('щабель 1 +10', `bp:${ssKey}-01`, 10);
  await res('щабель 1 вдруге', false, claim(T, `bp:${ssKey}-01`, 10));
  await good('щабель 2 (картка, 0 монет)', `bp:${ssKey}-02`, 0);
  await res('щабель 3 з n=50', false, claim(T, `bp:${ssKey}-03`, 50));
  await res('щабель 4 з монетами', false, claim(T, `bp:${ssKey}-04`, 10));
  await res('щабель 7 (треба 105 очок)', false, claim(T, `bp:${ssKey}-07`, 10));
  await res('минулий сезон', false, claim(T, 'bp:2025-02-01', 10));
  await res('непарний місяць', false, claim(T, 'bp:2026-11-01', 10));

  console.log(`Меблі (баланс ${bal()}):`);
  await res('лампочка за 10', true, buy('h-bulb', 10)); wallet = { ...wallet, spent: wallet.spent + 10, bought: [...wallet.bought, 'h-bulb'], last: 'h-bulb' };
  await res('диван за 1', false, buy('h-sofa', 1));
  await res('дім і улюбленець у shop/me', true, setDoc(doc(db, 'public', T, 'shop', 'me'), { cursor: '', pins: [], home: [], pet: { k: 'cat', n: 'Мурка', p: 3 }, room: { f1: 'h-bulb', wall: 'h-wstar' } }));
  await res('улюбленець не мапа', false, setDoc(doc(db, 'public', T, 'shop', 'me'), { pet: 'cat' }));

  console.log('Обмін картками:');
  await res('пропозиція', true, setDoc(doc(db, 'trades', 'tr1'), { a: 'abc1234', b: 'xyz7890', give: 'c3', want: 'e1', created: serverTimestamp() }));
  await res('пропозиція собі', false, setDoc(doc(db, 'trades', 'tr2'), { a: 'abc1234', b: 'abc1234', give: 'c3', want: 'e1', created: serverTimestamp() }));
  await res('пропозиція з готовим st', false, setDoc(doc(db, 'trades', 'tr3'), { a: 'abc1234', b: 'xyz7890', give: 'c3', want: 'e1', st: 'ok', created: serverTimestamp() }));
  await res('учень сам «проводить» обмін', false, setDoc(doc(db, 'trades', 'tr1'), { a: 'abc1234', b: 'xyz7890', give: 'c3', want: 'e1', created: serverTimestamp(), st: 'ok' }));
  await res('«я згоден» у своїй гілці', true, setDoc(doc(db, 'public', T, 'trade', 'tr1'), { ok: true, created: serverTimestamp() }));
  await res('«я згоден» з зайвим полем', false, setDoc(doc(db, 'public', T, 'trade', 'tr9'), { ok: true, cx: { e1: 5 }, created: serverTimestamp() }));
  await res('учень видаляє чужу пропозицію', false, deleteDoc(doc(db, 'trades', 'tr1')));

  console.log('Подарунки:');
  const gift = id => setDoc(doc(db, 'public', T, 'gifts', id), { prize: 4, created: serverTimestamp() });
  await res('подарунок Санти', true, gift('santa-2026'));
  await res('подарунок Санти вдруге', false, gift('santa-2026'));
  await res('подарунок Миколая', true, gift('nik-2026'));
  await res('чужий тип подарунка', false, gift('video-2026'));
  console.log('Мої роботи:');
  await res('учень додає роботу', true, setDoc(doc(db, 'public', T, 'photos', 'w1'), { caption: 'Гра', created: serverTimestamp() }));
  await res('учень видаляє свою роботу', true, deleteDoc(doc(db, 'public', T, 'photos', 'w1')));
  await res('видалення за неіснуючим кодом', false, deleteDoc(doc(db, 'public', 'nope', 'photos', 'w1')));
  console.log('Спільнота:');
  await res('робота для заявки', true, setDoc(doc(db, 'public', T, 'photos', 'w7'), { caption: 'Гра', created: serverTimestamp() }));
  await res('заявка на проєкт', true, setDoc(doc(db, 'public', T, 'pjsub', 'w7'), { title: 'Моя гра', cat: 'game', photo: 'w7', created: serverTimestamp() }));
  await res('заявка без роботи', false, setDoc(doc(db, 'public', T, 'pjsub', 'w8'), { title: 'Х', cat: 'game', photo: 'w8', created: serverTimestamp() }));
  await res('заявка з чужою категорією', false, setDoc(doc(db, 'public', T, 'pjsub', 'w7b'), { title: 'Х', cat: 'virus', photo: 'w7b', created: serverTimestamp() }));
  await res('учень сам публікує проєкт', false, setDoc(doc(db, 'projects', 'pr2'), { a: 'abc1234', title: 'Х' }));
  await res('лайк', true, setDoc(doc(db, 'projects', 'pr1', 'likes', 'bcd2345'), { created: serverTimestamp() }));
  await res('лайк вдруге', false, setDoc(doc(db, 'projects', 'pr1', 'likes', 'bcd2345'), { created: serverTimestamp() }));
  await res('лайк з поганим id', false, setDoc(doc(db, 'projects', 'pr1', 'likes', 'BAD!'), { created: serverTimestamp() }));
  await res('лайк неіснуючого проєкту', false, setDoc(doc(db, 'projects', 'nope', 'likes', 'bcd2345'), { created: serverTimestamp() }));
  await res('доказ лайка', true, setDoc(doc(db, 'public', T, 'pjlk', 'pr1'), { created: serverTimestamp() }));
  await res('учень видаляє чужий лайк', false, deleteDoc(doc(db, 'projects', 'pr1', 'likes', 'bcd2345')));
  await res('коментар', true, setDoc(doc(db, 'projects', 'pr1', 'comments', 'k1'), { r: 'bcd2345', t: 'Круто!', created: serverTimestamp() }));
  await res('коментар 301 символ', false, setDoc(doc(db, 'projects', 'pr1', 'comments', 'k2'), { r: 'bcd2345', t: 'а'.repeat(301), created: serverTimestamp() }));
  await res('онлайн', true, setDoc(doc(db, 'online', 'bcd2345'), { at: serverTimestamp() }));
  await res('онлайн із зайвим полем', false, setDoc(doc(db, 'online', 'bcd2345'), { at: serverTimestamp(), name: 'x' }));
  console.log('Лотерея, настрій, заморозка:');
  const mon = today.slice(0, 7), lot = (tok, id, prize) => setDoc(doc(db, 'public', tok, 'gifts', id), { prize, created: serverTimestamp() });
  await res('лотерея без серії 7', false, lot(T, 'lot-' + mon, 3));
  await res('лотерея за інший місяць', false, lot(T3, 'lot-2025-01', 3));
  await res('лотерея з серією 7', true, lot(T3, 'lot-' + mon, 3));
  await res('лотерея вдруге', false, lot(T3, 'lot-' + mon, 4));
  const w3 = { earned: 0, spent: 60, bought: ['frz1'] };
  await res('монети лотереї (приз 3)', true, claim(T3, 'lotc:' + mon, 100, w3));
  await res('картка лотереї, коли випали монети', false, claim(T3, 'lotl:' + mon, 0, { ...w3, earned: 100 }));
  await res('монети лотереї за інший місяць', false, claim(T, 'lotc:' + mon, 100));
  const mood = (m, d = today, extra = {}) => setDoc(doc(db, 'public', T, 'mood', 'me'), { m, d, created: serverTimestamp(), ...extra });
  await res('настрій сьогодні', true, mood(1));
  await res('зміна настрою', true, mood(0));
  await res('настрій 7 (немає такого)', false, mood(7));
  await res('настрій за стару дату', false, mood(1, old));
  await res('настрій із зайвим полем', false, mood(1, today, { x: 1 }));
  const frz = (tok, src, d = today) => setDoc(doc(db, 'public', tok, 'frz', src), { d, created: serverTimestamp() });
  await res('заморозка купленою frz1', true, frz(T3, 'frz1'));
  await res('frz1 вдруге', false, frz(T3, 'frz1', iso(new Date(Date.now() - 864e5))));
  await res('frz2 не куплена', false, frz(T3, 'frz2'));
  await res('заморозка з колеса (приз 11)', true, frz(T3, monday));
  await res('тиждень колеса з іншим призом', false, frz(T3, '2026-01-05'));
  await res('заморозка старого пропуску', false, frz(T, 'frz1', old));
  await res('персонаж з танцем і рамкою', true, setDoc(doc(db, 'public', T, 'avatar', 'me'), { kind: 'cat', color: '#3D5AFE', head: 'none', face: 'none', back: 'none', dance: 'spin', frame: 'fire' }));
  await res('персонаж з чужим полем', false, setDoc(doc(db, 'public', T, 'avatar', 'me'), { kind: 'cat', color: '#3D5AFE', head: 'none', face: 'none', back: 'none', hack: 1 }));
  console.log('Тестовий учень:');
  await res('бос для тестового', true, claim(T2, 'map:boss', 100, { earned: 0, spent: 0, bought: [] }));
  await res('ракета для тестового (xpc 100000)', true, setDoc(doc(db, 'public', T2, 'wallet', 'me'), { earned: 100, spent: 150, bought: ['rocket'], last: 'rocket' }));
  await res('заморозка серії за 60', true, setDoc(doc(db, 'public', T2, 'wallet', 'me'), { earned: 100, spent: 210, bought: ['rocket', 'frz1'], last: 'frz1' }));
  await res('заморозка дешевше (за 10)', false, setDoc(doc(db, 'public', T2, 'wallet', 'me'), { earned: 100, spent: 220, bought: ['rocket', 'frz1', 'frz2'], last: 'frz2' }));

  console.log('Нові тренажери:');
  await res('приз тренажера «bin»', true, setDoc(doc(db, 'public', T4, 'train', today + '-bin'), { xp: 7, score: 9, created: serverTimestamp() }));
  await res('приз за задачу з коду «code»', true, setDoc(doc(db, 'public', T4, 'train', today + '-code'), { xp: 10, score: 3, created: serverTimestamp() }));
  await res('великий піксель-арт (500 КБ) у apps/pix', true, setDoc(doc(db, 'public', T4, 'apps', 'pix'), { code: 'x'.repeat(500000), updated: serverTimestamp() }));
  await res('500 КБ коду в apps/py — заборонено', false, setDoc(doc(db, 'public', T4, 'apps', 'py'), { code: 'x'.repeat(500000), updated: serverTimestamp() }));
  await res('приз невідомого тренажера', false, setDoc(doc(db, 'public', T4, 'train', today + '-hack'), { xp: 7, score: 9, created: serverTimestamp() }));
  const claimK = (id, k) => { const b = writeBatch(db); b.set(doc(db, 'public', T4, 'claims', id), { n: 5, created: serverTimestamp(), k });
    b.set(doc(db, 'public', T4, 'wallet', 'me'), { earned: 5, spent: 0, bought: [], last: id }); return b.commit(); };
  await res('монети «тренажер дня» з k=mem (не проходив)', false, claimK('tr:' + today, 'mem'));
  await res('k у чужій нагороді', false, claimK('q:' + today, 'bin'));
  await res('монети «тренажер дня» лише за новим тренажером (k=bin)', true, claimK('tr:' + today, 'bin'));

  console.log('Читання:');
  await res('учень читає свій гаманець', true, getDoc(doc(db, 'public', T, 'wallet', 'me')));

  console.log(`\n${ok} пройдено, ${bad} провалено`);
  await env.cleanup();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
