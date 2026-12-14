-- Diário a dois às cegas: cada um escreve o seu dia; o texto do par só se lê depois de escrever o próprio.
-- O cliente não toca nas tabelas: só nas funções abaixo (security definer).

create table diary_entries (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  day date not null,
  body text,
  deleted boolean not null default false,
  always_visible boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (space_id, author_id, day),
  check (deleted or char_length(btrim(body)) between 1 and 2000)
);
create index diary_entries_space_day_idx on diary_entries (space_id, day desc);

create table notifications (
  id bigserial primary key,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('partner_wrote', 'revealed', 'reminder')),
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  error text
);
create index notifications_pending_idx on notifications (created_at) where sent_at is null;

-- Sem políticas: com RLS ativa e sem grants, o cliente não lê nem escreve diretamente.
alter table diary_entries enable row level security;
alter table notifications enable row level security;
revoke all on diary_entries, notifications from public, anon, authenticated;
revoke all on sequence notifications_id_seq from public, anon, authenticated;

create function write_diary(p_day date, p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  e spaces;
  p profiles;
  today date;
  t text := btrim(p_text);
  partner uuid;
  is_first boolean;
  partner_already_wrote boolean;
begin
  if uid is null then raise exception 'no_space'; end if;
  select * into e from spaces where id = my_space();
  if not found then raise exception 'no_space'; end if;
  if e.closed then raise exception 'space_closed'; end if;

  select * into p from profiles where user_id = uid;
  today := (now() at time zone coalesce(p.timezone, 'Europe/Lisbon'))::date;
  if p_day is null or p_day < today - 7 or p_day > today then raise exception 'day_out_of_range'; end if;

  if t is null or t = '' then raise exception 'empty_text'; end if;
  if char_length(t) > 2000 then raise exception 'text_too_long'; end if;

  -- serializa as escritas do mesmo dia no espaço, para o "revelado" não se perder entre os dois
  perform pg_advisory_xact_lock(hashtextextended(e.id::text || '/' || p_day::text, 0));

  insert into diary_entries (space_id, author_id, day, body)
  values (e.id, uid, p_day, t)
  on conflict (space_id, author_id, day) do update
    set body = excluded.body, deleted = false, updated_at = now()
  returning (xmax = 0) into is_first;

  if not is_first then return; end if;

  partner := partner_of(e.id, uid);
  if partner is null or not exists (
    select 1 from members where space_id = e.id and user_id = partner and status = 'active'
  ) then
    return;
  end if;

  select exists (
    select 1 from diary_entries
    where space_id = e.id and author_id = partner and day = p_day and not deleted
  ) into partner_already_wrote;

  -- nunca levar o texto no aviso
  insert into notifications (recipient_id, kind, data)
  values (
    partner,
    case when partner_already_wrote then 'revealed' else 'partner_wrote' end,
    jsonb_build_object('author_name', p.name, 'author_pronoun', p.pronoun, 'day', p_day)
  );
end $$;

create function diary_days(
  p_space uuid default null,
  p_before date default null,
  p_limit int default 40,
  p_search text default null
) returns table (day date, my_text text, partner_wrote boolean, partner_text text, partner_deleted boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_space uuid := coalesce(p_space, my_space());
  term text := nullif(btrim(p_search), '');
begin
  if uid is null or v_space is null or not is_member(v_space) then raise exception 'no_space'; end if;

  return query
  with by_day as (
    select
      d.day,
      max(d.body) filter (where d.author_id = uid and not d.deleted) as mine,
      max(d.body) filter (where d.author_id is distinct from uid and not d.deleted) as theirs,
      bool_or(d.author_id is distinct from uid and not d.deleted) as theirs_exists,
      bool_or(d.author_id is distinct from uid and not d.deleted and d.always_visible) as theirs_always,
      bool_or(d.author_id is distinct from uid and d.deleted) as theirs_deleted
    from diary_entries d
    where d.space_id = v_space and d.day < coalesce(p_before, 'infinity'::date)
    group by d.day
  ),
  visible as (
    select
      pd.day,
      pd.mine,
      coalesce(pd.theirs_exists, false) as wrote,
      case when pd.theirs_exists and (pd.mine is not null or pd.theirs_always) then pd.theirs end as theirs_visible,
      coalesce(pd.theirs_deleted, false) and not coalesce(pd.theirs_exists, false) as deleted
    from by_day pd
    where pd.mine is not null or pd.theirs_exists
  )
  select v.day, v.mine, v.wrote, v.theirs_visible, v.deleted
  from visible v
  where term is null
     or v.mine ilike '%' || term || '%'
     or v.theirs_visible ilike '%' || term || '%'
  order by v.day desc
  limit greatest(least(coalesce(p_limit, 40), 100), 0);
end $$;

create function diary_stats(p_space uuid default null) returns table (days_together int)
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); v_space uuid := coalesce(p_space, my_space());
begin
  if uid is null or v_space is null or not is_member(v_space) then raise exception 'no_space'; end if;
  return query
  select count(*)::int from (
    select d.day from diary_entries d
    where d.space_id = v_space and not d.deleted
    group by d.day
    having bool_or(d.author_id = uid) and bool_or(d.author_id is distinct from uid)
  ) j;
end $$;

revoke execute on function write_diary(date, text), diary_days(uuid, date, int, text),
  diary_stats(uuid) from public, anon;
grant execute on function write_diary(date, text), diary_days(uuid, date, int, text),
  diary_stats(uuid) to authenticated;
