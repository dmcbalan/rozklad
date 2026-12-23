// 🎯 Тренажери в кабінеті учня: меню + гарячі клавіші, кліки (сезонні), перетягування (сезонне), «Знайди помилку», «Памʼять».
// Друк живе в typing.js. Кожен тренажер раз на день дає 5–10 XP за результатом (window.trPrize у app.js).
(() => {
  const tab = document.querySelector('#tab-me-typing');
  if (!tab) return;
  const P = () => window.trPrize;
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const store = (k, o) => { try { localStorage.setItem('rozklad-tr-' + k, JSON.stringify({ ...load(k), ...o })); } catch {} };
  const load = k => { try { return JSON.parse(localStorage.getItem('rozklad-tr-' + k) || '{}'); } catch { return {}; } };

  // Пора року (за Києвом достатньо місяця); ?season=spring — для перевірки
  const SEASON = (() => {
    const q = new URLSearchParams(location.search).get('season');
    if (['winter', 'spring', 'summer', 'autumn'].includes(q)) return q;
    const m = new Date().getMonth();
    return m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
  })();

  // ---------- Сезонні теми ----------
  const CLICK = {
    winter: { name: 'Сніжки', icon: '❄️', good: '⛄', bonus: '🎁', bad: '🐧', goodT: 'сніговик', bonusT: 'подарунок', badT: 'пінгвін', motion: 'pop', verb: 'Кидай сніжки в сніговиків' },
    spring: { name: 'Метелики', icon: '🦋', good: '🦋', bonus: '🐞', bad: '🐝', goodT: 'метелик', bonusT: 'сонечко', badT: 'бджола жалить', motion: 'flutter', verb: 'Лови метеликів, поки не полетіли' },
    summer: { name: 'Рибалка', icon: '🐟', good: '🐟', bonus: '🐠', bad: '🦀', goodT: 'рибка', bonusT: 'золота рибка', badT: 'краб щипає', motion: 'swim', verb: 'Лови рибок, що пропливають' },
    autumn: { name: 'Листопад', icon: '🍁', good: '🍁', bonus: '🌰', bad: '🐛', goodT: 'листочок', bonusT: 'каштан', badT: 'гусінь', motion: 'fall', verb: 'Лови листя, поки не впало' },
  }[SEASON];
  const DRAG = {
    winter: { name: 'Зимові скрині', icon: '🎁', bins: [['🎁', 'Подарунки', ['🎁', '🧸', '🪀']], ['🎄', 'Прикраси', ['🔔', '⭐', '🕯️']], ['🧤', 'Одяг', ['🧤', '🧣', '🧦']]] },
    spring: { name: 'Весняний сад', icon: '🌷', bins: [['🌷', 'Квіти', ['🌷', '🌸', '🌼']], ['🐞', 'Комахи', ['🐞', '🦋', '🐝']], ['🥕', 'Овочі', ['🥕', '🥦', '🥬']]] },
    summer: { name: 'Літній пляж', icon: '🏖️', bins: [['🍓', 'Ягоди', ['🍓', '🍒', '🍇']], ['🐚', 'Море', ['🐚', '🦀', '🐠']], ['⚽', 'Ігри', ['⚽', '🏐', '🏓']]] },
    autumn: { name: 'Осінній кошик', icon: '🧺', bins: [['🍄', 'Ліс', ['🍄', '🌰', '🍂']], ['🍎', 'Фрукти', ['🍎', '🍐', '🍊']], ['🎒', 'Школа', ['📚', '✏️', '🎒']]] },
  }[SEASON];
  const MEM = {
    winter: ['❄️', '⛄', '🎄', '🧤', '🎁', '⭐', '🦌', '🔔', '🍪'],
    spring: ['🌷', '🌸', '🦋', '🐞', '🐝', '🌱', '🌼', '🐣', '☔'],
    summer: ['☀️', '🍉', '🍦', '🐚', '🌊', '🍓', '⛱️', '🐠', '🌻'],
    autumn: ['🍁', '🍂', '🍄', '🌰', '🍎', '🎃', '☂️', '🦔', '🍐'],
  }[SEASON];

  // ---------- Спільне: вступ, оболонка гри з таймером, результат і приз ----------
  const histHtml = T => {
    const h = (load(T.kind).hist || []).slice(0, 6);
    return h.length ? `<div class="ty-hist"><p class="label">Останні спроби</p>${h.map(x => `<div class="ty-hrow"><span>${new Date(x.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })}</span><b>${x.score} ${T.unit}</b>${x.note ? `<span>${esc(x.note)}</span>` : ''}</div>`).join('')}</div>` : '';
  };
  function intro(box, T) {
    cur.res = '';
    const s = P()?.state(T.kind) || 'off', best = (load(T.kind).hist || []).reduce((m, x) => Math.max(m, x.score), 0);
    box.innerHTML = `<div class="ms">
      <div class="ty-head"><h3>${T.icon()} ${T.title()}</h3>${best ? `<span class="ty-best">🏆 Рекорд: <b>${best}</b> ${T.unit}</span>` : ''}</div>
      <div class="ms-intro">${T.desc()}
        <p class="tr-tiers"><small>${T.unit}:</small>${window.trTierLine(T.tiers)}</p>
        <p class="ty-prize-st ${s}">${s === 'done' ? `✅ Сьогоднішній приз уже отримано (+${P().xpToday(T.kind)} XP) — тренуйся далі, завтра нова спроба!`
          : s === 'ready' ? `🏆 Приз сьогодні: <b>+5…10 XP</b> — що кращий результат, то більше${T.cond ? ' · ' + T.cond : ''}` : '⏳ Завантаження кабінету…'}</p>
      </div>
      <div class="ty-acts"><button type="button" class="btn" data-go>▶ ${T.timed ? 'Почати (1 хв)' : 'Почати'}</button></div>
      ${histHtml(T)}</div>`;
    box.querySelector('[data-go]').onclick = () => T.start(box);
  }
  // Оболонка гри: рядок показників, смужка часу, поле; таймер викликає onEnd(true) після повної хвилини
  function shell(box, T, stats, field) {
    box.innerHTML = `<div class="ms ms-run">
      <div class="ty-stats">${T.timed ? '<div><b data-st="t">1:00</b><small>залишилось</small></div>' : ''}${stats.map(([k, l, v]) => `<div><b data-st="${k}">${v}</b><small>${l}</small></div>`).join('')}</div>
      ${T.timed ? '<div class="ty-bar"><i data-bar></i></div>' : ''}
      ${field}
      <div class="ty-acts"><button type="button" class="ghost" data-stop>■ Завершити</button></div></div>`;
    const g = { set: (k, v) => { const el = box.querySelector(`[data-st="${k}"]`); if (el) el.textContent = v; }, timers: [], done: false, cleanup: [] };
    g.later = (f, ms) => { const t = setTimeout(f, ms); g.timers.push(t); return t; };
    g.stop = () => { g.done = true; g.timers.forEach(clearTimeout); clearInterval(g.tick); g.cleanup.forEach(f => f()); };
    g.run = (onEnd, secs = 60) => {
      g.startAt = Date.now();
      g.tick = setInterval(() => {
        const left = Math.max(0, secs - Math.floor((Date.now() - g.startAt) / 1000));
        g.set('t', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
        const bar = box.querySelector('[data-bar]'); if (bar) bar.style.width = (100 - left / secs * 100) + '%';
        if (!left && !g.done) onEnd(true);
      }, 250);
    };
    g.prog = (secs = 60) => Math.min(1, (Date.now() - (g.startAt || Date.now())) / (secs * 1000));
    box.querySelector('[data-stop]').onclick = () => g.end?.(false);
    cur.game = g;
    return g;
  }
  // r: { score, full, ok, failMsg, stats: [[значення, підпис]], tip, note }
  function result(box, T, g, r) {
    g.stop(); cur.game = null; cur.res = T.kind; // екран результату не перемальовуємо, коли прийде оновлення кабінету
    const prevBest = (load(T.kind).hist || []).reduce((m, x) => Math.max(m, x.score), 0);
    if (r.score > 0 || r.full) store(T.kind, { hist: [{ at: Date.now(), score: r.score, note: r.note || '' }, ...(load(T.kind).hist || [])].slice(0, 30) });
    const xp = r.full && r.ok !== false ? window.trXp(r.score, T.tiers) : 0, st = P()?.state(T.kind);
    box.querySelector('.ms-run').innerHTML = `<div class="ty-res">
      <p class="ty-res-big">${r.score} <small>${T.unit}</small></p>
      ${r.score > prevBest && prevBest ? '<p class="ty-rec">🏆 Новий рекорд!</p>' : ''}
      <div class="ty-stats">${r.stats.map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join('')}</div>
      <p class="ty-prize-res" data-res>${!r.full ? '⏹ Завершено достроково — на приз рахується лише повна гра.'
        : r.ok === false ? r.failMsg
        : !xp ? `Майже! Для призу треба від ${T.tiers[0]} ${T.unit}, у тебе ${r.score}. Ще раз? 💪`
        : st === 'done' ? `🔥 Це на +${xp} XP! Сьогоднішній приз уже отримано — завтра можна знову.` : st === 'ready' ? '⏳ Зараховую приз…' : `🔥 Це на +${xp} XP!`}</p>
      ${r.tip ? `<p class="muted small">${r.tip}</p>` : ''}
      <div class="ty-acts"><button type="button" class="btn" data-again>↺ Ще раз</button><button type="button" class="ghost" data-back>‹ Назад</button></div></div>`;
    box.querySelector('[data-again]').onclick = () => T.start(box);
    box.querySelector('[data-back]').onclick = () => intro(box, T);
    if (xp && st === 'ready') P().claim(T.kind, xp, r.score).then(ok => {
      const el = box.querySelector('[data-res]'); if (!el) return;
      el.innerHTML = ok ? `🎉 Приз! <b>+${xp} XP</b> зараховано. Завтра — нова спроба.` : 'Не вдалося зарахувати — перевір інтернет і спробуй ще раз.';
      if (ok) el.classList.add('won');
    });
  }
  const pop = (field, x, y, txt, cls) => {
    const f = document.createElement('b'); f.className = 'ms-pop ' + cls; f.textContent = txt;
    f.style.left = x + 'px'; f.style.top = y + 'px'; field.appendChild(f);
    setTimeout(() => f.remove(), 700);
  };
  const shake = el => { el.classList.remove('oops'); void el.offsetWidth; el.classList.add('oops'); };

  // ---------- 🖱 Кліки (сезонна тема) ----------
  const tClick = {
    kind: 'click', pcOnly: true, timed: true, unit: 'очок', tiers: [25, 33, 42, 52, 62, 75], cond: 'точність від 70%',
    icon: () => CLICK.icon, title: () => CLICK.name, sub: 'мишка · клік',
    desc: () => `<div class="ms-legend"><span><b>${CLICK.good}</b> ${CLICK.goodT} — +1</span><span><b>${CLICK.bonus}</b> ${CLICK.bonusT} — +3</span><span><b>${CLICK.bad}</b> ${CLICK.badT} — −2</span></div>
      <p>${CLICK.verb}! Клацай мишкою точно: промах повз ціль знижує точність. Що далі — то швидше.</p>`,
    start(box) {
      const T = this, g = shell(box, T, [['s', 'очок', 0], ['a', 'точність', '100%'], ['r', 'реакція', '—']], `<div class="ms-arena season-${SEASON}" data-field><div class="ms-ground"></div></div>`);
      const field = box.querySelector('[data-field]'), st = { score: 0, hits: 0, miss: 0, lost: 0, react: [] };
      const acc = () => { const n = st.hits + st.miss; return n ? Math.round(st.hits / n * 100) : 100; };
      const avg = () => st.react.length ? Math.round(st.react.reduce((a, b) => a + b, 0) / st.react.length) : 0;
      const upd = () => { g.set('s', st.score); g.set('a', acc() + '%'); g.set('r', avg() ? avg() + ' мс' : '—'); };
      const KINDS = [{ e: CLICK.good, pts: 1, w: 74 }, { e: CLICK.bonus, pts: 3, w: 12 }, { e: CLICK.bad, pts: -2, w: 14 }];
      const kind = () => { let r = Math.random() * 100; for (const k of KINDS) if ((r -= k.w) < 0) return k; return KINDS[0]; };
      const spawn = () => {
        if (g.done) return;
        if (field.querySelectorAll('.ms-t:not(.gone)').length < 3) {
          const K = kind(), p = g.prog(), bonus = K.pts === 3, size = Math.round((bonus ? 46 : 68) - p * 20);
          const W = field.clientWidth, H = field.clientHeight - 30, life = (bonus ? 1500 : 2600) - p * 1000;
          const t = document.createElement('button');
          t.type = 'button'; t.className = 'ms-t' + (K.pts < 0 ? ' ms-peng' : bonus ? ' ms-gift' : ''); t.tabIndex = -1;
          t.innerHTML = `<span>${K.e}</span>`; t._k = K; t._born = Date.now();
          t.style.cssText = `width:${size}px;height:${size}px;font-size:${Math.round(size * .74)}px`;
          const gone = () => { if (t.classList.contains('gone')) return; t.classList.add('gone'); if (K.pts > 0) st.lost++; setTimeout(() => t.remove(), 250); };
          const m = CLICK.motion, x0 = rnd(Math.max(1, W - size)), y0 = rnd(Math.max(1, H - size));
          if (m === 'pop') { t.style.left = x0 + 'px'; t.style.top = y0 + 'px'; t._die = g.later(gone, life); }
          else {
            let kf;
            if (m === 'fall') { t.style.left = x0 + 'px'; t.style.top = -size + 'px'; const d = () => rnd(80) - 40;
              kf = [0, 1, 2, 3].map(i => ({ transform: `translate(${i ? d() : 0}px, ${(H + size * 2) * i / 3}px) rotate(${i * 110}deg)` })); }
            if (m === 'swim') { const ltr = Math.random() < .5; t.style.top = y0 + 'px'; t.style.left = (ltr ? -size : W) + 'px'; t.firstChild.style.transform = ltr ? 'scaleX(-1)' : '';
              kf = [0, 1, 2, 3].map(i => ({ transform: `translate(${(ltr ? 1 : -1) * (W + size) * i / 3}px, ${i % 2 ? (rnd(2) ? 22 : -22) : 0}px)` })); }
            if (m === 'flutter') { t.style.left = x0 + 'px'; t.style.top = y0 + 'px';
              kf = [{ transform: 'translate(0,0)' }, ...[1, 2, 3].map(() => ({ transform: `translate(${rnd(W - size) - x0}px, ${rnd(H - size) - y0}px)` }))]; }
            t._anim = t.animate(kf, { duration: life * 1.5, easing: 'linear', fill: 'forwards' });
            t._anim.onfinish = gone;
          }
          field.appendChild(t);
        }
        g.later(spawn, 650 - g.prog() * 280);
      };
      const onDown = e => {
        if (g.done || !e.isTrusted || e.button > 0) return; // лише справжні кліки, не скрипти
        e.preventDefault();
        const r = field.getBoundingClientRect(), k = zk(field), x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k, t = e.target.closest('.ms-t');
        const fx = document.createElement('i'); fx.className = 'ms-splat' + (t ? ' hit' : '') + ' fx-' + SEASON;
        fx.style.left = x + 'px'; fx.style.top = y + 'px'; field.appendChild(fx); setTimeout(() => fx.remove(), 450);
        if (t && !t.classList.contains('gone')) {
          clearTimeout(t._die); t._anim?.pause(); t.classList.add('gone', 'hit'); setTimeout(() => t.remove(), 250);
          const K = t._k; st.score = Math.max(0, st.score + K.pts);
          if (K.pts > 0) { st.hits++; st.react.push(Date.now() - t._born); pop(field, x, y, '+' + K.pts, 'up'); }
          else { st.miss++; pop(field, x, y, K.pts, 'down'); shake(field); }
        } else st.miss++;
        upd();
      };
      field.addEventListener('pointerdown', onDown);
      field.addEventListener('contextmenu', e => e.preventDefault());
      g.end = full => result(box, T, g, { score: st.score, full, ok: acc() >= 70, failMsg: `Очки є, але точність ${acc()}% — треба від 70%. Цілься уважніше 🎯`,
        stats: [[st.hits, 'влучань'], [acc() + '%', 'точність'], [avg() ? avg() + ' мс' : '—', 'реакція'], [st.lost, 'втекло']],
        tip: acc() < 70 ? 'Не клацай навмання — кожен промах знижує точність.' : avg() > 900 ? 'Тримай руку на мишці розслабленою — реакція буде швидшою.' : 'Чудово! 🔥', note: acc() + '%' });
      g.run(g.end); spawn();
    },
  };

  // html { zoom } на великих екранах: курсор у пікселях екрана, а left/translate — у CSS-пікселях
  const zk = el => el.getBoundingClientRect().width / el.offsetWidth || 1;

  // ---------- 🖱 Перетягування (сезонна тема) ----------
  const tDrag = {
    kind: 'drag', pcOnly: true, timed: true, unit: 'речей', tiers: [12, 16, 20, 25, 30, 36], cond: 'точність від 70%',
    icon: () => DRAG.icon, title: () => DRAG.name, sub: 'мишка · перетягування',
    desc: () => `<div class="ms-legend">${DRAG.bins.map(([i, n, it]) => `<span><b>${i}</b> ${n}: ${it.join(' ')}</span>`).join('')}</div>
      <p>Затисни річ мишкою і перетягни у правильний кошик. Помилка — −1. Час від часу кошики міняються місцями — будь уважним!</p>`,
    start(box) {
      const T = this, g = shell(box, T, [['s', 'розкладено', 0], ['a', 'точність', '100%']], `<div class="ms-arena dr-field season-${SEASON}" data-field><div class="dr-bins"></div></div>`);
      const field = box.querySelector('[data-field]'), binsEl = field.querySelector('.dr-bins'), st = { ok: 0, bad: 0 };
      let order = shuffle([0, 1, 2]);
      const acc = () => { const n = st.ok + st.bad; return n ? Math.round(st.ok / n * 100) : 100; };
      const drawBins = () => { binsEl.innerHTML = order.map(i => `<div class="dr-bin" data-bin="${i}"><b>${DRAG.bins[i][0]}</b><small>${DRAG.bins[i][1]}</small></div>`).join(''); };
      drawBins();
      const item = () => {
        if (g.done) return;
        const bi = rnd(3), e = pick(DRAG.bins[bi][2]), el = document.createElement('div');
        el.className = 'dr-item'; el.textContent = e; el._bin = bi;
        const W = field.clientWidth;
        el.style.left = (40 + rnd(Math.max(1, W - 140))) + 'px'; el.style.top = (24 + rnd(Math.max(1, field.clientHeight * .35))) + 'px';
        field.appendChild(el);
        let sx = 0, sy = 0, k = 1, drag = false;
        el.addEventListener('pointerdown', ev => {
          if (g.done || !ev.isTrusted || ev.button > 0) return;
          ev.preventDefault(); drag = true; k = zk(field); sx = ev.clientX; sy = ev.clientY; el.setPointerCapture(ev.pointerId); el.classList.add('drag');
        });
        el.addEventListener('pointermove', ev => { if (drag) el.style.transform = `translate(${(ev.clientX - sx) / k}px, ${(ev.clientY - sy) / k}px) scale(1.15)`; });
        el.addEventListener('pointerup', ev => {
          if (!drag) return; drag = false; el.classList.remove('drag');
          const bin = [...binsEl.children].find(b => { const r = b.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; });
          const fr = field.getBoundingClientRect();
          if (!bin) { el.style.transform = ''; return; }
          if (+bin.dataset.bin === el._bin) {
            st.ok++; pop(field, (ev.clientX - fr.left) / k, (ev.clientY - fr.top) / k, '+1', 'up');
            bin.classList.add('yes'); setTimeout(() => bin.classList.remove('yes'), 300);
            el.remove();
            if (st.ok % 6 === 0) { order = shuffle(order); drawBins(); }
            item();
          } else {
            st.bad++; pop(field, (ev.clientX - fr.left) / k, (ev.clientY - fr.top) / k, '−1', 'down'); shake(bin); el.style.transform = '';
          }
          g.set('s', st.ok - st.bad > 0 ? st.ok - st.bad : 0); g.set('a', acc() + '%');
        });
      };
      g.end = full => { const score = Math.max(0, st.ok - st.bad);
        result(box, T, g, { score, full, ok: acc() >= 70, failMsg: `Точність ${acc()}% — треба від 70%. Дивись уважніше, куди кладеш 👀`,
          stats: [[st.ok, 'правильно'], [st.bad, 'помилок'], [acc() + '%', 'точність']], tip: acc() < 85 ? 'Кошики міняються місцями — перш ніж кинути, глянь на підпис.' : 'Спритні руки! 🔥', note: acc() + '%' }); };
      g.run(g.end); item();
    },
  };

  // ---------- ⌘ Гарячі клавіші ----------
  // e.code — фізична клавіша, тож працює і з українською розкладкою; Ctrl+W/T/N/Tab браузер не віддає, їх немає
  const K = (code, label, act, icon, mods = 'c') => ({ code: [].concat(code), label, act, icon, ctrl: mods.includes('c'), shift: mods.includes('s') });
  const KEYS = [
    K('KeyC', 'C', 'Копіювати', '📋'), K('KeyV', 'V', 'Вставити', '📥'), K('KeyX', 'X', 'Вирізати', '✂️'), K('KeyZ', 'Z', 'Скасувати останню дію', '↩️'),
    K('KeyA', 'A', 'Виділити все', '🔲'), K('KeyS', 'S', 'Зберегти файл', '💾'), K('KeyF', 'F', 'Знайти на сторінці', '🔍'), K('KeyY', 'Y', 'Повернути скасоване', '↪️'),
    K('KeyB', 'B', 'Зробити текст жирним', '🅱️'), K('KeyI', 'I', 'Зробити текст курсивом', '𝐼'), K('KeyU', 'U', 'Підкреслити текст', '⎁'), K('KeyP', 'P', 'Надрукувати', '🖨️'),
    K('Slash', '/', 'Закоментувати рядок коду', '💬'), K('Backspace', 'Backspace', 'Стерти слово зліва', '⌫'), K('Home', 'Home', 'На початок рядка', '⇤', ''),
    K('End', 'End', 'В кінець рядка', '⇥', ''), K('Home', 'Home', 'На початок документа', '⏫'), K('End', 'End', 'В кінець документа', '⏬'),
    K('Tab', 'Tab', 'Зробити відступ', '➡️', ''), K('Tab', 'Tab', 'Прибрати відступ', '⬅️', 's'), K(['Equal', 'NumpadAdd'], '+', 'Збільшити масштаб', '🔎'),
    K(['Minus', 'NumpadSubtract'], '−', 'Зменшити масштаб', '🔍'), K('ArrowRight', '→', 'Виділити слово праворуч', '🖍️', 'cs'), K('Escape', 'Esc', 'Закрити вікно чи меню', '❎', ''),
  ];
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const caps = k => [k.ctrl && (isMac ? '⌘ Cmd' : 'Ctrl'), k.shift && 'Shift', k.label].filter(Boolean).map(x => `<kbd>${x}</kbd>`).join('<i>+</i>');
  const tKeys = {
    kind: 'keys', pcOnly: true, timed: true, unit: 'очок', tiers: [10, 14, 18, 23, 28, 34],
    icon: () => '⌘', title: () => 'Гарячі клавіші', sub: 'клавіатура · комбінації',
    desc: () => `<p>На екрані — дія, а ти натискаєш потрібну комбінацію клавіш. Сам згадав — <b>+2</b>, з підказкою — <b>+1</b>. Не знаєш — натисни будь-що, побачиш підказку і запамʼятаєш 😉</p>
      <div class="ms-legend"><span>${caps(KEYS[0])} копіювати</span><span>${caps(KEYS[1])} вставити</span><span>${caps(KEYS[3])} скасувати</span></div>`,
    start(box) {
      const T = this, g = shell(box, T, [['s', 'очок', 0], ['n', 'правильно', 0]], '<div class="kk-card" data-field tabindex="0"></div>');
      const card = box.querySelector('[data-field]'), st = { score: 0, ok: 0, bad: 0, hints: 0 };
      let task = null, hinted = false, hintT = 0, last = -1;
      const next = () => {
        const pool = st.ok < 8 ? 12 : KEYS.length;
        let i; do i = rnd(pool); while (i === last); last = i; task = KEYS[i]; hinted = false;
        card.innerHTML = `<span class="kk-ico">${task.icon}</span><b class="kk-act">${task.act}</b><div class="kk-caps" hidden>${caps(task)}</div><small class="kk-msg">Натисни комбінацію клавіш</small>`;
        clearTimeout(hintT); hintT = g.later(hint, 5000);
      };
      const hint = () => { if (hinted || g.done) return; hinted = true; st.hints++; card.querySelector('.kk-caps').hidden = false; };
      const onKey = e => {
        if (g.done || !e.isTrusted) return;
        if (['Control', 'Shift', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
        e.preventDefault();
        const ctrl = e.ctrlKey || e.metaKey;
        if (task.code.includes(e.code) && ctrl === task.ctrl && e.shiftKey === task.shift && !e.altKey) {
          const pts = hinted ? 1 : 2; st.score += pts; st.ok++; g.set('s', st.score); g.set('n', st.ok);
          card.classList.add('yes'); card.querySelector('.kk-msg').textContent = pts === 2 ? '✅ +2 — сам згадав!' : '✅ +1';
          card.querySelector('.kk-caps').hidden = false;
          g.later(() => { card.classList.remove('yes'); if (!g.done) next(); }, 450);
        } else { st.bad++; shake(card); hint(); card.querySelector('.kk-msg').textContent = 'Не те — ось підказка 👆'; }
      };
      document.addEventListener('keydown', onKey, true);
      g.cleanup.push(() => document.removeEventListener('keydown', onKey, true));
      g.end = full => result(box, T, g, { score: st.score, full, stats: [[st.ok, 'правильно'], [st.hints, 'з підказкою'], [st.bad, 'помилок']],
        tip: st.hints > st.ok / 2 ? 'Повтори ще раз — комбінації запамʼятовуються за кілька днів.' : 'Клавіатурний ніндзя! 🥷' });
      g.run(g.end); next(); card.focus();
    },
  };

  // ---------- 🔍 Знайди помилку в коді ----------
  const MUT = [
    [l => /:$/.test(l), l => l.slice(0, -1), 'пропущено двокрапку «:» в кінці'],
    [l => /\)/.test(l) && !/^for \(/.test(l), l => { const i = l.lastIndexOf(')'); return l.slice(0, i) + l.slice(i + 1); }, 'пропущено дужку «)»'],
    [l => /\]/.test(l), l => l.replace(']', ''), 'пропущено «]»'],
    [l => (l.match(/"/g) || []).length >= 2, l => { const i = l.lastIndexOf('"'); return l.slice(0, i) + "'" + l.slice(i + 1); }, 'лапки не збігаються: " і \''],
    [l => /^(el)?if .* == /.test(l), l => l.replace(' == ', ' = '), 'для порівняння треба «==», а не «=»'],
    [l => /\{.*\}/.test(l), l => { const i = l.lastIndexOf('}'); return l.slice(0, i) + l.slice(i + 1); }, 'пропущено «}»'],
    ...[['print', 'pirnt'], ['input', 'inptu'], ['range', 'rnage'], ['return', 'retrun'], ['while', 'whlie'], ['import', 'improt'], ['console', 'consloe'],
      ['function', 'fucntion'], ['append', 'apend'], ['len', 'lne'], ['int', 'itn'], ['for', 'fro'], ['def', 'dfe'], ['alert', 'alrt'], ['let', 'lte'], ['const', 'cosnt'], ['if', 'fi']]
      .map(([w, b]) => [l => new RegExp(`\\b${w}\\b`).test(l), l => l.replace(new RegExp(`\\b${w}\\b`), b), `помилка в слові «${w}»`]),
  ];
  const bugRound = () => {
    const lines = shuffle(window.CODE_LINES || []).slice(0, 4), ok = lines.map((l, i) => i).filter(i => MUT.some(m => m[0](lines[i])));
    const bi = pick(ok), m = pick(MUT.filter(x => x[0](lines[bi]))); return { lines: lines.map((l, i) => (i === bi ? m[1](l) : l)), bad: bi, why: m[2] };
  };
  console.assert((window.CODE_LINES || []).filter(l => MUT.some(m => m[0](l) && m[1](l) !== l)).length >= 30, 'bug: майже кожен рядок можна зламати');
  const tBug = {
    kind: 'bug', pcOnly: false, timed: true, unit: 'знайдено', tiers: [5, 7, 9, 11, 13, 16],
    icon: () => '🔍', title: () => 'Знайди помилку', sub: 'уважність · код',
    desc: () => '<p>З чотирьох рядків коду в одному є помилка: пропущена дужка, двокрапка, лапка чи слово з одруківкою. Знайди й натисни його! Правильно — +1, неправильно — −1.</p>',
    start(box) {
      const T = this, g = shell(box, T, [['s', 'знайдено', 0], ['b', 'помилок', 0]], '<div class="bug-list" data-field></div><p class="bug-why" data-why>&nbsp;</p>');
      const list = box.querySelector('[data-field]'), why = box.querySelector('[data-why]'), st = { ok: 0, bad: 0 };
      let r = null, lock = false;
      const next = () => { if (g.done) return; lock = false; r = bugRound(); list.innerHTML = r.lines.map((l, i) => `<button type="button" class="bug-line" data-i="${i}"><code>${esc(l)}</code></button>`).join(''); };
      list.addEventListener('click', e => {
        const b = e.target.closest('.bug-line'); if (!b || lock || g.done || !e.isTrusted) return; lock = true;
        const right = +b.dataset.i === r.bad, good = list.children[r.bad];
        good.classList.add('bad-line');
        if (right) { st.ok++; why.innerHTML = `✅ Так! ${esc(r.why)}`; } else { st.bad++; b.classList.add('miss'); why.innerHTML = `❌ Ні — помилка в рядку з червоним: ${esc(r.why)}`; shake(list); }
        g.set('s', Math.max(0, st.ok - st.bad)); g.set('b', st.bad);
        g.later(next, right ? 700 : 1500);
      });
      g.end = full => result(box, T, g, { score: Math.max(0, st.ok - st.bad), full, stats: [[st.ok, 'знайдено'], [st.bad, 'помилок']],
        tip: st.bad > 2 ? 'Не поспішай: читай рядок до кінця — помилка часто в останньому символі.' : 'Око як у справжнього програміста! 🔥' });
      g.run(g.end); next();
    },
  };

  // ---------- 🧠 Памʼять: повтори послідовність (сезонні картинки) ----------
  const tMem = {
    kind: 'mem', pcOnly: false, timed: false, unit: 'кроків', tiers: [4, 5, 6, 7, 8, 10],
    icon: () => '🧠', title: () => 'Памʼять', sub: 'памʼять · послідовність',
    desc: () => `<div class="ms-legend"><span>${MEM.slice(0, 5).join(' ')} …</span></div><p>Картинки по черзі підсвічуються — запамʼятай порядок і натисни їх так само. Щоразу на одну довше! Одна помилка прощається, друга — кінець гри.</p>`,
    start(box) {
      const T = this, g = shell(box, T, [['s', 'рекорд', 0], ['l', 'життя', '❤️❤️']], `<p class="mem-msg" data-msg>Дивись уважно…</p><div class="mem-grid season-${SEASON}" data-field>${MEM.map((e, i) => `<button type="button" class="mem-c" data-i="${i}">${e}</button>`).join('')}</div>`);
      const grid = box.querySelector('[data-field]'), msg = box.querySelector('[data-msg]'), cells = [...grid.children];
      let seq = [rnd(9), rnd(9)], pos = 0, lives = 2, best = 0, input = false;
      const flash = (i, cls = 'on', ms = 420) => { cells[i].classList.add(cls); g.later(() => cells[i].classList.remove(cls), ms); };
      const play = () => {
        input = false; pos = 0; msg.textContent = '👀 Дивись уважно…'; grid.classList.add('busy');
        const step = Math.max(380, 650 - seq.length * 25);
        seq.forEach((c, k) => g.later(() => flash(c, 'on', step * .7), 500 + k * step));
        g.later(() => { input = true; grid.classList.remove('busy'); msg.textContent = '👆 Твоя черга!'; }, 500 + seq.length * step);
      };
      grid.addEventListener('click', e => {
        const b = e.target.closest('.mem-c'); if (!b || !input || g.done || !e.isTrusted) return;
        const i = +b.dataset.i;
        if (i === seq[pos]) {
          flash(i, 'on', 200); pos++;
          if (pos === seq.length) { best = seq.length; g.set('s', best); input = false; msg.textContent = `✅ ${best}! Далі довше…`; seq.push(rnd(9)); g.later(play, 900); }
        } else {
          flash(i, 'no', 500); flash(seq[pos], 'on', 700); lives--; g.set('l', '❤️'.repeat(lives) || '—'); input = false;
          if (!lives) g.later(() => g.end(true), 900);
          else { msg.textContent = '❌ Ой! Ще одна спроба — та сама послідовність'; g.later(play, 1300); }
        }
      });
      g.end = full => result(box, T, g, { score: best, full, stats: [[best, 'найдовша'], [lives ? '❤️'.repeat(lives) : '—', 'життя']],
        tip: best < 6 ? 'Підказка: проговорюй картинки про себе — так легше запамʼятати.' : 'Памʼять як у слона! 🐘' });
      play();
    },
  };

  // ---------- Спільне для ігор «питання + 4 відповіді»: клавіші 1–4 на компʼютері ----------
  const quiz = (box, g, onPick) => {
    const opts = box.querySelector('[data-opts]');
    opts.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b && e.isTrusted && !g.done) onPick(b); });
    const key = e => { if (g.done || box.hidden || e.repeat) return; const i = '1234'.indexOf(e.key); const b = opts.children[i]; if (i >= 0 && b) { e.preventDefault(); onPick(b); } };
    document.addEventListener('keydown', key); g.cleanup.push(() => document.removeEventListener('keydown', key));
  };
  const near = (ans, n, f) => { const s = new Set([String(ans)]); let k = 0; while (s.size < n && k++ < 80) s.add(String(f())); return shuffle([...s]); };
  const optsHtml = vals => vals.map((v, i) => `<button type="button" class="tq-opt" data-v="${esc(v)}"><kbd>${i + 1}</kbd>${esc(v)}</button>`).join('');

  // ---------- 🧮 Швидка математика ----------
  const mathQ = lvl => {
    const r = (a, b) => a + rnd(b - a + 1), t = Math.min(lvl, 5);
    const k = pick([['+', '−'], ['+', '−', '×'], ['+', '−', '×', '÷'], ['×', '÷', '()'], ['×', '÷', '()', '+'], ['()', '×', '÷', '−']][t]);
    if (k === '+') { const a = r(2, 10 + t * 18), b = r(2, 10 + t * 18); return [`${a} + ${b}`, a + b]; }
    if (k === '−') { const a = r(5, 15 + t * 18), b = r(1, a); return [`${a} − ${b}`, a - b]; }
    if (k === '×') { const a = r(2, 5 + t), b = r(2, 9); return [`${a} × ${b}`, a * b]; }
    if (k === '÷') { const b = r(2, 9), c = r(2, 4 + t); return [`${b * c} ÷ ${b}`, c]; }
    const a = r(1, 9), b = r(1, 9), c = r(2, 5); return pick([[`(${a} + ${b}) × ${c}`, (a + b) * c], [`${a} + ${b} × ${c}`, a + b * c]]);
  };
  console.assert([...Array(300)].every((_, i) => { const [q, a] = mathQ(i % 6); return Number.isInteger(a) && a >= 0 && q; }), 'mathQ');
  const tMath = {
    kind: 'math', pcOnly: false, timed: true, unit: 'правильно', tiers: [8, 12, 16, 20, 25, 30],
    icon: () => '🧮', title: () => 'Швидка математика', sub: 'рахунок · швидкість',
    desc: () => '<div class="ms-legend"><span>✅ правильно — +1</span><span>❌ помилка — −1</span><span>🔥 серія з 5 — +1 бонус</span></div><p>Рахуй у голові й обирай відповідь. Кожні 4 правильні — приклади складніші: множення, ділення, дужки. На компʼютері можна тиснути 1–4.</p>',
    start(box) {
      const T = this, g = shell(box, T, [['s', 'очок', 0], ['c', 'серія', '—']], '<div class="tq-card"><p class="tq-q" data-q></p></div><div class="tq-opts" data-opts></div>');
      const st = { ok: 0, bad: 0, bonus: 0, combo: 0 }, q = box.querySelector('[data-q]'), opts = box.querySelector('[data-opts]');
      let ans = 0, lock = false;
      const score = () => Math.max(0, st.ok + st.bonus - st.bad);
      const next = () => { if (g.done) return; lock = false; const [t, a] = mathQ(Math.floor(st.ok / 4)); ans = a; q.textContent = t + ' = ?';
        opts.innerHTML = optsHtml(near(a, 4, () => Math.max(0, a + pick([-10, -2, -1, 1, 2, 10, 3, -3])))); };
      quiz(box, g, b => {
        if (lock) return; lock = true; const right = +b.dataset.v === ans;
        if (right) { st.ok++; st.combo++; if (st.combo % 5 === 0) st.bonus++; b.classList.add('ok'); }
        else { st.bad++; st.combo = 0; b.classList.add('no'); [...opts.children].find(x => +x.dataset.v === ans)?.classList.add('ok'); shake(opts); }
        g.set('s', score()); g.set('c', st.combo ? '🔥' + st.combo : '—');
        g.later(next, right ? 280 : 900);
      });
      g.end = full => result(box, T, g, { score: score(), full, stats: [[st.ok, 'правильно'], [st.bad, 'помилок'], [st.bonus, 'бонусів']],
        tip: st.bad > 3 ? 'Не поспішай: краще на секунду довше, ніж −1.' : 'Калькулятор у голові! 🧠' });
      g.run(g.end); next();
    },
  };

  // ---------- 🎨 Кольори-пастка (тест Струпа): слово одного кольору, а написано іншим ----------
  const CLR = [['червоний', '#FF4D5E'], ['синій', '#3D7BFF'], ['зелений', '#1FBF6A'], ['жовтий', '#FFC21A']];
  const tClr = {
    kind: 'clr', pcOnly: false, timed: true, unit: 'очок', tiers: [12, 18, 24, 30, 36, 44],
    icon: () => '🎨', title: () => 'Кольори-пастка', sub: 'увага · гнучкість',
    desc: () => `<div class="ms-legend"><span><b style="color:${CLR[1][1]}">ЗЕЛЕНИЙ</b> → натисни <b>синій</b></span><span>🔄 правило змінюється</span></div><p>Мозок хоче прочитати слово, а треба назвати <b>колір літер</b>! Іноді правило перевертається: тоді обирай те, що <b>написано</b>. Дивись на підказку вгорі. Правильно — +1, помилка — −1.</p>`,
    start(box) {
      const T = this, g = shell(box, T, [['s', 'очок', 0], ['b', 'помилок', 0]], `<p class="tq-rule" data-rule></p><div class="tq-card"><p class="tq-word" data-q></p></div>
        <div class="tq-opts tq-clr" data-opts>${CLR.map(([n, c], i) => `<button type="button" class="tq-opt" data-v="${i}"><kbd>${i + 1}</kbd><i style="background:${c}"></i>${n}</button>`).join('')}</div>`);
      const st = { ok: 0, bad: 0, n: 0 }, q = box.querySelector('[data-q]'), rule = box.querySelector('[data-rule]'), opts = box.querySelector('[data-opts]');
      let word = 0, ink = 0, mode = 'ink', lock = false;
      const next = () => {
        if (g.done) return; lock = false; st.n++;
        if (st.n > 6 && st.n % 7 === 0) mode = mode === 'ink' ? 'word' : 'ink';
        rule.className = 'tq-rule ' + mode; rule.textContent = mode === 'ink' ? '🎨 Обирай КОЛІР літер' : '📖 Обирай те, що НАПИСАНО';
        word = rnd(4); ink = Math.random() < .8 ? (word + 1 + rnd(3)) % 4 : word;
        q.textContent = CLR[word][0].toUpperCase(); q.style.color = CLR[ink][1];
        [...opts.children].forEach(b => b.classList.remove('ok', 'no'));
      };
      quiz(box, g, b => {
        if (lock) return; lock = true; const want = mode === 'ink' ? ink : word, right = +b.dataset.v === want;
        if (right) { st.ok++; b.classList.add('ok'); } else { st.bad++; b.classList.add('no'); opts.children[want].classList.add('ok'); shake(opts); }
        g.set('s', Math.max(0, st.ok - st.bad)); g.set('b', st.bad);
        g.later(next, right ? 220 : 800);
      });
      g.end = full => result(box, T, g, { score: Math.max(0, st.ok - st.bad), full, stats: [[st.ok, 'правильно'], [st.bad, 'помилок']],
        tip: st.bad > 4 ? 'Хитрість: розфокусуй погляд — дивись на колір, а не читай слово.' : 'Мозок не обдуриш! 🎯' });
      g.run(g.end); next();
    },
  };

  // ---------- 🤖 Робот-маршрут: склади програму зі стрілок, повтори = цикл ----------
  const DIRS = { u: [0, -1, '⬆️'], d: [0, 1, '⬇️'], l: [-1, 0, '⬅️'], r: [1, 0, '➡️'] };
  const botLevel = lvl => {
    const N = lvl < 3 ? 5 : 6;
    for (let tries = 0; tries < 400; tries++) {
      const wall = new Set(), cells = N * N, nw = Math.min(Math.round(cells * .32), 3 + lvl * 2);
      while (wall.size < nw) wall.add(rnd(cells));
      const s = rnd(cells); if (wall.has(s)) continue;
      const prev = { [s]: -1 }, dist = { [s]: 0 }, Q = [s];
      while (Q.length) { const c = Q.shift(), x = c % N, y = (c - x) / N;
        for (const k in DIRS) { const nx = x + DIRS[k][0], ny = y + DIRS[k][1], n = ny * N + nx;
          if (nx < 0 || ny < 0 || nx >= N || ny >= N || wall.has(n) || n in dist) continue; dist[n] = dist[c] + 1; prev[n] = [c, k]; Q.push(n); } }
      const far = Object.keys(dist).map(Number).filter(c => dist[c] >= Math.min(3 + lvl, 9));
      if (!far.length) continue;
      const t = pick(far), path = []; for (let c = t; prev[c] !== -1; c = prev[c][0]) path.unshift(prev[c][1]);
      const blocks = path.reduce((a, k) => (a.length && a[a.length - 1][0] === k && a[a.length - 1][1] < 4 ? a[a.length - 1][1]++ : a.push([k, 1]), a), []).length;
      return { N, wall, s, t, limit: lvl < 2 ? 0 : blocks + (lvl < 5 ? 1 : 0) };
    }
    return botLevel(0);
  };
  // перевірка: маршрут BFS справді веде від старту до зірки в межах ліміту
  const botRun = (L, prog) => { let c = L.s; const trail = [];
    for (const [k, n] of prog) for (let i = 0; i < n; i++) { const x = c % L.N + DIRS[k][0], y = Math.floor(c / L.N) + DIRS[k][1], nc = y * L.N + x;
      if (x < 0 || y < 0 || x >= L.N || y >= L.N || L.wall.has(nc)) return { trail, crash: nc, ok: false }; c = nc; trail.push(c); if (c === L.t) return { trail, ok: true }; }
    return { trail, ok: c === L.t }; };
  console.assert([...Array(40)].every((_, i) => { const L = botLevel(i % 8); return L.s !== L.t && !L.wall.has(L.t); }), 'botLevel');
  const tBot = {
    kind: 'bot', pcOnly: false, timed: false, unit: 'рівнів', tiers: [3, 4, 5, 6, 8, 10],
    icon: () => '🤖', title: () => 'Робот-маршрут', sub: 'алгоритми · цикли',
    desc: () => '<div class="ms-legend"><span>🤖 → ⭐</span><span>🧱 стіна</span><span>➡️×3 — цикл</span></div><p>Склади програму для робота стрілками й натисни «▶ Запуск». Натиснеш ту саму стрілку ще раз — вийде повтор <b>×2, ×3</b>, як цикл <code>for</code>. З 3-го рівня кількість блоків обмежена — шукай коротший алгоритм! Є 3 спроби.</p>',
    start(box) {
      const T = this, g = shell(box, T, [['s', 'рівень', 0], ['l', 'спроби', '❤️❤️❤️']], `<div class="tq-bot"><div class="tq-grid" data-grid></div>
        <div class="tq-side"><p class="tq-lim" data-lim></p><div class="tq-prog" data-prog></div>
          <div class="tq-pad">${Object.entries(DIRS).map(([k, d]) => `<button type="button" data-dir="${k}" aria-label="${k}">${d[2]}</button>`).join('')}</div>
          <div class="tq-acts"><button type="button" class="ghost" data-undo>⌫</button><button type="button" class="btn" data-run>▶ Запуск</button></div>
          <p class="tq-msg" data-msg>&nbsp;</p></div></div>`);
      const grid = box.querySelector('[data-grid]'), progEl = box.querySelector('[data-prog]'), lim = box.querySelector('[data-lim]'), msg = box.querySelector('[data-msg]');
      let lvl = 0, lives = 3, L, prog = [], busy = false;
      const drawGrid = (pos = L.s, crash = -1) => { grid.style.setProperty('--n', L.N);
        grid.innerHTML = [...Array(L.N * L.N)].map((_, c) => `<i class="${L.wall.has(c) ? 'w' : ''}${c === crash ? ' boom' : ''}">${L.wall.has(c) ? '🧱' : c === pos ? '🤖' : c === L.t ? '⭐' : ''}</i>`).join(''); };
      const drawProg = () => { progEl.innerHTML = prog.length ? prog.map(([k, n], i) => `<button type="button" data-blk="${i}" title="Прибрати">${DIRS[k][2]}${n > 1 ? `<b>×${n}</b>` : ''}</button>`).join('') : '<span class="muted small">Програма порожня — тисни стрілки</span>';
        lim.innerHTML = L.limit ? `Блоків: <b class="${prog.length > L.limit ? 'over' : ''}">${prog.length}</b> / ${L.limit}` : `Блоків: <b>${prog.length}</b>`; };
      const level = () => { L = botLevel(lvl); prog = []; busy = false; drawGrid(); drawProg(); msg.textContent = `Рівень ${lvl + 1}${L.limit ? ' · вмісти в ' + L.limit + ' блоків' : ''}`; };
      box.querySelector('.tq-pad').addEventListener('click', e => { const b = e.target.closest('[data-dir]'); if (!b || busy || g.done) return;
        const k = b.dataset.dir, last = prog[prog.length - 1]; if (last && last[0] === k && last[1] < 4) last[1]++; else if (prog.length < 14) prog.push([k, 1]); drawProg(); });
      progEl.addEventListener('click', e => { const b = e.target.closest('[data-blk]'); if (!b || busy) return; prog.splice(+b.dataset.blk, 1); drawProg(); });
      box.querySelector('[data-undo]').onclick = () => { if (busy) return; const last = prog[prog.length - 1]; if (last && last[1] > 1) last[1]--; else prog.pop(); drawProg(); };
      box.querySelector('[data-run]').onclick = () => {
        if (busy || g.done || !prog.length) return;
        if (L.limit && prog.length > L.limit) { msg.textContent = `✋ Забагато блоків: об'єднуй однакові кроки в повтори (×2, ×3)`; shake(lim); return; }
        busy = true; const r = botRun(L, prog);
        r.trail.forEach((c, i) => g.later(() => drawGrid(c), 260 * (i + 1)));
        g.later(() => {
          if (r.ok) { lvl++; g.set('s', lvl); msg.textContent = '🎉 Робот дійшов! Наступний рівень…'; g.later(level, 900); return; }
          drawGrid(r.trail[r.trail.length - 1] ?? L.s, r.crash ?? -1); lives--; g.set('l', '❤️'.repeat(lives) || '—'); shake(grid);
          msg.textContent = r.crash != null ? '💥 Бум! Робот врізався. Виправ програму' : '🤔 Програма скінчилась, а зірки нема';
          if (!lives) return g.later(() => g.end(true), 1000);
          g.later(() => { busy = false; drawGrid(); }, 900);
        }, 260 * (r.trail.length + 1));
      };
      g.end = full => result(box, T, g, { score: lvl, full, stats: [[lvl, 'рівнів'], ['❤️'.repeat(lives) || '—', 'спроби']],
        tip: lvl < 4 ? 'Підказка: спершу порахуй клітинки до повороту, а тоді натискай стрілку стільки ж разів.' : 'Справжній програміст роботів! 🤖' });
      level();
    },
  };

  // ---------- 💻 Що виведе код? (Python) ----------
  const outQ = () => {
    const r = (a, b) => a + rnd(b - a + 1), W = ['кіт', 'код', 'гра', 'сир', 'ліс', 'мяч'];
    const G = [
      () => { const a = r(2, 9), b = r(2, 9); return [`a = ${a}\nb = ${b}\nprint(a + b * 2)`, a + b * 2, [(a + b) * 2, a + b, a * b + 2]]; },
      () => { const a = r(2, 9), b = r(1, 5); return [`x = ${a}\nx += ${b}\nx *= 2\nprint(x)`, (a + b) * 2, [a + b * 2, a * 2 + b, a + b]]; },
      () => { const w = pick(W), n = r(2, 4); return [`print("${w}" * ${n})`, w.repeat(n), [`${w} * ${n}`, w.repeat(n - 1), w + n]]; },
      () => { const n = r(3, 6); return [`s = 0\nfor i in range(${n}):\n    s += i\nprint(s)`, n * (n - 1) / 2, [n * (n + 1) / 2, n, n - 1]]; },
      () => { const a = r(10, 29), b = r(3, 6); return [`print(${a} // ${b}, ${a} % ${b})`, `${Math.floor(a / b)} ${a % b}`, [`${(a / b).toFixed(1)} ${a % b}`, `${a % b} ${Math.floor(a / b)}`, `${Math.floor(a / b) + 1} ${a % b}`]]; },
      () => { const w = pick(['Привіт', 'Python', 'Balan', 'Монета', 'Код']); return [`print(len("${w}"))`, w.length, [w.length + 1, w.length - 1, `"${w}"`]]; },
      () => { const L = [r(1, 9), r(10, 19), r(20, 29), r(30, 39)], i = r(0, 3); return [`nums = [${L.join(', ')}]\nprint(nums[${i}])`, L[i], [L[(i + 1) % 4], L[(i + 3) % 4], i]]; },
      () => { const L = [r(1, 9), r(10, 19), r(20, 29)]; return [`nums = [${L.join(', ')}]\nprint(nums[-1])`, L[2], [L[0], L[1], 'помилка']]; },
      () => { const a = r(1, 9), b = r(1, 9); return [`a = ${a}\nb = ${b}\nif a > b:\n    print("A")\nelse:\n    print("B")`, a > b ? 'A' : 'B', [a > b ? 'B' : 'A', 'A B', 'нічого']]; },
      () => { const x = r(1, 7); return [`x = ${x}\nprint(x > 2 and x < 5)`, x > 2 && x < 5 ? 'True' : 'False', [x > 2 && x < 5 ? 'False' : 'True', 'None', x]]; },
      () => { const w = pick(['Python', 'Привіт', 'Робот']); return [`word = "${w}"\nprint(word[0] + word[-1])`, w[0] + w[w.length - 1], [w[0] + w[w.length - 2], w[1] + w[w.length - 1], w.slice(0, 2)]]; },
      () => { const n = r(2, 4); return [`i = 0\nwhile i < ${n * 3}:\n    i += ${n}\nprint(i)`, n * 3, [n * 3 - n, n * 3 + n, n]]; },
      () => { const a = r(2, 6); return [`def f(x):\n    return x * x\nprint(f(${a}) + 1)`, a * a + 1, [a * a, (a + 1) * (a + 1), a * 2 + 1]]; },
    ];
    const [code, ans, wrong] = pick(G)(), s = new Set([String(ans)]);
    wrong.forEach(w => s.add(String(w))); let k = 0; while (s.size < 4 && k++ < 20) s.add(isNaN(+ans) ? pick(['помилка', 'None', String(ans) + String(ans)]) : String(+ans + k));
    return { code, ans: String(ans), opts: shuffle([...s].slice(0, 4)) };
  };
  window.trOutQ = outQ; // для автотесту: відповіді звіряються зі справжнім Python
  const tOut = {
    kind: 'out', pcOnly: false, timed: true, unit: 'правильно', tiers: [4, 6, 8, 10, 12, 15],
    icon: () => '💻', title: () => 'Що виведе код?', sub: 'Python · логіка',
    desc: () => '<p>Прочитай маленьку програму на Python і вгадай, що вона надрукує. Змінні, цикли, списки, умови й функції. Правильно — +1, помилка — −1. Читай уважно, як компʼютер: рядок за рядком!</p>',
    start(box) {
      const T = this, g = shell(box, T, [['s', 'очок', 0], ['b', 'помилок', 0]], '<pre class="tq-code"><code data-q></code></pre><div class="tq-opts" data-opts></div><p class="tq-msg" data-msg>&nbsp;</p>');
      const st = { ok: 0, bad: 0 }, q = box.querySelector('[data-q]'), opts = box.querySelector('[data-opts]'), msg = box.querySelector('[data-msg]');
      let cur0, lock = false;
      const next = () => { if (g.done) return; lock = false; cur0 = outQ(); q.textContent = cur0.code; opts.innerHTML = optsHtml(cur0.opts); msg.innerHTML = '&nbsp;'; };
      quiz(box, g, b => {
        if (lock) return; lock = true; const right = b.dataset.v === cur0.ans;
        if (right) { st.ok++; b.classList.add('ok'); msg.textContent = '✅ Так!'; }
        else { st.bad++; b.classList.add('no'); [...opts.children].find(x => x.dataset.v === cur0.ans)?.classList.add('ok'); msg.textContent = `❌ Компʼютер надрукує: ${cur0.ans}`; shake(opts); }
        g.set('s', Math.max(0, st.ok - st.bad)); g.set('b', st.bad);
        g.later(next, right ? 600 : 1800);
      });
      g.end = full => result(box, T, g, { score: Math.max(0, st.ok - st.bad), full, stats: [[st.ok, 'правильно'], [st.bad, 'помилок']],
        tip: st.bad > 2 ? 'Підказка: виконуй програму на папірці — записуй, яке значення в кожній змінній.' : 'Ти думаєш як інтерпретатор Python! 🐍' });
      g.run(g.end); next();
    },
  };

  // ---------- 💡 Двійковий код: увімкни лампочки, щоб сума дорівнювала числу ----------
  const tBin = {
    kind: 'bin', pcOnly: false, timed: true, unit: 'чисел', tiers: [4, 6, 8, 10, 13, 16],
    icon: () => '💡', title: () => 'Двійковий код', sub: 'як думає компʼютер',
    desc: () => '<div class="ms-legend"><span>💡16 💡8 💡4 💡2 💡1</span><span>13 = 8 + 4 + 1 → 01101</span></div><p>Компʼютер зберігає числа нулями й одиницями. Кожна лампочка має свою вагу. Вмикай лампочки, щоб їхня сума дорівнювала числу на екрані! Після 5 чисел зʼявиться ще одна лампочка — 32.</p>',
    start(box) {
      const T = this, g = shell(box, T, [['s', 'чисел', 0]], '<div class="tq-card"><p class="tq-q" data-q></p><p class="tq-bits" data-bits></p></div><div class="tq-bulbs" data-bulbs></div>');
      const q = box.querySelector('[data-q]'), bitsEl = box.querySelector('[data-bits]'), bulbs = box.querySelector('[data-bulbs]');
      let n = 0, target = 0, on = [], lock = false;
      const W = () => (n >= 5 ? [32, 16, 8, 4, 2, 1] : [16, 8, 4, 2, 1]);
      const sum = () => W().reduce((a, w, i) => a + (on[i] ? w : 0), 0);
      const draw = () => { const s = sum(); bulbs.innerHTML = W().map((w, i) => `<button type="button" class="tq-bulb${on[i] ? ' on' : ''}" data-b="${i}"><span>💡</span><b>${w}</b><small>${on[i] ? 1 : 0}</small></button>`).join('');
        bitsEl.innerHTML = `Зараз: <b class="${s > target ? 'over' : ''}">${s}</b> · код <code>${W().map((_, i) => (on[i] ? 1 : 0)).join('')}</code>`; };
      const next = () => { if (g.done) return; lock = false; const max = n >= 5 ? 63 : 31; let t; do t = 1 + rnd(max); while (t === target); target = t; on = W().map(() => 0); q.textContent = target; draw(); };
      bulbs.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b || lock || g.done || !e.isTrusted) return;
        on[+b.dataset.b] ^= 1; draw();
        if (sum() === target) { lock = true; n++; g.set('s', n); bulbs.classList.add('win'); g.later(() => { bulbs.classList.remove('win'); next(); }, 500); } });
      g.end = full => result(box, T, g, { score: n, full, stats: [[n, 'чисел']], tip: n < 8 ? 'Хитрість: починай з найбільшої лампочки, яка ще влазить у число.' : 'Ти говориш мовою компʼютера! 0️⃣1️⃣' });
      g.run(g.end); next();
    },
  };

  // ---------- Меню ----------
  const LIST = [
    { kind: 'typ', icon: () => '⌨️', title: () => 'Друк', sub: 'клавіатура · швидкість', pcOnly: true, box: tab.querySelector('[data-trainer-box="typ"]') },
    tKeys, tClick, tDrag, tBug, tMem, tMath, tClr, tBot, tOut, tBin,
  ];
  const boxes = tab.querySelector('#trBoxes');
  LIST.forEach(T => { if (!T.box) { T.box = document.createElement('div'); T.box.dataset.trainerBox = T.kind; T.box.hidden = true; boxes.appendChild(T.box); } });
  const cur = { kind: '', game: null };
  const pickEl = tab.querySelector('.tr-pick');
  const drawPick = () => {
    pickEl.innerHTML = LIST.map(T => {
      const s = P()?.state(T.kind), off = T.pcOnly && !window.trOnPc, xp = s === 'done' ? P().xpToday(T.kind) : 0;
      return `<button type="button" data-trainer="${T.kind}" class="${T.kind === cur.kind ? 'on' : ''}${off ? ' off' : ''}"><span>${T.icon()}</span><b>${T.title()}</b><small>${T.sub}</small>
        <em class="${xp ? 'got' : ''}">${xp ? `✅ +${xp}` : off ? '💻' : '+5…10'}</em></button>`;
    }).join('');
  };
  const show = kind => {
    if (cur.game && cur.kind !== kind) { cur.game.stop(); cur.game = null; }
    cur.kind = kind; drawPick();
    LIST.forEach(T => { T.box.hidden = T.kind !== kind; });
    const T = LIST.find(x => x.kind === kind);
    if (T.kind !== 'typ' && !cur.game) cur.res = '', T.pcOnly && !window.trOnPc ? window.trPcNotice(T.box) : intro(T.box, T);
    try { localStorage.setItem('rozklad-trainer', kind); } catch {}
  };
  pickEl.addEventListener('click', e => { const b = e.target.closest('[data-trainer]'); if (b) show(b.dataset.trainer); });
  window.typRefresh?.push(() => { drawPick(); const T = LIST.find(x => x.kind === cur.kind); if (T && T.kind !== 'typ' && !cur.game && cur.res !== T.kind && !(T.pcOnly && !window.trOnPc)) intro(T.box, T); });
  // кабінет сховали (інша вкладка) — гру зупиняємо, щоб клавіші не перехоплювались
  new MutationObserver(() => { if (tab.hidden && cur.game) { cur.game.stop(); cur.game = null; show(cur.kind); } }).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
  let saved = ''; try { saved = localStorage.getItem('rozklad-trainer') || ''; } catch {}
  const first = LIST.find(T => T.kind === saved && !(T.pcOnly && !window.trOnPc)) || LIST.find(T => !(T.pcOnly && !window.trOnPc));
  show(first.kind);
})();
