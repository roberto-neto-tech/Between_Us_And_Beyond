-- Perfis, espaços (o "nosso" lugar de cada casal), membros e dispositivos.

create table profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  pronoun text not null check (pronoun in ('he', 'she', 'neutral')),
  timezone text not null default 'Europe/Lisbon',
  reminder_enabled boolean not null default true,
  reminder_time time not null default '21:00',
  last_reminder_date date,
  created_at timestamptz not null default now()
);

create table spaces (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  relationship_start date,
  plan text not null default 'free' check (plan in ('free', 'paid')),
  closed boolean not null default false,
  name text check (name is null or char_length(btrim(name)) between 1 and 30),
  icon_emoji text check (char_length(icon_emoji) <= 16),
  icon_color text check (icon_color in ('amber', 'coral', 'pink', 'lilac', 'blue', 'mint', 'green', 'grey')),
  icon_photo text,
  created_at timestamptz not null default now()
);

create table members (
  space_id uuid not null references spaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null check (status in ('active', 'archived', 'left')),
  joined_at timestamptz not null default now(),
  primary key (space_id, user_id)
);
create unique index members_one_active_per_user on members (user_id) where status = 'active';
create index members_user_idx on members (user_id);

create table devices (
  token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text check (platform in ('ios', 'android', 'web')),
  updated_at timestamptz not null default now()
);
create index devices_user_idx on devices (user_id);

-- Funções auxiliares (security definer para não esbarrarem na RLS das tabelas que leem).
create function my_space() returns uuid
language sql stable security definer set search_path = public as $$
  select space_id from members where user_id = auth.uid() and status = 'active'
$$;

create function is_member(p_space uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from members
    where space_id = p_space and user_id = auth.uid() and status in ('active', 'archived')
  )
$$;

create function partner_of(p_space uuid, p_user uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select user_id from members where space_id = p_space and user_id <> p_user limit 1
$$;

-- RLS e permissões
revoke all on profiles, spaces, members, devices from anon, authenticated;

alter table profiles enable row level security;
-- nome, tratamento e fuso só mudam por save_profile (valida o fuso); insert também só por aí.
grant select on profiles to authenticated;
grant update (reminder_enabled, reminder_time) on profiles to authenticated;
create policy profiles_read on profiles for select to authenticated using (
  user_id = auth.uid()
  or exists (
    select 1 from members m where m.user_id = profiles.user_id and is_member(m.space_id)
  )
);
create policy profiles_update on profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table spaces enable row level security;
grant select on spaces to authenticated;
grant update (relationship_start, name, icon_emoji, icon_color, icon_photo) on spaces to authenticated;
create policy spaces_read on spaces for select to authenticated using (is_member(id));
create policy spaces_update on spaces for update to authenticated
  using (id = my_space())
  with check (id = my_space() and (icon_photo is null or starts_with(icon_photo, id::text || '/')));

alter table members enable row level security;
grant select on members to authenticated;
create policy members_read on members for select to authenticated using (is_member(space_id));

alter table devices enable row level security;
grant select, insert, update, delete on devices to authenticated;
create policy devices_own on devices for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- RPCs
create function save_profile(p_name text, p_pronoun text, p_timezone text) returns profiles
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r profiles;
begin
  if uid is null then raise exception 'no_session'; end if;
  if not exists (select 1 from pg_timezone_names where name = p_timezone) then
    raise exception 'invalid_timezone';
  end if;
  insert into profiles (user_id, name, pronoun, timezone)
  values (uid, btrim(p_name), p_pronoun, p_timezone)
  on conflict (user_id) do update
    set name = excluded.name, pronoun = excluded.pronoun, timezone = excluded.timezone
  returning * into r;
  return r;
end $$;

-- Código de 6 caracteres (sem 0/O/1/I/L), a partir de bytes aleatórios do servidor.
create function generate_space_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := substring(uuid_send(gen_random_uuid()) from 1 for 6);
  b int; result text := '';
begin
  -- os bytes 6 e 8 de um uuid v4 têm bits fixos, por isso usa-se só os primeiros 6 (0..5)
  for i in 0..5 loop
    b := get_byte(bytes, i);
    result := result || substr(alphabet, (b % 31) + 1, 1);
  end loop;
  return result;
end $$;

create function create_space() returns spaces
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); active uuid; e spaces; n int; new_code text;
begin
  if uid is null or not exists (select 1 from profiles where user_id = uid) then
    raise exception 'no_profile';
  end if;

  select space_id into active from members where user_id = uid and status = 'active';
  if active is not null then
    select * into e from spaces where id = active for update;
    select count(*) into n from members where space_id = active and status = 'active';
    if n >= 2 then raise exception 'already_paired'; end if;
    if not e.closed then return e; end if;
    update members set status = 'archived' where space_id = active and user_id = uid;
  end if;

  loop
    new_code := generate_space_code();
    exit when not exists (select 1 from spaces where code = new_code);
  end loop;
  insert into spaces (code) values (new_code) returning * into e;
  insert into members (space_id, user_id, status) values (e.id, uid, 'active');
  return e;
end $$;

create function join_space(p_code text) returns spaces
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cod text; e spaces; mine uuid; n int;
begin
  if uid is null or not exists (select 1 from profiles where user_id = uid) then
    raise exception 'no_profile';
  end if;
  cod := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));

  select * into e from spaces where code = cod for update;
  if not found or e.closed then raise exception 'invalid_code'; end if;

  select space_id into mine from members where user_id = uid and status = 'active';
  if mine = e.id then raise exception 'own_space'; end if;

  select count(*) into n from members where space_id = e.id;
  if n >= 2 then raise exception 'space_full'; end if;

  if mine is not null then
    select count(*) into n from members where space_id = mine and status = 'active';
    if n >= 2 then raise exception 'already_paired'; end if;
    update members set status = 'archived' where space_id = mine and user_id = uid;
    -- o código antigo deixa de servir: ninguém entra num espaço arquivado.
    update spaces set closed = true where id = mine;
  end if;

  insert into members (space_id, user_id, status) values (e.id, uid, 'active');
  return e;
end $$;

revoke execute on function my_space(), is_member(uuid), partner_of(uuid, uuid),
  save_profile(text, text, text), create_space(), join_space(text), generate_space_code()
  from public, anon;
grant execute on function my_space(), is_member(uuid), partner_of(uuid, uuid),
  save_profile(text, text, text), create_space(), join_space(text) to authenticated;
revoke execute on function generate_space_code() from authenticated;
