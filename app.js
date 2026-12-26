const sb = supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);

// Supabase отдаёт не больше 1000 строк за один запрос (Settings → API → Max rows). Когда за месяц набралось больше
// 1000 стирок, отчёты и Excel получали только первые 1000 (начало месяца), а конец месяца оставался пустым.
// Здесь выборки report_* (стирки, замены, подключения, перемещения, замеры) загружаются по страницам до конца.
// Порядок ts + id нужен, чтобы при разбивке на страницы ни одна строка не потерялась и не повторилась
// (несколько машин, запущенных одной кнопкой, имеют одинаковое время).
// Если вызывающий код сам задал .range(), запрос выполняется как есть.
(function () {
  const PAGED = /^report_(loads|changes|connects|moves|levels)$/, STEP = 1000, MAX_PAGES = 500;
  const rpc0 = sb.rpc.bind(sb);
  sb.rpc = function (fn, args, opts) {
    const b = rpc0(fn, args, opts);
    if (!PAGED.test(fn) || (opts && (opts.head || opts.count))) return b;
    const then0 = b.then.bind(b);
    b.then = function (ok, bad) {
      const sp = b.url && b.url.searchParams;
      if (sp && sp.has('limit')) return then0(ok, bad);          // .range() задан вручную
      return (async () => {
        const all = [], seen = new Set();
        for (let i = 0; i < MAX_PAGES; i++) {
          const r = await rpc0(fn, args, opts).order('ts').order('id').range(i * STEP, i * STEP + STEP - 1);
          if (r.error) return r;                                   // ошибку показываем, а не отдаём неполные данные
          const d = r.data || [];
          d.forEach(x => { const k = x && x.id != null ? String(x.id) : null; if (k == null || !seen.has(k)) { if (k != null) seen.add(k); all.push(x); } });
          if (d.length < STEP) return { ...r, data: all, count: all.length };
        }
        return { data: null, error: { message: fn + ': слишком много строк за период, сузьте даты' }, status: 400, statusText: 'Too many rows' };
      })().then(ok, bad);
    };
    return b;
  };
})();

const $ = s => document.querySelector(s);
const q = new URLSearchParams(location.search);

// ---- вход по логину ----
const LOGIN_MIN = 4, LOGIN_RE = /^[a-z0-9._-]+$/;
const normLogin = v => String(v || '').trim().toLowerCase();
// «ivan» -> «ivan@euss.local»; если введена полная почта (старый суперадмин), она остаётся как есть
const loginToEmail = v => { v = normLogin(v); return v.includes('@') ? v : v + '@' + CFG.LOGIN_DOMAIN; };
// для показа: «ivan@euss.local» -> «ivan», настоящую почту не трогаем
const showLogin = e => { e = String(e || ''); const sfx = '@' + CFG.LOGIN_DOMAIN; return e.toLowerCase().endsWith(sfx) ? e.slice(0, -sfx.length) : e; };
// пароль для Supabase: у сотрудников (вход по логину) короткий пароль дополняется скрытым хвостом, у почтовых аккаунтов пароль как есть
const pwFix = (login, pw) => (loginToEmail(login).endsWith('@' + CFG.LOGIN_DOMAIN) && String(pw).length < 6) ? pw + CFG.PW_PAD : pw;
// текст ошибки или '' если логин подходит
const loginError = v => { v = normLogin(v); if (v.length < LOGIN_MIN) return 'Логин: не меньше ' + LOGIN_MIN + ' символов'; if (v.length > 32) return 'Логин: не больше 32 символов'; if (!LOGIN_RE.test(v)) return 'Логин: только латинские буквы, цифры и символы . _ -'; return ''; };

async function need() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    location.href = 'index.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search);
    return null;
  }
  return session;
}

function toast(t) {
  let e = $('#toast');
  if (!e) { e = document.createElement('div'); e.id = 'toast'; document.body.append(e); }
  e.textContent = t; e.className = 'show';
  clearTimeout(toast.t); toast.t = setTimeout(() => e.className = '', 1800);
}

// выбор одной кнопки в контейнере
function pick(sel, cb) {
  const c = $(sel);
  c.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    c.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    cb(b.dataset.v);
  };
}
function unpick(sel) { document.querySelectorAll(sel + ' button').forEach(x => x.classList.remove('on')); }

// кнопка «Отменить последнюю запись» (10 минут)
function undoBtn(table) {
  const b = $('#undo'); let ids = [];
  b.onclick = async () => { b.disabled = true; const { error } = await sb.from(table).delete().in('id', ids); b.disabled = false; if (error) { toast('Не удалось отменить: ' + error.message); return; } b.hidden = true; toast(ids.length > 1 ? 'Записи отменены' : 'Запись отменена'); };
  return i => { ids = [].concat(i); b.textContent = ids.length > 1 ? 'Отменить последние ' + ids.length + ' записи' : 'Отменить последнюю запись'; b.hidden = false; clearTimeout(undoBtn.t); undoBtn.t = setTimeout(() => b.hidden = true, 6e5); };
}

// ---- подтверждение паролем (правки админа, списание остатка) ----
// Вызов функции базы: неверный пароль приходит как { ok:false, error }, любая другая ошибка как исключение базы.
const rpcAsk = async (fn, args) => {
  const { data, error } = await sb.rpc(fn, args);
  if (error) return { ok: false, error: error.message };
  return data && typeof data === 'object' ? data : { ok: true };
};
// Окно «введите пароль». run(пароль) должна вернуть { ok:true } или { ok:false, error }.
// При ошибке окно остаётся открытым, можно ввести пароль ещё раз. Возвращает true, если действие выполнено.
function withPw(title, text, run) {
  return new Promise(async res => {
    const { data: { session } } = await sb.auth.getSession();
    const login = showLogin(session ? session.user.email : '');
    const E = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:120;display:flex;align-items:center;justify-content:center;padding:1rem;background:rgb(10 40 55/.45)';
    d.innerHTML = `<form autocomplete="off" role="dialog" aria-modal="true" style="width:100%;max-width:22rem;padding:1.25rem;border-radius:.75rem;background:var(--card,#fff);color:#123;box-shadow:0 20px 50px rgb(0 0 0/.3);font:inherit">
      <p style="margin:0;font-size:.72rem;font-weight:800;text-transform:uppercase;color:#566">Подтверждение паролем</p>
      <h2 style="margin:.25rem 0 0;font-size:1.2rem">${E(title)}</h2>
      ${text ? `<p style="margin:.5rem 0 0;font-size:.88rem;color:#566;white-space:pre-line">${E(text)}</p>` : ''}
      <input type="text" class="pwm" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore placeholder="Ваш пароль" required style="display:block;width:100%;height:3rem;margin-top:.9rem;padding:0 .75rem;border:1px solid #c5d3d7;border-radius:.5rem;font:inherit;font-size:1rem;box-sizing:border-box">
      <p role="alert" style="margin:.5rem 0 0;min-height:1.2em;font-size:.85rem;color:#b42318"></p>
      <button type="submit" style="display:block;width:100%;min-height:3rem;margin-top:.5rem;border:0;border-radius:.5rem;background:#2aa3b5;color:#fff;font:inherit;font-weight:700;cursor:pointer">Подтвердить</button>
      <button type="button" data-no style="display:block;width:100%;min-height:2.75rem;margin-top:.25rem;border:0;background:none;font:inherit;font-weight:600;color:#566;cursor:pointer">Отмена</button></form>`;
    document.body.appendChild(d);
    const f = d.querySelector('form'), inp = d.querySelector('input'), er = d.querySelector('[role=alert]'), go = d.querySelector('[type=submit]');
    const key = e => { if (e.key === 'Escape') close(false); };
    const close = ok => { d.remove(); document.removeEventListener('keydown', key); res(ok); };
    document.addEventListener('keydown', key);
    d.querySelector('[data-no]').onclick = () => close(false);
    f.onsubmit = async e => {
      e.preventDefault(); if (!inp.value) return;
      go.disabled = true; er.textContent = '';
      let r; try { r = await run(pwFix(login, inp.value)); } catch (x) { r = { ok: false, error: x.message }; }
      if (r && r.ok) { close(true); return; }
      er.textContent = (r && r.error) || 'Не удалось выполнить'; go.disabled = false; inp.select();
    };
    inp.focus();
  });
}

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
const HS_KEY = 'euss-hs-auth';
