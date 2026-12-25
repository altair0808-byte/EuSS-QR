-- EuSS HS: учёт выдачи инвентаря и химии. Выполнить целиком в проекте Supabase прачечной -> SQL Editor, один раз.
-- Всё своё HS хранит в таблицах hs_*. Таблицы и записи прачечной файл не меняет.
-- Единственная правка прачечной: аккаунты HS не показываются на её странице «Пользователи» (функция hs_list_accounts, конец файла).
-- Файл выполняется целиком или никак: при ошибке ничего не сохранится.
begin;
do $$ begin
  if to_regclass('public.hs_items') is not null then raise exception 'HS уже установлен, повторно выполнять не нужно.'; end if;
end $$;

-- ---------- люди и роли ----------
-- staff: выдаёт, видит только свои выдачи. admin: анализ, все выдачи, справочники. superadmin: ещё и сотрудники.
create table hs_profiles(
  id uuid primary key references auth.users on delete cascade,
  login text not null,
  full_name text,
  role text not null default 'staff' check (role in ('staff','admin','superadmin')),
  created_at timestamptz not null default now());
create unique index hs_one_superadmin on hs_profiles(role) where role = 'superadmin';

create function hs_my_role() returns text language sql stable security definer set search_path = public as
$$ select role from hs_profiles where id = auth.uid() $$;
create function hs_is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select role in ('admin','superadmin') from hs_profiles where id = auth.uid()), false) $$;
create function hs_is_super() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select role = 'superadmin' from hs_profiles where id = auth.uid()), false) $$;
-- сегодняшняя дата по Уральску (UTC+5)
create function hs_today() returns date language sql stable as
$$ select ((now() at time zone 'UTC') + interval '5 hours')::date $$;

-- ---------- справочники ----------
create table hs_items(
  id int generated always as identity primary key,
  kind text not null check (kind in ('inv','chem')),
  name text not null check (btrim(name) <> ''),
  unit text not null default 'шт' check (btrim(unit) <> ''),
  sort int not null default 1000,
  archived boolean not null default false);
create unique index hs_items_name on hs_items(kind, lower(name));
create table hs_places(
  id int generated always as identity primary key,
  name text not null check (btrim(name) <> ''),
  sort int not null default 1000,
  archived boolean not null default false);
create unique index hs_places_name on hs_places(lower(name));
create table hs_recipients(
  id int generated always as identity primary key,
  name text not null check (btrim(name) <> ''),
  archived boolean not null default false);
create unique index hs_recipients_name on hs_recipients(lower(name));

-- ---------- выдачи: одна строка = одна позиция, batch объединяет позиции одной выдачи ----------
create table hs_issues(
  id bigint generated always as identity primary key,
  batch uuid not null,
  day date not null,
  place_id int not null references hs_places,
  recipient_id int not null references hs_recipients,
  item_id int not null references hs_items,
  qty numeric not null check (qty > 0 and qty <= 100000),
  user_id uuid references auth.users on delete set null,
  user_name text not null,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by text,
  unique (batch, item_id));
create index hs_issues_day on hs_issues(day);
create index hs_issues_user on hs_issues(user_id, day);

-- ---------- бейджи для входа по QR ----------
create table hs_badges(
  user_id uuid primary key references auth.users on delete cascade,
  code text unique not null check (length(code) between 20 and 64),
  created_at timestamptz not null default now(),
  last_used_at timestamptz);

-- ---------- права ----------
alter table hs_profiles enable row level security;
alter table hs_items enable row level security;
alter table hs_places enable row level security;
alter table hs_recipients enable row level security;
alter table hs_issues enable row level security;
alter table hs_badges enable row level security;

create policy p_sel on hs_profiles for select to authenticated using (id = auth.uid() or hs_is_super());
create policy p_upd on hs_profiles for update to authenticated
  using (hs_is_super() and (role <> 'superadmin' or id = auth.uid()))
  with check (hs_is_super() and ((id = auth.uid()) = (role = 'superadmin')));

-- читать справочники может только тот, у кого есть роль в HS; менять только админ. Удаления нет, есть «скрыть»
do $$ declare t text; begin
  foreach t in array array['hs_items','hs_places','hs_recipients'] loop
    execute format('create policy r_sel on %I for select to authenticated using (hs_my_role() is not null)', t);
    execute format('create policy r_ins on %I for insert to authenticated with check (hs_is_admin())', t);
    execute format('create policy r_upd on %I for update to authenticated using (hs_is_admin()) with check (hs_is_admin())', t);
  end loop;
end $$;

-- запись и отмена выдач идут только через функции ниже
create policy i_sel on hs_issues for select to authenticated
  using (hs_is_admin() or (user_id = auth.uid() and hs_my_role() is not null));
create policy b_all on hs_badges for all to authenticated using (hs_is_super()) with check (hs_is_super());

-- ---------- сохранить выдачу целиком ----------
-- p_batch создаёт сайт: повторная отправка той же выдачи (двойное нажатие, обрыв связи) второй раз не запишется.
create function hs_issue_save(p_batch uuid, p_day date, p_place int, p_recipient text, p_lines jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare nm text := regexp_replace(btrim(coalesce(p_recipient,'')), '\s+', ' ', 'g'); rid int; who text; n int;
begin
  select coalesce(nullif(full_name,''), login) into who from hs_profiles where id = auth.uid();
  if who is null then raise exception 'Нет доступа к HS'; end if;
  if p_batch is null then raise exception 'Нет номера выдачи'; end if;
  perform pg_advisory_xact_lock(hashtext(p_batch::text));
  select count(*) into n from hs_issues where batch = p_batch;
  if n > 0 then
    if exists (select 1 from hs_issues where batch = p_batch and user_id is distinct from auth.uid()) then
      raise exception 'Эта выдача уже записана другим сотрудником'; end if;
    return n;
  end if;
  if p_day is null or p_day > hs_today() then raise exception 'Дата выдачи не может быть в будущем'; end if;
  if nm = '' then raise exception 'Укажите, кому выдали'; end if;
  if length(nm) > 80 then raise exception 'Имя получателя слишком длинное'; end if;
  if not exists (select 1 from hs_places where id = p_place and not archived) then raise exception 'Выберите объект'; end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Не выбрано ни одной позиции'; end if;
  if exists (select 1 from jsonb_to_recordset(p_lines) l(item_id int, qty numeric)
             left join hs_items i on i.id = l.item_id and not i.archived
             where i.id is null or l.qty is null or l.qty <= 0 or l.qty > 100000) then
    raise exception 'Проверьте позиции и количество'; end if;
  insert into hs_recipients(name) values (nm) on conflict (lower(name)) do update set archived = false returning id into rid;
  insert into hs_issues(batch, day, place_id, recipient_id, item_id, qty, user_id, user_name)
    select p_batch, p_day, p_place, rid, l.item_id, l.qty, auth.uid(), who
    from jsonb_to_recordset(p_lines) l(item_id int, qty numeric);
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- отменить позиции ----------
-- Сотрудник отменяет свои записи в тот же день, админ любые. Запись остаётся в журнале с пометкой.
create function hs_issue_cancel(p_ids bigint[]) returns int language plpgsql security definer set search_path = public as $$
declare who text; n int;
begin
  select coalesce(nullif(full_name,''), login) into who from hs_profiles where id = auth.uid();
  if who is null then raise exception 'Нет доступа к HS'; end if;
  update hs_issues set cancelled_at = now(), cancelled_by = who
   where id = any(p_ids) and cancelled_at is null
     and (hs_is_admin() or (user_id = auth.uid() and ((created_at at time zone 'UTC') + interval '5 hours')::date = hs_today()));
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Отменить нельзя: запись уже отменена или сделана не сегодня. Обратитесь к админу'; end if;
  return n;
end $$;

-- ---------- объединить получателей (одно имя записали по-разному) ----------
create function hs_recipient_merge(p_from int, p_to int) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not hs_is_admin() then raise exception 'Только админ'; end if;
  if p_from = p_to or not exists (select 1 from hs_recipients where id = p_to) then raise exception 'Не с кем объединить'; end if;
  update hs_issues set recipient_id = p_to where recipient_id = p_from;
  get diagnostics n = row_count;
  delete from hs_recipients where id = p_from;
  return n;
end $$;

-- ---------- аккаунты для страницы «Сотрудники» ----------
create function hs_list_accounts() returns table(id uuid, login text, full_name text, role text, last_in timestamptz)
language sql stable security definer set search_path = public as
$$ select p.id, p.login, p.full_name, p.role, u.last_sign_in_at from hs_profiles p join auth.users u on u.id = p.id
   where hs_is_super() order by p.role = 'superadmin' desc, p.role, p.created_at $$;

-- Supabase по умолчанию открывает функции и таблицы всем, даже без входа. Закрываем только своё, hs_*.
do $$ declare r record; begin
  for r in select c.oid::regclass t from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'hs\_%' loop
    execute format('revoke all on table %s from anon', r.t);
  end loop;
  for r in select p.oid::regprocedure f from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hs\_%' loop
    execute format('revoke execute on function %s from public, anon', r.f);
    execute format('grant execute on function %s to authenticated, service_role', r.f);
  end loop;
end $$;

-- ---------- начальные данные из бланков ----------
insert into hs_places(name, sort) select g::text, g from generate_series(1,24) g;
insert into hs_places(name, sort) values ('Объекты',101),('Шанырак',102),('Прачка',103);

insert into hs_items(kind, name, unit, sort)
select 'inv', n, 'шт', o * 10 from unnest(array[
 'Желтая тряпка','Белая тряпка','Большой мешок','Маленький мешок','Одноразовые перчатки','Сетка для волос','Мыло твердое',
 'Махалка','Голубые перчатки','Желтые перчатки','Губка','Туалетная бумага','Лафаэт','Клин ок','Фейри','Бланк для прачки',
 'Стакан одноразовые','Маска','Джамбо','Бабина','Ведро','Фильтр','Плечики','Освежитель','Отжим','Насадка для швабры',
 'Ручка швабры','Туалетная щетка','Щетка ручная','Комет','Таблетки','Ведро красное','Ведро синее','Фартук',
 'Штамповочная лента','Картридж','Софтонер','Эмульсифайер','Бустер','Блич','Spot Expert Rust-off','Spot Expert Enzymes',
 'Spot Expert Universal','Ваниш','Порошок спиральный','Нейтрализор','Ленор','Жидкое мыло']) with ordinality t(n, o);
insert into hs_items(kind, name, unit, sort)
select 'chem', n, 'л', o * 10 from unnest(array[
 'Гармония','Бриллер','НК1','НК2','НК3','НК6','Мыло','Спирт','Клин Ок']) with ordinality t(n, o);

-- ---------- прачечная: аккаунты HS не попадают в её список пользователей ----------
-- Та же функция, что в stage11.sql, добавлено только условие про hs.euss.local. Права на неё сохраняются.
create or replace function list_accounts()
returns table(acc_id uuid, acc_email text, acc_name text, acc_created timestamptz, acc_last timestamptz, acc_super boolean)
language plpgsql security definer set search_path = public as $$
begin
  if not is_super() then raise exception 'Только суперадмин'; end if;
  insert into people(id, email)
  select u.id, u.email::text from auth.users u
  where u.email is not null and u.email not like '%@hs.euss.local' and not exists (select 1 from people p where p.id = u.id);
  return query
  select u.id, u.email::text, p.full_name::text, u.created_at, u.last_sign_in_at, coalesce(pr.role = 'superadmin', false)
  from auth.users u
  left join people p on p.id = u.id
  left join profiles pr on pr.id = u.id
  where u.email is null or u.email not like '%@hs.euss.local'
  order by u.created_at;
end $$;

commit;
