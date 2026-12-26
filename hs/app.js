// Общее для всех страниц HS: подключение, вход, шапка, ошибки, автовыход.
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const q = new URLSearchParams(location.search);
const cfgOk = /^https?:\/\/[a-z0-9.:-]+$/i.test(CFG.SUPABASE_URL) && /^[\x21-\x7e]+$/.test(CFG.SUPABASE_ANON_KEY);
const sb = cfgOk ? supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { storageKey: 'euss-hs-auth' } })   // свой вход: не смешивается с входом прачечной в том же браузере
  : null;
const ROLE = { staff: 'Бригадир', admin: 'Админ', superadmin: 'Суперадмин' };
const KIND = { inv: 'Инвентарь', chem: 'Химикаты' };
let ME = null;   // { id, login, full_name, role, admin, sup }

// Supabase не принимает пароль короче 6 символов, а функция HS у админа короче 10. Короткий пароль дополняется скрытым хвостом.
const pwFix = p => p.length < 10 ? p + CFG.PW_PAD : p;
// пароли из 6-9 символов, заданные раньше без хвоста, тоже подходят
const pwTry = p => p.length < 6 || p.length > 9 ? [pwFix(p)] : [pwFix(p), p];
const loginToEmail = v => { v = String(v || '').trim().toLowerCase(); return v.includes('@') ? v : v + '@' + CFG.LOGIN_DOMAIN; };
const showLogin = e => String(e || '').replace('@' + CFG.LOGIN_DOMAIN, '');

// даты по Уральску (UTC+5), в базе то же правило (функция hs_today)
const isoDay = (shift = 0) => new Date(Date.now() + 5 * 36e5 + shift * 864e5).toISOString().slice(0, 10);
const ruDay = d => d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : '';
const ruTime = ts => new Date(new Date(ts).getTime() + 5 * 36e5).toISOString().slice(11, 16);

function toast(t) {
  let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.append(e); }
  e.textContent = t; e.className = 'show'; clearTimeout(toast.t); toast.t = setTimeout(() => e.className = '', 2600);
}
const errText = e => {
  const m = String((e && e.message) || e || 'неизвестная ошибка');
  if (/failed to fetch|networkerror|load failed/i.test(m)) return 'Нет связи с сервером. Проверьте интернет.';
  if (/duplicate key/i.test(m)) return 'Такое название уже есть.';
  if (/row-level security|permission denied/i.test(m)) return 'Недостаточно прав.';
  return m;
};
// ответ базы: данные или исключение. Сбой никогда не выглядит как «ноль записей».
const must = r => { if (r.error) throw r.error; return r.data; };
// Supabase отдаёт не больше 1000 строк за раз: читаем страницами до конца. make() возвращает новый запрос.
async function fetchAll(make) {
  const all = [];
  for (let i = 0; ; i += 1000) {
    const d = must(await make().order('id').range(i, i + 999)); all.push(...d);
    if (d.length < 1000) return all;
  }
}
async function callFn(name, body) {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (!error) return data;
  let m = ''; const c = error.context;
  if (c && typeof c.json === 'function') {
    try { m = (await c.json()).error || ''; } catch (e) {}
    if (!m) m = c.status === 404 ? 'Функция ' + name + ' не найдена в Supabase: создайте её и нажмите Deploy' : 'Ошибка функции ' + name + ' (' + c.status + ')';
  }
  throw new Error(m || 'Нет связи с функцией ' + name + '. Проверьте интернет и что она создана в Supabase.');
}

function header(title) {
  const home = /(^|\/)(index\.html)?$/.test(location.pathname);
  const h = document.createElement('header'), adm = ME && ME.admin; h.className = 'hd';
  h.innerHTML = `<div><a class="lg" href="index.html" aria-label="На главную"><img src="euss-logo.png" alt="EuSS">${adm ? '<span class="sep"></span>' : `<span class="hsb">HS</span><span class="sep"></span><span class="sub">${esc(title)}</span>`}</a>${adm ? Theme.site('tol', 'Склад HS', 'Перейти в прачечную') : ''}
    <nav class="nav" style="display:flex;gap:.5rem">${adm ? Theme.button : ''}${home ? '<button class="btn s" id="out" type="button">Выйти</button>' : '<a class="btn s hm0" href="index.html">← Главная</a>'}</nav></div>`;
  document.body.prepend(h); if (ME && !ME.none) tabbar(); foldFilters();
  if ($('#tol')) $('#tol').onclick = e => jump('laundry', LAUNDRY_KEY, '../index.html', e.currentTarget);
  if (home) $('#out').onclick = async () => { closeLinked(LAUNDRY_KEY); Theme.reset(); await sb.auth.signOut({ scope: 'local' }); location.replace('index.html'); };
}
// нижнее меню на телефоне: главные разделы под большим пальцем
function tabbar() {
  const I = { index: ['Главная', '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'], issue: ['Выдать', '<path d="M12 5v14M5 12h14"/>'], stock: ['Склад', '<path d="M3 9l9-6 9 6v12H3zM8 21v-8h8v8M8 17h8"/>'], journal: ['Журнал', '<path d="M8 6h12M8 12h12M8 18h12M4 6h0M4 12h0M4 18h0"/>'], report: ['Анализ', '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'] };
  const at = (location.pathname.split('/').pop() || 'index.html').replace('.html', ''), n = document.createElement('nav'); n.className = 'tbr'; n.setAttribute('aria-label', 'Разделы');
  n.innerHTML = (ME.admin ? ['index', 'issue', 'stock', 'journal', 'report'] : ['index', 'issue', 'journal']).map(k => `<a href="${k}.html"${k === at ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k][1]}</svg>${I[k][0]}</a>`).join('');
  document.body.append(n); document.body.classList.add('hastb');
}
// на телефоне фильтры свёрнуты в одну кнопку
function foldFilters() {
  const f = $('.f4.flt'); if (!f) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'fbt'; b.setAttribute('aria-expanded', 'false');
  const say = () => { const n = [...f.querySelectorAll('select')].filter(s => s.value).length; b.textContent = (f.classList.contains('open') ? 'Свернуть фильтры' : 'Фильтры и даты') + (n ? ' · ' + n : ''); };
  b.onclick = () => { b.setAttribute('aria-expanded', f.classList.toggle('open')); say(); }; f.addEventListener('change', say); f.before(b); say();
}
function fail(e, retry) {
  const m = $('main') || document.body.appendChild(document.createElement('main'));
  m.innerHTML = `<p class="err" role="alert" style="margin-top:1rem">${esc(errText(e))}</p><button type="button" id="rt" style="margin-top:.75rem">Повторить</button>`;
  $('#rt').onclick = retry || (() => location.reload());
}

async function loadMe() {
  if (!cfgOk) throw new Error('Сайт ещё не подключён к базе: впишите адрес и ключ проекта HS в config.js.');
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { Theme.reset(true); return null; }
  const p = must(await sb.from('hs_profiles').select('id,login,full_name,role').eq('id', session.user.id).maybeSingle());
  ME = p ? { ...p, name: p.full_name || p.login, admin: p.role !== 'staff', sup: p.role === 'superadmin' } : { id: session.user.id, none: true };
  if (ME.admin) Theme.user(ME.login); else Theme.reset();
  if (ME.role === 'staff') idle();
  return ME;
}
// Начало каждой внутренней страницы. level: 'staff' | 'admin' | 'super'
async function page(title, level, run) {
  try {
    const me = await loadMe();
    if (!me) { location.replace('index.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return; }
    if (me.none || (level === 'admin' && !me.admin) || (level === 'super' && !me.sup)) { location.replace('index.html'); return; }
    header(title); await run();
  } catch (e) { fail(e); }
}

// автовыход бригадира: общий телефон на складе не должен оставаться открытым
function idle() {
  const LIM = (Number(CFG.IDLE_MINUTES) || 10) * 6e4, K = 'hs_last'; let last = Date.now(), done = false;
  const rd = () => { try { return Number(localStorage.getItem(K)) || 0; } catch (e) { return 0; } };
  const wr = () => { try { localStorage.setItem(K, String(last)); } catch (e) {} };
  const check = async () => {
    if (done || Date.now() - Math.max(last, rd()) < LIM) return; done = true;
    await sb.auth.signOut({ scope: 'local' }); location.replace('index.html');
  };
  const prev = rd(); if (prev && Date.now() - prev >= LIM && !idle.fresh) { last = prev; check(); return; }
  wr();
  ['pointerdown', 'keydown', 'input', 'scroll'].forEach(ev => addEventListener(ev, () => { if (Date.now() - last > 3000) { last = Date.now(); wr(); } }, { passive: true, capture: true }));
  setInterval(check, 5000); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
// переключатель из кнопок
function seg(el, cb) { el.onclick = e => { const b = e.target.closest('button'); if (!b) return; [...el.querySelectorAll('button')].forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); cb(b.dataset.v); }; }

// окно поверх страницы: Esc и щелчок мимо закрывают. Возвращает элемент, el.close() закрывает
function sheet(html, label) {
  const back = document.activeElement, d = document.createElement('div'); d.className = 'ov';
  d.innerHTML = `<div class="pn" role="dialog" aria-modal="true" aria-label="${esc(label)}">${html}</div>`;
  d.close = () => { d.remove(); if (back && back.isConnected) back.focus(); };
  d.onkeydown = e => { if (e.key === 'Escape') d.close(); }; d.onclick = e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); };
  document.body.append(d); return d;
}
const trackUrl = (t, id) => 'track.html?t=' + t + '&id=' + encodeURIComponent(id);
const placeName = n => /^\d+$/.test(n) ? 'Объект ' + n : n;

// ---- переход между прачечной и HS без повторного входа (функция switch-site, только для админов) ----
const LINKED = 'euss_linked';   // пара аккаунтов этого админа: при выходе закрываем оба
async function jump(to, key, url, btn) {
  if (btn) btn.disabled = true;
  try {
    const { data, error } = await sb.functions.invoke('switch-site', { body: { to } });
    if (error) { let m = ''; const c = error.context; try { m = (await c.json()).error; } catch (e) {} throw new Error(m || (c && c.status === 404 ? 'Функция switch-site ещё не создана в Supabase' : 'Нет связи. Проверьте интернет и функцию switch-site')); }
    const o = supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { storageKey: key, autoRefreshToken: false } });
    const r = await o.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' }); if (r.error) throw r.error;
    try { localStorage.setItem(LINKED, (await sb.auth.getSession()).data.session.user.id + ' ' + r.data.user.id); } catch (e) {}
    location.href = url;
  } catch (e) { toast('Не удалось перейти: ' + e.message); if (btn) btn.disabled = false; }
}
function closeLinked(key) {
  try { const s = JSON.parse(localStorage.getItem(key) || 'null'), ids = (localStorage.getItem(LINKED) || '').split(' '); if (s && s.user && ids.includes(s.user.id)) localStorage.removeItem(key); localStorage.removeItem(LINKED); } catch (e) {}
}
const LAUNDRY_KEY = cfgOk ? 'sb-' + new URL(CFG.SUPABASE_URL).hostname.split('.')[0] + '-auth-token' : '';
