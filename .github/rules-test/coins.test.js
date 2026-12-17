// Перевірка правил гаманця Balan Coins в емуляторі Firestore
const fs = require('fs');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, setDoc, writeBatch, serverTimestamp, getDoc } = require('firebase/firestore');

const RULES = require('path').join(__dirname, '../../firestore.rules');
const T = 'tok123', T2 = 'tokTest';
const iso = d => d.toISOString().slice(0, 10);
const today = iso(new Date()), old = '2026-01-05';
const monday = (() => { const d = new Date(); const k = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - k); return iso(d); })();

(async () => {
  const env = await initializeTestEnvironment({ projectId: 'demo-coins', firestore: { rules: fs.readFileSync(RULES, 'utf8'), host: '127.0.0.1', port: 8085 } });
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'public', T), { name: 'Аня', present: 13, xpc: 50 });
    await setDoc(doc(db, 'public', T, 'eggs', today), { created: new Date() });
    await setDoc(doc(db, 'public', T, 'train', today + '-typ'), { xp: 5, score: 1, created: new Date() });
    await setDoc(doc(db, 'public', T2), { name: 'Тест', present: 0, xpc: 100000, test: true });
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
  await res('ракета за 150 (не вистачає)', false, buy('rocket', 150));
  await res('ракета за 0', false, buy('rocket', 0));
  await res('товар без списання', false, setDoc(doc(db, 'public', T, 'wallet', 'me'), { ...wallet, bought: [...wallet.bought, 'gold'], last: 'gold' }));
  await res('неіснуючий товар', false, buy('tank', 1));
  await res('паличка за 100 (баланс ' + bal() + ')', bal() >= 100, buy('wand', 100));
  await res('зменшити spent', false, setDoc(doc(db, 'public', T, 'wallet', 'me'), { ...wallet, spent: 0, last: 'pencil' }));

  console.log('Тестовий учень:');
  await res('бос для тестового', true, claim(T2, 'map:boss', 100, { earned: 0, spent: 0, bought: [] }));
  await res('ракета для тестового (xpc 100000)', true, setDoc(doc(db, 'public', T2, 'wallet', 'me'), { earned: 100, spent: 150, bought: ['rocket'], last: 'rocket' }));

  console.log('Читання:');
  await res('учень читає свій гаманець', true, getDoc(doc(db, 'public', T, 'wallet', 'me')));

  console.log(`\n${ok} пройдено, ${bad} провалено`);
  await env.cleanup();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
