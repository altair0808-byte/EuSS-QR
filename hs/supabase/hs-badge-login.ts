// Supabase (проект прачечной) -> Edge Functions -> Create function, имя строго: hs-badge-login. Вставить этот код и нажать Deploy.
// Вход по QR: принимает код с бейджа и возвращает одноразовый токен, по которому сайт получает сессию (sb.auth.verifyOtp).
// Суперадмину вход по QR закрыт: фото бейджа не должно открывать полный доступ.
import { createClient } from 'npm:@supabase/supabase-js@2';   // npm: надёжнее, чем esm.sh (тот иногда не грузится и функция не стартует)

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const out = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

// Supabase меняет ключи: новый секретный ключ лежит в SUPABASE_SECRET_KEYS, старый service_role отключают в 2027 году. Берём тот, что есть.
const secretKey = (): string => {
  try { const k = Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'))[0]; if (k) return String(k); } catch (_) { /* нет новых ключей */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey());

  const b = await req.json().catch(() => ({}));
  const code = String(b.code || '');
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(code)) return out({ error: 'Это не бейдж EuSS' }, 400);

  const { data: bd } = await admin.from('hs_badges').select('user_id').eq('code', code).maybeSingle();
  if (!bd) return out({ error: 'QR-код не найден или отозван. Обратитесь к суперадмину' }, 401);

  const { data: pr } = await admin.from('hs_profiles').select('role').eq('id', bd.user_id).maybeSingle();
  if (!pr) return out({ error: 'Нет доступа к HS' }, 403);
  if (pr.role === 'superadmin') return out({ error: 'Суперадмин входит по логину и паролю' }, 403);

  const { data: tu } = await admin.auth.admin.getUserById(bd.user_id);
  const email = tu?.user?.email;
  if (!email) return out({ error: 'Аккаунт не найден' }, 404);

  // письмо не отправляется, нужен только токен
  const { data: lk, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (error || !lk?.properties?.hashed_token) return out({ error: 'Не удалось войти, попробуйте ещё раз' }, 500);

  await admin.from('hs_badges').update({ last_used_at: new Date().toISOString() }).eq('user_id', bd.user_id);
  return out({ token_hash: lk.properties.hashed_token });
  } catch (e) {   // любая неожиданная ошибка уходит ответом с CORS, а не обрывом связи
    return out({ error: 'Ошибка функции: ' + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
