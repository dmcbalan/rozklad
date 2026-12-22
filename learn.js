// 🔍 Крок за кроком (Python) з візуалізатором змінних, списків і циклів · 📖 Глосарій у ДЗ · 📝 Чернетки ДЗ · 🌗 Тема редактора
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
  stCodeLines(st.lines).forEach(ln => { if (ran.has(ln)) return; const f = stFnOf(st.lines, ln); dead[ln] = f ? `функцію ${f}() жодного разу не викликали` : 'програма сюди не зайшла — умова була хибна'; });
  return dead;
}
// змінні, яким дали значення, але ніде не читають
function stUnused() {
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
  dlg.querySelector('.st-code').innerHTML = st.lines.map((l, k) => { const d = stDesc(l, known), mm = /^\s*(\w+)\s*=(?!=)/.exec(l); if (mm) known[mm[1]] = 1;
    return `<div class="st-ln${s && s.l === k + 1 ? ' cur' : seen.has(k + 1) ? ' seen' : ''}${dead[k + 1] ? ' dead' : ''}" title="${esc(dead[k + 1] ? `⚪ Не виконувався: ${dead[k + 1]}` : d)}"><i>${k + 1}</i><code>${esc(l) || ' '}</code>${dead[k + 1] ? '<em class="st-dd">не виконувався</em>' : ''}${loops[k + 1] ? `<em title="Скільки разів цикл перевіряв умову">🔁 ${loops[k + 1]}</em>` : ''}</div>`; }).join('');
  dlg.querySelector('.st-ln.cur')?.scrollIntoView({ block: 'nearest' });
  let msg;
  if (st.load) msg = st.msg || '⏳ Готую покрокове виконання…';
  else if (!n) msg = st.err ? `❌ ${st.err}` : 'Немає кроків';
  else if (s.end) msg = st.err === 'stop' ? `⏹ Зупинено після ${ST_LIMIT} кроків — можливо, цикл нескінченний` : st.err === 'input' ? '⌨️ Програма чекає відповіді — введи її нижче й натисни Enter'
    : st.err ? `❌ ${st.err}` : '✅ Програма завершилась. Нижче — змінні в кінці';
  else msg = `▶ Зараз виконається рядок ${s.l}${s.f !== '<module>' ? ` — у функції ${s.f}()` : ''}`;
  dlg.querySelector('.st-msg').textContent = msg;
  // 💡 що робить рядок і що сталося; у кінці — підсумок: невиконані рядки й непотрібні змінні
  let why = '';
  if (s && !s.end) { const o = stOutcome(st.i); why = `<b>💡 ${esc(stDesc(st.lines[s.l - 1] || '', s.v))}</b>${o ? `<span>${esc(o)}</span>` : ''}`; }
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
  dlg.querySelector('.st-vars').innerHTML = `<h4>${s && s.f !== '<module>' ? `📦 Змінні функції ${esc(s.f)}()` : '📦 Змінні'}</h4>` + (vars.length ? vars.map(([k, v]) => {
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
  st = { lines: code.split('\n'), steps: [], i: 0, err: '', load: true, play: 0, w, ans };
  const dlg = stDialog();
  stDraw();
  if (!dlg.open) dlg.showModal();
  const me0 = st, fail = m => { if (st !== me0) return; clearTimeout(st.kill); st.load = false; st.err = m; stDraw(); };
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
