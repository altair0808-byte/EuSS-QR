// Та же база Supabase, что у прачечной (адрес и ключ как в ../config.js). Данные HS лежат в таблицах hs_*.
window.CFG = {
  SUPABASE_URL: 'https://rpfnfmbtgryegcilgspb.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_dkylSkV-Ij51oQ7tT51xPQ_2ZeftSjz',
  LOGIN_DOMAIN: 'hs.euss.local',   // отличается от прачечной (euss.local): поэтому аккаунты раздельные
  PW_PAD: 'euss-pin',              // дополняет пароль короче 10 символов
  IDLE_MINUTES: 10                 // автовыход сотрудника при бездействии; админов не касается
};
