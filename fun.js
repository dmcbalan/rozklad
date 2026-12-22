// 😄 Настрій дня · 🎟️ Місячна лотерея · 🧊 Заморозка серії · 🪜 Досягнення-сходинки (кабінет учня)
// Дані й константи (MOODS, LOT, FRZ_*) — в app.js; тут лише інтерфейс. app.js викликає fnRender / stepsHtml через typeof
const fnToday = () => tzParts(BASE_TZ, Date.now()).date;
const fnKid = () => me && me.aud !== 'adults';
let lotBusy = false;

function fnRender() {
  if (!me) return;
  moodRender(); lotRender(); frzRender();
}

// ---------- 😄 Настрій дня ----------
function moodRender() {
  const box = $('#moodBox');
  if (!box) return;
  const cur = meMood?.d === fnToday() ? meMood.m : -1;
  const html = `<span class="md-ic">${cur < 0 ? '💭' : MOODS[cur][0]}</span><div><b>${cur < 0 ? 'Як ти сьогодні?' : 'Твій настрій сьогодні'}</b>
    <div class="md-row">${MOODS.map(([e, n], i) => `<button type="button" class="md-b${i === cur ? ' on' : ''}" data-mood="${i}" title="${n}" aria-label="${n}" aria-pressed="${i === cur}">${e}</button>`).join('')}</div>
    <small>${cur < 0 ? 'Обери емоцію — викладач побачить її перед уроком' : `${MOODS[cur][1]} · викладач побачить це перед уроком`}</small></div>`;
  box.hidden = false;
  if (box._html !== html) box.innerHTML = box._html = html;
}

// ---------- 🎟️ Місячна лотерея: серія від 7 уроків → один квиток на місяць ----------
const lotId = () => 'lot-' + fnToday().slice(0, 7);
// монети й картка — окрема нагорода (kids.js kClaim), правила перевіряють приз у gifts/lot-…
const lotClaimId = (id, g) => { const p = g && LOT[g.prize]; return p?.coins ? 'lotc:' + id.slice(4) : p?.card ? 'lotl:' + id.slice(4) : ''; };
const lotNeedsClaim = (id, g) => { const c = lotClaimId(id, g); return !!c && typeof kShop === 'function' && !(c in kShop().claimed); };
function lotClaim() {
  const id = lotId(), g = meGifts[id], c = lotClaimId(id, g);
  if (c && lotNeedsClaim(id, g) && typeof kClaim === 'function') kClaim(c, LOT[g.prize].coins || 0);
}
function lotRender() {
  const box = $('#lotBox');
  if (!box) return;
  box.hidden = !fnKid();
  if (box.hidden) return;
  const id = lotId(), g = meGifts[id], st = me.streak || 0, pr = g && LOT[g.prize];
  let html;
  if (g) html = `<span class="lot-ic">🎟️</span><div><b>Лотерею цього місяця зіграно!</b><small>Твій приз: ${esc(pr?.t || '')}${pr?.item ? ' · вдягни у вкладці «Персонаж»' : pr?.card ? ' · дивись у «Колекційних картках»' : ''}. Новий квиток — наступного місяця за серію від 7 уроків</small>
      ${lotNeedsClaim(id, g) ? '<button type="button" class="btn sm" data-lotclaim>🎁 Забрати приз</button>' : ''}</div>`;
  else if (st >= 7) html = `<button type="button" class="lot-tk" data-lot aria-label="Відкрити лотерейний квиток"><span>🎟️</span></button><div><b>У тебе лотерейний квиток!</b><small>${st} ${plural(st, 'урок', 'уроки', 'уроків')} поспіль 🔥 Натисни на квиток: до 150 XP, монети, легендарна картка або набір для персонажа</small></div>`;
  else html = `<span class="lot-ic dim">🎟️</span><div><b>Місячна лотерея</b><small>7 уроків поспіль без пропусків — і отримаєш квиток. Призи: до 150 XP, 100 🪙, легендарна картка, набір «Комета» для персонажа</small>
      <span class="lot-bar" style="--p:${Math.min(100, st / 7 * 100).toFixed(0)}%"><i></i></span><small class="lot-n">🔥 ${st} з 7</small></div>`;
  if (box._html !== html) box.innerHTML = box._html = html;
  box.classList.toggle('ready', !g && st >= 7);
}
async function lotOpen(b) {
  const id = lotId();
  if (lotBusy || meGifts[id] || (me.streak || 0) < 7 || !token || !F) return;
  lotBusy = true; b.classList.add('open');
  let r = Math.random() * LOT.reduce((a, p) => a + p.w, 0);
  const i = LOT.findIndex(p => (r -= p.w) < 0);
  // shortcut: приз обирається в браузері учня (правила дозволяють одне відкриття на місяць) — як колесо й подарунок Санти
  try { await F.setDoc(F.doc(db, 'public', token, 'gifts', id), { prize: i, created: F.serverTimestamp() }); }
  catch (err) { lotBusy = false; b.classList.remove('open'); return toast('Не вдалося відкрити: ' + err.message); }
  meGifts = { ...meGifts, [id]: { prize: i } };
  setTimeout(() => { lotBusy = false; burst($('#lotBox'), ['🎟️', '⭐', '🪙', '🎉']); toast(`🎟️ Твій приз: ${LOT[i].t}`); lotClaim(); render(); }, 900);
}

// ---------- 🧊 Заморозка серії: поважний пропуск не обнуляє серію ----------
// джерела: тиждень колеса з призом «Заморозка» і куплені frz1–3; кожне використовується один раз (документ frz/{джерело})
function frzAvail() {
  const src = [...Object.entries(meSpins).filter(([, x]) => PRIZES[x.prize]?.frz).map(([w]) => w),
    ...(typeof kShop === 'function' ? kShop().bought : []).filter(x => FRZ_SHOP.includes(x))];
  return src.filter(s => !meFrz[s]);
}
// пропуски за останні 2 тижні, що обнулили серію й ще не заморожені
function frzMissed() {
  const from = addDays(fnToday(), -14), done = new Set(Object.values(meFrz).map(x => x.d));
  return (me.history || []).filter(x => x.status === 'absent' && x.date >= from && x.date <= fnToday() && !done.has(x.date)).map(x => x.date);
}
function frzRender() {
  const box = $('#frzBox');
  if (!box) return;
  const av = frzAvail(), miss = frzMissed()[0], canBuy = fnKid() && typeof kBuy === 'function' && typeof kShop === 'function',
    left = canBuy ? FRZ_SHOP.filter(x => !kShop().bought.includes(x)) : [];
  const saved = Object.values(meFrz).filter(x => x.d >= addDays(fnToday(), -14)).map(x => x.d).sort();
  box.hidden = !(av.length || miss || saved.length || left.length);
  if (box.hidden) return;
  const html = `<span class="frz-ic">🧊</span><div><b>Заморозка серії${av.length ? ` · у тебе ${av.length}` : ''}</b>
    <small>${miss ? `Пропуск ${longDate(miss)} обнулив серію. ${av.length ? 'Якщо причина поважна — заморозь його, і серія повернеться.' : 'Купи заморозку, щоб врятувати серію.'}` : 'Пропустив урок з поважної причини? Заморозка збереже серію 🔥'}</small>
    ${saved.length ? `<small class="frz-ok">✅ Врятовано: ${saved.map(longDate).join(', ')}. Серія оновиться, щойно викладач відкриє журнал</small>` : ''}
    <span class="frz-act">${miss && av.length ? `<button type="button" class="btn sm" data-frzuse="${miss}">🧊 Врятувати серію</button>` : ''}
    ${left.length ? `<button type="button" class="btn sm ghost" data-frzbuy="${left[0]}">Купити за ${FRZ_PRICE} 🪙</button>` : ''}</span></div>`;
  if (box._html !== html) box.innerHTML = box._html = html;
}
function frzUse(d) {
  const s = frzAvail()[0];
  if (!s || !token || !F || !confirm(`Використати заморозку, щоб пропуск ${longDate(d)} не обнулив серію?`)) return;
  F.setDoc(F.doc(db, 'public', token, 'frz', s), { d, created: F.serverTimestamp() })
    .then(() => { meFrz = { ...meFrz, [s]: { d } }; toast('🧊 Серію врятовано!'); render(); })
    .catch(e => toast('Не вдалося використати заморозку: ' + e.message));
}

// ---------- 🪜 Досягнення-сходинки: за кодом у «Додатках», «Зошиті» й ДЗ ----------
const STEPS = [
  ['loop', '🔁', 'Перший цикл', 'Напиши цикл for або while', /\b(for|while)\b|\brepeat\b|forever/i],
  ['fn', '🧩', 'Перша функція', 'Створи свою функцію: def або function', /\bdef\s+\w+\s*\(|\bfunction\b|\bfunc\s+\w+|=&gt;|=>/],
  ['game', '🎮', 'Перша гра', 'Зроби гру: pygame, керування клавішами або проєкт «Гра» в Спільноті', /pygame|\bonkey(press)?\b|requestAnimationFrame|['"]keydown['"]|UserInputService/i],
];
function stepsDone() {
  const code = JSON.stringify([Object.entries(meApps || {}).filter(([id]) => id !== 'pix' && id !== 'pal').map(([, x]) => x.code), meNotebook || {}, meSubs || {}]);
  const myGame = typeof pjAll !== 'undefined' && token && Object.values(pjAll).some(p => p.a === refCode(token) && p.cat === 'game');
  return STEPS.map(([id, , , , rx]) => rx.test(code) || (id === 'game' && myGame));
}
console.assert(STEPS[0][4].test('for i in range(3):') && STEPS[1][4].test('def hi():') && !STEPS[1][4].test('define') && STEPS[2][4].test('import pygame'), 'STEPS');
function stepsHtml() {
  const d = stepsDone(), n = d.filter(Boolean).length;
  return `<p class="label lbl-gap">🪜 Сходинки програміста · ${n} з ${STEPS.length}</p>
    <ol class="stp">${STEPS.map(([id, e, t, how], i) => `<li class="${d[i] ? 'on' : ''}"><i>${d[i] ? e : '🔒'}</i><b>${t}</b><small>${d[i] ? '✓ досягнуто' : how}</small></li>`).join('')}</ol>`;
}

document.addEventListener('click', e => {
  const t = e.target;
  const md = t.closest('[data-mood]');
  if (md && token && F) {
    const m = +md.dataset.mood, d = fnToday();
    meMood = { m, d }; render();
    return F.setDoc(F.doc(db, 'public', token, 'mood', 'me'), { m, d, created: F.serverTimestamp() }).catch(() => toast('Настрій поки не збережено. Спробуй ще раз'));
  }
  const lt = t.closest('[data-lot]');
  if (lt) return lotOpen(lt);
  if (t.closest('[data-lotclaim]')) return lotClaim();
  const fu = t.closest('[data-frzuse]');
  if (fu) return frzUse(fu.dataset.frzuse);
  const fb = t.closest('[data-frzbuy]');
  if (fb && typeof kBuy === 'function') kBuy(fb.dataset.frzbuy, FRZ_PRICE, 'заморозку серії 🧊', () => render());
});
