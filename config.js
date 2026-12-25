// Project Settings -> API в Supabase
window.CFG = {
  SUPABASE_URL: 'https://rpfnfmbtgryegcilgspb.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_dkylSkV-Ij51oQ7tT51xPQ_2ZeftSjz',
  // Сотрудники входят по логину. В Supabase он хранится как логин@LOGIN_DOMAIN (письма на этот адрес не отправляются).
  // Значение должно совпадать с LOGIN_DOMAIN в функции admin-users.
  LOGIN_DOMAIN: 'euss.local',
  // Дополняет пароль короче 6 знаков (Supabase требует минимум 6). Должно совпадать с PW_PAD в функции admin-users.
  PW_PAD: 'euss-pin',
  // Автовыход при бездействии (минуты) для всех, кроме админов и суперадмина
  IDLE_MINUTES: 5
};
