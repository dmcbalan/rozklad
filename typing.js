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
  const LANG = { uk: 'Українська', en: 'English', ru: 'Русский', code: '</> Код' };
  // Рядки коду: режим «Код» у друці й тренажер «Знайди помилку» (trainers.js)
  const CODE = window.CODE_LINES = [
    'print("Hello, world!")', 'name = input("What is your name? ")', 'for i in range(10):', 'if score > 100:', 'while x < 5:',
    'def greet(name):', 'return a + b', 'numbers = [1, 2, 3, 4]', 'age = int(input())', 'if x == 0 and y != 0:',
    'print(f"Score: {score}")', 'colors = {"red": 1, "blue": 2}', 'total += price * 2', 'elif x >= 10:', 'import random',
    'n = random.randint(1, 6)', 'items.append("apple")', 'print(len(text))', 'if name == "Anna":', 'for c in "hello":',
    'print(i, end=" ")', 'x = (a + b) * 2', 'if not done:', 'squares = [i * i for i in range(5)]', 'print(max(numbers))',
    'let x = 5;', 'console.log("Hi");', 'if (a > b) { max = a; }', 'for (let i = 0; i < 10; i++) {', 'function add(a, b) { return a + b; }',
    'const list = [1, 2, 3];', 'alert("Game over!");', 'while (lives > 0) {', 'let name = prompt("Name?");',
  ];
  // XP призу за результатом: пороги на +5, +6 … +10
  window.trXp = (v, t) => t.reduce((x, th, i) => (v >= th ? 5 + i : x), 0);
  console.assert(trXp(99, [100, 130, 160, 200, 250, 300]) === 0 && trXp(100, [100, 130, 160, 200, 250, 300]) === 5 && trXp(999, [100, 130, 160, 200, 250, 300]) === 10, 'trXp');
  const TY_TIERS = l => l === 'code' ? [60, 80, 100, 125, 150, 180] : [100, 130, 160, 200, 250, 300];
  const tierLine = t => t.map((th, i) => `<span><b>${th}</b> → +${5 + i}</span>`).join('');
  window.trTierLine = tierLine;
  // 🏆 Режим «На приз»: великий випадковий текст із частих слів — щоразу новий, наперед не вивчиш і не вставиш
  const WORDS = {
    uk: 'і в на що це як не та до за від але так він вона вони ми ви день ранок вечір місто школа друг мама тато книга урок море сонце дощ сніг вітер ліс річка гора дорога дім вікно двері стіл кава чай хліб яблуко кіт пес птах квітка дерево небо зірка мрія гра пісня музика слово речення текст клавіша палець швидко повільно тихо весело разом завжди сьогодні завтра вчора добре гарно нове старе велике мале тепле холодне світле яскраве читати писати друкувати думати бачити чути знати робити любити грати бігти йти жити вчитися малювати співати'.split(' '),
    en: 'the and for with this that from have will your about time day night morning city school friend mother father book lesson sea sun rain snow wind forest river mountain road house window door table coffee tea bread apple cat dog bird flower tree sky star dream game song music word sentence text key finger fast slow quiet happy together always today tomorrow yesterday good nice new old big small warm cold bright clever read write type think see hear know make love play run walk live learn draw sing build open close'.split(' '),
    ru: 'и в на что это как не да до за от но так он она они мы вы день утро вечер город школа друг мама папа книга урок море солнце дождь снег ветер лес река гора дорога дом окно дверь стол кофе чай хлеб яблоко кот пёс птица цветок дерево небо звезда мечта игра песня музыка слово текст клавиша палец быстро медленно тихо весело вместе всегда сегодня завтра вчера хорошо красиво новое старое большое маленькое тёплое холодное светлое читать писать печатать думать видеть слышать знать делать любить играть бежать идти жить учиться рисовать петь'.split(' '),
  };
  const genText = (lang, n = 260) => {
    if (lang === 'code') { const out = []; while (out.join(' ').length < 1400) out.push(CODE[Math.floor(Math.random() * CODE.length)]); return out.join(' '); }
    const W = WORDS[lang] || WORDS.uk, pick = () => W[Math.floor(Math.random() * W.length)], out = [];
    while (out.length < n) {
      const len = 5 + Math.floor(Math.random() * 7), s = Array.from({ length: len }, pick);
      if (len > 7 && Math.random() < .5) s[2 + Math.floor(Math.random() * (len - 4))] += ',';
      s[0] = s[0][0].toUpperCase() + s[0].slice(1); s[len - 1] += Math.random() < .85 ? '.' : Math.random() < .5 ? '!' : '?';
      out.push(...s);
    }
    return out.join(' ');
  };
  console.assert(genText('en', 30).split(' ').length >= 30 && /^[A-Z]/.test(genText('en')) && /[.!?]$/.test(genText('uk')), 'genText');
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
    const prizeOk = !!(window.trPrize && host.closest('#tab-me-typing')); // приз — лише в кабінеті учня
    if (prizeOk && !window.trOnPc) return window.trPcNotice(host);
    let mode = prizeOk && st.mode === 'prize' ? 'prize' : 'train';
    if (prizeOk) window.typRefresh.push(() => { if (!run && mode === 'prize') setup(); });
    const setup = () => {
      clearInterval(run?.tick); run = null;
      const hist = (load().hist || []).slice(0, 8);
      const best = hist.reduce((b, h) => (h.cpm > (b?.cpm || 0) ? h : b), null);
      const modes = prizeOk ? `<div class="ty-modes" role="tablist"><button type="button" role="tab" data-tymode="train" class="${mode === 'train' ? 'on' : ''}">🏋️ Тренування</button><button type="button" role="tab" data-tymode="prize" class="${mode === 'prize' ? 'on' : ''}">🏆 На приз <small>+5…10 XP</small></button></div>` : '';
      const langSeg = `<div class="ty-seg" role="radiogroup" aria-label="Мова">${Object.entries(LANG).map(([k, v]) => `<button type="button" data-tylang="${k}" class="${k === lang ? 'on' : ''}">${v}</button>`).join('')}</div>`;
      const bindCommon = () => {
        host.querySelectorAll('[data-tymode]').forEach(b => b.onclick = () => { mode = b.dataset.tymode; store({ mode }); setup(); });
        host.querySelectorAll('[data-tylang]').forEach(b => b.onclick = () => { lang = b.dataset.tylang; store({ lang }); host.querySelectorAll('[data-tylang]').forEach(x => x.classList.toggle('on', x === b)); const tl = host.querySelector('.tr-tiers'); if (tl) tl.innerHTML = '<small>зн/хв:</small>' + tierLine(TY_TIERS(lang)); });
      };
      if (mode === 'prize') {
        const s = window.trPrize.state('typ');
        host.innerHTML = `<div class="ty">${modes}
          <div class="ty-prize">
            <p class="ty-prize-h">🏆 Друкуй хвилину — чим швидше, тим більше XP</p>
            <p class="tr-tiers"><small>зн/хв:</small>${tierLine(TY_TIERS(lang))}</p>
            <ul class="ty-rules"><li>⏱ Рівно 1 хвилина, достроково — не зараховується</li><li>🎲 Щоразу новий випадковий текст — вставити чи вивчити наперед не вийде</li><li>✋ Помилку треба виправити, рахуються лише правильні знаки</li><li>📅 Приз — раз на день, завтра можна знову</li></ul>
            <p class="ty-prize-st ${s}">${s === 'done' ? '✅ Сьогоднішній приз уже отримано — тренуйся далі, завтра нова спроба!' : s === 'ready' ? '🎯 Сьогоднішній приз ще чекає на тебе' : '⏳ Завантаження кабінету…'}</p>
          </div>
          <div class="ty-set">${langSeg}</div>
          <div class="ty-acts"><button type="button" class="btn" id="tyGo">▶ Почати спробу</button></div>
          ${best ? `<p class="muted small">🏆 Твій рекорд: <b>${best.cpm}</b> зн/хв</p>` : ''}
        </div>`;
        bindCommon();
        host.querySelector('#tyGo').onclick = () => start(genText(lang), lang, true);
        return;
      }
      host.innerHTML = `<div class="ty">${modes}
        <div class="ty-head"><h3>⌨️ Тренажер друку</h3>${best ? `<span class="ty-best">🏆 Рекорд: <b>${best.cpm}</b> зн/хв · ${best.acc}%</span>` : ''}</div>
        <div class="ty-set">
          ${langSeg}
          <label class="ty-time">Час: <b id="tyMinL">${mins} хв</b><input type="range" min="1" max="20" step="1" value="${mins}" id="tyMin" aria-label="Тривалість, хвилин"></label>
        </div>
        ${prizeOk ? '<p class="muted small">🎲 Текст щоразу новий і випадковий — обраною мовою.</p>' : `<label class="ty-lbl">Текст для друку <small>— вставте свій або залиште порожнім, тоді буде готовий текст обраною мовою</small>
          <textarea id="tyText" rows="5" maxlength="20000" placeholder="Вставте сюди текст (Ctrl+V)…">${escH(st.text || '')}</textarea></label>`}
        <div class="ty-acts"><button type="button" class="btn" id="tyGo">▶ Почати</button>${prizeOk ? '' : '<button type="button" class="ghost" id="tySample">🎲 Готовий текст</button>'}</div>
        ${hist.length ? `<div class="ty-hist"><p class="label">Останні спроби</p>${hist.map(h => `<div class="ty-hrow"><span>${new Date(h.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })} · ${LANG[h.lang] || h.lang} · ${h.mins} хв</span><b>${h.cpm} зн/хв</b><span>${h.wpm} сл/хв</span><span class="${h.acc >= 95 ? 'ok' : h.acc >= 85 ? '' : 'bad'}">${h.acc}%</span></div>`).join('')}</div>` : ''}
      </div>`;
      const ta = host.querySelector('#tyText'), rng = host.querySelector('#tyMin');
      if (ta) ta.oninput = () => store({ text: ta.value });
      rng.oninput = () => { mins = +rng.value; host.querySelector('#tyMinL').textContent = mins + ' хв'; store({ mins }); };
      bindCommon();
      if (ta) host.querySelector('#tySample').onclick = () => { const arr = SAMPLES[lang]; ta.value = arr[Math.floor(Math.random() * arr.length)]; store({ text: ta.value }); };
      host.querySelector('#tyGo').onclick = () => {
        // учень не вставляє свій текст (інакше «яяяя…» дає фальшиві рекорди) — лише випадковий
        if (prizeOk) return start(genText(lang, 300), lang);
        const own = norm(ta.value), src = own || SAMPLES[lang].join(' ');
        if (src.length < 5) return;
        start(src, own ? guessLang(own) : lang);
      };
    };

    function start(src, tlang, prize = false) {
      const total = prize ? 60 : mins * 60;
      run = { src, tlang, prize, locked: prize || prizeOk, total, text: src, pos: 0, typed: [], errs: 0, keys: 0, left: total, startAt: 0, tick: 0 };
      host.innerHTML = `<div class="ty ty-run">
        <div class="ty-stats"><div><b id="tyT">${fmtT(total)}</b><small>залишилось</small></div><div><b id="tyCpm">0</b><small>зн/хв</small></div><div><b id="tyWpm">0</b><small>сл/хв</small></div><div><b id="tyAcc">100%</b><small>точність</small></div></div>
        <div class="ty-bar"><i id="tyBar"></i></div>
        <div class="ty-box" id="tyBox" tabindex="0" aria-label="Текст для друку"><div class="ty-txt" id="tyTxt"></div></div>
        <p class="ty-hint" id="tyHint">Почніть друкувати — час піде з першої літери. ${LANG[tlang] ? `Розкладка: <b>${tlang === 'code' ? 'English' : LANG[tlang]}</b>.` : ''}</p>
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
      const finish = (full = false) => {
        if (!run || run.done) return; run.done = true; clearInterval(run.tick);
        const s = stats(), usedMin = run.startAt ? Math.max(1, Math.round((Date.now() - run.startAt) / 60000)) : run.total / 60;
        if (run.keys > 10) { const hist = [{ at: Date.now(), lang: run.tlang, mins: usedMin, cpm: s.cpm, wpm: s.wpm, acc: s.acc }, ...(load().hist || [])].slice(0, 30); store({ hist }); }
        const prevBest = (load().hist || []).slice(1).reduce((m, h) => Math.max(m, h.cpm), 0);
        const xp = trXp(s.cpm, TY_TIERS(run.tlang));
        host.querySelector('.ty-run').innerHTML = `<div class="ty-res">
          <p class="ty-res-big">${s.cpm} <small>зн/хв</small></p>
          ${run.keys > 10 && s.cpm > prevBest && prevBest ? '<p class="ty-rec">🏆 Новий рекорд!</p>' : ''}
          <div class="ty-stats"><div><b>${s.wpm}</b><small>слів/хв</small></div><div><b>${s.acc}%</b><small>точність</small></div><div><b>${run.errs}</b><small>помилок</small></div><div><b>${s.good}</b><small>знаків</small></div></div>
          ${run.prize ? `<p class="ty-prize-res" id="tyPrizeRes">${!full ? '⏹ Спробу завершено достроково — на приз рахується лише повна хвилина.'
            : !xp ? `Майже! Для призу треба від ${TY_TIERS(run.tlang)[0]} зн/хв, у тебе ${s.cpm}. Ще одна спроба? 💪`
            : window.trPrize.state('typ') === 'done' ? `🔥 ${s.cpm} зн/хв — це на +${xp} XP! Сьогоднішній приз уже отримано, завтра можна знову.` : '⏳ Зараховую приз…'}</p>` : ''}
          <p class="muted small">${s.acc < 90 ? 'Порада: сповільнись трохи — менше помилок дасть більшу швидкість.' : s.cpm < 150 ? 'Гарний старт! Тренуйся щодня по кілька хвилин.' : 'Чудовий результат! 🔥'}</p>
          <div class="ty-acts"><button type="button" class="btn" id="tyAgain2">↺ Ще раз</button><button type="button" class="ghost" id="tyBack">⚙️ Інший текст чи час</button></div></div>`;
        host.querySelector('#tyAgain2').onclick = () => run.prize ? start(genText(run.tlang), run.tlang, true) : start(run.src, run.tlang);
        host.querySelector('#tyBack').onclick = setup;
        if (run.prize) host.querySelector('#tyBack').textContent = '‹ Назад';
        if (run.prize && full && xp && window.trPrize.state('typ') === 'ready')
          window.trPrize.claim('typ', xp, s.cpm).then(ok => {
            const el = host.querySelector('#tyPrizeRes'); if (!el) return;
            el.innerHTML = ok ? `🎉 Приз! <b>+${xp} XP</b> зараховано. Завтра — нова спроба.` : 'Не вдалося зарахувати — перевір інтернет і спробуй ще раз.';
            if (ok) el.classList.add('won');
          });
      };
      const tickF = () => {
        run.left = Math.max(0, run.total - Math.floor((Date.now() - run.startAt) / 1000));
        host.querySelector('#tyT').textContent = fmtT(run.left);
        host.querySelector('#tyBar').style.width = (100 - run.left / run.total * 100) + '%';
        upd(); if (!run.left) finish(true);
      };
      const wrongLayout = ch => !['en', 'code'].includes(run.tlang) ? /[a-z]/i.test(ch) && /[а-яёіїєґ]/i.test(run.text[run.pos] || '') : /[а-яёіїєґ]/i.test(ch);
      // input-подія працює і з фізичною клавіатурою, і з екранною на телефоні. У полі завжди лежить невидимий маркер:
      // його зникнення = Backspace (екранні клавіатури Android не повідомляють keydown для Backspace)
      const MARK = '​', reset = () => { inp.value = MARK; inp.setSelectionRange(1, 1); };
      // помилка не пропускається: курсор чекає правильну літеру, тож Backspace лише прибирає червоне підсвічування
      const back = () => { if (run.miss && !run.done) { run.miss = ''; paint(); } };
      const say = (ch) => ch === ' ' ? 'пробіл' : `«${escH(ch)}»`;
      inp.addEventListener('input', e => {
        if (run.done) return reset();
        if (run.locked && /^insertFrom(Paste|Drop)/.test(e.inputType || '')) { reset(); host.querySelector('#tyHint').textContent = '🚫 Вставка не працює — лише друк'; return; }
        const v = inp.value;
        if (e.inputType?.startsWith('delete') || !v.includes(MARK)) { reset(); return back(); }
        reset();
        for (const raw of v.replace(MARK, '')) {
          const ch = /\s/.test(raw) ? ' ' : norm(raw);
          if (!run.startAt) { run.startAt = Date.now(); run.tick = setInterval(tickF, 250); host.querySelector('#tyHint').textContent = 'Помилився — курсор зачекає, доки не надрукуєш правильну літеру. Esc — завершити.'; }
          const ok = ch === run.text[run.pos]; run.keys++;
          if (ok) { run.typed[run.pos] = !run.miss; run.pos++; run.miss = ''; box.classList.remove('shake'); host.querySelector('#tyHint').textContent = 'Esc — завершити.'; }
          else { run.errs++; run.miss = ch; host.querySelector('#tyHint').innerHTML = `✋ Помилка: натиснуто ${say(ch)}, а треба ${say(run.text[run.pos])}. Точність падає з кожною помилкою.`; box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
          if (!ok && wrongLayout(ch)) host.querySelector('#tyHint').innerHTML = `⚠️ Схоже, увімкнена не та розкладка — перемкніть на <b>${{ uk: 'українську', en: 'англійську', ru: 'російську', code: 'англійську' }[run.tlang]}</b> (Alt+Shift / Win+Space).`;
          if (run.pos >= run.text.length) run.text += ' ' + run.src; // текст закінчився — продовжуємо по колу, доки не вийде час
        }
        paint(); upd();
      });
      inp.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.preventDefault(); finish(); }
        if (e.key === 'Backspace') { e.preventDefault(); back(); }
      });
      if (run.locked) ['paste', 'drop'].forEach(t => inp.addEventListener(t, e => e.preventDefault()));
      box.onclick = () => inp.focus();
      reset();
      host.querySelector('#tyStop').onclick = () => finish();
      host.querySelector('#tyAgain').onclick = () => prize ? start(genText(tlang), tlang, true) : start(src, tlang);
      paint(); setTimeout(() => inp.focus(), 30);
    }
    setup();
  }
  window.typRefresh = []; // кабінет підвантажився — оновити екран призу
  // Клавіатура й мишка на телефоні без мишки — інша навичка (і легкий XP): такі тренажери пропонуємо відкрити на ПК
  window.trOnPc = matchMedia('(any-pointer: fine)').matches;
  window.trPcNotice = host => {
    host.innerHTML = `<div class="tr-pc"><span>💻</span><h3>Цей тренажер — на компʼютері</h3>
      <p>Тут тренуємо справжню клавіатуру й мишку. На телефоні це зовсім інша навичка, тому цей тренажер і його приз (+XP) доступні на компʼютері чи ноутбуці.</p>
      <p class="muted small">А на телефоні вже зараз можна пограти в 🔍 «Знайди помилку» і 🧠 «Памʼять».</p>
      <button type="button" class="btn" data-trcopy>📋 Скопіювати посилання на кабінет</button></div>`;
    host.querySelector('[data-trcopy]').onclick = e => {
      const tok = typeof token !== 'undefined' && token, url = location.origin + location.pathname + (tok ? '?s=' + tok : '');
      const done = () => { e.target.textContent = '✅ Скопійовано — надішли собі на компʼютер'; };
      navigator.clipboard?.writeText(url).then(done, () => prompt('Скопіюй посилання:', url)) ?? prompt('Скопіюй посилання:', url);
    };
  };
  document.querySelectorAll('[data-typing]').forEach(mount);
})();
