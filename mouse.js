// ❄️ Тренажер мишки «Сніжки»: влучай у сніговиків, не чіпай пінгвінів. 1 хвилина, точність і швидкість реакції.
// Плюс перемикач тренажерів у вкладці «🎯 Тренажери» (друк / сніжки / …).
(() => {
  const KEY = 'rozklad-mouse', ROUND = 60;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
  const store = o => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...o })); } catch {} };
  // ціль: сніговик +1, подарунок (маленький і швидкий) +3, пінгвін — не чіпати: −2
  const KINDS = [{ k: 'man', e: '⛄', pts: 1, w: 74 }, { k: 'gift', e: '🎁', pts: 3, w: 12 }, { k: 'peng', e: '🐧', pts: -2, w: 14 }];
  const pickKind = () => { let r = Math.random() * 100; for (const x of KINDS) { if ((r -= x.w) < 0) return x; } return KINDS[0]; };

  function mount(host) {
    const P = host.closest('#tab-me-typing') ? window.msPrize : null; // приз — лише в кабінеті учня
    let run = null;
    if (P) window.typRefresh?.push(() => { if (!run) setup(); });

    function setup() {
      if (run) { clearInterval(run.tick); clearTimeout(run.spawnT); }
      run = null;
      const hist = (load().hist || []).slice(0, 6), best = hist.reduce((m, h) => Math.max(m, h.score), 0), s = P?.state();
      host.innerHTML = `<div class="ms">
        <div class="ty-head"><h3>❄️ Сніжки — тренажер мишки</h3>${best ? `<span class="ty-best">🏆 Рекорд: <b>${best}</b> очок</span>` : ''}</div>
        <div class="ms-intro">
          <div class="ms-legend"><span><b>⛄</b> влучи — +1</span><span><b>🎁</b> швидкий — +3</span><span><b>🐧</b> не чіпай — −2</span></div>
          <p>Клацай мишкою по цілях якомога швидше й точніше. Промах повз ціль знижує точність. Що далі — то менші й швидші цілі!</p>
          ${P ? `<p class="ty-prize-st ${s}">${s === 'done' ? '✅ Сьогоднішній приз уже отримано — тренуйся далі!' : s === 'ready' ? `🏆 Набери <b>${P.min}+ очок</b> з точністю від <b>${P.acc}%</b> — отримаєш <b>+${P.xp} XP</b> (раз на день)` : '⏳ Завантаження кабінету…'}</p>` : ''}
        </div>
        <div class="ty-acts"><button type="button" class="btn" id="msGo">▶ Почати (1 хв)</button></div>
        ${hist.length ? `<div class="ty-hist"><p class="label">Останні спроби</p>${hist.map(h => `<div class="ty-hrow"><span>${new Date(h.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })}</span><b>${h.score} очок</b><span>${h.react} мс</span><span class="${h.acc >= 85 ? 'ok' : h.acc >= 70 ? '' : 'bad'}">${h.acc}%</span></div>`).join('')}</div>` : ''}
      </div>`;
      host.querySelector('#msGo').onclick = start;
    }

    function start() {
      run = { score: 0, hits: 0, miss: 0, lost: 0, react: [], left: ROUND, startAt: Date.now(), tick: 0, spawnT: 0, done: false };
      host.innerHTML = `<div class="ms ms-run">
        <div class="ty-stats"><div><b id="msT">1:00</b><small>залишилось</small></div><div><b id="msS">0</b><small>очок</small></div><div><b id="msA">100%</b><small>точність</small></div><div><b id="msR">—</b><small>реакція</small></div></div>
        <div class="ty-bar"><i id="msBar"></i></div>
        <div class="ms-arena" id="msArena" aria-label="Поле гри"><div class="ms-ground"></div></div>
        <div class="ty-acts"><button type="button" class="ghost" id="msStop">■ Завершити</button></div>
      </div>`;
      const arena = host.querySelector('#msArena');
      const stats = () => {
        const shots = run.hits + run.miss, acc = shots ? Math.round(run.hits / shots * 100) : 100;
        const react = run.react.length ? Math.round(run.react.reduce((a, b) => a + b, 0) / run.react.length) : 0;
        return { acc, react };
      };
      const upd = () => {
        const s = stats();
        host.querySelector('#msS').textContent = run.score;
        host.querySelector('#msA').textContent = s.acc + '%';
        host.querySelector('#msR').textContent = s.react ? s.react + ' мс' : '—';
      };
      // складність росте з часом: цілі менші й живуть коротше
      const prog = () => Math.min(1, (Date.now() - run.startAt) / (ROUND * 1000));
      const spawn = () => {
        if (run.done) return;
        if (arena.querySelectorAll('.ms-t:not(.gone)').length < 3) {
          const K = pickKind(), p = prog(), size = Math.round((K.k === 'gift' ? 46 : 70) - p * 22);
          const life = (K.k === 'gift' ? 1300 : 2400) - p * 900;
          const W = arena.clientWidth, H = arena.clientHeight - 40;
          const t = document.createElement('button');
          t.type = 'button'; t.className = 'ms-t ms-' + K.k; t.textContent = K.e; t.tabIndex = -1;
          t.style.cssText = `width:${size}px;height:${size}px;font-size:${Math.round(size * .78)}px;left:${Math.round(Math.random() * (W - size))}px;top:${Math.round(Math.random() * (H - size))}px`;
          t._k = K; t._born = Date.now();
          t._die = setTimeout(() => { if (t.classList.contains('gone')) return; t.classList.add('gone'); if (K.pts > 0) run.lost++; setTimeout(() => t.remove(), 250); }, life);
          arena.appendChild(t);
        }
        run.spawnT = setTimeout(spawn, 650 - prog() * 280);
      };
      const throwBall = (x, y, hit) => { // сніжка летить знизу по центру в точку кліку
        const b = document.createElement('i'); b.className = 'ms-ball';
        b.style.left = x + 'px'; b.style.top = y + 'px';
        arena.appendChild(b);
        const sx = arena.clientWidth / 2 - x, sy = arena.clientHeight - y;
        const a = b.animate([{ transform: `translate(${sx}px, ${sy}px) scale(1.6)` }, { transform: 'translate(0, 0) scale(.8)' }], { duration: 160, easing: 'ease-out' });
        a.onfinish = () => {
          b.remove();
          const s = document.createElement('i'); s.className = 'ms-splat' + (hit ? ' hit' : '');
          s.style.left = x + 'px'; s.style.top = y + 'px'; arena.appendChild(s);
          setTimeout(() => s.remove(), 450);
        };
      };
      const pop = (x, y, txt, cls) => {
        const f = document.createElement('b'); f.className = 'ms-pop ' + cls; f.textContent = txt;
        f.style.left = x + 'px'; f.style.top = y + 'px'; arena.appendChild(f);
        setTimeout(() => f.remove(), 700);
      };
      arena.addEventListener('pointerdown', e => {
        if (run.done || !e.isTrusted || e.button > 0) return; // лише справжні кліки, не скрипти
        e.preventDefault();
        const r = arena.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        const t = e.target.closest('.ms-t');
        if (t && !t.classList.contains('gone')) {
          clearTimeout(t._die); t.classList.add('gone', 'hit'); setTimeout(() => t.remove(), 250);
          const K = t._k; run.score = Math.max(0, run.score + K.pts);
          if (K.pts > 0) { run.hits++; run.react.push(Date.now() - t._born); pop(x, y, '+' + K.pts, 'up'); }
          else { run.miss++; pop(x, y, K.pts, 'down'); arena.classList.remove('oops'); void arena.offsetWidth; arena.classList.add('oops'); }
          throwBall(x, y, K.pts > 0);
        } else { run.miss++; throwBall(x, y, false); }
        upd();
      });
      arena.addEventListener('contextmenu', e => e.preventDefault());
      const finish = (full = false) => {
        if (run.done) return; run.done = true; clearInterval(run.tick); clearTimeout(run.spawnT);
        const s = stats(), shots = run.hits + run.miss;
        if (shots > 5) store({ hist: [{ at: Date.now(), score: run.score, acc: s.acc, react: s.react }, ...(load().hist || [])].slice(0, 30) });
        const prevBest = (load().hist || []).slice(1).reduce((m, h) => Math.max(m, h.score), 0);
        const canWin = P && full && run.score >= P.min && s.acc >= P.acc;
        host.querySelector('.ms-run').innerHTML = `<div class="ty-res">
          <p class="ty-res-big">${run.score} <small>очок</small></p>
          ${shots > 5 && run.score > prevBest && prevBest ? '<p class="ty-rec">🏆 Новий рекорд!</p>' : ''}
          <div class="ty-stats"><div><b>${run.hits}</b><small>влучань</small></div><div><b>${s.acc}%</b><small>точність</small></div><div><b>${s.react ? s.react + ' мс' : '—'}</b><small>реакція</small></div><div><b>${run.lost}</b><small>втекло</small></div></div>
          ${P ? `<p class="ty-prize-res" id="msPrizeRes">${!full ? '⏹ Завершено достроково — на приз рахується лише повна хвилина.'
            : run.score < P.min ? `Майже! Треба ${P.min} очок, у тебе ${run.score}. Ще раз? 💪`
            : s.acc < P.acc ? `Очок вистачає, але точність ${s.acc}% — треба від ${P.acc}%. Цілься уважніше 🎯`
            : P.state() === 'done' ? `🔥 ${run.score} очок! Сьогоднішній приз уже отримано — завтра можна знову.` : '⏳ Зараховую приз…'}</p>` : ''}
          <p class="muted small">${s.acc < 70 ? 'Порада: не клацай навмання — кожен промах знижує точність.' : s.react > 900 ? 'Порада: тримай руку на мишці розслабленою — так реакція швидша.' : 'Чудово! 🔥'}</p>
          <div class="ty-acts"><button type="button" class="btn" id="msAgain">↺ Ще раз</button><button type="button" class="ghost" id="msBack">‹ Назад</button></div></div>`;
        host.querySelector('#msAgain').onclick = start;
        host.querySelector('#msBack').onclick = setup;
        if (canWin && P.state() === 'ready') P.claim({ score: run.score, acc: s.acc }).then(ok => {
          const el = host.querySelector('#msPrizeRes'); if (!el) return;
          el.innerHTML = ok ? `🎉 Приз! <b>+${P.xp} XP</b> зараховано. Завтра — нова спроба.` : 'Не вдалося зарахувати — перевір інтернет і спробуй ще раз.';
          if (ok) el.classList.add('won');
        });
      };
      run.tick = setInterval(() => {
        run.left = Math.max(0, ROUND - Math.floor((Date.now() - run.startAt) / 1000));
        host.querySelector('#msT').textContent = `${Math.floor(run.left / 60)}:${String(run.left % 60).padStart(2, '0')}`;
        host.querySelector('#msBar').style.width = (100 - run.left / ROUND * 100) + '%';
        if (!run.left) finish(true);
      }, 250);
      host.querySelector('#msStop').onclick = () => finish();
      spawn();
    }
    setup();
  }

  // Перемикач тренажерів: кнопки [data-trainer] показують блок [data-trainer-box] з тією ж назвою
  document.querySelectorAll('.tr-pick').forEach(pick => {
    const tab = pick.parentElement, keyT = 'rozklad-trainer';
    const show = name => {
      pick.querySelectorAll('[data-trainer]').forEach(b => b.classList.toggle('on', b.dataset.trainer === name));
      tab.querySelectorAll('[data-trainer-box]').forEach(x => x.hidden = x.dataset.trainerBox !== name);
      try { localStorage.setItem(keyT, name); } catch {}
    };
    pick.addEventListener('click', e => { const b = e.target.closest('[data-trainer]'); if (b) show(b.dataset.trainer); });
    let saved = 'typing'; try { saved = localStorage.getItem(keyT) || 'typing'; } catch {}
    show(pick.querySelector(`[data-trainer="${saved}"]`) ? saved : 'typing');
  });
  document.querySelectorAll('[data-mouse]').forEach(mount);
})();
