-- Выполнить один раз после hs.sql.
-- Сначала: Authentication -> Users -> Add user -> Create new user.
--   Email: ваш_логин@hs.euss.local (например altair@hs.euss.local), пароль от 10 знаков, Auto Confirm User включить.
-- Потом замените ваш_логин ниже на тот же логин и нажмите Run. Ответ должен показать одну строку.
insert into hs_profiles(id, login, full_name, role)
select id, split_part(email,'@',1), 'Суперадмин', 'superadmin' from auth.users where email = 'ваш_логин@hs.euss.local'
returning login, role;
