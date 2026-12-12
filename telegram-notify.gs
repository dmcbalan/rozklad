/**
 * Balan Study — сповіщення викладачу в Telegram (@balan_study_bot) з розкладу.
 * Працює в Google Apps Script (script.google.com) під акаунтом власника Firebase (ikramoonfeyx@gmail.com), не на сайті.
 * Ключ бота НЕ пишіть у цей код: він зберігається у «Властивостях скрипту» як BOT_TOKEN.
 *
 * Що надсилає (перевірка щохвилини):
 *  💬 нові повідомлення в чаті від учнів і батьків;
 *  📬 здані ДЗ, практичні й екзаменаційні роботи;
 *  ⏰ за 5 хв до уроку: хто, з котрої до котрої (кілька годин поспіль — одним повідомленням), тип заняття.
 *  📚 напередодні уроку (з HW_HOUR) — учню нагадування про нездане ДЗ (кабінет + push), викладачу — підсумок.
 *
 * Як підключити — див. README розкладу, розділ «Сповіщення в Telegram».
 */

const PROJECT = 'rozklad-zanyat-fe37b';
const DB = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';
const TZ = 'Europe/Kyiv';
const SITE = 'https://balanstudy.com.ua/rozklad/';
const MEET = 'https://meet.google.com/fyx-nwim-wno';
const REMIND_MIN = 5; // за скільки хвилин до уроку нагадувати викладачу (Telegram)
const PUSH_MIN = 15;  // за скільки хвилин до уроку нагадувати учню (push на телефон)
const HW_HOUR = 18;   // о котрій (за Києвом) напередодні уроку нагадувати учню про нездане ДЗ; щоб вимкнути — 24
const KIND = { regular: 'за розкладом', makeup: 'відпрацювання', extra: 'додаткове', moved: 'перенос', trial: '🎁 пробний урок' };

/** 1) Запустіть один раз після того, як написали боту /start. */
function setup() {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('BOT_TOKEN');
  if (!token) throw new Error('Додайте BOT_TOKEN: ⚙️ Налаштування проєкту → Властивості скрипту.');
  if (!props.getProperty('CHAT_ID')) {
    const res = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/getUpdates', { muteHttpExceptions: true }).getContentText());
    const upd = (res.result || []).reverse().find(u => u.message && u.message.chat);
    if (!upd) throw new Error('Спершу напишіть боту /start у Telegram і запустіть setup ще раз. (Або додайте CHAT_ID у Властивості скрипту вручну.)');
    props.setProperty('CHAT_ID', String(upd.message.chat.id));
  }
  // перевірка доступу до бази розкладу
  fs_('GET', '/lessons?pageSize=1');
  props.setProperty('LAST', new Date().toISOString()); // старі повідомлення не надсилаємо — лише нові з цієї миті
  props.setProperty('LAST_SUBS', props.getProperty('LAST'));
  // лише свій тригер (інші скрипти проєкту не чіпаємо)
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'check').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('check').timeBased().everyMinutes(1).create();
  send_('✅ Розклад Balan Study підключено. Надсилатиму:\n💬 повідомлення учнів і батьків\n📬 здані ДЗ і роботи\n⏰ нагадування за ' + REMIND_MIN + ' хв до уроку');
}

/** 2) Щохвилини (тригер). Можна запустити вручну, щоб перевірити. */
function check() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return; // попередній запуск ще працює
  try {
    const lines = [];
    // кожна частина окремо: якщо, наприклад, ще будується індекс для ДЗ, чат і нагадування про уроки однаково працюють
    [() => events_(lines, 'messages'), () => events_(lines, 'subs'), () => reminders_(lines), () => pushes_(), () => hwReminders_(lines)].forEach(part => { try { part(); } catch (e) { notifyError_(e); } });
    if (lines.length) send_(lines.join('\n\n'));
  } finally { lock.releaseLock(); }
}

// ---------- нові повідомлення, ДЗ і роботи ----------
function events_(lines, kind) {
  const props = PropertiesService.getScriptProperties(), key = kind === 'subs' ? 'LAST_SUBS' : 'LAST'; // окрема позначка часу для чату й ДЗ
  const last = props.getProperty(key) || props.getProperty('LAST') || new Date().toISOString();
  let newest = last;
  const who = students_();
  const take = d => { if (d.created && d.created > newest) newest = d.created; };

  if (kind === 'messages') for (const d of since_('messages', last)) {
    take(d);
    const m = d.data, par = d.path[0] === 'parents', name = (par ? who.byPtok : who.byToken)[d.path[1]] || 'учень';
    if (m.by !== (par ? 'parent' : 'student')) continue; // свої відповіді не надсилаємо
    const att = { image: '📷 Фото', file: '📎 ' + (m.name || 'Файл'), voice: '🎤 Голосове' }[m.kind] || '';
    const text = m.kind === 'sticker' ? '🎨 стікер' : [att, cut_(m.text, 600)].filter(Boolean).join(' ');
    lines.push((par ? '👪 <b>Батьки ' + esc_(name) + '</b>' : '💬 <b>' + esc_(name) + '</b>') + ':\n' + esc_(text) + '\n<a href="' + SITE + '#tab:chats">Відповісти в чаті</a>');
  }
  if (kind === 'subs') for (const d of since_('subs', last)) {
    take(d);
    if (d.path[0] !== 'public') continue;
    const s = d.data, name = who.byToken[d.path[1]] || 'учень', work = /^[pe][a-z0-9]{9}$/.test(s.hw || '');
    const w = work ? ((who.works[name] || {})[s.hw] || {}) : null;
    const what = work ? (s.hw[0] === 'e' ? '🎓 екзаменаційну роботу' : '🛠 практичну роботу') + (w.topic ? ' «' + w.topic + '»' : '') : 'ДЗ від ' + dmy_(s.hw);
    const extra = [cut_(s.text, 300), s.link ? '🔗 ' + s.link : '', s.file ? '📎 ' + s.file : ''].filter(Boolean).join('\n');
    lines.push('📬 <b>' + esc_(name) + '</b> здав(ла) ' + esc_(what) + (extra ? ':\n' + esc_(extra) : '') + '\n<a href="' + SITE + '#tab:hw">Перевірити</a>');
  }
  if (newest !== last) props.setProperty(key, newest);
}

// Документи колекції (у всіх учнів і батьків), створені після `after`
function since_(collection, after) {
  const body = { structuredQuery: {
    from: [{ collectionId: collection, allDescendants: true }],
    where: { fieldFilter: { field: { fieldPath: 'created' }, op: 'GREATER_THAN', value: { timestampValue: after } } },
    orderBy: [{ field: { fieldPath: 'created' }, direction: 'ASCENDING' }], limit: 50 } };
  return fs_('POST', ':runQuery', body).filter(r => r.document).map(r => {
    const path = r.document.name.split('/documents/')[1].split('/');
    const data = fields_(r.document.fields);
    return { path, data, created: data.created };
  });
}

// Ім'я учня за кодом кабінету / кодом батьків + його роботи (кеш на годину)
function students_() {
  const cache = CacheService.getScriptCache(), hit = cache.get('students');
  if (hit) return JSON.parse(hit);
  const out = { byToken: {}, byPtok: {}, works: {} };
  let page = '';
  do {
    const res = fs_('GET', '/students?pageSize=300' + (page ? '&pageToken=' + page : ''));
    (res.documents || []).forEach(d => {
      const n = decodeURIComponent(d.name.split('/').pop()), f = fields_(d.fields);
      if (f.token) out.byToken[f.token] = n;
      if (f.ptok) out.byPtok[f.ptok] = n;
      if (f.works) out.works[n] = Object.fromEntries(Object.entries(f.works).map(([k, w]) => [k, { topic: w.topic || '' }]));
    });
    page = res.nextPageToken || '';
  } while (page);
  cache.put('students', JSON.stringify(out), 3600);
  return out;
}

// ---------- нагадування про урок ----------
function reminders_(lines) {
  const now = new Date(), today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
  const nowMin = +Utilities.formatDate(now, TZ, 'H') * 60 + +Utilities.formatDate(now, TZ, 'm');
  const day = +Utilities.formatDate(now, TZ, 'u') - 1; // 0 = понеділок, як у розкладі
  const slots = daySlots_(today, day);
  const props = PropertiesService.getScriptProperties(), sent = JSON.parse(props.getProperty('SENT') || '{}');
  Object.keys(sent).forEach(k => { if (!k.startsWith(today)) delete sent[k]; });
  Object.keys(slots).map(Number).sort((a, b) => a - b).forEach(h => {
    const s = slots[h], before = h * 60 - nowMin;
    if (before < 1 || before > REMIND_MIN + 1 || sent[today + '-' + h]) return;
    if (slots[h - 1] && slots[h - 1].student === s.student) return; // продовження попередньої години — уже нагадали
    let end = h + 1;
    while (slots[end] && slots[end].student === s.student) end++;
    sent[today + '-' + h] = 1;
    const hours = end - h;
    lines.push('⏰ <b>Через ' + before + ' хв урок</b>\n👤 ' + esc_(s.student) + ' — ' + pad_(h) + ':00–' + pad_(end) + ':00' + (hours > 1 ? ' (' + hours + ' год)' : '') +
      '\n🏷 ' + (KIND[s.kind] || s.kind) + '\n<a href="' + MEET + '">🎥 Meet</a> · <a href="' + SITE + '#tab:marks">Відмітки</a>');
  });
  props.setProperty('SENT', JSON.stringify(sent));
}

// ---------- 📚 нагадування учню про нездане ДЗ: напередодні уроку, з HW_HOUR, раз на день ----------
// «Нездане» = до останнього ДЗ (за 30 днів) немає здачі або останню здачу повернуто на доопрацювання.
// Учню: сповіщення в кабінеті (дзвіночок) + push на телефон, якщо він увімкнув «🔔 Нагадувати». Викладачу — один підсумок у Telegram.
function hwReminders_(lines) {
  const now = new Date();
  if (+Utilities.formatDate(now, TZ, 'H') < HW_HOUR) return;
  const tmr = new Date(now.getTime() + 864e5), date = Utilities.formatDate(tmr, TZ, 'yyyy-MM-dd');
  const oldest = Utilities.formatDate(new Date(now.getTime() - 30 * 864e5), TZ, 'yyyy-MM-dd');
  const props = PropertiesService.getScriptProperties(), sent = JSON.parse(props.getProperty('SENT_HW') || '{}');
  Object.keys(sent).forEach(k => { if (!k.startsWith(date)) delete sent[k]; });
  const slots = daySlots_(date, +Utilities.formatDate(tmr, TZ, 'u') - 1), first = {};
  Object.keys(slots).map(Number).sort((a, b) => a - b).forEach(h => { const s = slots[h]; if (s.kind !== 'trial' && !(s.student in first)) first[s.student] = h; });
  const names = Object.keys(first).filter(n => !sent[date + '|' + n]);
  if (!names.length) return props.setProperty('SENT_HW', JSON.stringify(sent));
  const tokOf = Object.fromEntries(Object.entries(students_().byToken).map(([t, n]) => [n, t])), done = [];
  names.forEach(name => {
    sent[date + '|' + name] = 1; // перевіряємо раз на день, навіть якщо ДЗ здане чи кабінету немає
    props.setProperty('SENT_HW', JSON.stringify(sent)); // одразу — щоб збій на іншому учні не повторив нагадування цьому
    const tok = tokOf[name];
    if (!tok) return;
    const hw = fs_('POST', ':runQuery', { structuredQuery: { from: [{ collectionId: 'notes' }], where: { fieldFilter: { field: { fieldPath: 'student' }, op: 'EQUAL', value: { stringValue: name } } } } })
      .filter(r => r.document).map(r => fields_(r.document.fields))
      .filter(x => String(x.homework || '').trim() && x.date < date && x.date >= oldest)
      .sort((a, b) => a.date < b.date ? 1 : -1)[0];
    if (!hw) return;
    const mine = (fs_('GET', '/public/' + tok + '/subs?pageSize=300').documents || []).map(d => fields_(d.fields))
      .filter(x => x.hw === hw.date).sort((a, b) => String(a.created) < String(b.created) ? -1 : 1), last = mine[mine.length - 1];
    if (last && last.status !== 'redo') return; // здане (на перевірці чи зараховане)
    const redo = !!last, at = pad_(first[name]) + ':00';
    const text = redo ? '🔁 ДЗ від ' + dmy_(hw.date) + ' повернуто на доопрацювання. Завтра урок о ' + at + ' — встигни виправити й надіслати ще раз 💪'
      : '📚 Завтра урок о ' + at + ', а ДЗ від ' + dmy_(hw.date) + ' ще не здане: «' + cut_(hw.homework, 90) + '». Встигни здати — вкладка «Домашні» 📤';
    fs_('POST', '/public/' + tok + '/notifs', { fields: { type: { stringValue: 'hw' }, text: { stringValue: text.slice(0, 300) }, created: { timestampValue: new Date().toISOString() } } });
    (fs_('GET', '/public/' + tok + '/push?pageSize=20').documents || []).forEach(d => {
      const code = fcm_(fields_(d.fields).t, { title: redo ? '🔁 ДЗ на доопрацюванні' : '📚 Не забудь про ДЗ', body: 'Завтра урок о ' + at + ' — ' + (redo ? 'виправ і надішли ще раз' : 'встигни здати домашнє завдання') + ' 💪', url: SITE + '?s=' + tok, tag: 'hw-' + date });
      if (code === 404 || code === 400) fs_('DELETE', '/' + d.name.split('/documents/')[1]);
    });
    done.push(name + (redo ? ' — доопрацювання' : ''));
  });
  if (done.length) lines.push('📚 <b>Нагадав про нездане ДЗ</b> (урок завтра):\n' + done.map(esc_).join('\n'));
}

// ---------- push-нагадування учню (його телефон/компʼютер, якщо він натиснув «🔔 Нагадувати» в кабінеті) ----------
function pushes_() {
  const now = new Date(), today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
  const nowMin = +Utilities.formatDate(now, TZ, 'H') * 60 + +Utilities.formatDate(now, TZ, 'm');
  const slots = daySlots_(today, +Utilities.formatDate(now, TZ, 'u') - 1);
  const props = PropertiesService.getScriptProperties(), sent = JSON.parse(props.getProperty('SENT_PUSH') || '{}');
  Object.keys(sent).forEach(k => { if (!k.startsWith(today)) delete sent[k]; });
  let tokOf = null;
  Object.keys(slots).map(Number).sort((a, b) => a - b).forEach(h => {
    const s = slots[h], before = h * 60 - nowMin;
    if (before < 1 || before > PUSH_MIN + 1 || sent[today + '-' + h] || s.kind === 'trial') return;
    if (slots[h - 1] && slots[h - 1].student === s.student) return; // друга година поспіль — уже нагадали
    sent[today + '-' + h] = 1;
    tokOf = tokOf || Object.fromEntries(Object.entries(students_().byToken).map(([t, n]) => [n, t]));
    const tok = tokOf[s.student];
    if (!tok) return;
    (fs_('GET', '/public/' + tok + '/push?pageSize=20').documents || []).forEach(d => {
      const code = fcm_(fields_(d.fields).t, { title: '⏰ Урок через ' + before + ' хв', body: 'Готуйся: відкрий Meet і зошит. Гарного уроку! 🚀', url: SITE + '?s=' + tok, tag: 'lesson-' + today + '-' + h });
      if (code === 404 || code === 400) fs_('DELETE', '/' + d.name.split('/documents/')[1]); // токен застарів (застосунок видалили) — прибираємо
    });
  });
  props.setProperty('SENT_PUSH', JSON.stringify(sent));
}
function fcm_(token, data) {
  const r = UrlFetchApp.fetch('https://fcm.googleapis.com/v1/projects/' + PROJECT + '/messages:send', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROJECT },
    payload: JSON.stringify({ message: { token, data, webpush: { headers: { Urgency: 'high', TTL: '900' } } } }) });
  const code = r.getResponseCode();
  if (code >= 300 && code !== 404 && code !== 400) throw new Error('FCM ' + code + ': ' + r.getContentText().slice(0, 300));
  return code;
}

// Розклад на сьогодні — як на сайті: постійні уроки (крім заморожених) + разові зміни (кеш 15 хв, щоб не читати базу щохвилини)
function daySlots_(today, day) {
  const cache = CacheService.getScriptCache(), key = 'slots-' + today, hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const res = {};
  let page = '';
  do {
    const r = fs_('GET', '/lessons?pageSize=300' + (page ? '&pageToken=' + page : ''));
    (r.documents || []).forEach(d => {
      const [dd, h] = d.name.split('/').pop().split('-').map(Number), f = fields_(d.fields);
      if (dd !== day || !f.student) return;
      if (f.frozenTo && today >= (f.frozenFrom || '') && today < f.frozenTo) return; // абонемент заморожено
      res[h] = { student: f.student, kind: 'regular' };
    });
    page = r.nextPageToken || '';
  } while (page);
  const ch = fs_('POST', ':runQuery', { structuredQuery: { from: [{ collectionId: 'changes' }], where: { fieldFilter: { field: { fieldPath: 'date' }, op: 'EQUAL', value: { stringValue: today } } } } })
    .filter(r => r.document).map(r => fields_(r.document.fields));
  ch.filter(c => c.kind === 'cancel').forEach(c => { if (res[c.hour] && res[c.hour].kind === 'regular') delete res[c.hour]; });
  ch.filter(c => c.kind !== 'cancel' && c.kind !== 'busy' && !(c.kind === 'trial' && c.done)).forEach(c => { res[c.hour] = { student: c.student || 'Пробний урок', kind: c.kind }; });
  cache.put(key, JSON.stringify(res), 900);
  return res;
}

// ---------- допоміжне ----------
function fs_(method, path, body) {
  const r = UrlFetchApp.fetch(DB + path, { method, contentType: 'application/json', payload: body ? JSON.stringify(body) : undefined,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  const json = JSON.parse(r.getContentText() || '{}');
  if (r.getResponseCode() >= 300) throw new Error((json[0] || json).error ? JSON.stringify((json[0] || json).error.message) : r.getContentText());
  return json;
}
function fields_(f) { return Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, val_(v)])); }
function val_(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return +v.integerValue;
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return fields_(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val_);
  return null;
}
function send_(text) {
  const props = PropertiesService.getScriptProperties();
  UrlFetchApp.fetch('https://api.telegram.org/bot' + props.getProperty('BOT_TOKEN') + '/sendMessage', { method: 'post', muteHttpExceptions: true,
    payload: { chat_id: props.getProperty('CHAT_ID'), text: text.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: 'true' } });
}
// Про помилку — не частіше разу на годину (наприклад, коли Firestore просить створити індекс: у тексті буде посилання)
function notifyError_(e) {
  const cache = CacheService.getScriptCache(), msg = String(e.message || e), key = 'err-' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, msg)).slice(0, 20);
  if (cache.get(key)) return; // та сама помилка — не частіше разу на годину; різні — кожна окремо
  cache.put(key, '1', 3600);
  send_('⚠️ Сповіщення розкладу: ' + esc_(String(e.message || e)).slice(0, 1500));
}
const esc_ = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const cut_ = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
const pad_ = h => String(h).padStart(2, '0');
const dmy_ = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v.slice(8, 10) + '.' + v.slice(5, 7) : v;
