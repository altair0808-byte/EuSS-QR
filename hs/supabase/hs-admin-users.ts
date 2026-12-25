// Supabase (проект прачечной) -> Edge Functions -> имя строго: hs-admin-users. Вставить код и нажать Deploy.
import { createClient } from 'npm:@supabase/supabase-js@2';

const LOGIN_DOMAIN = 'hs.euss.local';   // как в hs/config.js
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const out = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const pwErr = (p: string, role: string) => {
  const min = role === 'staff' ? 6 : 10;
  return p.length < min ? `Пароль: не меньше ${min} символов` : '';
};

// Supabase меняет ключи: новый секретный ключ лежит в SUPABASE_SECRET_KEYS, старый service_role отключают в 2027 году. Берём тот, что есть.
const secretKey = (): string => {
  try { const k = Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'))[0]; if (k) return String(k); } catch (_) { /* нет новых ключей */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey());
    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return out({ error: 'Нужно войти' }, 401);
    const roleOf = async (id: string) => (await admin.from('hs_profiles').select('role').eq('id', id).maybeSingle()).data?.role;
    if (await roleOf(user.id) !== 'superadmin') return out({ error: 'Только суперадмин' }, 403);

    const b = await req.json();
    const password = String(b.password || '');
    if (b.action === 'create') {
      const login = String(b.login || '').trim().toLowerCase(), role = b.role === 'admin' ? 'admin' : 'staff';
      if (!/^[a-z0-9._-]{4,32}$/.test(login)) return out({ error: 'Логин: от 4 до 32 символов, латинские буквы, цифры и . _ -' }, 400);
      const pe = pwErr(password, role); if (pe) return out({ error: pe }, 400);
      const { data, error } = await admin.auth.admin.createUser({ email: login + '@' + LOGIN_DOMAIN, password, email_confirm: true });
      if (error) return out({ error: /already|registered|exists/i.test(error.message) ? 'Такой логин уже занят' : error.message }, 400);
      const r = await admin.from('hs_profiles').insert({ id: data.user.id, login, full_name: String(b.full_name || '').trim() || null, role });
      if (r.error) { await admin.auth.admin.deleteUser(data.user.id); return out({ error: r.error.message }, 400); }
      return out({ id: data.user.id });
    }
    const target = await roleOf(String(b.id || ''));
    if (!target) return out({ error: 'Сотрудник не найден' }, 404);
    if (b.action === 'password') {
      const pe = pwErr(password, target); if (pe) return out({ error: pe }, 400);
      const { error } = await admin.auth.admin.updateUserById(b.id, { password });
      return error ? out({ error: error.message }, 400) : out({ ok: true });
    }
    if (b.action === 'remove') {
      if (target === 'superadmin') return out({ error: 'Суперадмина удалить нельзя' }, 400);
      const { error } = await admin.auth.admin.deleteUser(b.id);
      return error ? out({ error: error.message }, 400) : out({ ok: true });
    }
    return out({ error: 'Неизвестное действие' }, 400);
  } catch (e) {
    return out({ error: 'Ошибка функции: ' + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
