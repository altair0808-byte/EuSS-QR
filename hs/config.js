// Та же база Supabase, что у прачечной (адрес и открытый ключ как в ../config.js). Данные HS лежат в таблицах hs_*.
window.CFG = {
  SUPABASE_URL: 'https://mqbqmacniphqngkwrltu.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1xYnFtYWNuaXBocW5na3dybHR1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTExOTc5ODYsImV4cCI6MjEwNjc3Mzk4Nn0.aldUSwkK5HIOxC1zfGYOGsq0D9YS1NCtd0-IG3H5yN8',
  LOGIN_DOMAIN: 'hs.euss.local',   // отличается от прачечной (euss.local): поэтому аккаунты раздельные
  IDLE_MINUTES: 10                 // автовыход сотрудника при бездействии; админов не касается
};
