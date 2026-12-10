// ⌨️ Тренажер друку: свій текст або готовий (укр / англ / рос), час 1–20 хв, швидкість і точність наживо.
(() => {
  const SAMPLES = {
    uk: [
      'Сонце піднялося над містом, і вулиці поволі наповнилися людьми. Хтось поспішав на роботу, хтось вигулював собаку, а діти з рюкзаками бігли до школи. На розі пахло свіжою кавою й гарячими булочками.',
      'Програміст пише код так само, як письменник пише книжку: спершу задум, потім чернетка, а далі довга й уважна редакція. Кожен рядок має бути зрозумілим не лише компʼютеру, а й людині, яка читатиме його завтра.',
      'Щоб друкувати швидко, не дивися на клавіатуру. Тримай пальці на основному ряду, а мізинці — на крайніх клавішах. Спочатку точність, потім швидкість: помилки забирають більше часу, ніж повільний, але правильний темп.',
    ],
    en: [
      'The quick brown fox jumps over the lazy dog. This sentence uses every letter of the English alphabet, which makes it a classic choice for typing practice and font previews.',
      'Learning to type without looking at the keyboard takes patience. Keep your fingers on the home row, breathe calmly, and focus on accuracy first. Speed will come naturally with practice.',
      'A good programmer reads code more often than writing it. Clear names, small functions and honest comments make a project easier to change, and change is the only constant in software.',
    ],
    ru: [
      'Утро выдалось тихим и солнечным. На подоконнике грелся кот, в чайнике закипала вода, а за окном лениво шумел дождь, который никак не мог решить, закончиться ему или нет.',
      'Чтобы печатать быстро, нужно перестать смотреть на клавиатуру. Пальцы лежат на основном ряду, спина прямая, а внимание — на тексте. Сначала точность, потом скорость.',
      'Хороший код похож на хорошую книгу: его приятно читать, в нём понятны имена героев, а каждая глава делает ровно одну вещь и делает её хорошо.',
    ],
  };
  const LANG = { uk: 'Українська', en: 'English', ru: 'Русский' };
  const KEY = 'rozklad-typing';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
  const store = o => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...o })); } catch {} };
  const escH = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  // однакові на клавіатурі символи зводимо до одного: апострофи, лапки, тире, три крапки, нерозривні пробіли
  const norm = s => s.replace(/[’‘ʼ`´]/g, "'").replace(/[“”„«»]/g, '"').replace(/[–—−]/g, '-')
    .replace(/…/g, '...').replace(/[   ]/g, ' ').replace(/\s+/g, ' ').trim();
  const guessLang = s => { const cyr = (s.match(/[а-яёіїєґ]/gi) || []).length, lat = (s.match(/[a-z]/gi) || []).length;
    return lat > cyr ? 'en' : /[ыэъё]/i.test(s) && !/[іїєґ]/i.test(s) ? 'ru' : 'uk'; };
  const fmtT = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  function mount(host) {
    let st = load(), lang = st.lang || 'uk', mins = st.mins || 1, run = null;
    const setup = () => {
      clearInterval(run?.tick); run = null;
      const hist = (load().hist || []).slice(0, 8);
      const best = hist.reduce((b, h) => (h.cpm > (b?.cpm || 0) ? h : b), null);
      host.innerHTML = `<div class="ty">
        <div class="ty-head"><h3>⌨️ Тренажер друку</h3>${best ? `<span class="ty-best">🏆 Рекорд: <b>${best.cpm}</b> зн/хв · ${best.acc}%</span>` : ''}</div>
        <div class="ty-set">
          <div class="ty-seg" role="radiogroup" aria-label="Мова">${Object.entries(LANG).map(([k, v]) => `<button type="button" data-tylang="${k}" class="${k === lang ? 'on' : ''}">${v}</button>`).join('')}</div>
          <label class="ty-time">Час: <b id="tyMinL">${mins} хв</b><input type="range" min="1" max="20" step="1" value="${mins}" id="tyMin" aria-label="Тривалість, хвилин"></label>
        </div>
        <label class="ty-lbl">Текст для друку <small>— вставте свій або залиште порожнім, тоді буде готовий текст обраною мовою</small>
          <textarea id="tyText" rows="5" maxlength="20000" placeholder="Вставте сюди текст (Ctrl+V)…">${escH(st.text || '')}</textarea></label>
        <div class="ty-acts"><button type="button" class="btn" id="tyGo">▶ Почати</button><button type="button" class="ghost" id="tySample">🎲 Готовий текст</button></div>
        ${hist.length ? `<div class="ty-hist"><p class="label">Останні спроби</p>${hist.map(h => `<div class="ty-hrow"><span>${new Date(h.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })} · ${LANG[h.lang] || h.lang} · ${h.mins} хв</span><b>${h.cpm} зн/хв</b><span>${h.wpm} сл/хв</span><span class="${h.acc >= 95 ? 'ok' : h.acc >= 85 ? '' : 'bad'}">${h.acc}%</span></div>`).join('')}</div>` : ''}
      </div>`;
      const ta = host.querySelector('#tyText'), rng = host.querySelector('#tyMin');
      ta.oninput = () => store({ text: ta.value });
      rng.oninput = () => { mins = +rng.value; host.querySelector('#tyMinL').textContent = mins + ' хв'; store({ mins }); };
      host.querySelectorAll('[data-tylang]').forEach(b => b.onclick = () => { lang = b.dataset.tylang; store({ lang }); host.querySelectorAll('[data-tylang]').forEach(x => x.classList.toggle('on', x === b)); });
      host.querySelector('#tySample').onclick = () => { const arr = SAMPLES[lang]; ta.value = arr[Math.floor(Math.random() * arr.length)]; store({ text: ta.value }); };
      host.querySelector('#tyGo').onclick = () => {
        const own = norm(ta.value), src = own || SAMPLES[lang].join(' ');
        if (src.length < 5) return;
        start(src, own ? guessLang(own) : lang);
      };
    };

    function start(src, tlang) {
      const total = mins * 60;
      run = { src, tlang, text: src, pos: 0, typed: [], errs: 0, keys: 0, left: total, startAt: 0, tick: 0 };
      host.innerHTML = `<div class="ty ty-run">
        <div class="ty-stats"><div><b id="tyT">${fmtT(total)}</b><small>залишилось</small></div><div><b id="tyCpm">0</b><small>зн/хв</small></div><div><b id="tyWpm">0</b><small>сл/хв</small></div><div><b id="tyAcc">100%</b><small>точність</small></div></div>
        <div class="ty-bar"><i id="tyBar"></i></div>
        <div class="ty-box" id="tyBox" tabindex="0" aria-label="Текст для друку"><div class="ty-txt" id="tyTxt"></div></div>
        <p class="ty-hint" id="tyHint">Почніть друкувати — час піде з першої літери. ${LANG[tlang] ? `Розкладка: <b>${LANG[tlang]}</b>.` : ''}</p>
        <input id="tyIn" class="ty-in" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Поле для друку">
        <div class="ty-acts"><button type="button" class="ghost" id="tyStop">■ Завершити</button><button type="button" class="ghost" id="tyAgain">↺ Заново</button></div>
      </div>`;
      const txt = host.querySelector('#tyTxt'), inp = host.querySelector('#tyIn'), box = host.querySelector('#tyBox');
      const paint = () => { // показуємо вікно навколо курсора — швидко навіть для довгих текстів
        const from = Math.max(0, run.pos - 400), to = Math.min(run.text.length, run.pos + 600);
        let h = '';
        for (let i = from; i < to; i++) {
          const ch = run.text[i], cls = i < run.pos ? (run.typed[i] ? 'ok' : 'fix') : i === run.pos ? (run.miss ? 'cur miss' : 'cur') : '';
          h += `<span${cls ? ` class="${cls}"` : ''}>${ch === ' ' ? ' ' : escH(ch)}</span>`;
        }
        txt.innerHTML = h;
        const cur = txt.querySelector('.cur'); if (cur) box.scrollTop = cur.offsetTop - box.clientHeight / 3;
      };
      const stats = () => {
        const el = run.startAt ? Math.max(1, (Date.now() - run.startAt) / 1000) : 1, good = run.pos; // курсор іде далі лише після правильної літери
        const cpm = Math.round(good / el * 60), wpm = Math.round(cpm / 5), acc = run.keys ? Math.max(0, Math.round((run.keys - run.errs) / run.keys * 100)) : 100;
        return { cpm, wpm, acc, good };
      };
      const upd = () => { const s = stats(); host.querySelector('#tyCpm').textContent = s.cpm; host.querySelector('#tyWpm').textContent = s.wpm; host.querySelector('#tyAcc').textContent = s.acc + '%'; };
      const finish = () => {
        if (!run || run.done) return; run.done = true; clearInterval(run.tick);
        const s = stats(), usedMin = run.startAt ? Math.max(1, Math.round((Date.now() - run.startAt) / 60000)) : mins;
        if (run.keys > 10) { const hist = [{ at: Date.now(), lang: run.tlang, mins: usedMin, cpm: s.cpm, wpm: s.wpm, acc: s.acc }, ...(load().hist || [])].slice(0, 30); store({ hist }); }
        const prevBest = (load().hist || []).slice(1).reduce((m, h) => Math.max(m, h.cpm), 0);
        host.querySelector('.ty-run').innerHTML = `<div class="ty-res">
          <p class="ty-res-big">${s.cpm} <small>зн/хв</small></p>
          ${run.keys > 10 && s.cpm > prevBest && prevBest ? '<p class="ty-rec">🏆 Новий рекорд!</p>' : ''}
          <div class="ty-stats"><div><b>${s.wpm}</b><small>слів/хв</small></div><div><b>${s.acc}%</b><small>точність</small></div><div><b>${run.errs}</b><small>помилок</small></div><div><b>${s.good}</b><small>знаків</small></div></div>
          <p class="muted small">${s.acc < 90 ? 'Порада: сповільнись трохи — менше помилок дасть більшу швидкість.' : s.cpm < 150 ? 'Гарний старт! Тренуйся щодня по кілька хвилин.' : 'Чудовий результат! 🔥'}</p>
          <div class="ty-acts"><button type="button" class="btn" id="tyAgain2">↺ Ще раз</button><button type="button" class="ghost" id="tyBack">⚙️ Інший текст чи час</button></div></div>`;
        host.querySelector('#tyAgain2').onclick = () => start(run.src, run.tlang);
        host.querySelector('#tyBack').onclick = setup;
      };
      const tickF = () => {
        run.left = Math.max(0, mins * 60 - Math.floor((Date.now() - run.startAt) / 1000));
        host.querySelector('#tyT').textContent = fmtT(run.left);
        host.querySelector('#tyBar').style.width = (100 - run.left / (mins * 60) * 100) + '%';
        upd(); if (!run.left) finish();
      };
      const wrongLayout = ch => run.tlang !== 'en' ? /[a-z]/i.test(ch) && /[а-яёіїєґ]/i.test(run.text[run.pos] || '') : /[а-яёіїєґ]/i.test(ch);
      // input-подія працює і з фізичною клавіатурою, і з екранною на телефоні. У полі завжди лежить невидимий маркер:
      // його зникнення = Backspace (екранні клавіатури Android не повідомляють keydown для Backspace)
      const MARK = '​', reset = () => { inp.value = MARK; inp.setSelectionRange(1, 1); };
      // помилка не пропускається: курсор чекає правильну літеру, тож Backspace лише прибирає червоне підсвічування
      const back = () => { if (run.miss && !run.done) { run.miss = ''; paint(); } };
      const say = (ch) => ch === ' ' ? 'пробіл' : `«${escH(ch)}»`;
      inp.addEventListener('input', e => {
        if (run.done) return reset();
        const v = inp.value;
        if (e.inputType?.startsWith('delete') || !v.includes(MARK)) { reset(); return back(); }
        reset();
        for (const raw of v.replace(MARK, '')) {
          const ch = /\s/.test(raw) ? ' ' : norm(raw);
          if (!run.startAt) { run.startAt = Date.now(); run.tick = setInterval(tickF, 250); host.querySelector('#tyHint').textContent = 'Помилився — курсор зачекає, доки не надрукуєш правильну літеру. Esc — завершити.'; }
          const ok = ch === run.text[run.pos]; run.keys++;
          if (ok) { run.typed[run.pos] = !run.miss; run.pos++; run.miss = ''; box.classList.remove('shake'); host.querySelector('#tyHint').textContent = 'Esc — завершити.'; }
          else { run.errs++; run.miss = ch; host.querySelector('#tyHint').innerHTML = `✋ Помилка: натиснуто ${say(ch)}, а треба ${say(run.text[run.pos])}. Точність падає з кожною помилкою.`; box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
          if (!ok && wrongLayout(ch)) host.querySelector('#tyHint').innerHTML = `⚠️ Схоже, увімкнена не та розкладка — перемкніть на <b>${{ uk: 'українську', en: 'англійську', ru: 'російську' }[run.tlang]}</b> (Alt+Shift / Win+Space).`;
          if (run.pos >= run.text.length) run.text += ' ' + run.src; // текст закінчився — продовжуємо по колу, доки не вийде час
        }
        paint(); upd();
      });
      inp.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.preventDefault(); finish(); }
        if (e.key === 'Backspace') { e.preventDefault(); back(); }
      });
      box.onclick = () => inp.focus();
      reset();
      host.querySelector('#tyStop').onclick = finish;
      host.querySelector('#tyAgain').onclick = () => start(src, tlang);
      paint(); setTimeout(() => inp.focus(), 30);
    }
    setup();
  }
  document.querySelectorAll('[data-typing]').forEach(mount);
})();
