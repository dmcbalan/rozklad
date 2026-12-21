// 🌍 Спільнота: проєкти учнів (після перевірки викладача), лайки (+5 XP автору), коментарі, стрічка активності, «хто онлайн».
// Модель довіри як в обміні карток: учень пише лайк/коментар у спільне місце + «доказ» у свій public/{token};
// викладач рахує XP лише за підтверджені лайки й прибирає підробки. Секретний токен ніде не публікується — лише refCode.
const PJ_XP = 5, PJ_ON_MS = 3 * 60e3;
const PJ_CAT = [['game', '🎮', 'Ігри'], ['3d', '🧊', '3D-моделі'], ['pixel', '👾', 'Піксель-арт'], ['site', '🌐', 'Сайти'], ['other', '✨', 'Інше']];
let pjAll = {}, pjLikes = {}, pjComs = {}, pjOnline = {}, pjMine = {}, pjImg = {};
let tPjSub = {}, tPjLk = {}, tPjCp = {}; const pjFresh = {};
const pjSt = { view: 'proj', cat: 'all', q: '', open: '' };
const pjRef = () => token ? refCode(token) : '';
const pjCat = k => PJ_CAT.find(c => c[0] === k) || PJ_CAT[4];
const pjWho = r => board?.list?.find(x => x.id === r);
const pjName = (r, fb) => pjWho(r)?.n || fb || 'Учень';
const pjAgo = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60e3)); return m < 1 ? 'щойно' : m < 60 ? `${m} хв тому` : m < 1440 ? `${Math.round(m / 60)} год тому` : `${Math.round(m / 1440)} дн тому`; };
console.assert(pjAgo(Date.now()) === 'щойно' && pjAgo(Date.now() - 5 * 60e3) === '5 хв тому' && pjAgo(Date.now() - 3 * 864e5) === '3 дн тому', 'pjAgo');
const pjAv = (r, px = 32) => { const w = pjWho(r); return `<span class="pj-av" style="--s:${px}px">${w?.av ? avatarSvg({ ...AV_DEFAULT, ...w.av }, w.lvl || 1, px) : `<b>${esc((w?.n || '?')[0])}</b>`}</span>`; };
const pjLikesOf = id => Object.values(pjLikes).filter(l => l.p === id);
const pjComsOf = id => Object.values(pjComs).filter(c => c.p === id).sort((a, b) => a.t - b.t);
const pjList = () => Object.values(pjAll).sort((a, b) => b.t - a.t);
const pjOnlineRefs = () => Object.entries(pjOnline).filter(([r, t]) => Date.now() - t < PJ_ON_MS && pjWho(r)).map(([r]) => r);

// ---------- підписки ----------
// shortcut: при помилці підписки (правила ще не розгорнуті, немає мережі) вважаємо дані «відомими», щоб не зупинити синхронізацію кабінетів;
// XP за лайки тоді тимчасово рахується як 0 — до перезапуску кабінету викладача
const pjSnap = (q, key, set) => F.onSnapshot(q, s => { set(s); pjFresh[key] = pjFresh[key] || !s.metadata.fromCache; render(); }, () => { pjFresh[key] = true; render(); });
function pjCommon() {
  pjSnap(F.collection(db, 'projects'), 'p', s => { pjAll = {}; s.forEach(d => { const x = d.data({ serverTimestamps: 'estimate' }); pjAll[d.id] = { ...x, id: d.id, t: ms(x.created) }; }); });
  pjSnap(F.collectionGroup(db, 'likes'), 'l', s => { pjLikes = {}; s.forEach(d => { const p = d.ref.parent.parent.id; pjLikes[p + '/' + d.id] = { p, r: d.id, t: ms(d.data({ serverTimestamps: 'estimate' }).created) }; }); });
  pjSnap(F.collectionGroup(db, 'comments'), 'c', s => { pjComs = {}; s.forEach(d => { const x = d.data({ serverTimestamps: 'estimate' }); pjComs[d.id] = { id: d.id, p: d.ref.parent.parent.id, r: x.r, txt: x.t, t: ms(x.created) }; }); });
  pjSnap(F.collection(db, 'online'), 'o', s => { pjOnline = {}; s.forEach(d => pjOnline[d.id] = ms(d.data({ serverTimestamps: 'estimate' }).at)); });
}
function pjSub() { // учень
  if (!token || !F) return;
  pjCommon();
  pjSnap(F.collection(db, 'public', token, 'pjsub'), 'm', s => { pjMine = {}; s.forEach(d => pjMine[d.id] = { ...d.data({ serverTimestamps: 'estimate' }), id: d.id }); });
  // «я онлайн» у спільноті — лише refCode, без токена
  const beat = () => document.visibilityState === 'visible' && me && F.setDoc(F.doc(db, 'online', pjRef()), { at: F.serverTimestamp() }).catch(() => {});
  setInterval(beat, 60e3); document.addEventListener('visibilitychange', beat); setTimeout(beat, 1500);
}
function pjSubT() { // викладач
  pjCommon();
  const grp = (name, key, set) => pjSnap(F.collectionGroup(db, name), key, s => { const m = {}; s.forEach(d => m[d.id + '@' + d.ref.parent.parent.id] = { ...d.data({ serverTimestamps: 'estimate' }), id: d.id, token: d.ref.parent.parent.id }); set(m); });
  grp('pjsub', 's', m => tPjSub = m); grp('pjlk', 'k', m => tPjLk = m); grp('pjcp', 'q', m => tPjCp = m);
}
// усе потрібне для підрахунку XP прийшло з сервера (не з кешу) — інакше syncPublic чекає, щоб не занизити XP
const pjReady = () => !!(pjFresh.p && pjFresh.l && pjFresh.k);

// ---------- XP за лайки (лише викладач) ----------
function pjTokOfRef() { const m = {}; for (const st of Object.values(students)) if (st.token) m[refCode(st.token)] = st.token; return m; }
const pjOkLike = (l, tor) => tor[l.r] && (l.p + '@' + tor[l.r]) in tPjLk;
function pjLikeN(tok) {
  if (!tok) return 0;
  const ref = refCode(tok), tor = pjTokOfRef();
  return Object.values(pjLikes).filter(l => pjAll[l.p]?.a === ref && l.r !== ref && pjOkLike(l, tor)).length;
}
// підробки (лайк/коментар без доказу від власника refCode) — прибираємо, коли дані свіжі й минуло 5 хв
function pjSettle() {
  if (!isTeacher || !pjReady() || !pjFresh.c || !pjFresh.q) return;
  const tor = pjTokOfRef(), old = t => t && Date.now() - t > 5 * 60e3;
  for (const l of Object.values(pjLikes)) if (old(l.t) && !pjOkLike(l, tor) && !pjSettle.done.has('l' + l.p + l.r)) { pjSettle.done.add('l' + l.p + l.r); run(F.deleteDoc(F.doc(db, 'projects', l.p, 'likes', l.r))); }
  for (const c of Object.values(pjComs)) if (old(c.t) && !(tor[c.r] && (c.id + '@' + tor[c.r]) in tPjCp) && !pjSettle.done.has('c' + c.id)) { pjSettle.done.add('c' + c.id); run(F.deleteDoc(F.doc(db, 'projects', c.p, 'comments', c.id))); }
}
pjSettle.done = new Set();

// ---------- сповіщення в дзвіночку ----------
function pjFeed() {
  const out = [];
  if (isTeacher) {
    for (const x of Object.values(tPjSub)) if (!x.st) out.push({ id: 'pj' + x.id, t: ms(x.created), icon: '🚀', text: `${nameByToken(x.token)} надіслав(ла) проєкт «${x.title}» на перевірку`, go: 'tab:projects' });
  } else if (me && token) {
    const r = pjRef(), mine = new Set(pjList().filter(p => p.a === r).map(p => p.id));
    for (const l of Object.values(pjLikes)) if (mine.has(l.p) && l.r !== r && pjWho(l.r)) out.push({ id: 'pl' + l.p + l.r, t: l.t, icon: '❤️', text: `${pjName(l.r)} вподобав(ла) твій проєкт «${pjAll[l.p].title}» · +${PJ_XP} XP`, go: 'me-comm' });
    for (const c of Object.values(pjComs)) if (mine.has(c.p) && c.r !== r) out.push({ id: 'pc' + c.id, t: c.t, icon: '💬', text: `${pjName(c.r)} про «${pjAll[c.p].title}»: ${c.txt}`, go: 'me-comm' });
  }
  return out;
}

// ---------- учень: сторінка «Спільнота» ----------
function pjCard(p, big) {
  const lk = pjLikesOf(p.id), cm = pjComsOf(p.id).length, c = pjCat(p.cat), liked = lk.some(l => l.r === pjRef()), own = p.a === pjRef();
  return `<article class="pj-card${big ? ' pj-top' : ''}"><button type="button" class="pj-th" data-pjopen="${p.id}" aria-label="Відкрити «${esc(p.title)}»"><img src="${p.th}" alt="" loading="lazy">
      ${big ? '<i class="pj-hot">🔥 Популярне</i>' : ''}<i class="pj-cat">${c[1]} ${c[2]}</i></button>
    <div class="pj-meta">${pjAv(p.a, 30)}<div><b>${esc(pjName(p.a, p.n))}</b><small>${pjAgo(p.t)}</small></div></div>
    <h4>${esc(p.title)}</h4>
    <div class="pj-acts"><button type="button" class="pj-like${liked ? ' on' : ''}" data-pjlike="${p.id}"${own ? ' disabled title="Це твій проєкт"' : ''} aria-label="Вподобати">${liked ? '❤️' : '🤍'} ${lk.length}</button>
      <button type="button" class="pj-cm" data-pjopen="${p.id}" aria-label="Коментарі">💬 ${cm}</button><span class="pj-xp">+${lk.length * PJ_XP} XP</span></div></article>`;
}
function pjFeedHtml() {
  const ev = [...pjList().map(p => ({ t: p.t, r: p.a, n: p.n, txt: 'опублікував(ла) проєкт', p })),
    ...Object.values(pjLikes).filter(l => pjAll[l.p] && pjWho(l.r)).map(l => ({ t: l.t, r: l.r, txt: 'вподобав(ла) проєкт', p: pjAll[l.p], ic: '❤️' })),
    ...Object.values(pjComs).filter(c => pjAll[c.p]).map(c => ({ t: c.t, r: c.r, txt: 'прокоментував(ла)', p: pjAll[c.p], q: c.txt, ic: '💬' }))].sort((a, b) => b.t - a.t).slice(0, 40);
  if (!ev.length) return '<p class="pj-empty">Поки тихо. Покажи свій проєкт першим — і стрічка оживе 🚀</p>';
  return `<ol class="pj-feed">${ev.map(e => `<li>${pjAv(e.r, 40)}<div><p><b>${esc(pjName(e.r, e.n))}</b> ${e.txt} <button type="button" class="link" data-pjopen="${e.p.id}">«${esc(e.p.title)}»</button></p>
      ${e.q ? `<q>${esc(e.q)}</q>` : ''}<small>${e.ic || pjCat(e.p.cat)[1]} ${pjAgo(e.t)}</small></div><button type="button" class="pj-fth" data-pjopen="${e.p.id}" aria-label="Відкрити"><img src="${e.p.th}" alt="" loading="lazy"></button></li>`).join('')}</ol>`;
}
function pjSide() {
  const on = pjOnlineRefs(), top = pjList().map(p => [p, pjLikesOf(p.id).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const mine = Object.values(pjMine).sort((a, b) => ms(b.created) - ms(a.created)), myLikes = pjList().filter(p => p.a === pjRef()).reduce((a, p) => a + pjLikesOf(p.id).filter(l => l.r !== pjRef()).length, 0);
  const st = x => x.st === 'ok' ? '<i class="ok">✅ Опубліковано</i>' : x.st === 'no' ? `<i class="no">❌ Не пройшов${x.why ? `: ${esc(x.why)}` : ''}</i>` : x.st === 'del' ? '<i class="no">🗑 Прибрано викладачем</i>' : '<i class="wait">⏳ На перевірці</i>';
  return `<aside class="pj-side">
    <section class="pj-box pj-on"><h4><i class="pj-dot"></i>Онлайн зараз <span>${on.length}</span></h4>
      ${on.length ? `<div class="pj-ons">${on.slice(0, 10).map(r => `<span title="${esc(pjName(r))}">${pjAv(r, 40)}<small>${esc(pjName(r))}</small></span>`).join('')}${on.length > 10 ? `<b>+${on.length - 10}</b>` : ''}</div>` : '<p class="muted small">Зараз нікого. Заходь пізніше 👀</p>'}</section>
    ${top.length ? `<section class="pj-box"><h4>🏆 Топ за лайками</h4><ol class="pj-topl">${top.map(([p, n], i) => `<li><b>${i + 1}</b><button type="button" class="pj-fth" data-pjopen="${p.id}"><img src="${p.th}" alt=""></button><div><span>${esc(p.title)}</span><small>${esc(pjName(p.a, p.n))}</small></div><em>❤️ ${n}</em></li>`).join('')}</ol></section>` : ''}
    <section class="pj-box pj-you"><h4>⭐ Твої можливості</h4><p><b>Лайк = +${PJ_XP} XP</b> автору проєкту. Підтримуй інших — їм приємно!</p>
      ${myLikes ? `<p class="pj-earn">Твої проєкти зібрали <b>❤️ ${myLikes}</b> — це <b>+${myLikes * PJ_XP} XP</b></p>` : ''}</section>
    ${mine.length ? `<section class="pj-box"><h4>🚀 Мої заявки</h4><ul class="pj-mine">${mine.map(x => `<li><div><b>${esc(x.title)}</b>${st(x)}</div>${x.st === 'ok' ? '' : `<button type="button" class="x" data-pjwd="${x.id}" aria-label="Прибрати заявку">✕</button>`}</li>`).join('')}</ul></section>` : ''}
  </aside>`;
}
function pjHtml() {
  const q = pjSt.q.trim().toLowerCase(), list = pjList().filter(p => (pjSt.cat === 'all' || p.cat === pjSt.cat) && (!q || p.title.toLowerCase().includes(q) || pjName(p.a, p.n).toLowerCase().includes(q)));
  const week = list.map(p => [p, pjLikesOf(p.id).filter(l => Date.now() - l.t < 7 * 864e5).length]).sort((a, b) => b[1] - a[1])[0];
  const topId = week && week[1] > 0 && list.length > 2 ? week[0].id : '';
  const cards = [...(topId ? [pjAll[topId]] : []), ...list.filter(p => p.id !== topId)].map(p => pjCard(p, p.id === topId)).join('');
  return `<div class="pj"><header class="pj-hero"><div><h3>🌍 Спільнота Balan Study</h3><p>Дивись проєкти інших, лайкай і надихайся. Кожен лайк твоєму проєкту — <b>+${PJ_XP} XP</b>!</p></div>
      <button type="button" class="pj-up" data-pjnew>🚀 Показати свій проєкт</button></header>
    <div class="pj-sw" role="tablist">${[['proj', '🖼️ Проєкти'], ['feed', '⚡ Стрічка активності']].map(([k, t]) => `<button type="button" role="tab" aria-selected="${pjSt.view === k}" class="${pjSt.view === k ? 'on' : ''}" data-pjview="${k}">${t}</button>`).join('')}</div>
    <div class="pj-grid"><div class="pj-main">${pjSt.view === 'feed' ? pjFeedHtml() : `
      <div class="pj-fl"><div class="pj-chips">${[['all', '', 'Усі'], ...PJ_CAT].map(([k, e, t]) => `<button type="button" class="${pjSt.cat === k ? 'on' : ''}" data-pjcat="${k}">${e} ${t}</button>`).join('')}</div>
        <input type="search" class="pj-q" placeholder="🔍 Пошук проєктів…" value="${esc(pjSt.q)}" data-pjq aria-label="Пошук проєктів"></div>
      ${cards ? `<div class="pj-cards">${cards}</div>` : `<p class="pj-empty">${pjList().length ? 'Нічого не знайдено 🤷' : 'Тут ще порожньо. Стань першим, хто покаже свій проєкт! 🚀'}</p>`}`}</div>${pjSide()}</div></div>`;
}
function pjRender() {
  const t = $('#tab-me-comm'), b = $('#meComm');
  if (t && b && !t.hidden && me) { const h = pjHtml(); if (b._html !== h) { const q = document.activeElement?.matches?.('[data-pjq]'), pos = q && document.activeElement.selectionStart;
    b.innerHTML = b._html = h; if (q) { const i = b.querySelector('[data-pjq]'); i.focus(); i.setSelectionRange(pos, pos); } } }
  const d = pjDlg(); if (d.open && pjSt.open) pjDlgFill();
  const tb = $('#tProjects'); if (tb && isTeacher && !$('#tab-projects')?.hidden) { const h = pjTeacherHtml(); if (tb._html !== h) tb.innerHTML = tb._html = h; }
  const c = $('#projCount'); if (c && isTeacher) { const n = Object.values(tPjSub).filter(x => !x.st).length; c.hidden = !n; c.textContent = n; }
}

// ---------- діалог проєкту / подачі ----------
function pjDlg() {
  let d = $('#pjDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'pjDlg'; d.className = 'pj-dlg'; document.body.append(d); d.addEventListener('click', pjClick); d.addEventListener('close', () => { pjSt.open = ''; }); }
  return d;
}
function pjDlgFill() {
  const p = pjAll[pjSt.open], d = pjDlg();
  if (!p) { d.close(); return; }
  if (!pjImg[p.id]) { pjImg[p.id] = 'loading'; F.getDoc(F.doc(db, 'projData', p.id)).then(x => { const s = x.data()?.image; pjImg[p.id] = typeof s === 'string' && s.startsWith('data:image/') ? s : 'none'; render(); }).catch(() => { pjImg[p.id] = 'none'; }); }
  const src = pjImg[p.id]?.startsWith('data:') ? pjImg[p.id] : p.th, lk = pjLikesOf(p.id), liked = lk.some(l => l.r === pjRef()), own = p.a === pjRef(), c = pjCat(p.cat);
  const h = `<form method="dialog" class="pj-d"><header><div>${pjAv(p.a, 44)}<div><h3>${esc(p.title)}</h3><small>${esc(pjName(p.a, p.n))} · ${pjAgo(p.t)} · ${c[1]} ${c[2]}</small></div></div><button class="x" value="close" aria-label="Закрити">✕</button></header>
    <img class="pj-big" src="${src}" alt="${esc(p.title)}">
    <div class="pj-acts">${me ? `<button type="button" class="pj-like${liked ? ' on' : ''}" data-pjlike="${p.id}"${own ? ' disabled' : ''}>${liked ? '❤️ Тобі подобається' : '🤍 Вподобати'} · ${lk.length}</button>` : `<span class="pj-like">❤️ ${lk.length}</span>`}<span class="pj-xp">автор отримав +${lk.length * PJ_XP} XP</span></div>
    ${lk.length ? `<p class="pj-who">❤️ ${lk.filter(l => pjWho(l.r)).slice(0, 12).map(l => esc(pjName(l.r))).join(', ')}${lk.length > 12 ? ` і ще ${lk.length - 12}` : ''}</p>` : ''}
    <section class="pj-coms"><h4>💬 Коментарі · ${pjComsOf(p.id).length}</h4>
      <ul>${pjComsOf(p.id).map(x => `<li>${pjAv(x.r, 30)}<div><b>${esc(pjName(x.r))}</b> <small>${pjAgo(x.t)}</small><p>${esc(x.txt)}</p></div>${isTeacher ? `<button type="button" class="x" data-pjdelc="${p.id}/${x.id}" aria-label="Видалити коментар">✕</button>` : ''}</li>`).join('') || '<li class="muted small">Ще немає коментарів. Напиши перший!</li>'}</ul>
      ${me ? `<div class="pj-say"><textarea data-pjtext maxlength="300" rows="2" placeholder="Напиши щось добре про цей проєкт…"></textarea><button type="button" class="btn" data-pjsend="${p.id}">Надіслати</button></div>` : ''}</section></form>`;
  if (d._html === h) return;
  const ta = d.querySelector('[data-pjtext]'), val = ta?.value || '', foc = document.activeElement === ta;
  d.innerHTML = d._html = h;
  const na = d.querySelector('[data-pjtext]'); if (na) { na.value = val; if (foc) na.focus(); }
}
function pjOpen(id) { pjSt.open = id; const d = pjDlg(); d._html = ''; pjDlgFill(); if (!d.open) d.showModal(); }
function pjNew() {
  const used = new Set(Object.keys(pjMine)), works = Object.entries(mePhotos).filter(([id]) => !used.has(id)).sort((a, b) => ms(b[1].created) - ms(a[1].created));
  works.forEach(([id]) => loadImg(token, id));
  const d = pjDlg(); pjSt.open = ''; d._html = '';
  d.innerHTML = `<form class="pj-d pj-new" data-pjform><header><div><h3>🚀 Показати проєкт спільноті</h3></div><button type="button" class="x" data-pjclose aria-label="Закрити">✕</button></header>
    ${works.length ? `<p class="muted small">Обери роботу з «Моїх робіт». Викладач перегляне її — і проєкт з’явиться у спільноті.</p>
    <div class="pj-pick">${works.map(([id, p], i) => `<label><input type="radio" name="pjw" value="${id}"${i ? '' : ' checked'} data-cap="${esc((p.caption || '').replace(/^🏆\s*/, ''))}"><span>${imgCache[id]?.startsWith?.('data:') ? `<img src="${imgCache[id]}" alt="">` : '<i class="ph-wait"></i>'}<small>${esc((p.caption || '').replace(/^🏆\s*/, '') || 'Без назви')}</small></span></label>`).join('')}</div>
    <label class="mw-l">Назва проєкту<input name="pjt" maxlength="80" required value="${esc((works[0][1].caption || '').replace(/^🏆\s*/, ''))}" placeholder="Наприклад: Космічна гра"></label>
    <label class="mw-l">Категорія<select name="pjc" class="pj-sel">${PJ_CAT.map(([k, e, t]) => `<option value="${k}">${e} ${t}</option>`).join('')}</select></label>
    <button class="btn" type="submit">Надіслати на перевірку</button>`
    : `<p>Спершу додай роботу в «Мої роботи» — скриншот гри, сайту чи 3D-моделі.</p><button type="button" class="btn" data-pjgowork>🖼 До «Моїх робіт»</button>`}</form>`;
  if (!d.open) d.showModal();
}
async function pjSubmit(f) {
  const id = f.querySelector('[name=pjw]:checked')?.value, title = f.elements.pjt.value.trim().slice(0, 80), cat = f.elements.pjc.value; // не f.title — це атрибут форми
  if (!id || !title || !token || !F) return;
  try { await F.setDoc(F.doc(db, 'public', token, 'pjsub', id), { title, cat, photo: id, created: F.serverTimestamp() }); pjDlg().close(); toast('🚀 Надіслано! Викладач перевірить і опублікує'); }
  catch (e) { toast('Не вдалося надіслати: ' + e.message); }
}
async function pjLike(id) {
  const p = pjAll[id], r = pjRef();
  if (!p || !token || !F || p.a === r) return;
  if (pjLikes[id + '/' + r]) return toast('Ти вже вподобав(ла) цей проєкт ❤️');
  pjLikes[id + '/' + r] = { p: id, r, t: Date.now() }; render();
  const b = F.writeBatch(db);
  b.set(F.doc(db, 'projects', id, 'likes', r), { created: F.serverTimestamp() });
  b.set(F.doc(db, 'public', token, 'pjlk', id), { created: F.serverTimestamp() });
  try { await b.commit(); } catch (e) { delete pjLikes[id + '/' + r]; render(); toast('Не вдалося: ' + e.message); }
}
async function pjSend(id) {
  const ta = pjDlg().querySelector('[data-pjtext]'), txt = (ta?.value || '').trim().slice(0, 300);
  if (!txt || !token || !F) return;
  if (Date.now() - (pjSend.last || 0) < 8000) return toast('Трохи зачекай перед наступним коментарем');
  pjSend.last = Date.now();
  const cid = F.doc(F.collection(db, 'projects', id, 'comments')).id, b = F.writeBatch(db);
  b.set(F.doc(db, 'projects', id, 'comments', cid), { r: pjRef(), t: txt, created: F.serverTimestamp() });
  b.set(F.doc(db, 'public', token, 'pjcp', cid), { created: F.serverTimestamp() });
  try { await b.commit(); ta.value = ''; } catch (e) { toast('Не вдалося: ' + e.message); }
}

// ---------- викладач: вкладка «Проєкти» ----------
function pjTeacherHtml() {
  const wait = Object.values(tPjSub).filter(x => !x.st).sort((a, b) => ms(a.created) - ms(b.created)), pub = pjList();
  const coms = Object.values(pjComs).filter(c => pjAll[c.p]).sort((a, b) => b.t - a.t).slice(0, 30);
  wait.forEach(x => loadImg(x.token, x.photo));
  return `<section class="pj-t"><h3>🚀 На перевірці · ${wait.length}</h3>
      ${wait.length ? `<div class="pj-tw">${wait.map(x => { const src = imgCache[x.photo], c = pjCat(x.cat);
        return `<article class="pj-tc">${src?.startsWith?.('data:') ? `<img src="${src}" alt="">` : '<i class="ph-wait"></i>'}<div><b>${esc(x.title)}</b><small>${esc(nameByToken(x.token))} · ${c[1]} ${c[2]} · ${pjAgo(ms(x.created))}</small>
          <div class="pj-tb"><button type="button" class="btn" data-pjok="${esc(x.id + '@' + x.token)}">✅ Опублікувати</button><button type="button" class="ghost link-btn danger" data-pjno="${esc(x.id + '@' + x.token)}">❌ Відхилити</button></div></div></article>`; }).join('')}</div>` : '<p class="muted">Нових проєктів немає 👌</p>'}
    <h3>🌍 Опубліковані · ${pub.length}</h3>
      ${pub.length ? `<ul class="pj-tl">${pub.map(p => `<li><img src="${p.th}" alt=""><div><b>${esc(p.title)}</b><small>${esc(p.n || '')} · ❤️ ${pjLikesOf(p.id).length} · 💬 ${pjComsOf(p.id).length} · ${pjAgo(p.t)}</small></div>
        <button type="button" class="ghost link-btn" data-pjopen="${p.id}">Відкрити</button><button type="button" class="ghost link-btn danger" data-pjdel="${p.id}">Прибрати</button></li>`).join('')}</ul>` : '<p class="muted">Ще нічого не опубліковано.</p>'}
    <h3>💬 Останні коментарі</h3>
      ${coms.length ? `<ul class="pj-tl">${coms.map(c => `<li><div><b>${esc(pjName(c.r))}</b> → «${esc(pjAll[c.p].title)}»<small>${esc(c.txt)} · ${pjAgo(c.t)}</small></div><button type="button" class="ghost link-btn danger" data-pjdelc="${c.p}/${c.id}">Видалити</button></li>`).join('')}</ul>` : '<p class="muted">Коментарів ще немає.</p>'}</section>`;
}
// мініатюра для стрічки: до 560px, JPEG — щоб список проєктів вантажився швидко
function pjThumb(src) {
  return new Promise((ok, no) => { const im = new Image(); im.onload = () => { const k = Math.min(1, 560 / im.width), c = document.createElement('canvas');
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .78)); }; im.onerror = no; im.src = src; });
}
const pjStudent = tok => Object.entries(students).find(([, st]) => st.token === tok)?.[0];
async function pjApprove(key) {
  const x = tPjSub[key]; if (!x) return;
  try {
    let image = imgCache[x.photo];
    if (!image?.startsWith?.('data:image/')) image = (await F.getDoc(F.doc(db, 'public', x.token, 'photoData', x.photo))).data()?.image;
    if (!image?.startsWith?.('data:image/')) return toast('Фото ще не завантажилось, спробуй за секунду');
    const th = await pjThumb(image), n = pjStudent(x.token) || '', b = F.writeBatch(db);
    b.set(F.doc(db, 'projects', x.id), { a: refCode(x.token), n: n.trim().split(/\s+/)[0] || 'Учень', title: x.title, cat: x.cat, th, created: F.serverTimestamp() });
    b.set(F.doc(db, 'projData', x.id), { image });
    b.update(F.doc(db, 'public', x.token, 'pjsub', x.id), { st: 'ok' });
    await b.commit();
    if (n) notifyStudent(n, 'proj', `🚀 Твій проєкт «${x.title}» опубліковано в спільноті! Кожен лайк — +${PJ_XP} XP`);
    toast('Проєкт опубліковано 🌍');
  } catch (e) { toast(errText(e)); }
}
async function pjReject(key) {
  const x = tPjSub[key]; if (!x) return;
  const why = prompt('Причина (учень її побачить), можна залишити порожньою:', '');
  if (why === null) return;
  run(F.updateDoc(F.doc(db, 'public', x.token, 'pjsub', x.id), { st: 'no', why: why.trim().slice(0, 200) }));
  const n = pjStudent(x.token); if (n) notifyStudent(n, 'proj', `Проєкт «${x.title}» поки не опубліковано${why.trim() ? ': ' + why.trim() : ''}. Можна виправити й надіслати знову`);
}
async function pjRemove(id) {
  if (!await ask('Прибрати проєкт зі спільноти?', 'Лайки й коментарі зникнуть, автор втратить XP за ці лайки.')) return;
  const b = F.writeBatch(db), sub = Object.values(tPjSub).find(x => x.id === id);
  pjLikesOf(id).forEach(l => b.delete(F.doc(db, 'projects', id, 'likes', l.r)));
  pjComsOf(id).forEach(c => b.delete(F.doc(db, 'projects', id, 'comments', c.id)));
  b.delete(F.doc(db, 'projects', id)); b.delete(F.doc(db, 'projData', id));
  if (sub) b.update(F.doc(db, 'public', sub.token, 'pjsub', id), { st: 'del' });
  run(b.commit().then(() => toast('Проєкт прибрано')));
}

// ---------- кліки ----------
function pjClick(e) {
  const t = e.target, d = k => t.closest(`[data-${k}]`);
  let x;
  if ((x = d('pjview'))) { pjSt.view = x.dataset.pjview; return render(); }
  if ((x = d('pjcat'))) { pjSt.cat = x.dataset.pjcat; return render(); }
  if ((x = d('pjlike'))) { e.preventDefault(); if (!x.disabled) { x.classList.add('pop'); pjLike(x.dataset.pjlike); } return; }
  if ((x = d('pjopen'))) { e.preventDefault(); return pjOpen(x.dataset.pjopen); }
  if (d('pjnew')) return pjNew();
  if (d('pjclose')) return pjDlg().close();
  if (d('pjgowork')) { pjDlg().close(); return showTab($('#me .tabs'), 'me-photos'); }
  if ((x = d('pjsend'))) { e.preventDefault(); return pjSend(x.dataset.pjsend); }
  if ((x = d('pjwd'))) { if (token && F) run(F.deleteDoc(F.doc(db, 'public', token, 'pjsub', x.dataset.pjwd))); return; }
  if ((x = t.closest('.pj-pick input'))) { const i = x.form?.elements.pjt; if (i && x.dataset.cap) i.value = x.dataset.cap; return; }
  if (!isTeacher) return;
  if ((x = d('pjok'))) return pjApprove(x.dataset.pjok);
  if ((x = d('pjno'))) return pjReject(x.dataset.pjno);
  if ((x = d('pjdel'))) return pjRemove(x.dataset.pjdel);
  if ((x = d('pjdelc'))) { const [p, c] = x.dataset.pjdelc.split('/'); return run(F.deleteDoc(F.doc(db, 'projects', p, 'comments', c))); }
}
document.addEventListener('click', e => { if (!e.target.closest('#pjDlg') && e.target.closest('#meComm, #tProjects')) pjClick(e); });
document.addEventListener('input', e => { if (e.target.matches?.('[data-pjq]')) { pjSt.q = e.target.value; render(); } });
document.addEventListener('submit', e => { if (e.target.matches?.('[data-pjform]')) { e.preventDefault(); pjSubmit(e.target); } });
