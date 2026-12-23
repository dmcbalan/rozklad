// 🔍 Крок за кроком (Python, C, C++) з візуалізатором змінних, списків і циклів · 📖 Глосарій у ДЗ · 📝 Чернетки ДЗ · 🌗 Тема редактора
// app.js викликає stepOpen / glApply через typeof; воркер запуску (RUN_WORKER) виконує TRACE_PY замість звичайного запуску

// ---------- 🔍 Трасування: sys.settrace записує кожен рядок — номер, змінні, вивід. Знімок — стан ДО виконання рядка ----------
const ST_LIMIT = 600;
const TRACE_PY = `
import sys, io, json
def _cv(v, d=0):
    t = type(v)
    if v is None or t in (bool, int, float): return {'t': 'n', 'v': repr(v)}
    if t is str: return {'t': 's', 'v': repr(v)[:60]}
    if t in (list, tuple) and d < 1: return {'t': 'l' if t is list else 'u', 'v': [_cv(x, d + 1) for x in v[:24]], 'n': len(v)}
    if t is dict and d < 1: return {'t': 'd', 'v': [[repr(k)[:20], _cv(x, d + 1)] for k, x in list(v.items())[:16]], 'n': len(v)}
    return {'t': 'o', 'v': repr(v)[:60]}
class _Stop(Exception): pass
def _snap(vs):
    r = {}
    for k, v in list(vs.items()):
        if k.startswith('_') or callable(v) or type(v).__name__ == 'module': continue
        r[k] = _cv(v)
    return r
def _run(src):
    steps, out, old = [], io.StringIO(), sys.stdout
    def tr(fr, ev, arg):
        if fr.f_code.co_filename != '<код>': return None
        if ev == 'line':
            if len(steps) >= ${ST_LIMIT}: raise _Stop()
            steps.append({'l': fr.f_lineno, 'f': fr.f_code.co_name, 'v': _snap(fr.f_locals), 'o': out.getvalue()[-3000:]})
        return tr
    def _inp(p=''):
        out.write(str(p))
        v = sys.stdin.readline()
        if not v: raise EOFError
        v = v.rstrip('\\n')
        out.write(v + '\\n')
        return v
    g, err = {'__name__': '__main__', 'input': _inp}, ''
    sys.stdout = out
    try:
        c = compile(src, '<код>', 'exec')
        sys.settrace(tr)
        exec(c, g)
    except _Stop: err = 'stop'
    except EOFError: err = 'input'
    except BaseException as e: err = type(e).__name__ + ': ' + str(e)
    finally:
        sys.settrace(None)
        sys.stdout = old
    steps.append({'l': 0, 'f': '<module>', 'v': _snap(g), 'o': out.getvalue()[-3000:], 'end': 1})
    return json.dumps({'steps': steps, 'err': err})
_run(__src)
`;
let st = null;
const ST_PTR = /^(i|j|k|idx|index|pos|p|left|right|mid|lo|hi)$/; // такі цілі змінні показуємо стрілкою під клітинкою списку
// значення змінної: список / кортеж — клітинки з номерами, словник — пари, решта — текстом
function stVal(v, prev, ptr) {
  if (v.t === 'l' || v.t === 'u') {
    const pv = prev && prev.t === v.t ? prev.v : null;
    return `<span class="st-arr${v.t === 'u' ? ' tup' : ''}">${v.v.map((x, i) => `<span class="st-cell${pv && JSON.stringify(pv[i]) !== JSON.stringify(x) ? ' chg' : ''}${ptr[i] ? ' ptr' : ''}"><b>${esc(x.t === 'l' || x.t === 'u' || x.t === 'd' ? '…' : x.v)}</b><small>${i}</small>${ptr[i] ? `<em>↑ ${esc(ptr[i])}</em>` : ''}</span>`).join('')}${v.n > v.v.length ? `<span class="st-more">ще ${v.n - v.v.length}</span>` : ''}${v.n ? '' : '<span class="st-more">порожній</span>'}</span>`;
  }
  if (v.t === 'd') return `<span class="st-dict">${v.v.map(([k, x]) => `<span><i>${esc(k)}</i><b>${esc(x.t === 'l' || x.t === 'd' ? '…' : x.v)}</b></span>`).join('') || '<span class="st-more">порожній</span>'}</span>`;
  return `<code class="st-v ${v.t === 's' ? 'str' : ''}">${esc(v.v)}</code>`;
}

// ---------- 💡 Пояснення рядків і «мертвий» код ----------
const stInd = l => (l.match(/^\s*/) || [''])[0].length;
const stShort = v => !v ? '' : v.t === 'l' || v.t === 'u' ? `[${v.v.map(x => x.v ?? '…').join(', ')}${v.n > v.v.length ? ', …' : ''}]` : v.t === 'd' ? '{…}' : v.v;
// рядки, які щось виконують: без порожніх, коментарів, else:/try:/finally: і продовжень багаторядкових дужок
function stCodeLines(lines) {
  const out = new Set(); let depth = 0;
  lines.forEach((l, k) => {
    const t = l.trim(), cont = depth > 0;
    depth = Math.max(0, depth + (t.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '').replace(/#.*/, '').match(/[([{]/g) || []).length - (t.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '').replace(/#.*/, '').match(/[)\]}]/g) || []).length);
    if (!t || t[0] === '#' || cont || /^(else|try|finally)\s*:/.test(t) || /^("{3}|'{3})/.test(t)) return;
    out.add(k + 1);
  });
  return out;
}
// рядок → назва функції, всередині якої він стоїть (або '')
function stFnOf(lines, ln) {
  let ind = stInd(lines[ln - 1] || '');
  for (let k = ln - 2; k >= 0; k--) { const l = lines[k]; if (!l.trim()) continue; const i = stInd(l); if (i < ind) { const m = /^\s*def\s+(\w+)/.exec(l); if (m) return m[1]; ind = i; } }
  return '';
}
// жодного разу не виконані рядки → { рядок: причина }. Лише коли програма дійшла до кінця: при помилці чи очікуванні вводу їх не знаємо
function stDeadCalc() {
  const ran = new Set(st.steps.map(x => x.l)), dead = {};
  if (st.lang !== 'py') { const called = new Set(st.steps.map(x => x.f)); Object.entries(st.exec || {}).forEach(([ln, f]) => { if (!ran.has(+ln)) dead[ln] = called.has(f) ? 'програма сюди не зайшла — умова була хибна' : `функцію ${f}() жодного разу не викликали`; }); return dead; }
  stCodeLines(st.lines).forEach(ln => { if (ran.has(ln)) return; const f = stFnOf(st.lines, ln); dead[ln] = f ? `функцію ${f}() жодного разу не викликали` : 'програма сюди не зайшла — умова була хибна'; });
  return dead;
}
// змінні, яким дали значення, але ніде не читають
function stUnused() {
  if (st.lang !== 'py') { const code = st.lines.map(l => ctStrip(l, false).s).join('\n'); return new Set([...(st.declared || [])].filter(n => (code.match(new RegExp(`\\b${n}\\b`, 'g')) || []).length === 1)); }
  const code = st.lines.map(l => l.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""').replace(/#.*/, '')).join('\n'), names = new Set();
  code.replace(/^\s*(\w+)\s*=(?!=)/gm, (m, n) => names.add(n)).replace(/^\s*for\s+(\w+)\s+in\b/gm, (m, n) => names.add(n));
  return new Set([...names].filter(n => n !== '_' && (code.match(new RegExp(`\\b${n}\\b`, 'g')) || []).length === 1));
}
const ST_LM = { append: 'додаємо елемент у кінець списку', pop: 'забираємо елемент зі списку', remove: 'видаляємо значення зі списку', insert: 'вставляємо елемент у список на вказане місце',
  sort: 'сортуємо список', reverse: 'перевертаємо список', clear: 'очищаємо', extend: 'додаємо в список кілька елементів' };
// що робить рядок (без запуску) — підказка при наведенні
function stDesc(L, known = {}) {
  const t = L.trim(); let m;
  if (!t || t[0] === '#') return t ? '💬 Коментар — пояснення для людей, програма його пропускає' : '';
  if ((m = /^(\w+)\s*=\s*int\(\s*input\(/.exec(t))) return `⌨️ Питаємо користувача, перетворюємо відповідь на ціле число (int) і кладемо в змінну ${m[1]}`;
  if ((m = /^(\w+)\s*=\s*float\(\s*input\(/.exec(t))) return `⌨️ Питаємо користувача, перетворюємо відповідь на дробове число (float) і кладемо в змінну ${m[1]}`;
  if ((m = /^(\w+)\s*=\s*input\(/.exec(t))) return `⌨️ Питаємо користувача й кладемо відповідь у змінну ${m[1]}. input() завжди дає текст — для чисел потрібен int()`;
  if ((m = /^(\w+)\s*(\+|-|\*|\/\/|\/|%)=\s*(.+)$/.exec(t))) return `${{ '+': '➕ Збільшуємо', '-': '➖ Зменшуємо', '*': '✖️ Множимо', '/': '➗ Ділимо', '//': '➗ Ділимо без остачі', '%': '➗ Беремо остачу від ділення' }[m[2]]} змінну ${m[1]} ${{ '+': 'на', '-': 'на', '*': 'на', '/': 'на', '//': 'на', '%': 'на' }[m[2]]} ${m[3]}`;
  if ((m = /^(\w+)\s*=(?!=)\s*(.+)$/.exec(t))) return known[m[1]] ? `✏️ Змінюємо значення змінної ${m[1]}: обчислюємо праву частину й кладемо результат` : /^\[/.test(m[2]) ? `📋 Створюємо список ${m[1]}` : /^\{/.test(m[2]) ? `📖 Створюємо словник ${m[1]}` : `📦 Створюємо змінну ${m[1]} і кладемо в неї значення`;
  if (/^print\(/.test(t)) return '🖥 Виводимо на екран те, що в дужках';
  if ((m = /^if\s+(.+):/.exec(t))) return `❓ Перевіряємо умову ${m[1]}. Якщо вона правдива — виконуються рядки з відступом нижче, інакше програма їх пропускає`;
  if ((m = /^elif\s+(.+):/.exec(t))) return `❓ Попередня умова не спрацювала, тож перевіряємо ще одну: ${m[1]}`;
  if (/^else\s*:/.test(t)) return '↪️ Інакше: ці рядки виконуються, коли жодна умова вище не справдилась';
  if ((m = /^for\s+(.+?)\s+in\s+(.+):/.exec(t))) return `🔁 Цикл for: змінна ${m[1]} по черзі бере кожне значення з ${m[2]}, і щоразу виконуються рядки з відступом`;
  if ((m = /^while\s+(.+):/.exec(t))) return `🔁 Цикл while: повторюємо рядки з відступом, поки умова ${m[1]} правдива`;
  if ((m = /^def\s+(\w+)\s*\((.*)\)\s*:/.exec(t))) return `🧩 Створюємо функцію ${m[1]}${m[2].trim() ? ` з параметрами ${m[2]}` : ''}. Тут її код лише запам'ятовується — виконається, коли її викличуть: ${m[1]}(…)`;
  if ((m = /^return\b\s*(.*)$/.exec(t))) return `↩️ Функція повертає ${m[1] ? `результат (${m[1]})` : 'керування'} туди, звідки її викликали`;
  if (/^(import|from)\b/.test(t)) return '📚 Підключаємо бібліотеку, щоб користуватися її готовими функціями';
  if (/^break\b/.test(t)) return '⛔ break — негайно виходимо з циклу';
  if (/^continue\b/.test(t)) return '⏭ continue — пропускаємо решту рядків і йдемо на наступне коло циклу';
  if (/^pass\b/.test(t)) return '⏸ pass — порожня дія, нічого не робить';
  if ((m = /^(\w+)\.(\w+)\(/.exec(t)) && ST_LM[m[2]]) return `📋 ${ST_LM[m[2]][0].toUpperCase() + ST_LM[m[2]].slice(1)} ${m[1]}`;
  if ((m = /^(\w+)\s*\(/.exec(t))) return `📞 Викликаємо функцію ${m[1]}`;
  return '▶ Виконуємо цей рядок';
}
console.assert(stDesc('x = int(input("?"))').includes('int') && stDesc('  total += 5').startsWith('➕') && stDesc('if a > 1:').startsWith('❓') && stDesc('nums.append(3)').includes('Додаємо') && stDesc('# x').startsWith('💬'), 'stDesc');
// що сталося саме на цьому кроці: правдива умова, нове значення, вивід
function stOutcome(i) {
  const s = st.steps[i], nx = st.steps[i + 1], L = (st.lines[s.l - 1] || '').trim();
  if (!nx) return '';
  const body = () => { for (let k = s.l; k < st.lines.length; k++) if (st.lines[k].trim() && !st.lines[k].trim().startsWith('#')) return stInd(st.lines[k]) > stInd(st.lines[s.l - 1]) ? k + 1 : 0; return 0; };
  const into = nx.l === body() || (nx.f !== s.f && !nx.end && /^(if|elif|while)\b/.test(L) === false);
  let m;
  if (/^(if|elif|while)\b/.test(L)) return nx.l === body() ? '✅ Зараз умова правдива — заходимо в блок' : `❌ Зараз умова хибна — ${/^while/.test(L) ? 'цикл закінчується' : 'блок пропускаємо'}`;
  if ((m = /^for\s+(\w+)/.exec(L))) return nx.l === body() ? `👉 Зараз ${m[1]} = ${stShort(nx.v[m[1]])}` : '🏁 Значення закінчились — цикл завершується';
  const out = nx.o.startsWith(s.o) ? nx.o.slice(s.o.length).trim() : '';
  const parts = [];
  if ((m = /^(\w+)\s*(?:[+\-*/%]|\/\/)?=(?!=)/.exec(L)) && nx.v[m[1]] && nx.f === s.f) parts.push(`📌 Тепер ${m[1]} = ${stShort(nx.v[m[1]])}`);
  if (out && !/input\(/.test(L)) parts.push(`🖥 На екрані: «${out.length > 80 ? out.slice(0, 80) + '…' : out}»`);
  if (!parts.length && into) return '';
  return parts.join(' · ');
}
function stDraw() {
  const dlg = $('#stDlg');
  if (!dlg || !st) return;
  const n = st.steps.length, s = st.steps[st.i], prev = st.i ? st.steps[st.i - 1] : null;
  dlg.querySelector('.st-cnt').textContent = n ? `Крок ${st.i + 1} з ${n}` : '';
  const seen = new Set(), loops = {};
  st.steps.slice(0, st.i + 1).forEach(x => { seen.add(x.l); if (/^\s*(for|while)\b/.test(st.lines[x.l - 1] || '')) loops[x.l] = (loops[x.l] || 0) + 1; });
  const dead = st.dead || {}, known = {};
  const DESC = st.lang === 'py' ? stDesc : stDescC;
  dlg.querySelector('.st-code').innerHTML = st.lines.map((l, k) => { const d = DESC(l, known), mm = /^\s*(\w+)\s*=(?!=)/.exec(l); if (mm) known[mm[1]] = 1;
    return `<div class="st-ln${s && s.l === k + 1 ? ' cur' : seen.has(k + 1) ? ' seen' : ''}${dead[k + 1] ? ' dead' : ''}" title="${esc(dead[k + 1] ? `⚪ Не виконувався: ${dead[k + 1]}` : d)}"><i>${k + 1}</i><code>${esc(l) || ' '}</code>${dead[k + 1] ? '<em class="st-dd">не виконувався</em>' : ''}${loops[k + 1] ? `<em title="Скільки разів цикл перевіряв умову">🔁 ${loops[k + 1]}</em>` : ''}</div>`; }).join('');
  dlg.querySelector('.st-ln.cur')?.scrollIntoView({ block: 'nearest' });
  let msg;
  if (st.load) msg = st.msg || '⏳ Готую покрокове виконання…';
  else if (!n) msg = st.err ? `❌ ${st.err}` : 'Немає кроків';
  else if (s.end) msg = st.err === 'stop' ? `⏹ Зупинено після ${n - 1} кроків — далі показати не можна. Якщо цикл нескінченний — перевір його умову` : st.err === 'input' ? '⌨️ Програма чекає відповіді — введи її нижче й натисни Enter'
    : st.err ? `❌ ${st.err}` : '✅ Програма завершилась. Нижче — змінні в кінці';
  else msg = `▶ Зараз виконається рядок ${s.l}${s.f !== '<module>' && s.f !== 'main' ? ` — у функції ${s.f}()` : ''}`;
  dlg.querySelector('.st-msg').textContent = msg;
  // 💡 що робить рядок і що сталося; у кінці — підсумок: невиконані рядки й непотрібні змінні
  let why = '';
  if (s && !s.end) { const o = st.lang === 'py' ? stOutcome(st.i) : stOutcomeC(st.i); why = `<b>💡 ${esc(DESC(st.lines[s.l - 1] || '', s.v))}</b>${o ? `<span>${esc(o)}</span>` : ''}`; }
  else if (s?.end && !st.err) {
    const dl = Object.keys(dead).map(Number), rng = dl.reduce((a, x) => { const r = a[a.length - 1]; if (r && x === r[1] + 1) r[1] = x; else a.push([x, x]); return a; }, []).map(([a, b]) => a === b ? a : `${a}–${b}`);
    const un = [...st.unused];
    why = (dl.length ? `<b>⚪ ${dl.length > 1 ? `Рядки ${rng.join(', ')} жодного разу не виконались` : `Рядок ${rng[0]} жодного разу не виконався`}</b><span>Вони бліді в коді — торкнись рядка, щоб побачити чому. Це гілки, куди програма не зайшла, або функції, які ніхто не викликав. Спробуй інші відповіді — і програма піде іншим шляхом</span>` : '<b>🎯 Кожен рядок програми виконався хоча б раз</b>')
      + (un.length ? `<span>⚠️ ${un.length > 1 ? 'Змінні' : 'Змінна'} ${un.join(', ')} ${un.length > 1 ? 'отримують' : 'отримує'} значення, але ніде не ${un.length > 1 ? 'використовуються' : 'використовується'} — ${un.length > 1 ? 'їх' : 'її'} можна прибрати</span>` : '');
  }
  const wb = dlg.querySelector('.st-why'); wb.innerHTML = why; wb.hidden = !why;
  dlg.querySelector('.st-msg').className = 'st-msg' + (s?.end && st.err && st.err !== 'input' ? ' bad' : '');
  // input(): поле відповіді прямо тут — відповідь додається, програма перезапускається й крокує далі з того ж місця
  const ask = dlg.querySelector('.st-ask'), asking = !!s?.end && st.err === 'input';
  if (ask.hidden === asking) { ask.hidden = !asking; if (asking) { const q = (s.o || '').split('\n').pop().trim(); ask.querySelector('span').textContent = q || 'Відповідь програмі:'; ask.querySelector('input').value = ''; setTimeout(() => ask.querySelector('input').focus(), 0); } }
  const vars = s ? Object.entries(s.v) : [], same = prev && prev.f === s.f;
  const ptr = {}; // для кожного списку: номер клітинки → назва змінної-«вказівника»
  vars.forEach(([k, v]) => { if (v.t === 'n' && ST_PTR.test(k) && /^-?\d+$/.test(v.v)) ptr[k] = +v.v; });
  dlg.querySelector('.st-vars').innerHTML = `<h4>${s && s.f !== '<module>' && s.f !== 'main' ? `📦 Змінні функції ${esc(s.f)}()` : '📦 Змінні'}</h4>` + (vars.length ? vars.map(([k, v]) => {
    const pv = same ? prev.v[k] : undefined, chg = same && JSON.stringify(pv) !== JSON.stringify(v), nw = same && pv === undefined;
    const p = {}; if (v.t === 'l' || v.t === 'u') Object.entries(ptr).forEach(([pk, i]) => { if (i >= 0 && i < v.v.length) p[i] = p[i] ? p[i] + ', ' + pk : pk; });
    return `<div class="st-var${chg ? ' chg' : ''}"><span class="st-k">${esc(k)}${nw ? ' <small>нова</small>' : chg ? ' <small>змінилась</small>' : ''}${st.unused?.has(k) ? ' <small class="un" title="Значення є, але програма його ніде не використовує">не використовується</small>' : ''}</span>${stVal(v, pv, p)}</div>`;
  }).join('') : '<p class="st-none">Поки що змінних немає</p>');
  dlg.querySelector('.st-out pre').textContent = s?.o || '';
  const r = dlg.querySelector('[data-st="seek"]');
  r.max = Math.max(0, n - 1); r.value = st.i; r.disabled = n < 2;
  dlg.querySelectorAll('.st-ctl button').forEach(b => b.disabled = !n || (/first|prev/.test(b.dataset.st) && !st.i) || (/next|last/.test(b.dataset.st) && st.i >= n - 1));
  dlg.querySelector('[data-st="play"]').textContent = st.play ? '⏸ Пауза' : '▶ Авто';
  if (st.play) dlg.querySelector('[data-st="play"]').disabled = false;
}
const stGo = i => { if (!st) return; st.i = Math.max(0, Math.min(st.steps.length - 1, i)); stDraw(); };
function stPlay() {
  if (st.play) { clearInterval(st.play); st.play = 0; return stDraw(); }
  if (st.i >= st.steps.length - 1) st.i = 0;
  st.play = setInterval(() => { if (st.i >= st.steps.length - 1) { clearInterval(st.play); st.play = 0; return stDraw(); } stGo(st.i + 1); }, 700);
  stDraw();
}
function stDialog() {
  let dlg = $('#stDlg');
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'stDlg'; dlg.className = 'st-dlg';
  dlg.innerHTML = `<div class="st-hd"><h3>🔍 Крок за кроком</h3><span class="st-cnt"></span><button type="button" class="x" data-st="close" aria-label="Закрити">✕</button></div>
    <p class="st-msg" aria-live="polite"></p>
    <p class="st-why" hidden></p>
    <form class="st-ask" hidden><span></span><input aria-label="Відповідь програмі" placeholder="Введи відповідь і натисни Enter" autocomplete="off" spellcheck="false"><button type="submit">↵ Відповісти</button></form>
    <div class="st-grid"><div class="st-code"></div><div class="st-side"><div class="st-vars"></div><div class="st-out"><h4>🖥 Вивід</h4><pre></pre></div></div></div>
    <div class="st-ctl"><button type="button" data-st="first" title="На початок">⏮</button><button type="button" data-st="prev">◀ Назад</button><button type="button" data-st="play">▶ Авто</button><button type="button" data-st="next">Далі ▶</button><button type="button" data-st="last" title="В кінець">⏭</button>
      <input type="range" data-st="seek" min="0" max="0" value="0" aria-label="Перейти до кроку"></div>
    <p class="st-tip">Жовтий рядок — той, що виконається наступним. Наведи на будь-який рядок або торкнись його — побачиш, що він робить. Бліді рядки не виконались жодного разу. 🔁 — скільки разів спрацював цикл. Списки показано клітинками з номерами, а змінні i, j, idx — стрілками під ними.</p>`;
  document.body.append(dlg);
  dlg.addEventListener('click', e => {
    const ln = e.target.closest('.st-ln');
    if (ln?.title) return toast(ln.title); // на телефоні немає наведення — пояснення рядка за дотиком
    const b = e.target.closest('button[data-st]');
    if (!b || !st) return;
    const a = b.dataset.st;
    if (a === 'close') return dlg.close();
    if (st.play && a !== 'play') { clearInterval(st.play); st.play = 0; }
    if (a === 'play') return stPlay();
    stGo({ first: 0, prev: st.i - 1, next: st.i + 1, last: st.steps.length - 1 }[a]);
  });
  dlg.querySelector('.st-ask').addEventListener('submit', e => {
    e.preventDefault();
    if (!st || st.load) return;
    const v = e.target.querySelector('input').value, i = st.steps.length - 2; // крок з input() — останній перед кінцем
    stepOpen(st.w, [...st.ans, v], i + 1);
  });
  dlg.addEventListener('input', e => { if (e.target.dataset.st === 'seek' && st) stGo(+e.target.value); });
  dlg.addEventListener('keydown', e => { if (!st || e.target.matches('input[type=range]')) return; if (e.key === 'ArrowRight') { e.preventDefault(); stGo(st.i + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); stGo(st.i - 1); } });
  dlg.addEventListener('close', () => { if (st?.play) clearInterval(st.play); if (st?.kill) clearTimeout(st.kill); });
  return dlg;
}
function stepOpen(w, ans = [], from = 0) {
  const code = w.querySelector('.nb-code-b textarea').value;
  if (!code.trim()) return toast('Спершу напиши код');
  if (runBox) runStop(runBox, '⏹ Зупинено — відкрито покрокове виконання');
  st = { lines: code.split('\n'), steps: [], i: 0, err: '', load: true, play: 0, w, ans, lang: w.dataset.lang || 'py' };
  const dlg = stDialog();
  stDraw();
  if (!dlg.open) dlg.showModal();
  const me0 = st, fail = m => { if (st !== me0) return; clearTimeout(st.kill); st.load = false; st.err = m; stDraw(); };
  if (st.lang === 'c' || st.lang === 'cpp') { st.kill = setTimeout(() => fail('Компілятор не відповідає понад 40 с — спробуй ще раз'), 40000); ctRun(w, ans, from, me0).catch(e => fail('Не вдалося: ' + e.message)); return; }
  st.kill = setTimeout(() => { runW?.terminate(); runW = null; fail('Python не відповідає понад 40 с — спробуй ще раз'); }, 40000);
  if (!runW) runW = new Worker(URL.createObjectURL(new Blob([RUN_WORKER], { type: 'text/javascript' })));
  runW.onmessage = ({ data: m }) => {
    if (st !== me0) return;
    if (m.t === 'load') { st.msg = '⏳ Завантажую Python (лише перший раз, ~10 МБ)…'; stDraw(); }
    else if (m.t === 'trace') { clearTimeout(st.kill); try { const r = JSON.parse(m.d); st.steps = r.steps; st.err = r.err; } catch { st.err = 'не вдалося прочитати кроки'; } st.load = false; st.dead = st.err || !st.steps.length ? {} : stDeadCalc(); st.unused = stUnused(); st.i = Math.min(from, Math.max(0, st.steps.length - 1)); stDraw(); }
    else if (m.t === 'exc') fail(`${m.name}: ${m.msg}`);
    else if (m.t === 'err') fail(String(m.s).trim());
  };
  runW.postMessage({ lang: 'py', code, input: w.querySelector('.nb-in')?.value || '', answers: ans, seed: 1, trace: TRACE_PY, tur: /\bturtle\b/.test(code) ? TURTLE_PY : undefined });
}

// ---------- 🔍 Крок за кроком для C і C++: компілятор віддалений (godbolt), тож зупинити програму не можна.
// Замість цього перед кожним рядком вставляємо «датчик» — він друкує номер рядка й змінні в службовому форматі.
// Номери рядків не зсуваються: датчик стоїть на тому самому рядку. Не вийшло скомпілювати з датчиками — звичайна компіляція скаже справжню помилку.
// godbolt віддає не більше ~46 КБ виводу — датчики зупиняються раніше, щоб кроки не обрізались посередині
const CT_BUDGET = 28000, CT_S = '\x02', CT_E = '\x03', CT_F = '\x1f', CT_A = '\x1c', CT_I = '\x1d';
const CT_TYPES_C = '(?:unsigned\\s+|signed\\s+)?(?:long\\s+long(?:\\s+int)?|long\\s+double|long(?:\\s+int)?|short(?:\\s+int)?|int|char|float|double|bool|_Bool|size_t|unsigned|signed)';
const CT_TYPES_CPP = `(?:${CT_TYPES_C}|(?:std::)?string|(?:std::)?vector\\s*<[^;=(]*>|auto)`;
const CT_KW = /^(if|for|while|switch|return|else|do|case|default|sizeof|catch|new|delete)$/;
// рядок без вмісту лапок і коментарів (довжина та сама — позиції збігаються); bc — чи ми всередині /* … */
function ctStrip(l, bc) {
  let o = '', i = 0, inB = bc;
  while (i < l.length) {
    if (inB) { if (l.startsWith('*/', i)) { inB = false; o += '  '; i += 2; } else { o += ' '; i++; } continue; }
    const c = l[i];
    if (l.startsWith('/*', i)) { inB = true; o += '  '; i += 2; continue; }
    if (l.startsWith('//', i)) { o += ' '.repeat(l.length - i); break; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < l.length && l[j] !== c) j += l[j] === '\\' ? 2 : 1; o += c + ' '.repeat(Math.max(0, Math.min(j, l.length) - i - 1)) + (j < l.length ? c : ''); i = j + 1; continue; }
    o += c; i++;
  }
  return { s: o, bc: inB };
}
// розбити текст за комами верхнього рівня
const ctSplit = (t, ch = ',') => { const r = [], op = ch === ',' ? '([{<' : '([{', cl = ch === ',' ? ')]}>' : ')]}'; let d = 0, cur = ''; for (const c of t) { if (op.includes(c)) d++; else if (cl.includes(c)) d--; if (c === ch && d === 0) { r.push(cur); cur = ''; } else cur += c; } r.push(cur); return r; };
// оголошення змінних у тексті (без лапок): [{ n, ty, arr, init }]
function ctDecls(t, cpp, local) {
  const m = new RegExp(`^\\s*(?:(?:const|static|constexpr)\\s+)*(${cpp ? CT_TYPES_CPP : CT_TYPES_C})\\s*(?=[\\w*&])`).exec(t);
  if (!m) return [];
  const ty = m[1].replace(/\s+/g, ' '), body = t.slice(m[0].length).replace(/;\s*$/, '');
  if (!local && /^\s*\w+\s*\(/.test(body) && !/=/.test(body.split('(')[0])) return []; // на верхньому рівні це функція: int f(...)
  return ctSplit(body).map(d => {
    const x = /^\s*([*&]*)\s*(\w+)\s*((?:\[[^\]]*\])*)\s*([={(].*)?$/.exec(d);
    if (!x || x[1].includes('*') || CT_KW.test(x[2]) || (x[3].match(/\[/g) || []).length > (cpp ? 2 : 1)) return null;
    if (x[4] && /^=\s*\[/.test(x[4])) return null; // лямбда
    if (x[4] && x[4][0] === '(' && !cpp) return null;
    return { n: x[2], ty, arr: x[3] ? (x[3].match(/\[/g) || []).length : 0, init: !!x[4] || /string|vector/.test(ty) };
  }).filter(Boolean);
}
console.assert(JSON.stringify(ctDecls('int a = 1, b, c[5];', 0).map(v => [v.n, v.arr, v.init])) === '[["a",0,true],["b",0,false],["c",1,false]]' && !ctDecls('int f(int x)', 0).length && ctDecls('vector<int> v = {1, 2};', 1)[0].n === 'v', 'ctDecls');
// чи рядок дає значення змінній n (для неініціалізованих: показуємо її лише після першого присвоєння)
const ctSets = (t, n, arr) => (arr && new RegExp(`\\b\\w+\\s*\\([^;]*\\b${n}\\b`).test(t)) || new RegExp(`\\b${n}\\s*(?:\\[[^\\]]*\\]\\s*)*(?:=(?!=)|[-+*/%&|^]=|\\+\\+|--)|(?:\\+\\+|--)\\s*${n}\\b|>>\\s*${n}\\b|&\\s*${n}\\b|\\b(?:scanf|fgets|gets|strcpy|getline|memset|sprintf)\\s*\\([^;]*\\b${n}\\b`).test(t);
// C: вираз, що друкує значення однієї змінної
function ctPrintC(v) {
  const t = v.ty, n = v.n, base = t.replace(/^(const|static) /, '');
  const fmt = /long double/.test(base) ? ['%Lg', ''] : /double|float/.test(base) ? ['%g', ''] : /long long/.test(base) ? (/unsigned/.test(base) ? ['%llu', ''] : ['%lld', '']) : /long/.test(base) ? (/unsigned/.test(base) ? ['%lu', ''] : ['%ld', ''])
    : /size_t/.test(base) ? ['%zu', ''] : /unsigned/.test(base) ? ['%u', ''] : ['%d', ''];
  if (v.arr) return /^(?:unsigned |signed )?char$/.test(base) ? `tr_str_(${n})` : `({ int tr_k_ = (int)(sizeof(${n}) / sizeof(${n}[0])); tr_w_ += printf("${CT_A}%d", tr_k_); for (int tr_i_ = 0; tr_i_ < tr_k_ && tr_i_ < 24; tr_i_++) ${/bool/i.test(base) ? `tr_w_ += printf("${CT_I}%s", ${n}[tr_i_] ? "true" : "false")` : /^char$/.test(base) ? `tr_w_ += printf("${CT_I}'%c'", ${n}[tr_i_])` : `tr_w_ += printf("${CT_I}${fmt[0]}", ${n}[tr_i_])`}; 0; })`;
  if (/bool/i.test(base)) return `(tr_w_ += printf("%s", ${n} ? "true" : "false"))`;
  if (/^(?:unsigned |signed )?char$/.test(base)) return `(tr_w_ += printf("'%c'", ${n}))`;
  return `(tr_w_ += printf("${fmt[0]}", ${n}))`;
}
const CT_PRE_C = `#include <stdio.h>
#include <stdlib.h>
static int tr_n_ = 0; static long tr_w_ = 0;
static void tr_end_(void) { fputs("${CT_S}END${CT_E}", stdout); }
__attribute__((constructor)) static void tr_init_(void) { setvbuf(stdout, 0, _IONBF, 0); atexit(tr_end_); }
static int tr_str_(const char *s) { int i = 0; putchar('"'); for (; s && s[i] && i < 60; i++) { char c = s[i]; putchar(c == 2 || c == 3 || c == 31 || c == 28 || c == 29 || c == 10 ? '?' : c); } putchar('"'); tr_w_ += i + 2; return 0; }
static void tr_b_(int l, const char *f) { if (++tr_n_ > ${ST_LIMIT} || tr_w_ > ${CT_BUDGET}) { fputs("${CT_S}STOP${CT_E}", stdout); fflush(stdout); _Exit(0); } tr_w_ += printf("${CT_S}%d${CT_F}%s", l, f); }
static void tr_k_(const char *k) { tr_w_ += printf("${CT_F}%s${CT_F}", k); }
`;
const CT_PRE_CPP = `#include <iostream>
#include <sstream>
#include <string>
#include <vector>
#include <cstdio>
#include <cstdlib>
namespace tr_ {
  static int n_ = 0; static long w_ = 0;
  inline void end_() { std::fputs("${CT_S}END${CT_E}", stdout); }
  static struct Init_ { Init_() { std::setvbuf(stdout, nullptr, _IONBF, 0); std::atexit(end_); } } init_;
  inline std::string esc_(std::string s) { for (auto &c : s) if (c == 2 || c == 3 || c == 31 || c == 28 || c == 29 || c == 10) c = '?'; return s.size() > 60 ? s.substr(0, 60) + "…" : s; }
  template <class T> auto pv(std::ostream &o, const T &v, int) -> decltype(o << v, void()) { o << v; }
  template <class T> void pv(std::ostream &o, const T &, long) { o << "?"; }
  inline void pv(std::ostream &o, const std::string &v, int) { o << '"' << esc_(v) << '"'; }
  inline void pv(std::ostream &o, char v, int) { o << '\\'' << v << '\\''; }
  inline void pv(std::ostream &o, bool v, int) { o << (v ? "true" : "false"); }
  template <size_t N> void pv(std::ostream &o, const char (&v)[N], int) { o << '"' << esc_(v) << '"'; }
  template <class T> void pv(std::ostream &o, const std::vector<T> &v, int);
  template <class T, size_t N> void pv(std::ostream &o, const T (&a)[N], int);
  template <class T> void items_(std::ostream &o, const T *a, size_t n, bool top) {
    if (top) { o << "${CT_A}" << n; for (size_t i = 0; i < n && i < 24; i++) { o << "${CT_I}"; std::ostringstream s; pv(s, a[i], 0); o << s.str(); } }
    else { o << '['; for (size_t i = 0; i < n && i < 8; i++) { if (i) o << ", "; pv(o, a[i], 0); } if (n > 8) o << ", …"; o << ']'; }
  }
  static bool top_ = true;
  template <class T> void pv(std::ostream &o, const std::vector<T> &v, int) { bool t = top_; top_ = false; items_(o, v.data(), v.size(), t); top_ = t; }
  template <class T, size_t N> void pv(std::ostream &o, const T (&a)[N], int) { bool t = top_; top_ = false; items_(o, a, N, t); top_ = t; }
  inline void vals_(std::ostream &) {}
  template <class A, class... R> void vals_(std::ostream &o, const char *k, const A &a, const R &...r) { std::ostringstream s; top_ = true; pv(s, a, 0); std::string x = s.str(); for (auto &c : x) if (c == 2 || c == 3 || c == 31 || c == 10) c = '?'; o << "${CT_F}" << k << "${CT_F}" << x; vals_(o, r...); }
  template <class... A> int t(int l, const char *f, const A &...a) {
    std::ostringstream o; o << "${CT_S}" << l << "${CT_F}" << f; vals_(o, a...); o << "${CT_E}"; std::string x = o.str();
    if (++n_ > ${ST_LIMIT} || (w_ += (long)x.size()) > ${CT_BUDGET}) { std::fputs("${CT_S}STOP${CT_E}", stdout); std::fflush(stdout); std::_Exit(0); }
    std::fputs(x.c_str(), stdout); return 1;
  }
}
`;
// головне: код учня → код з датчиками + які рядки «виконувані» (для «не виконувався») і змінні (для «не використовується»)
function ctInstrument(code, lang) {
  const cpp = lang === 'cpp', lines = code.split('\n'), out = [], exec = {}, declared = new Set();
  // області видимості: g — глобально, ns — namespace, fn — тіло функції, blk — блок, init — {1, 2}, type — struct/class (туди не лізем)
  const stack = [{ k: 'g', vars: [] }];
  let bc = false, par = 0, prev = '', pend = null, pendFn = null, bodyVars = null;
  const inFn = () => { for (let i = stack.length - 1; i >= 0; i--) { const k = stack[i].k; if (k === 'type' || k === 'init') return null; if (k === 'fn') return stack[i].fn; } return null; };
  const visible = extra => { const m = new Map(); stack.forEach(sc => sc.vars.forEach(v => { if (v.ready) m.set(v.n, v); })); extra.forEach(v => m.set(v.n, v)); return [...m.values()]; };
  const probe = (L, fn, extra = []) => {
    const vs = visible(extra);
    return cpp ? `tr_::t(${L}, "${fn}"${vs.map(v => `, "${v.n}", ${v.n}`).join('')})`
      : `(tr_b_(${L}, "${fn}")${vs.map(v => `, tr_k_("${v.n}"), ${ctPrintC(v)}`).join('')}, fputs("${CT_E}", stdout), 1)`;
  };
  lines.forEach((raw, k) => {
    const L = k + 1, ss = ctStrip(raw, bc), s = ss.s, t = s.trim(), bv = bodyVars || []; bc = ss.bc;
    const fn = inFn(), cont = par > 0 || (prev && !/[;{}:)]$|^#|\belse$|\bdo$/.test(prev));
    const ind = raw.match(/^\s*/)[0], lead = s.slice(ind.length).trimEnd();
    let line = raw;
    const skip = !t || /^(#|{|else\b(?!\s+if\b)|case\b|default\b|(public|private|protected)\s*:)/.test(lead) || (/^}/.test(lead) && !/^}\s*else\s+if\s*\(/.test(lead)) || /^\w+\s*:(?!:)/.test(lead);
    if (fn && !cont && !skip) {
      const hdr = /^(?:}\s*)?(else\s+if|if|while|for)\s*\(/.exec(lead);
      if (hdr) {
        // датчик у самій умові — спрацьовує при кожній перевірці, тобто на кожному колі циклу
        const open = ind.length + hdr[0].length - 1; let d = 0, close = -1;
        for (let i = open; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')' && !--d) { close = i; break; } }
        if (close > 0) {
          const inner = raw.slice(open + 1, close), innerS = s.slice(open + 1, close);
          if (hdr[1] === 'for') {
            const parts = ctSplit(innerS, ';');
            if (parts.length === 3) {
              const fv = ctDecls(parts[0] + ';', cpp, 1).map(v => ({ ...v, ready: true })); fv.forEach(v => declared.add(v.n));
              const a = parts[0].length, b = a + 1 + parts[1].length, cond = inner.slice(a + 1, b).trim();
              line = raw.slice(0, open + 1) + inner.slice(0, a + 1) + ' ' + probe(L, fn, [...bv, ...fv]) + (cond ? ` && (${cond})` : '') + inner.slice(b) + raw.slice(close);
              pend = fv; exec[L] = fn;
            } else if (cpp && parts.length === 1 && /[^:]:[^:]/.test(innerS)) { // for (auto x : v) — x видно в тілі
              pend = ctDecls(innerS.split(/:(?!:)/)[0] + ';', cpp, 1).map(v => ({ ...v, ready: true })); pend.forEach(v => declared.add(v.n));
            }
          } else { line = raw.slice(0, open + 1) + probe(L, fn, bv) + ` && (${inner})` + raw.slice(close); exec[L] = fn; }
        }
      } else {
        const braceless = /^(?:}\s*)?(else\s+if|if|while|for)\s*\(.*\)$|^(?:}\s*)?else$|^do$/.test(prev), p = probe(L, fn, bv);
        if (!braceless) { line = ind + p + '; ' + raw.slice(ind.length); exec[L] = fn; }
        else if (/;$/.test(lead) && !/^(switch|do)\b/.test(lead)) { const ce = ind.length + lead.length; line = ind + '{ ' + p + '; ' + raw.slice(ind.length, ce) + ' }' + raw.slice(ce); exec[L] = fn; }
      }
    }
    if (bodyVars && t && t !== '{') bodyVars = null;
    // заголовок функції на верхньому рівні: «тип назва(параметри)» — наступна «{» відкриє її тіло
    const topK = stack[stack.length - 1].k;
    if ((topK === 'g' || topK === 'ns') && !cont && /\)\s*(const\s*)?\{?$/.test(t)) {
      const m = /^(?:(?:static|inline|constexpr)\s+)*[\w:<>,\s*&]*?[\w>*&]\s*[*&]?\s*\b(\w+)\s*\(([^()]*)\)\s*(?:const\s*)?\{?$/.exec(t);
      if (m && !CT_KW.test(m[1])) {
        const ps = !m[2].trim() || m[2].trim() === 'void' ? [] : ctSplit(m[2]).map(x => { const q = /^\s*(?:const\s+)?(.*?)\s*([&*]*)\s*(\w+)\s*(\[\s*\w*\s*\])?\s*$/.exec(x);
          return q && !q[2].includes('*') && !q[4] && (cpp || new RegExp(`^(?:${CT_TYPES_C})$`).test(q[1].trim())) ? { n: q[3], ty: q[1].trim(), arr: 0, init: true, ready: true } : null; }).filter(Boolean);
        pendFn = { fn: m[1], vars: ps };
      }
    }
    // дужки — області видимості
    let lastNon = prev.slice(-1);
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '(') par++;
      else if (c === ')') par = Math.max(0, par - 1);
      else if (c === '{') {
        const top = stack[stack.length - 1], head = s.slice(0, i).trim() || prev;
        let sc = { k: 'blk', vars: [] };
        if (/[=,({[]/.test(lastNon) && lastNon !== ')') sc.k = 'init';
        else if (top.k === 'type') sc.k = 'type';
        else if (/\b(struct|class|union|enum)\b/.test(head) && !/\)\s*$/.test(head)) sc.k = 'type';
        else if (/\bnamespace\b|extern\s*"/.test(head)) sc.k = 'ns';
        else if ((top.k === 'g' || top.k === 'ns') && pendFn) { sc = { k: 'fn', fn: pendFn.fn, vars: pendFn.vars }; pendFn = null; }
        else if (top.k === 'g' || top.k === 'ns') sc.k = 'type'; // невідоме на верхньому рівні — не чіпаємо
        if (sc.k === 'blk' && pend) { sc.vars = pend; pend = null; }
        stack.push(sc);
      } else if (c === '}') { if (stack.length > 1) stack.pop(); }
      if (c.trim()) lastNon = c;
    }
    // нові змінні цього рядка (у for(...) вони вже враховані)
    const cur = stack[stack.length - 1];
    if (t && cur.k !== 'type' && cur.k !== 'init' && !/^(?:}\s*)?(for|while|if|else|return|switch)\b|^#/.test(t) && !(cur.k === 'fn' && /\)\s*(const\s*)?\{$/.test(t)))
      ctSplit(t.replace(/^[{}\s]+/, ''), ';').forEach(x => ctDecls(x + ';', cpp, cur.k !== 'g' && cur.k !== 'ns').forEach(v => { declared.add(v.n); cur.vars.push({ ...v, ready: v.init, line: L }); }));
    // неініціалізовані стають видимими після першого присвоєння
    stack.forEach(sc => sc.vars.forEach(v => { if (!v.ready && (v.line !== L ? ctSets(s, v.n, v.arr) : ctSets(s.slice(s.search(new RegExp(`\\b${v.n}\\b`)) + v.n.length), v.n))) v.ready = true; }));
    if (pend && /^(?:}\s*)?for\s*\(.*\)$/.test(t)) bodyVars = [...bv, ...pend];
    else if (pend && t && !/{/.test(s) && !/^(?:}\s*)?for\s*\(/.test(t)) pend = null;
    if (t) prev = t;
    out.push(line);
  });
  return { src: cpp ? CT_PRE_CPP : CT_PRE_C, code: out.join('\n'), exec, declared };
}
// службовий вивід → кроки у форматі TRACE_PY: { l, f, v, o }
function ctParse(out) {
  const steps = []; let o = '', stop = false, ended = false;
  const val = x => x.startsWith(CT_A) ? (p => ({ t: 'l', n: +p[0], v: p.slice(1).map(y => ({ t: /^["']/.test(y) ? 's' : 'n', v: y })) }))(x.slice(1).split(CT_I))
    : { t: /^"/.test(x) ? 's' : 'n', v: x };
  out.split(CT_S).forEach((chunk, i) => {
    if (!i) { o += chunk; return; }
    const e = chunk.indexOf(CT_E), rec = e < 0 ? chunk : chunk.slice(0, e), rest = e < 0 ? '' : chunk.slice(e + 1);
    if (rec === 'STOP') stop = true;
    else if (rec === 'END') ended = true;
    else if (e >= 0) { const f = rec.split(CT_F), v = {}; for (let j = 2; j + 1 < f.length; j += 2) v[f[j]] = val(f[j + 1]); steps.push({ l: +f[0], f: f[1], v, o: o.slice(-3000) }); }
    o += rest;
  });
  return { steps, o, stop, ended };
}
console.assert((r => r.steps.length === 2 && r.steps[1].v.a.t === 'l' && r.steps[1].v.a.v[1].v === '5' && r.steps[1].o === 'hi' && r.o === 'hi!')(ctParse(`${CT_S}3${CT_F}main${CT_E}hi${CT_S}4${CT_F}main${CT_F}a${CT_F}${CT_A}2${CT_I}4${CT_I}5${CT_E}!`)), 'ctParse');
async function ctRun(w, ans, from, me0) {
  const lang = w.dataset.lang, isC = lang === 'c', code = st.lines.join('\n');
  const L = String(w.querySelector('.nb-in')?.value || '').split('\n'); if (L[L.length - 1] === '') L.pop();
  const all = [...L, ...ans], stdin = all.length ? all.join('\n') + '\n' : '', pre = isC ? C_PRE(1) : CPP_PRE(1);
  const ins = ctInstrument(code, lang);
  st.msg = `⏳ Компілюю ${isC ? 'C' : 'C++'} з покроковими датчиками (1–3 с)…`; stDraw();
  let r = await cppExec(pre + ins.src + ins.code, stdin, isC);
  if (st !== me0) return;
  const fail = m => { st.load = false; st.err = m; clearTimeout(st.kill); stDraw(); };
  if (!r) return fail('Не вдалося зв’язатися з компілятором — перевір інтернет і спробуй ще раз');
  if (r.build != null) {
    const plain = await cppExec(pre + code, stdin, isC);
    if (st !== me0) return;
    const OFF = pre.split('\n').length - 1, em = plain?.build?.split('\n').map(x => x.match(/:(\d+):\d+: (?:fatal )?error: (.*)$/)).find(Boolean);
    console.warn('ctInstrument: не скомпілювалось з датчиками', r.build.slice(0, 800));
    return fail(plain?.build != null ? `Помилка компіляції${em ? ` у рядку ${Math.max(1, em[1] - OFF)}: ${em[2]}` : ''} — виправ її, і тоді можна крокувати` : 'Ця програма поки занадто хитра для покрокового режиму 🙈 Звичайний «▶ Запустити» працює');
  }
  const k = r.out.indexOf('@@ASK@@'), p = ctParse(k >= 0 ? r.out.slice(0, k) : r.out), sig = (r.errOut.match(/SIG[A-Z]+/) || [])[0];
  const err = p.stop || (k < 0 && !p.ended && !sig && !r.code && !r.timedOut) ? 'stop' : k >= 0 ? 'input' : r.timedOut ? 'програма працювала надто довго' : sig === 'SIGSEGV' ? 'SIGSEGV — звернення поза межі масиву чи пам’яті' : sig === 'SIGFPE' ? 'SIGFPE — ділення на нуль' : sig || (r.code ? 'програма завершилась з кодом ' + r.code : '');
  const last = p.steps[p.steps.length - 1];
  p.steps.push({ l: 0, f: last?.f || 'main', v: last?.v || {}, o: p.o.slice(-3000), end: 1 });
  st.steps = p.steps; st.err = err; st.load = false; clearTimeout(st.kill);
  st.exec = ins.exec; st.declared = ins.declared;
  st.dead = err ? {} : stDeadCalc(); st.unused = stUnused();
  st.i = Math.min(from, Math.max(0, st.steps.length - 1)); stDraw();
}
// 💡 що робить рядок C/C++
const CT_TY = t => /string/.test(t) ? 'рядок (текст)' : /vector/.test(t) ? 'вектор (список, що росте)' : /double|float/.test(t) ? 'дробове число' : /bool/.test(t) ? 'так/ні (bool)' : /char/.test(t) ? 'символ' : 'ціле число';
function stDescC(L) {
  const t = L.trim(), cpp = st?.lang === 'cpp'; let m;
  if (!t) return '';
  if (/^\/\/|^\/\*|^\*/.test(t)) return '💬 Коментар — пояснення для людей, компілятор його пропускає';
  if ((m = /^#include\s*[<"](.+)[>"]/.exec(t))) return `📚 Підключаємо бібліотеку <${m[1]}>${{ iostream: ' — cin і cout для вводу й виводу', 'stdio.h': ' — printf і scanf', string: ' — тип string для тексту', vector: ' — vector, список, що росте', 'string.h': ' — strlen, strcpy для рядків', 'math.h': ' — sqrt, pow', cmath: ' — sqrt, pow', 'stdlib.h': ' — rand, abs', algorithm: ' — sort, max, min' }[m[1]] || ''}`;
  if (/^#define\s+(\w+)/.test(t)) return `🔖 Константа ${/^#define\s+(\w+)/.exec(t)[1]}: компілятор скрізь підставить її значення`;
  if (/^using\s+namespace\s+std/.test(t)) return '✂️ Дозволяє писати cout замість std::cout';
  if (/^(int|void)\s+main\s*\(/.test(t)) return '🚪 Функція main — з неї починається програма';
  if (t === '{') return '{ — початок блоку';
  if (/^}/.test(t) && !/else|while/.test(t)) return '} — кінець блоку';
  if ((m = /^(?:}\s*)?else\s+if\s*\((.*)\)/.exec(t))) return `❓ Попередня умова не спрацювала, тож перевіряємо ще одну: ${m[1]}`;
  if (/^(?:}\s*)?else\b/.test(t)) return '↪️ Інакше: цей блок виконується, коли умова вище хибна';
  if ((m = /^if\s*\((.*)\)/.exec(t))) return `❓ Перевіряємо умову ${m[1]}. Якщо правда — виконується блок нижче, інакше програма його пропускає`;
  if ((m = /^for\s*\(([^;]*);([^;]*);([^)]*)\)/.exec(t))) return `🔁 Цикл for: спочатку ${m[1].trim() || '—'}, повторюємо, поки ${m[2].trim() || 'завжди'}, після кожного кола ${m[3].trim() || '—'}`;
  if ((m = /^for\s*\((.*):(.*)\)/.exec(t))) return `🔁 Цикл по всіх елементах ${m[2].trim()}: щоразу ${m[1].trim()} — наступний елемент`;
  if ((m = /^(?:}\s*)?while\s*\((.*)\)/.exec(t))) return `🔁 Цикл while: повторюємо, поки ${m[1]} — правда`;
  if (/^do\b/.test(t)) return '🔁 Цикл do…while: блок виконається хоча б раз, а умову перевіримо в кінці';
  if ((m = /^switch\s*\((.*)\)/.exec(t))) return `🔀 switch: дивимось на значення ${m[1]} і стрибаємо до потрібного case`;
  if ((m = /^case\s+(.*):/.exec(t))) return `🏷 Варіант: коли значення дорівнює ${m[1]}`;
  if (/^default\s*:/.test(t)) return '🏷 Усі інші значення';
  if (/^break\b/.test(t)) return '⛔ break — виходимо з циклу чи switch';
  if (/^continue\b/.test(t)) return '⏭ continue — одразу на наступне коло циклу';
  if ((m = /^return\b\s*(.*?);?$/.exec(t))) return m[1] === '0' ? '🏁 return 0 — програма завершилась успішно' : `↩️ Функція повертає ${m[1] ? m[1] : 'керування'} туди, звідки її викликали`;
  if ((m = /^cin\s*>>(.*);/.exec(t))) return `⌨️ Читаємо з клавіатури значення в ${m[1].split('>>').map(x => x.trim()).join(', ')}`;
  if (/^getline\s*\(/.test(t)) return '⌨️ Читаємо з клавіатури цілий рядок разом із пробілами';
  if (/^scanf\s*\(/.test(t)) return '⌨️ scanf читає з клавіатури за шаблоном: %d — ціле, %lf — дробове, %s — слово, %c — символ. & — «поклади сюди»';
  if (/^(std::)?cout\s*<</.test(t)) return `🖥 Виводимо на екран те, що після <<${/endl|\\n/.test(t) ? '. endl або \\n — перехід на новий рядок' : ''}`;
  if (/^printf\s*\(/.test(t)) return '🖥 printf друкує текст за шаблоном: %d — ціле число, %f — дробове, %s — текст, %c — символ, \\n — новий рядок';
  const d = ctDecls(t, cpp, 1);
  if (d.length) return d.map(v => v.arr ? `📋 Масив ${v.n} — кілька значень під номерами з 0` : `📦 Змінна ${v.n}: ${CT_TY(v.ty)}${v.init ? '' : ' (поки без значення)'}`).join(' · ');
  if ((m = /^(?:(?:static|inline)\s+)?[\w:<>*&\s]+?\s+(\w+)\s*\(([^)]*)\)\s*\{?$/.exec(t)) && !CT_KW.test(m[1])) return `🧩 Функція ${m[1]}${m[2].trim() && m[2].trim() !== 'void' ? ` з параметрами ${m[2]}` : ''}. Тут її код лише описано — виконається, коли її викличуть`;
  if ((m = /^(\w+)\s*(\+\+|--)\s*;/.exec(t)) || (m = /^(\+\+|--)\s*(\w+)\s*;/.exec(t))) { const n = /\w/.test(m[1][0]) ? m[1] : m[2], op = t.includes('++') ? '➕ Збільшуємо' : '➖ Зменшуємо'; return `${op} ${n} на 1`; }
  if ((m = /^([\w.[\]]+)\s*(\+|-|\*|\/|%)=\s*(.+);/.exec(t))) return `${{ '+': '➕ Збільшуємо', '-': '➖ Зменшуємо', '*': '✖️ Множимо', '/': '➗ Ділимо', '%': '➗ Беремо остачу:' }[m[2]]} ${m[1]} на ${m[3]}`;
  if ((m = /^([\w.]+)\.(push_back|pop_back|clear|size|insert|erase)\s*\(/.exec(t))) return `📋 ${{ push_back: 'Додаємо елемент у кінець', pop_back: 'Забираємо останній елемент з', clear: 'Очищаємо', size: 'Дізнаємось розмір', insert: 'Вставляємо елемент у', erase: 'Видаляємо елемент з' }[m[2]]} ${m[1]}`;
  if ((m = /^([\w.[\]]+)\s*=(?!=)\s*(.+);/.exec(t))) return `✏️ Обчислюємо ${m[2]} і кладемо результат у ${m[1]}`;
  if ((m = /^(\w+)\s*\(/.exec(t))) return `📞 Викликаємо функцію ${m[1]}`;
  return '▶ Виконуємо цей рядок';
}
console.assert(stDescC('for (int i = 0; i < 5; i++)').startsWith('🔁') && stDescC('int x = 5;').includes('ціле') && stDescC('cin >> a >> b;').includes('a, b') && stDescC('sum += a[i];').startsWith('➕'), 'stDescC');
// що сталося на кроці: умова правда/хибна, які змінні змінились, що надрукували
function stOutcomeC(i) {
  const s = st.steps[i], nx = st.steps[i + 1], L = (st.lines[s.l - 1] || '').trim();
  if (!nx) return '';
  const lines = Object.keys(st.exec || {}).map(Number).sort((a, b) => a - b), after = lines.find(x => x > s.l);
  const hdr = /^(?:}\s*)?(else\s+if|if|while|for)\s*\(/.exec(L);
  if (hdr) {
    const yes = nx.l === after && nx.f === s.f;
    if (hdr[1] === 'for') { const m = /\(\s*(?:[\w:<>]+\s+)?(\w+)/.exec(L); return yes ? `👉 Умова правда — заходимо в цикл${m && nx.v[m[1]] ? `, ${m[1]} = ${stShort(nx.v[m[1]])}` : ''}` : '🏁 Умова хибна — цикл завершується'; }
    return yes ? '✅ Умова правда — заходимо в блок' : `❌ Умова хибна — ${hdr[1] === 'while' ? 'цикл закінчується' : 'блок пропускаємо'}`;
  }
  const parts = [];
  if (nx.f === s.f) Object.entries(nx.v).forEach(([k, v]) => { const p = s.v[k]; if (!p || JSON.stringify(p) !== JSON.stringify(v)) parts.push(`📌 ${k} = ${stShort(v)}`); });
  const out = nx.o.startsWith(s.o) ? nx.o.slice(s.o.length).trim() : '';
  if (out) parts.push(`🖥 На екрані: «${out.length > 80 ? out.slice(0, 80) + '…' : out}»`);
  if (nx.f !== s.f && !nx.end) parts.push(nx.l < s.l || !lines.includes(nx.l) ? `📞 Заходимо у функцію ${nx.f}()` : `↩️ Повертаємось у ${nx.f}()`);
  return parts.slice(0, 4).join(' · ');
}

// ---------- 📖 Глосарій: терміни в тексті ДЗ підкреслені, натиснув — пояснення ----------
const GLOSS = [
  ['змінн\\p{L}*', 'Змінна', 'Коробка з назвою, де програма зберігає значення: число, текст чи список. Наприклад: score = 0'],
  ['цикл\\p{L}*', 'Цикл', 'Повторення тих самих дій кілька разів. У Python — for і while, у Scratch — «повторити» і «завжди».'],
  ['функці\\p{L}*', 'Функція', 'Іменований шматок коду, який можна викликати багато разів. У Python створюється словом def.'],
  ['умов\\p{L}*', 'Умова', 'Перевірка «так чи ні». Якщо умова правдива — виконується одна частина коду (if), інакше — інша (else).'],
  ['спис(?:ок|к\\p{L}*)', 'Список', 'Кілька значень по порядку в одній змінній: [1, 2, 3]. Номери (індекси) починаються з 0.'],
  ['масив\\p{L}*', 'Масив', 'Те саме, що список: значення по порядку під номерами з 0.'],
  ['індекс\\p{L}*', 'Індекс', 'Номер елемента в списку чи тексті. Перший елемент має індекс 0.'],
  ['алгоритм\\p{L}*', 'Алгоритм', 'Точна послідовність кроків, щоб розв’язати задачу — як рецепт.'],
  ['спрайт\\p{L}*', 'Спрайт', 'Персонаж або об’єкт у Scratch чи грі, який рухається й реагує на події.'],
  ['баг(?:и|ів|а|у|ом)?', 'Баг', 'Помилка в програмі. Шукати й виправляти баги — «дебажити».'],
  ['параметр\\p{L}*', 'Параметр', 'Значення, яке функція отримує в дужках: у def hello(name) параметр — name.'],
  ['аргумент\\p{L}*', 'Аргумент', 'Значення, яке передають у функцію під час виклику: hello("Аня") — "Аня" є аргументом.'],
  ['словник\\p{L}*', 'Словник', 'Пари «ключ: значення»: {"кіт": 3}. Значення знаходять за ключем.'],
  ['коментар\\p{L}*', 'Коментар', 'Пояснення в коді для людей — програма його пропускає. У Python починається з #.'],
  ['бібліотек\\p{L}*', 'Бібліотека', 'Готовий набір функцій, який підключають через import: random, turtle, math.'],
  ['поді[яїйюєі]\\p{L}*', 'Подія', 'Те, що стається під час роботи програми: клік, натискання клавіші, старт гри. Програма може на це реагувати.'],
  ['клон\\p{L}*', 'Клон', 'Копія спрайта в Scratch, яка діє сама по собі.'],
  ['координат\\p{L}*', 'Координати', 'Числа x і y, що задають місце на сцені. У Scratch центр — x: 0, y: 0.'],
  ['тег(?:и|ів|а|у|ом)?', 'Тег', 'Позначка в HTML у кутових дужках: <h1>, <p>, <img>. Каже браузеру, що це за частина сторінки.'],
  ['print', 'print()', 'Виводить текст чи значення на екран: print("Привіт").'],
  ['input', 'input()', 'Чекає, поки користувач щось введе, і повертає це як текст: name = input("Як тебе звати? ")'],
  ['if', 'if', '«Якщо»: виконує код лише тоді, коли умова правдива. if x > 5:'],
  ['elif', 'elif', '«Інакше, якщо»: ще одна умова, яку перевіряють, коли попередня не спрацювала.'],
  ['else', 'else', '«Інакше»: код, що виконується, коли умова в if не справдилась.'],
  ['for', 'for', 'Цикл «для кожного»: for i in range(5): повторить дії 5 разів.'],
  ['while', 'while', 'Цикл «поки»: повторює дії, поки умова правдива. Обережно з нескінченним циклом!'],
  ['def', 'def', 'Створює власну функцію: def hello(): …'],
  ['return', 'return', 'Повертає результат з функції туди, звідки її викликали.'],
  ['range', 'range()', 'Ряд чисел для циклу: range(3) — це 0, 1, 2.'],
  ['import', 'import', 'Підключає бібліотеку: import random.'],
  ['len', 'len()', 'Довжина: скільки елементів у списку чи символів у тексті. len("кіт") → 3'],
];
const GL_RX = new RegExp(`(^|[^\\p{L}\\w])(${GLOSS.map(g => `(${g[0]})`).join('|')})(?![\\p{L}\\w])`, 'giu');
const glFind = s => { const out = []; GL_RX.lastIndex = 0; let m; while ((m = GL_RX.exec(s))) { const k = m.slice(3).findIndex(Boolean); out.push({ at: m.index + m[1].length, w: m[2], k }); } return out; };
console.assert(glFind('Створи змінну і цикл').map(x => GLOSS[x.k][1]).join() === 'Змінна,Цикл' && !glFind('багато списати форма').length && glFind('use print()')[0]?.w === 'print', 'glFind');
// обгортаємо перше входження кожного терміна в блоці; посилання й уже оброблене не чіпаємо
function glApply(root) {
  root?.querySelectorAll('.hw-text, .ov-hw-t').forEach(el => {
    if (el.dataset.gl === el.textContent) return;
    const used = new Set(), walk = n => [...n.childNodes].forEach(c => {
      if (c.nodeType === 1) { if (!c.closest('a, .gl-w')) walk(c); return; }
      if (c.nodeType !== 3) return;
      const hits = glFind(c.data).filter(h => !used.has(h.k) && used.add(h.k));
      if (!hits.length) return;
      const f = document.createDocumentFragment(); let last = 0;
      hits.forEach(h => { f.append(c.data.slice(last, h.at)); const b = document.createElement('button'); b.type = 'button'; b.className = 'gl-w'; b.dataset.gl = h.k; b.textContent = h.w; f.append(b); last = h.at + h.w.length; });
      f.append(c.data.slice(last)); c.replaceWith(f);
    });
    walk(el);
    el.dataset.gl = el.textContent;
  });
}
function glShow(b) {
  let pop = $('#glPop');
  if (!pop) { pop = document.createElement('div'); pop.id = 'glPop'; pop.className = 'gl-pop'; pop.setAttribute('role', 'tooltip'); }
  (b.closest('dialog') || document.body).append(pop); // у модальному вікні — всередині, інакше не буде видно
  const [, t, d] = GLOSS[+b.dataset.gl];
  pop.innerHTML = `<b>📖 ${esc(t)}</b><p>${esc(d)}</p>`;
  pop.hidden = false;
  const r = b.getBoundingClientRect(), w = Math.min(300, innerWidth - 20);
  pop.style.width = w + 'px';
  pop.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + 'px';
  pop.style.top = (r.bottom + 8 + pop.offsetHeight > innerHeight ? r.top - pop.offsetHeight - 8 : r.bottom + 8) + 'px';
}
const glHide = () => { const p = $('#glPop'); if (p) p.hidden = true; };
addEventListener('scroll', glHide, { passive: true });
addEventListener('keydown', e => e.key === 'Escape' && glHide());

// ---------- 📝 Чернетка ДЗ ----------
function draftSave() {
  const f = $('#subForm'), hw = f.dataset.hw, el = f.elements;
  if (!hw || !token || !F) return;
  const text = el['text'].value.slice(0, 20000), link = el['link'].value.trim().slice(0, 500);
  if (!text.trim() && !link) return toast('Чернетка порожня — напиши хоч щось');
  F.setDoc(F.doc(db, 'public', token, 'drafts', hw), { text, link, updated: F.serverTimestamp() })
    .then(() => { meDrafts = { ...meDrafts, [hw]: { text, link } }; $('#subDlg').close(); f.reset(); toast('📝 Чернетку збережено — доробиш пізніше'); render(); })
    .catch(e => toast('Не вдалося зберегти чернетку: ' + e.message));
}

// ---------- 🌗 Тема редактора: світла / темна, окремо від теми сайту (спільна з «Додатками») ----------
function edToggle() {
  let o = {}; try { o = JSON.parse(localStorage.getItem('rozklad-ed') || '{}'); } catch {}
  o.t = edPref().t === 'light' ? 'night' : 'light';
  try { localStorage.setItem('rozklad-ed', JSON.stringify(o)); } catch {}
  edApply();
}

document.addEventListener('click', e => {
  const t = e.target;
  const g = t.closest('.gl-w');
  if (g) { e.preventDefault(); return glShow(g); }
  if (!t.closest('#glPop')) glHide();
  const sb = t.closest('.nb-step');
  if (sb) return stepOpen(sb.closest('.nb-code'));
  if (t.closest('.nb-th')) return edToggle();
  if (t.closest('[data-subdraft]')) draftSave();
});
