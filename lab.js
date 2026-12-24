// 🧪 «Додатки» → програмування: 🏆 задачі з автоперевіркою · 🕰️ машина часу (версії коду) · 🔗 поділитися кодом посиланням · 📸 картинка коду
// app.js викликає lxBar / lxSnap через typeof (старий кешований index може не мати цього файлу)

// ---------- 🏆 Задачі: кожна має тести «ввід → очікуваний вивід»; перевіряємо останні рядки виводу (підказки «Введи число:» не заважають) ----------
const LX_TASKS = [
  ['hello', 1, 'Привітання', 'Прочитай імʼя і виведи: <code>Привіт, ІМʼЯ!</code>', [['Аня', 'Привіт, Аня!'], ['Макс', 'Привіт, Макс!'], ['Ї', 'Привіт, Ї!']], 'Склей текст: «Привіт, » + імʼя + «!»'],
  ['sum', 1, 'Сума двох чисел', 'Два цілі числа, кожне з нового рядка. Виведи їхню суму.', [['3\n4', '7'], ['-5\n5', '0'], ['100\n250', '350']], 'Не забудь перетворити текст на число: int(...) у Python'],
  ['even', 1, 'Парне чи непарне', 'Ціле число <code>n</code>. Виведи <code>парне</code> або <code>непарне</code>.', [['4', 'парне'], ['7', 'непарне'], ['0', 'парне'], ['-3', 'непарне']], 'Остача від ділення на 2: n % 2. Для від’ємних у C/C++ вона буває −1 — перевіряй n % 2 != 0'],
  ['max3', 1, 'Найбільше з трьох', 'Три цілі числа, кожне з нового рядка. Виведи найбільше.', [['1\n5\n3', '5'], ['-1\n-7\n-3', '-1'], ['4\n4\n2', '4']], 'Запамʼятай перше число як найбільше, а тоді порівнюй з іншими'],
  ['count', 1, 'Зворотний відлік', 'Число <code>n</code>. Виведи числа від <code>n</code> до 1, кожне з нового рядка, а потім <code>Старт!</code>', [['3', '3\n2\n1\nСтарт!'], ['1', '1\nСтарт!']], 'Цикл, що зменшує число на 1 щокроку'],
  ['mult', 2, 'Таблиця множення', 'Число <code>n</code>. Виведи 10 рядків у форматі <code>n x i = результат</code> для i від 1 до 10.', [['3', '3 x 1 = 3\n3 x 2 = 6\n3 x 3 = 9\n3 x 4 = 12\n3 x 5 = 15\n3 x 6 = 18\n3 x 7 = 21\n3 x 8 = 24\n3 x 9 = 27\n3 x 10 = 30'], ['7', '7 x 1 = 7\n7 x 2 = 14\n7 x 3 = 21\n7 x 4 = 28\n7 x 5 = 35\n7 x 6 = 42\n7 x 7 = 49\n7 x 8 = 56\n7 x 9 = 63\n7 x 10 = 70']], 'Пробіли навколо x та = — частина відповіді'],
  ['fact', 2, 'Факторіал', 'Число <code>n</code> (0…12). Виведи <code>n! = 1 · 2 · … · n</code>. Увага: 0! = 1.', [['5', '120'], ['0', '1'], ['10', '3628800']], 'Почни з результату 1 і множ на кожне число від 1 до n'],
  ['digits', 2, 'Сума цифр', 'Невід’ємне ціле число. Виведи суму його цифр.', [['1234', '10'], ['0', '0'], ['9999', '36']], 'Остання цифра — n % 10, а n // 10 (у C/C++ n / 10) її відкидає'],
  ['fizz', 2, 'FizzBuzz', 'Число <code>n</code>. Для кожного i від 1 до n виведи: <code>FizzBuzz</code>, якщо ділиться на 3 і на 5; <code>Fizz</code> — на 3; <code>Buzz</code> — на 5; інакше саме число.', [['5', '1\n2\nFizz\n4\nBuzz'], ['15', '1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz']], 'Перевіряй «на 3 і на 5» першим, бо інакше спрацює просто «на 3»'],
  ['fib', 2, 'Фібоначчі', 'Число <code>n</code> ≥ 1. Виведи перші n чисел Фібоначчі через пробіл в один рядок: 1 1 2 3 5 …', [['1', '1'], ['7', '1 1 2 3 5 8 13'], ['10', '1 1 2 3 5 8 13 21 34 55']], 'Тримай два останні числа: a, b → b, a + b'],
  ['prime', 2, 'Просте число', 'Число <code>n</code> ≥ 2. Виведи <code>так</code>, якщо воно просте, інакше <code>ні</code>.', [['7', 'так'], ['9', 'ні'], ['2', 'так'], ['97', 'так']], 'Перевір усі дільники від 2 до n − 1 (або до √n)'],
  ['leap', 2, 'Високосний рік', 'Рік. Виведи <code>так</code>, якщо високосний: ділиться на 4, але не на 100, або ділиться на 400. Інакше <code>ні</code>.', [['2024', 'так'], ['1900', 'ні'], ['2000', 'так'], ['2023', 'ні']], '(рік % 4 == 0 і рік % 100 != 0) або рік % 400 == 0'],
  ['avg', 2, 'Середнє арифметичне', 'Спершу <code>n</code>, далі n цілих чисел (кожне з нового рядка). Виведи середнє з двома знаками після коми.', [['3\n1\n2\n4', '2.33'], ['2\n5\n6', '5.50'], ['1\n10', '10.00']], 'Python: f"{x:.2f}", C: printf("%.2f"), C++: fixed << setprecision(2)'],
  ['maxlist', 2, 'Найбільше в списку', 'Спершу <code>n</code>, далі n цілих чисел. Виведи найбільше.', [['4\n3\n9\n2\n7', '9'], ['3\n-5\n-2\n-9', '-2'], ['1\n42', '42']], 'Перше прочитане число — стартовий максимум'],
  ['tree', 2, 'Ялинка із зірочок', 'Число <code>n</code>. Виведи n рядків: у першому одна <code>*</code>, у другому дві, і так далі.', [['3', '*\n**\n***'], ['1', '*']], 'Python: "*" * i. У C/C++ — вкладений цикл'],
  ['gcd', 3, 'Найбільший спільний дільник', 'Два натуральні числа, кожне з нового рядка. Виведи їхній НСД.', [['12\n18', '6'], ['7\n13', '1'], ['100\n75', '25']], 'Алгоритм Евкліда: поки b ≠ 0: a, b = b, a % b'],
  ['palin', 3, 'Паліндром', 'Слово латинськими літерами. Виведи <code>так</code>, якщо воно однаково читається з обох боків, інакше <code>ні</code>.', [['level', 'так'], ['code', 'ні'], ['a', 'так'], ['abba', 'так']], 'Порівнюй перший символ з останнім, другий — з передостаннім…'],
  ['rev', 3, 'Навпаки', 'Спершу <code>n</code>, далі n чисел. Виведи їх у зворотному порядку через пробіл.', [['4\n1\n2\n3\n4', '4 3 2 1'], ['1\n5', '5'], ['3\n10\n-1\n7', '7 -1 10']], 'Збережи числа в список/масив і пройди його з кінця'],
  ['cnt', 3, 'Скільки разів', 'Спершу <code>n</code>, далі n чисел, а в кінці число <code>x</code>. Виведи, скільки разів x зустрілось серед n чисел.', [['5\n1\n2\n1\n3\n1\n1', '3'], ['3\n4\n5\n6\n7', '0'], ['2\n9\n9\n9', '2']], 'Спершу прочитай усі n чисел, потім x — і порахуй'],
  ['bin', 3, 'Двійковий код', 'Невід’ємне ціле число. Виведи його у двійковій системі без нулів попереду.', [['5', '101'], ['0', '0'], ['255', '11111111'], ['8', '1000']], 'Ділимо на 2 і збираємо остачі — потім читаємо їх задом наперед'],
].map(([id, lv, t, d, tests, hint]) => ({ id, lv, t, d, tests, hint }));
const LX_LANGS = { py: 'Python', c: 'C', cpp: 'C++' };
const LX_START = { py: '# Напиши розвʼязок тут\n', c: '#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}\n', cpp: '#include <iostream>\nusing namespace std;\n\nint main() {\n    \n    return 0;\n}\n' };
// shortcut: прогрес і код задач — у localStorage цього пристрою; на інший пристрій не переїжджають
const lxKey = k => `rozklad-lx-${typeof token === 'string' && token ? token : 'anon'}-${k}`;
const lxGet = (k, d) => { try { return JSON.parse(localStorage.getItem(lxKey(k))) ?? d; } catch { return d; } };
const lxPut = (k, v) => { try { localStorage.setItem(lxKey(k), JSON.stringify(v)); } catch {} };
// останні рядки виводу збігаються з очікуваними; рядок може починатися з підказки («Введи число: 7»)
function lxMatch(out, exp) {
  const norm = s => s.replace(/\r/g, '').split('\n').map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean);
  const o = norm(out), e = norm(exp);
  if (o.length < e.length) return false;
  const tail = o.slice(o.length - e.length);
  return e.every((x, i) => tail[i] === x || (tail[i].endsWith(x) && /[\s:>?!.,-]$/.test(tail[i].slice(0, tail[i].length - x.length))));
}
console.assert(lxMatch('Введи: 7\n', '7') && !lxMatch('17', '7') && lxMatch('3\n2\n1\nСтарт!', '3\n2\n1\nСтарт!') && !lxMatch('2\n1\n0\nСтарт!', '3\n2\n1\nСтарт!') && lxMatch('1 1 2 ', '1 1 2'), 'lxMatch');
// запуск без відлуння вводу: Python — свій input() з тестовими рядками, C/C++ — звичайний stdin
let lxW = null;
function lxExec(lang, code, input) {
  if (lang === 'c' || lang === 'cpp') return cppExec(code, input ? input + '\n' : '', lang === 'c').then(r => !r ? { err: 'Немає звʼязку з компілятором — перевір інтернет' }
    : r.build != null ? { build: r.build } : { out: r.out, err: r.timedOut ? 'програма працювала надто довго' : /SIG|code/.test(r.errOut) || r.code ? (r.errOut.match(/SIG[A-Z]+/) || ['код ' + r.code])[0] : '' });
  return new Promise(ok => {
    if (!lxW) lxW = new Worker(URL.createObjectURL(new Blob([RUN_WORKER], { type: 'text/javascript' })));
    let out = '', err = '';
    const kill = setTimeout(() => { lxW.terminate(); lxW = null; ok({ out, err: 'програма працювала надто довго (можливо, нескінченний цикл)' }); }, lxW._warm ? 15000 : 60000);
    lxW.onmessage = ({ data: m }) => {
      if (m.t === 'out') out += m.s; else if (m.t === 'err') err += m.s;
      else if (m.t === 'exc') err = /StopIteration/.test(m.name + m.msg) ? 'програма просить більше вводу, ніж є в тесті' : `${m.name}: ${m.msg}${m.line > 1 ? ` (рядок ${m.line - 1})` : ''}`;
      else if (m.t === 'done') { clearTimeout(kill); lxW._warm = true; ok({ out, err }); }
    };
    const pre = `__lx = iter(${JSON.stringify(String(input).split('\n'))}); input = lambda *a: next(__lx)\n`;
    lxW.postMessage({ lang: 'py', code: pre + code, input: '', answers: [], seed: 1 });
  });
}
let lx = null; // { lang, id, wk? — тиждень задачі тижня }
const lxT = () => lx.wk ? wkTask(lx.wk) : LX_TASKS.find(t => t.id === lx.id);
function lxTaskOpen(lang, wk) {
  if (!LX_LANGS[lang]) return;
  let dlg = $('#lxTaskDlg');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'lxTaskDlg'; dlg.className = 'lx-dlg';
    dlg.innerHTML = `<div class="lx-hd"><h3>🏆 Задачі</h3><span class="lx-prog"></span><button type="button" class="x" data-lxt="close" aria-label="Закрити">✕</button></div>
      <div class="lx-grid"><nav class="lx-list"></nav><section class="lx-main"></section></div>`;
    document.body.append(dlg);
    codeEvents(dlg, () => {});
    dlg.addEventListener('input', e => { if (!lx || !e.target.closest('.nb-code-b textarea')) return; const c = lxGet('code', {}); c[lx.id + '_' + lx.lang] = e.target.value.slice(0, 50000); lxPut('code', c); });
    dlg.addEventListener('click', e => {
      const b = e.target.closest('[data-lxt]'); if (!b) return;
      const a = b.dataset.lxt;
      if (a === 'close') return dlg.close();
      if (a === 'pick') { lx.id = b.dataset.id; return lxTaskDraw(); }
      if (a === 'check') return lxCheck();
      if (a === 'hint') { b.outerHTML = `<p class="lx-hint">💡 ${esc(lxT().hint)}</p>`; }
      if (a === 'lang') { lx.lang = b.dataset.l; try { localStorage.setItem('rozklad-wk-lang', lx.lang); } catch {} return lxTaskDraw(); }
      if (a === 'reset') { const c = lxGet('code', {}); delete c[lx.id + '_' + lx.lang]; lxPut('code', c); lxTaskDraw(); }
    });
  }
  const solved = lxGet('solved', {});
  lx = wk ? { lang, id: wkTask(wk).id, wk } : { lang, id: (LX_TASKS.find(t => !solved[t.id]?.[lang]) || LX_TASKS[0]).id };
  dlg.classList.toggle('wk-mode', !!wk);
  lxTaskDraw();
  if (!dlg.open) dlg.showModal();
}
function lxTaskList() {
  if (lx.wk) { const d = $('#lxTaskDlg'), m = meWeekly[lx.wk];
    d.querySelector('h3').textContent = '⚡ Задача тижня';
    d.querySelector('.lx-prog').innerHTML = `<b>${m?.ok ? '✅ розвʼязано' : `приз +${WK_PRIZE} 🪙`}</b> · ${wkLeft(lx.wk)}`;
    d.querySelector('.lx-list').innerHTML = wkBoardHtml(lx.wk);
    return; }
  const dlg = $('#lxTaskDlg'), solved = lxGet('solved', {}), n = LX_TASKS.filter(t => solved[t.id]?.[lx.lang]).length;
  dlg.querySelector('h3').textContent = `🏆 Задачі · ${LX_LANGS[lx.lang]}`;
  dlg.querySelector('.lx-prog').innerHTML = `<b>${n}</b> / ${LX_TASKS.length} розвʼязано<i style="width:${Math.round(n / LX_TASKS.length * 100)}%"></i>`;
  dlg.querySelector('.lx-list').innerHTML = LX_TASKS.map((t, i) => `<button type="button" data-lxt="pick" data-id="${t.id}" class="${t.id === lx.id ? 'on' : ''}${solved[t.id]?.[lx.lang] ? ' ok' : ''}"><i>${solved[t.id]?.[lx.lang] ? '✅' : i + 1}</i><span>${esc(t.t)}</span><small>${'★'.repeat(t.lv)}${'☆'.repeat(3 - t.lv)}</small></button>`).join('');
}
function lxTaskDraw() {
  lxTaskList();
  const dlg = $('#lxTaskDlg'), solved = lxGet('solved', {}), T = lxT();
  const code = lxGet('code', {})[T.id + '_' + lx.lang] ?? LX_START[lx.lang];
  const main = dlg.querySelector('.lx-main');
  main.innerHTML = `${lx.wk ? `<div class="wk-langs" role="group" aria-label="Мова програмування">${Object.entries(LX_LANGS).map(([k, t]) => `<button type="button" data-lxt="lang" data-l="${k}" class="${k === lx.lang ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}<div class="lx-task"><h4>${esc(T.t)} <small>${'★'.repeat(T.lv)}${'☆'.repeat(3 - T.lv)}</small>${(lx.wk ? meWeekly[lx.wk]?.ok : solved[T.id]?.[lx.lang]) ? ' <em class="lx-done">✅ розвʼязано</em>' : ''}</h4><p>${T.d}</p>
    <div class="lx-ex">${T.tests.slice(0, 2).map(([i, o]) => `<div><span>Ввід</span><pre>${esc(i)}</pre><span>Вивід</span><pre>${esc(o)}</pre></div>`).join('')}</div>
    <p class="muted small">Кожне значення вводу — з нового рядка. Підказки на кшталт «Введи число:» писати можна: перевіряємо лише останні рядки відповіді.</p></div>
    <div class="lx-ed"></div>
    <div class="lx-acts"><button type="button" class="btn" data-lxt="check">✅ Перевірити</button><button type="button" class="ghost" data-lxt="hint">💡 Підказка</button><button type="button" class="ghost" data-lxt="reset" title="Повернути порожній шаблон">↺ Заново</button></div>
    <ol class="lx-res" aria-live="polite"></ol>`;
  const ed = nbCodeEl(lx.lang, code); ed.querySelector('.nb-code-h select').hidden = true; ed.querySelector('.nb-code-x').hidden = true;
  main.querySelector('.lx-ed').append(ed);
  dlg.querySelector('.lx-list .on')?.scrollIntoView({ block: 'nearest' });
}
async function lxCheck() {
  const dlg = $('#lxTaskDlg'), T = lxT(), me0 = lx.id + lx.lang, lang = lx.lang, wk = lx.wk;
  const code = dlg.querySelector('.lx-ed textarea').value, res = dlg.querySelector('.lx-res'), btn = dlg.querySelector('[data-lxt="check"]');
  if (!code.trim() || code.trim() === LX_START[lang].trim()) return toast('Спершу напиши розвʼязок 🙂');
  btn.disabled = true;
  res.innerHTML = T.tests.map((_, i) => `<li class="wait">⏳ Тест ${i + 1}</li>`).join('');
  let pass = 0;
  for (let i = 0; i < T.tests.length; i++) {
    const [inp, exp] = T.tests[i], li = res.children[i];
    li.textContent = `⏳ Тест ${i + 1}: запускаю${lang === 'py' && !lxW?._warm ? ' (перший запуск Python — до 10 с)' : ''}…`;
    const r = await lxExec(lang, code, inp);
    if (lx.id + lx.lang !== me0) return;
    if (r.build != null) {
      const m = r.build.split('\n').map(x => x.match(/:(\d+):\d+: (?:fatal )?error: (.*)$/)).find(Boolean);
      li.className = 'bad'; li.innerHTML = `❌ Помилка компіляції${m ? ` у рядку ${m[1]}: ${esc(m[2])}` : ''}`; [...res.children].slice(i + 1).forEach(x => x.remove()); break;
    }
    const ok = !r.err && lxMatch(r.out, exp);
    if (ok) pass++;
    li.className = ok ? 'ok' : 'bad';
    li.innerHTML = `${ok ? '✅' : '❌'} Тест ${i + 1}${ok ? '' : `<div class="lx-diff"><span>Ввід</span><pre>${esc(inp)}</pre><span>Очікували</span><pre>${esc(exp)}</pre><span>Отримали</span><pre>${esc((r.out || '').trim().slice(-600) || '(нічого)')}${r.err ? `\n⚠️ ${esc(r.err)}` : ''}</pre></div>`}`;
  }
  btn.disabled = false;
  if (wk) return wkTry(wk, pass === T.tests.length, code, lang, res), lxTaskList();
  if (pass !== T.tests.length) return;
  const solved = lxGet('solved', {}), first = !solved[T.id]?.[lang];
  solved[T.id] = { ...solved[T.id], [lang]: Date.now() }; lxPut('solved', solved);
  const all = Object.values(solved).filter(x => x[lang]).length;
  res.insertAdjacentHTML('beforeend', `<li class="win">🎉 Усі тести пройдено!${first ? ' Задачу зараховано.' : ''}</li>`);
  // раз на день — приз за нову розвʼязану задачу (той самий механізм, що в тренажерах)
  const P = window.trPrize;
  if (first && P && P.state('code') === 'ready') { const xp = [0, 6, 8, 10][T.lv]; P.claim('code', xp, all).then(ok => ok && res.insertAdjacentHTML('beforeend', `<li class="win">🏆 +${xp} XP — приз за задачу дня! Завтра ще одна</li>`)); }
  else if (first && P?.state('code') === 'done') res.insertAdjacentHTML('beforeend', '<li class="win muted">Сьогоднішній приз за задачі вже отримано — завтра знову 🙂</li>');
  lxTaskList();
  if (first) dlg.querySelector('.lx-task h4').insertAdjacentHTML('beforeend', ' <em class="lx-done">✅ розвʼязано</em>');
}

// ---------- ⚡ Задача тижня: одна на всіх, тиждень = понеділок (weekKey). Рахуємо «розвʼязано / ще ні» і спроби — не швидкість ----------
// Доказ — public/{token}/weekly/{тиждень}; приз wk:{тиждень} правила видають лише за ok == true. Таблицю збирає кабінет викладача в board/main (лише refCode та ім'я).
const WK_TASKS = [
  ['wk-vowels', 2, 'Голосні літери', 'Рядок латинськими літерами (можуть бути пробіли). Виведи, скільки в ньому голосних: <code>a e i o u</code> — великих і малих.', [['Hello World', '3'], ['rhythm', '0'], ['AEIOU aeiou', '10'], ['Programming is fun', '5']], 'Python: input() читає весь рядок. C: fgets, C++: getline(cin, s)'],
  ['wk-stairs', 2, 'Числові сходинки', 'Число <code>n</code>. Виведи n рядків: у першому <code>1</code>, у другому <code>1 2</code>, у третьому <code>1 2 3</code> і так далі.', [['3', '1\n1 2\n1 2 3'], ['1', '1'], ['5', '1\n1 2\n1 2 3\n1 2 3 4\n1 2 3 4 5']], 'Два цикли: зовнішній — рядки, внутрішній — числа від 1 до номера рядка'],
  ['wk-second', 3, 'Срібний призер', 'Спершу <code>n</code>, далі n цілих чисел (серед них є хоча б два різні). Виведи друге за величиною <b>різне</b> число.', [['5\n3\n9\n2\n9\n7', '7'], ['2\n1\n2', '1'], ['4\n-1\n-5\n-3\n-1', '-3'], ['6\n4\n4\n4\n8\n8\n1', '4']], 'Тримай два числа: найбільше і друге. Однакове з найбільшим — не друге!'],
  ['wk-collatz', 2, 'Гра Коллатца', 'Число <code>n</code> ≥ 1. Поки воно не 1: парне — ділимо на 2, непарне — множимо на 3 і додаємо 1. Виведи, скільки кроків знадобилось.', [['6', '8'], ['1', '0'], ['27', '111'], ['16', '4']], 'Цикл while n != 1 і лічильник кроків'],
  ['wk-perfect', 3, 'Досконале число', 'Число <code>n</code>. Виведи <code>так</code>, якщо сума його дільників (без самого n) дорівнює n, інакше <code>ні</code>. Приклад: 6 = 1 + 2 + 3.', [['6', 'так'], ['28', 'так'], ['12', 'ні'], ['1', 'ні'], ['496', 'так']], 'Перебери d від 1 до n − 1 і додавай ті, де n % d == 0'],
  ['wk-caesar', 3, 'Шифр Цезаря', 'Спершу зсув <code>k</code> (0…25), далі слово з малих латинських літер. Зсунь кожну літеру на k вперед по алфавіту (після z знову a) і виведи шифр.', [['3\nabc', 'def'], ['1\nzoo', 'app'], ['13\nhello', 'uryyb'], ['0\ncode', 'code']], 'Номер літери: ord(c) − ord("a"); новий = (номер + k) % 26'],
  ['wk-revnum', 2, 'Число навпаки', 'Невідʼємне ціле число. Виведи його цифри у зворотному порядку без нулів попереду.', [['1230', '321'], ['5', '5'], ['1000', '1'], ['0', '0'], ['907', '709']], 'Збирай нове число: r = r * 10 + n % 10, а n відкидає останню цифру'],
  ['wk-coins', 2, 'Решта монетками', 'Сума в гривнях. Монети бувають по 10, 5, 2 і 1. Виведи найменшу кількість монет, якими можна видати цю суму.', [['18', '4'], ['0', '0'], ['7', '2'], ['99', '12']], 'Спершу бери найбільші монети, скільки влізе, потім менші'],
].map(([id, lv, t, d, tests, hint]) => ({ id, lv, t, d, tests, hint }));
const WK_PRIZE = 30, WK_EPOCH = '2026-12-21'; // понеділок першого тижня; далі задачі йдуть по колу
const wkTask = (w = weekKey()) => { const i = Math.round((parseIso(w) - parseIso(WK_EPOCH)) / 6048e5), n = WK_TASKS.length; return WK_TASKS[(i % n + n) % n]; };
console.assert(wkTask('2026-12-21') === WK_TASKS[0] && wkTask('2026-12-28') === WK_TASKS[1] && wkTask('2026-12-14') === WK_TASKS[7], 'wkTask');
const wkLeft = w => { const d = Math.max(0, Math.ceil((instant(addDays(w, 7), 0, BASE_TZ) - Date.now()) / 864e5)); return d <= 1 ? 'останній день' : `ще ${d} ${plural(d, 'день', 'дні', 'днів')}`; };
// рядки таблиці: з board (синхронізує викладач) + мій результат одразу з мого документа
function wkRows(w = weekKey()) {
  const myId = token ? refCode(token) : '', mine = meWeekly[w];
  const rows = (board?.wkw === w ? board.list || [] : []).filter(x => x.wk && x.id !== myId).map(x => ({ n: x.n, av: x.av, lvl: x.lvl, ok: x.wk.o, t: x.wk.t }));
  if (mine) rows.push({ n: 'Ти', av: meAv(), lvl: myGrowth().lvl, ok: mine.ok ? 1 : 0, t: mine.tries, me: 1 });
  return rows.sort((a, b) => b.ok - a.ok || (b.me || 0) - (a.me || 0) || a.n.localeCompare(b.n, 'uk')); // без сортування за спробами — це не гонка
}
const wkTries = t => `${t} ${plural(t, 'спроба', 'спроби', 'спроб')}`;
function wkBoardHtml(w = weekKey()) {
  const rows = wkRows(w), ok = rows.filter(r => r.ok).length;
  return `<div class="wk-bd"><h4>📋 Таблиця тижня</h4><p class="wk-sum"><b>✅ ${ok}</b> ${plural(ok, 'розвʼязав', 'розвʼязали', 'розвʼязали')} · <b>💪 ${rows.length - ok}</b> ще в процесі</p>
    ${rows.length ? `<ul>${rows.map(r => `<li class="${r.ok ? 'ok' : ''}${r.me ? ' me' : ''}"><span class="wk-av">${avatarSvg(r.av || AV_DEFAULT, r.lvl, 30)}</span><b>${esc(r.n)}</b><em>${r.ok ? '✅' : '⏳'}</em><small>${wkTries(r.t)}</small></li>`).join('')}</ul>` : '<p class="muted small">Поки ніхто не пробував — будь першим 🚀</p>'}
    <p class="muted small">Рахуємо лише «розвʼязано / ще ні», а не швидкість. Спроб може бути скільки завгодно.</p></div>`;
}
// картка-запрошення (рейтинг і бокове меню розширеного вигляду)
function wkCard(mini) {
  const w = weekKey(), T = wkTask(w), m = meWeekly[w], ok = wkRows(w).filter(r => r.ok).length;
  return `<button type="button" class="wk-card${mini ? ' mini' : ''}${m?.ok ? ' done' : ''}" data-wkopen><span class="wk-ic" aria-hidden="true">⚡</span>
    <span class="wk-tx"><small>Задача тижня · ${wkLeft(w)}</small><b>${esc(T.t)}</b><em>${m?.ok ? `✅ Розвʼязано · ${wkTries(m.tries)}` : m ? `💪 ${wkTries(m.tries)} — ти близько!` : `Приз +${WK_PRIZE} 🪙`}${mini ? '' : ` · ✅ ${ok} ${plural(ok, 'учень', 'учні', 'учнів')}`}</em></span>
    ${mini ? '' : `<span class="wk-go">${m?.ok ? 'Таблиця' : 'Розвʼязати'} →</span>`}</button>`;
}
function wkOpen() {
  let l = 'py'; try { l = localStorage.getItem('rozklad-wk-lang') || 'py'; } catch {}
  lxTaskOpen(LX_LANGS[l] ? l : 'py', weekKey());
}
document.addEventListener('click', e => { if (e.target.closest('[data-wkopen]')) wkOpen(); });
// спроба: записуємо кожну перевірку; після «розвʼязано» документ заморожено (правила), приз — один раз
function wkTry(w, ok, code, lang, res) {
  const cur = meWeekly[w];
  if (cur?.ok) { if (ok) res.insertAdjacentHTML('beforeend', '<li class="win">✅ Задачу тижня вже зараховано — молодець!</li>'); return; }
  const tries = (cur?.tries || 0) + 1;
  res.insertAdjacentHTML('beforeend', ok ? `<li class="win">🎉 Задачу тижня розвʼязано${tries > 1 ? ` з ${tries}-ї спроби` : ' з першої спроби'}! +${WK_PRIZE} 🪙</li>`
    : `<li class="muted">Спроба ${tries}. Помилки — це нормально: у таблиці лише «розвʼязано / ще ні».</li>`);
  if (!token || !F) return;
  F.setDoc(F.doc(db, 'public', token, 'weekly', w), { ok, tries, lang, code: code.slice(0, 20000), task: wkTask(w).id, at: F.serverTimestamp() })
    .then(() => { if (ok && typeof kClaim === 'function') kClaim('wk:' + w, WK_PRIZE); })
    .catch(() => toast('Спробу не збережено — перевір інтернет'));
}
// 👩‍🏫 Вкладка викладача: хто розвʼязав, скільки спроб, код
let wkTW = '';
function wkTeacher() {
  const box = $('#tWeekly');
  if (!box || $('#tab-weekly')?.hidden) return;
  const w = wkTW || weekKey(), T = wkTask(w), now = weekKey();
  const rows = Object.entries(students).filter(([, st]) => st.token && !st.test && !st.archived).map(([n, st]) => ({ n, d: wklys[w + '@' + st.token] }))
    .sort((a, b) => (b.d ? b.d.ok ? 2 : 1 : 0) - (a.d ? a.d.ok ? 2 : 1 : 0) || a.n.localeCompare(b.n, 'uk'));
  const ok = rows.filter(r => r.d?.ok).length, tried = rows.filter(r => r.d && !r.d.ok).length;
  const h = `<div class="wk-t">
    <header class="wk-th"><button type="button" class="round" data-wkw="-7" aria-label="Попередній тиждень">‹</button>
      <div><small>Тиждень з ${longDate(w)}${w === now ? ' · поточний' : ''}</small><h3>⚡ ${esc(T.t)} <span>${'★'.repeat(T.lv)}${'☆'.repeat(3 - T.lv)}</span></h3></div>
      <button type="button" class="round" data-wkw="7" aria-label="Наступний тиждень"${w >= now ? ' disabled' : ''}>›</button></header>
    <p class="wk-td">${T.d}</p>
    <div class="wk-kpi"><div class="ok"><b>${ok}</b><span>розвʼязали</span></div><div class="try"><b>${tried}</b><span>ще пробують</span></div><div><b>${rows.length - ok - tried}</b><span>не пробували</span></div><div><b>+${WK_PRIZE} 🪙</b><span>приз</span></div></div>
    <table class="wk-tbl"><thead><tr><th>Учень</th><th>Статус</th><th>Спроб</th><th>Мова</th><th>Остання спроба</th><th></th></tr></thead><tbody>
    ${rows.map(({ n, d }) => `<tr class="${d?.ok ? 'ok' : d ? 'try' : 'no'}"><td><b>${esc(n)}</b></td><td>${d?.ok ? '✅ розвʼязано' : d ? '⏳ пробує' : '—'}</td><td>${d ? d.tries : ''}</td><td>${d ? LX_LANGS[d.lang] || '' : ''}</td>
      <td>${d && ms(d.at) ? lxAgo(ms(d.at)) : ''}</td><td>${d?.code ? `<button type="button" class="btn ghost sm" data-wkcode="${esc(w + '@' + students[n].token)}">👁 Код</button>` : ''}</td></tr>`).join('')}</tbody></table>
    <p class="muted small">Учні бачать лише імена й «розвʼязано / ще ні» зі спробами. Таблиця для учнів оновлюється, коли відкрито цей кабінет. Код бачиш тільки ти.</p></div>`;
  if (box._html !== h) box.innerHTML = box._html = h;
}
$('#tWeekly')?.addEventListener('click', e => {
  const b = e.target.closest('[data-wkw]');
  if (b) { wkTW = addDays(wkTW || weekKey(), +b.dataset.wkw); if (wkTW >= weekKey()) wkTW = ''; return wkTeacher(); }
  const c = e.target.closest('[data-wkcode]'), d = c && wklys[c.dataset.wkcode];
  if (!d) return;
  let dlg = $('#wkCodeDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'wkCodeDlg'; dlg.className = 'lx-dlg wk-code'; document.body.append(dlg); dlg.addEventListener('click', e => (e.target === dlg || e.target.closest('[data-wkx]')) && dlg.close()); }
  const n = Object.keys(students).find(k => students[k].token === c.dataset.wkcode.split('@')[1]) || '';
  dlg.innerHTML = `<div class="lx-hd"><h3>${esc(n)} · ${esc(LX_LANGS[d.lang] || '')}</h3><span class="lx-prog">${d.ok ? '✅ розвʼязано' : '⏳ ще ні'} · ${wkTries(d.tries)}</span><button type="button" class="x" data-wkx aria-label="Закрити">✕</button></div><pre class="wk-pre">${esc(d.code || '')}</pre>`;
  dlg.showModal();
});

// ---------- 🕰️ Машина часу: знімок коду після кожного збереження; за 2 хв редагування — один знімок ----------
function lxSnap(id, code, force) {
  if (!code || code.length > 60000) return;
  const h = lxGet('hist-' + id, []);
  if (h[0]?.code === code) return;
  if (!force && h[0] && Date.now() - h[0].t < 120000 && h.length > 1) h[0] = { t: Date.now(), code }; else h.unshift({ t: Date.now(), code });
  lxPut('hist-' + id, h.slice(0, 40));
}
const lxAgo = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'щойно' : s < 3600 ? `${Math.round(s / 60)} хв тому` : s < 86400 ? `${Math.round(s / 3600)} год тому` : new Date(t).toLocaleString('uk', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
function lxHist(w) {
  const id = w.dataset.app, h = lxGet('hist-' + id, []), cur = w.querySelector('.nb-code-b textarea').value;
  let dlg = $('#lxHistDlg');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'lxHistDlg'; dlg.className = 'lx-dlg lx-hist';
    dlg.innerHTML = '<div class="lx-hd"><h3>🕰️ Машина часу</h3><span class="lx-prog"></span><button type="button" class="x" data-lxh="close" aria-label="Закрити">✕</button></div><div class="lx-grid"><nav class="lx-list"></nav><section class="lx-main"></section></div>';
    document.body.append(dlg);
    dlg.addEventListener('click', async e => {
      const b = e.target.closest('[data-lxh]'); if (!b) return;
      const a = b.dataset.lxh, W = dlg._w, hh = lxGet('hist-' + W.dataset.app, []);
      if (a === 'close') return dlg.close();
      if (a === 'pick') { dlg._i = +b.dataset.i; return lxHistDraw(); }
      if (a === 'back') {
        const ta = W.querySelector('.nb-code-b textarea'), v = hh[dlg._i]?.code; if (v == null) return;
        if (!await ask('Повернути цю версію?', 'Теперішній код теж збережеться в машині часу — до нього можна буде повернутись.', '↩ Повернути', false)) return;
        lxSnap(W.dataset.app, ta.value, true); ta.value = v; nbCodeSync(W); if (typeof appSave === 'function') appSave(ta);
        dlg.close(); toast('↩ Версію повернуто');
      }
    });
  }
  dlg._w = w; dlg._i = 0; dlg._cur = cur;
  dlg.querySelector('.lx-prog').textContent = h.length ? `${h.length} ${h.length === 1 ? 'версія' : h.length < 5 ? 'версії' : 'версій'} · зберігаються на цьому пристрої` : '';
  lxHistDraw();
  dlg.showModal();
}
function lxHistDraw() {
  const dlg = $('#lxHistDlg'), w = dlg._w, id = w.dataset.app, h = lxGet('hist-' + id, []), lang = w.dataset.lang, cur = dlg._cur;
  if (!h.length) { dlg.querySelector('.lx-list').innerHTML = ''; dlg.querySelector('.lx-main').innerHTML = '<p class="lx-empty">Тут зʼявлятимуться версії твого коду — автоматично, поки ти пишеш. Зіпсував програму? Повернись у минуле на будь-який крок! ⏪</p>'; return; }
  const lines = s => s.split('\n').length;
  dlg.querySelector('.lx-list').innerHTML = h.map((x, i) => { const d = lines(x.code) - lines(cur);
    return `<button type="button" data-lxh="pick" data-i="${i}" class="${i === dlg._i ? 'on' : ''}"><i>${i ? '🕰️' : '🆕'}</i><span>${lxAgo(x.t)}</span><small>${lines(x.code)} ${lines(x.code) === 1 ? 'рядок' : 'рядків'}${x.code === cur ? ' · як зараз' : d ? ` · ${d > 0 ? '+' : ''}${d}` : ' · інший'}</small></button>`; }).join('');
  const x = h[dlg._i], cl = cur.split('\n'), now = new Set(cl);
  // рядки, яких зараз немає, — підсвічені: видно, що саме зміниться
  const html = nbLines(nbHi(x.code, lang)).split('<span class="ln">').map((p, i) => i && !now.has(x.code.split('\n')[i - 1]) ? '<span class="ln lx-chg">' + p : (i ? '<span class="ln">' : '') + p).join('');
  dlg.querySelector('.lx-main').innerHTML = `<div class="nb-code mc ed-th" data-ed="${edPref().t}" data-lang="${esc(lang)}"><div class="nb-code-h"><i></i><i></i><i></i><span class="mc-l">🕰️ ${esc(lxAgo(x.t))}</span></div><div class="nb-code-b"><pre>${html}</pre></div></div>
    <p class="muted small">Підсвічено рядки, яких зараз у коді немає.</p>
    <div class="lx-acts"><button type="button" class="btn" data-lxh="back"${x.code === cur ? ' disabled' : ''}>↩ Повернути цю версію</button></div>`;
}

// ---------- 🔗 Поділитися: код стискаємо й кладемо в посилання після # (на сервер не йде; код учня-власника туди не потрапляє) ----------
const lxB64 = u8 => { let s = ''; u8.forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const lxUnB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function lxPack(code) { const z = new Blob([new TextEncoder().encode(code)]).stream().pipeThrough(new CompressionStream('deflate')); return lxB64(new Uint8Array(await new Response(z).arrayBuffer())); }
async function lxUnpack(s) { const z = new Blob([lxUnB64(s)]).stream().pipeThrough(new DecompressionStream('deflate')); return new TextDecoder().decode(await new Response(z).arrayBuffer()); }
async function lxShare(w) {
  const code = w.querySelector('.nb-code-b textarea').value;
  if (!code.trim()) return toast('Спершу напиши програму');
  if (typeof CompressionStream !== 'function') return toast('Цей браузер не вміє робити посилання на код — онови його');
  const url = `${location.origin}${location.pathname}#code=${w.dataset.lang}~${await lxPack(code)}`;
  if (url.length > 12000) return toast('Програма завелика для посилання — завантаж її файлом ⬇');
  if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title: 'Мій код 💻', text: 'Подивись мою програму!', url }).catch(() => {});
  copyText(url, '🔗 Посилання скопійовано — надішли його другу');
}
async function lxShared() {
  const m = /^#code=(\w+)~([\w-]+)$/.exec(window.lxHash0 || location.hash); window.lxHash0 = '';
  if (!m || !NB_LANGS[m[1]] || typeof DecompressionStream !== 'function') return;
  let code; try { code = await lxUnpack(m[2]); } catch { return toast('Посилання на код пошкоджене'); }
  history.replaceState(null, '', location.pathname + location.search);
  const dlg = document.createElement('dialog'); dlg.className = 'lx-dlg lx-view';
  dlg.innerHTML = `<div class="lx-hd"><h3>💻 Програма від друга · ${esc(NB_LANGS[m[1]])}</h3><button type="button" class="x" aria-label="Закрити">✕</button></div>
    <p class="muted small">Запусти її${['py', 'c', 'cpp'].includes(m[1]) ? ', подивись крок за кроком' : ''} або скопіюй собі в «Додатки». Тут можна змінювати код — у друга нічого не зміниться.</p>
    <div class="lx-ed"></div><div class="lx-acts"><button type="button" class="btn" data-copy>📋 Копіювати код</button></div>`;
  document.body.append(dlg);
  const ed = nbCodeEl(m[1], code); ed.querySelector('.nb-code-x').hidden = true; dlg.querySelector('.lx-ed').append(ed);
  codeEvents(dlg, () => {});
  dlg.querySelector('.x').onclick = () => dlg.close();
  dlg.querySelector('[data-copy]').onclick = () => copyText(ed.querySelector('.nb-code-b textarea').value, 'Код скопійовано 📋 Встав його у свої «Додатки»');
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}

// ---------- 📸 Картинка коду: красива PNG з підсвіткою — для сторіз, чату чи портфоліо ----------
const LX_COL = { 't-k': '#C792EA', 't-s': '#C3E88D', 't-n': '#F78C6C', 't-c': '#6F7A9E', 't-f': '#82AAFF', 't-b': '#FFCB6B', 't-p': '#FF6E9C', 't-a': '#FFCB6B', 't-h': '#89DDFF' };
const LX_BG = { py: ['#234E7A', '#3776AB', '#FFD43B'], c: ['#283593', '#5C6BC0', '#A8B9CC'], cpp: ['#00599C', '#659AD2', '#B785FF'], lua: ['#0B1C3D', '#00A2FF', '#7FDBFF'], html: ['#E34F26', '#F06529', '#264DE4'] };
function lxImage(w) {
  const lang = w.dataset.lang, raw = w.querySelector('.nb-code-b textarea').value.replace(/\t/g, '    ').replace(/\s+$/, '');
  if (!raw.trim()) return toast('Спершу напиши програму');
  let lines = raw.split('\n'); const cut = lines.length > 60; if (cut) lines = lines.slice(0, 60);
  // підсвітка: беремо HTML з nbHi і розкладаємо на шматки [текст, колір] по рядках
  const tmp = document.createElement('pre'); tmp.innerHTML = nbHi(lines.join('\n'), lang);
  const rows = [[]];
  const walk = (n, col) => n.childNodes.forEach(c => { if (c.nodeType === 3) c.data.split('\n').forEach((t, i) => { if (i) rows.push([]); if (t) rows[rows.length - 1].push([t, col]); }); else walk(c, LX_COL[[...c.classList].find(k => LX_COL[k])] || col); });
  walk(tmp, '#E6EBFF');
  if (cut) rows.push([['…', '#6F7A9E']]);
  const W = 1080, PAD = 70, CP = 44, maxLen = Math.max(20, ...lines.map(l => l.length)), gut = String(rows.length).length;
  const fs = Math.max(13, Math.min(30, Math.floor((W - 2 * PAD - 2 * CP - (gut + 2) * 18) / (maxLen * .6)))), lh = Math.round(fs * 1.55), cw = fs * .6;
  const cardH = 76 + rows.length * lh + CP, H = Math.max(700, cardH + 2 * PAD + 60);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), bg = LX_BG[lang] || LX_BG.py, gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, bg[0]); gr.addColorStop(.6, bg[1]); gr.addColorStop(1, bg[2]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const y0 = Math.round((H - 60 - cardH) / 2);
  const rr = (x, y, w2, h2, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w2, y, x + w2, y + h2, r); g.arcTo(x + w2, y + h2, x, y + h2, r); g.arcTo(x, y + h2, x, y, r); g.arcTo(x, y, x + w2, y, r); g.closePath(); };
  g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 60; g.shadowOffsetY = 24; rr(PAD, y0, W - 2 * PAD, cardH, 26); g.fillStyle = '#0F1530'; g.fill(); g.restore();
  ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { g.beginPath(); g.arc(PAD + 34 + i * 28, y0 + 36, 9, 0, 7); g.fillStyle = c; g.fill(); });
  g.font = `600 22px Onest, system-ui, sans-serif`; g.fillStyle = '#8A93B8'; g.textAlign = 'center';
  g.fillText((typeof AH_FILE === 'object' && AH_FILE[w.dataset.app || lang]) || ({ py: 'main.py', c: 'main.c', cpp: 'main.cpp', lua: 'script.lua', html: 'index.html' }[lang] || 'code'), W / 2, y0 + 44);
  g.textAlign = 'left'; g.font = `${fs}px Consolas, "Cascadia Mono", "JetBrains Mono", ui-monospace, monospace`; g.textBaseline = 'middle';
  rows.forEach((r, i) => {
    const y = y0 + 76 + i * lh + lh / 2; let x = PAD + CP;
    g.fillStyle = '#4A5378'; g.fillText(String(i + 1).padStart(gut), x, y); x += (gut + 2) * cw;
    r.forEach(([t, c]) => { g.fillStyle = c; g.fillText(t, x, y); x += g.measureText(t).width; });
  });
  g.font = '700 24px Unbounded, Onest, sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'right'; g.fillText('Balan Study 💻', W - PAD, H - 40);
  cv.toBlob(async b => {
    const f = new File([b], 'kod.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [f], title: 'Мій код' }); return; } catch {} }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'kod.png'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('📸 Картинку збережено в «Завантаження»');
  }, 'image/png');
}

// ---------- панель кнопок під заголовком редактора в «Додатках» ----------
function lxBar(el, id) {
  if (el.querySelector('.lx-bar')) return;
  const lang = el.dataset.lang;
  el.querySelector('.nb-code-h').insertAdjacentHTML('afterend', `<div class="lx-bar">${LX_LANGS[lang] ? '<button type="button" data-lx="task">🏆 <span>Задачі</span></button>' : ''}<button type="button" data-lx="hist">🕰️ <span>Історія</span></button><button type="button" data-lx="share">🔗 <span>Поділитися</span></button><button type="button" data-lx="img">📸 <span>Картинка</span></button></div>`);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lx]'); if (!b) return;
  const w = b.closest('.nb-code'), a = b.dataset.lx;
  if (a === 'task') lxTaskOpen(w.dataset.lang);
  else if (a === 'hist') lxHist(w);
  else if (a === 'share') lxShare(w).catch(err => toast('Не вдалося: ' + err.message));
  else if (a === 'img') lxImage(w);
});
lxShared();
addEventListener('hashchange', lxShared);
