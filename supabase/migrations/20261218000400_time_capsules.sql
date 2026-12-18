-- Cápsulas do tempo: cartas para o par que só abrem numa data.
--
--   - `time_capsules` não tem políticas nem permissões para a app, como o diário e as respostas: só
--     as funções `security definer` lhe chegam, e nunca devolvem a carta a quem a recebe antes do dia.
--   - O dia conta-se no fuso de quem recebe ("para abrir", fechar a edição, aviso às 9h); o intervalo
--     "de amanhã a 10 anos" conta-se no fuso de quem escreve.
--   - Os avisos novos (`capsule_ready`, `capsule_opened`) nunca levam o título nem a carta.
--   - Sem trigger de espaço fechado: a app não escreve na tabela; são as funções que verificam.

-- 1. Tabela ------------------------------------------------------------------------------------------

-- `ready_notified_at`: quando se criou o aviso "tens uma cápsula para abrir" (para não repetir).
-- `recipient_id` fica nulo (`on delete set null`) se quem recebe apagar a conta: a carta é de quem a
-- escreveu e fica com ele (na lista e na cópia), parada: sem "para abrir", sem edição e sem aviso.
create table time_capsules (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid references auth.users (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 60),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  open_on date not null,
  opened_at timestamptz,
  ready_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (author_id <> recipient_id)
);
create index time_capsules_space_idx on time_capsules (space_id);
create index time_capsules_author_idx on time_capsules (author_id);
create index time_capsules_recipient_idx on time_capsules (recipient_id);
-- as que ainda podem precisar de aviso (é o que `create_capsule_notices` procura de minuto a minuto)
create index time_capsules_pending_notice_idx on time_capsules (open_on)
  where opened_at is null and ready_notified_at is null;

-- Sem políticas: com RLS ativa e sem grants, a app não lê nem escreve cápsulas diretamente.
alter table time_capsules enable row level security;
revoke all on time_capsules from public, anon, authenticated;
grant select, insert, update, delete on time_capsules to service_role;

-- 2. Auxiliar (esquema `private`, fora da API) -------------------------------------------------------

-- O dia de hoje para uma pessoa, no fuso do perfil dela (Lisboa se não houver perfil).
-- `security definer`: as funções das cápsulas precisam do dia do par, seja quem for que chame.
create function private.today_of(p_user uuid) returns date
language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce(
    (select p.timezone from profiles p where p.user_id = p_user), 'Europe/Lisbon'))::date
$$;

revoke execute on function private.today_of(uuid) from public, anon;
grant execute on function private.today_of(uuid) to authenticated;

-- 3. Avisos: tipos novos -----------------------------------------------------------------------------

alter table notifications
  drop constraint notifications_kind_check,
  add constraint notifications_kind_check
    check (kind in ('partner_wrote', 'revealed', 'reminder', 'partner_answered', 'answers_revealed',
                    'capsule_ready', 'capsule_opened'));

-- (da migração das perguntas) `capsule_opened` também guarda de quem fala: quem abriu. `capsule_ready`
-- não fala de ninguém (não leva nome), por isso fica sem `subject_id`.
create or replace function notifications_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.subject_id is not null then return new; end if;
  if new.kind in ('partner_wrote', 'revealed', 'partner_answered', 'answers_revealed', 'capsule_opened') then
    new.subject_id := auth.uid(); -- criado dentro de write_diary / answer_question / open_capsule, por quem o fez
  elsif new.kind = 'reminder' and new.data ? 'partner_name' then
    select pm.user_id into new.subject_id
    from members me
    join members pm on pm.space_id = me.space_id and pm.user_id <> me.user_id and pm.status = 'active'
    where me.user_id = new.recipient_id and me.status = 'active'
    limit 1;
  end if;
  return new;
end $$;
revoke execute on function notifications_before_insert() from public, anon, authenticated;

-- 4. Escrever, editar e apagar -----------------------------------------------------------------------

create function write_capsule(p_title text, p_body text, p_open_on date) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  e spaces;
  v_title text := btrim(p_title);
  v_body text := btrim(p_body);
  partner uuid;
  today date;
  c uuid;
begin
  if uid is null then raise exception 'no_space'; end if;
  select * into e from spaces where id = my_space();
  if not found then raise exception 'no_space'; end if;
  if e.closed then raise exception 'space_closed'; end if;

  select m.user_id into partner from members m
    where m.space_id = e.id and m.user_id <> uid and m.status = 'active' limit 1;
  if partner is null then raise exception 'no_partner'; end if;

  if v_title is null or v_title = '' then raise exception 'empty_title'; end if;
  if char_length(v_title) > 60 then raise exception 'title_too_long'; end if;
  if v_body is null or v_body = '' then raise exception 'empty_text'; end if;
  if char_length(v_body) > 5000 then raise exception 'text_too_long'; end if;

  -- de amanhã a 10 anos, no fuso de quem escreve
  today := private.today_of(uid);
  if p_open_on is null or p_open_on < today + 1 or p_open_on > (today + interval '10 years')::date then
    raise exception 'open_date_out_of_range';
  end if;

  insert into time_capsules (space_id, author_id, recipient_id, title, body, open_on)
  values (e.id, uid, partner, v_title, v_body, p_open_on)
  returning id into c;
  return c;
end $$;

-- Só quem escreveu, e só enquanto não está "para abrir" para quem recebe (o dia dele, não o meu).
create function update_capsule(p_id uuid, p_title text, p_body text, p_open_on date) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c time_capsules;
  v_title text := btrim(p_title);
  v_body text := btrim(p_body);
  today date;
begin
  -- só no meu espaço ativo: um espaço anterior (arquivado) é só para ler
  select * into c from time_capsules where id = p_id and author_id = uid and space_id = my_space() for update;
  if uid is null or not found then raise exception 'not_found'; end if;
  if (select e.closed from spaces e where e.id = c.space_id) then raise exception 'space_closed'; end if;
  -- (sem quem a receba, porque apagou a conta, a cápsula fica como está)
  if c.opened_at is not null or c.recipient_id is null or c.open_on <= private.today_of(c.recipient_id) then
    raise exception 'capsule_locked';
  end if;

  if v_title is null or v_title = '' then raise exception 'empty_title'; end if;
  if char_length(v_title) > 60 then raise exception 'title_too_long'; end if;
  if v_body is null or v_body = '' then raise exception 'empty_text'; end if;
  if char_length(v_body) > 5000 then raise exception 'text_too_long'; end if;

  -- O intervalo só se verifica quando a data muda: quem está à frente do fuso do par pode ter uma
  -- cápsula que abre "hoje" (para si) e ainda editável, e tem de poder corrigir o título ou a carta.
  if p_open_on is distinct from c.open_on then
    today := private.today_of(uid);
    if p_open_on is null or p_open_on < today + 1 or p_open_on > (today + interval '10 years')::date then
      raise exception 'open_date_out_of_range';
    end if;
    -- a data nova volta a poder avisar; um aviso que ainda não saiu já não vale
    update time_capsules
      set title = v_title, body = v_body, open_on = p_open_on, ready_notified_at = null, updated_at = now()
      where id = p_id;
    delete from notifications
      where kind = 'capsule_ready' and sent_at is null and data ->> 'capsule_id' = p_id::text;
  else
    update time_capsules set title = v_title, body = v_body, updated_at = now() where id = p_id;
  end if;
end $$;

-- Só quem escreveu, no seu espaço ativo, enquanto ninguém a abriu (mesmo que já esteja pronta para
-- quem recebe). Depois de aberta, fica. O servidor deixa apagar mesmo com o espaço fechado (o que é
-- meu posso apagar), mas a app esconde lá o botão Apagar: na app, o espaço fechado é só de leitura.
create function delete_capsule(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c time_capsules;
begin
  select * into c from time_capsules where id = p_id and author_id = uid and space_id = my_space() for update;
  if uid is null or not found then raise exception 'not_found'; end if;
  if c.opened_at is not null then raise exception 'capsule_locked'; end if;

  delete from time_capsules where id = p_id;
  delete from notifications
    where kind = 'capsule_ready' and sent_at is null and data ->> 'capsule_id' = p_id::text;
end $$;

-- 5. Ler e abrir -------------------------------------------------------------------------------------

-- As cápsulas do espaço (o meu, ou um anterior de que ainda sou membro, só para ler) que escrevi ou
-- que são para mim. É aqui que a carta se esconde, e `open_capsule` devolve a linha por esta função:
--   - `body` só vem se a escrevi, ou se é para mim e o dia já chegou no meu fuso;
--   - `ready`: é para mim e o dia já chegou (aberta ou por abrir);
--   - `editable`: escrevi-a, ninguém a abriu e ainda não é o dia para quem a recebe (nunca, se quem
--     a recebia apagou a conta). Diz só se a data deixa; `update_capsule` exige ainda o espaço ativo.
create function capsules_list(p_space uuid default null) returns table (
  id uuid, author_id uuid, recipient_id uuid, title text, body text, open_on date,
  opened_at timestamptz, created_at timestamptz, ready boolean, editable boolean
)
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_space uuid := coalesce(p_space, my_space());
begin
  if uid is null or v_space is null or not private.is_member(v_space) then raise exception 'no_space'; end if;

  return query
  select
    c.id, c.author_id, c.recipient_id, c.title,
    case when c.author_id = uid or (c.recipient_id = uid and c.open_on <= private.today_of(uid)) then c.body end as body,
    c.open_on, c.opened_at, c.created_at,
    coalesce(c.recipient_id = uid and c.open_on <= private.today_of(uid), false) as ready,
    (c.author_id = uid and c.opened_at is null and c.recipient_id is not null
      and c.open_on > private.today_of(coalesce(c.recipient_id, uid))) as editable
  from time_capsules c
  where c.space_id = v_space and (c.author_id = uid or c.recipient_id = uid)
  order by c.open_on, c.created_at, c.id;
end $$;

-- Só quem a recebe, e só a partir do dia (no fuso dele). A primeira vez marca a hora e avisa quem
-- escreveu; abrir outra vez só devolve a carta.
create function open_capsule(p_id uuid) returns table (
  id uuid, author_id uuid, recipient_id uuid, title text, body text, open_on date,
  opened_at timestamptz, created_at timestamptz, ready boolean, editable boolean
)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c time_capsules;
  p profiles;
  first_time boolean;
begin
  select * into c from time_capsules k where k.id = p_id and k.recipient_id = uid;
  if uid is null or not found or not private.is_member(c.space_id) then raise exception 'not_found'; end if;
  if c.open_on > private.today_of(uid) then raise exception 'capsule_not_ready'; end if;

  -- só uma das chamadas ao mesmo tempo apanha a linha ainda por abrir: um só aviso
  update time_capsules k set opened_at = now() where k.id = p_id and k.opened_at is null;
  first_time := found;

  if first_time and exists (
    select 1 from members m where m.space_id = c.space_id and m.user_id = c.author_id and m.status = 'active'
  ) then
    select * into p from profiles where user_id = uid;
    -- nunca levar o título nem a carta no aviso: só quem abriu
    insert into notifications (recipient_id, kind, data)
    values (c.author_id, 'capsule_opened', jsonb_build_object('author_name', p.name, 'author_pronoun', p.pronoun));
  end if;

  return query select l.* from capsules_list(c.space_id) l where l.id = p_id;
end $$;

-- 6. Aviso no dia ------------------------------------------------------------------------------------

-- Chamada pelo servidor de minuto a minuto, a seguir a `create_reminders`: às 9h (locais de quem
-- recebe) do dia de abrir, cria "tens uma cápsula para abrir". O aviso leva só o id.
create function create_capsule_notices(p_now timestamptz) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with candidates as (
    select c.id
    from time_capsules c -- (sem `recipient_id`, a conta foi apagada: não há a quem avisar)
    join members m on m.space_id = c.space_id and m.user_id = c.recipient_id and m.status = 'active'
    join spaces e on e.id = c.space_id and not e.closed
    join profiles p on p.user_id = c.recipient_id
    where c.opened_at is null and c.ready_notified_at is null
      and (p_now at time zone p.timezone)::date >= c.open_on
      and (p_now at time zone p.timezone)::time >= time '09:00'
  ),
  updated as (
    update time_capsules c set ready_notified_at = p_now
    from candidates k where c.id = k.id
      and c.ready_notified_at is null and c.opened_at is null -- reavaliado após esperar pelo bloqueio da linha
    returning c.id, c.recipient_id
  ),
  inserted as (
    insert into notifications (recipient_id, kind, data)
    select u.recipient_id, 'capsule_ready', jsonb_build_object('capsule_id', u.id)
    from updated u
    returning 1
  )
  select count(*) into n from inserted;
  return n;
end $$;

revoke execute on function write_capsule(text, text, date), update_capsule(uuid, text, text, date),
  delete_capsule(uuid), capsules_list(uuid), open_capsule(uuid), create_capsule_notices(timestamptz)
  from public, anon, authenticated;
grant execute on function write_capsule(text, text, date), update_capsule(uuid, text, text, date),
  delete_capsule(uuid), capsules_list(uuid), open_capsule(uuid) to authenticated;
grant execute on function create_capsule_notices(timestamptz) to service_role;

-- 7. Resumo de Nós -----------------------------------------------------------------------------------

-- (da migração dos objetivos) Mesma assinatura; entram as cápsulas que tenho para abrir: as que são
-- para mim no meu espaço, ainda por abrir, com o dia já chegado no meu fuso.
create or replace function nos_summary() returns table (
  questions_waiting int, goals_done int, goals_total int, capsules_to_open int
)
language sql stable security definer set search_path = public as $$
  select
    -- perguntas a que ainda posso responder, com resposta do par e sem a minha
    (select count(distinct a.question_id)::int
     from question_answers a
     where a.space_id = my_space()
       and a.author_id <> auth.uid()
       and private.question_visible(a.question_id)
       and not exists (
         select 1 from question_answers mine
         where mine.space_id = a.space_id and mine.question_id = a.question_id and mine.author_id = auth.uid()
       )),
    (select count(*)::int from goals g where g.space_id = my_space() and g.done_at is not null),
    (select count(*)::int from goals g where g.space_id = my_space()),
    (select count(*)::int from time_capsules c
     where c.space_id = my_space() and c.recipient_id = auth.uid()
       and c.opened_at is null and c.open_on <= private.today_of(auth.uid()))
$$;

revoke execute on function nos_summary() from public, anon;
grant execute on function nos_summary() to authenticated;

-- 8. A minha cópia e sair do espaço ------------------------------------------------------------------

-- (da migração dos objetivos) + as cápsulas que escrevi (as que o par me escreveu são dele).
create or replace function export_my_data() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'no_session'; end if;
  return jsonb_build_object(
    'profile', (select jsonb_build_object('name', p.name, 'pronoun', p.pronoun)
               from profiles p where p.user_id = uid),
    'diary', coalesce((
      select jsonb_agg(jsonb_build_object('space_id', d.space_id, 'day', d.day, 'body', d.body)
                       order by d.day, d.space_id)
      from diary_entries d where d.author_id = uid and not d.deleted
    ), '[]'::jsonb),
    'moments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'space_id', m.space_id, 'title', m.title, 'day', m.day,
        'category', m.category, 'location', m.location, 'body', m.body,
        'photos', to_jsonb(m.photos), 'extra', m.extra) order by m.day, m.created_at)
      from moments m where m.author_id = uid
    ), '[]'::jsonb),
    'question_answers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'question_id', a.question_id, 'deck', q.deck, 'question', q.body, 'body', a.body,
        'created_at', a.created_at, 'updated_at', a.updated_at) order by a.created_at, a.id)
      from question_answers a join questions q on q.id = a.question_id
      where a.author_id = uid
    ), '[]'::jsonb),
    'custom_questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'space_id', q.space_id, 'body', q.body, 'created_at', q.created_at)
        order by q.created_at, q.id)
      from questions q where q.deck = 'custom' and q.author_id = uid
    ), '[]'::jsonb),
    'goals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'space_id', g.space_id, 'title', g.title, 'category', g.category, 'note', g.note,
        'target_date', g.target_date, 'done_at', g.done_at, 'created_at', g.created_at)
        order by g.created_at, g.id)
      from goals g where g.author_id = uid
    ), '[]'::jsonb),
    'countdowns', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'space_id', c.space_id, 'title', c.title, 'day', c.day, 'emoji', c.emoji,
        'yearly', c.yearly) order by c.day, c.created_at, c.id)
      from countdowns c where c.author_id = uid
    ), '[]'::jsonb),
    'time_capsules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'space_id', c.space_id, 'title', c.title, 'body', c.body, 'open_on', c.open_on,
        'opened_at', c.opened_at, 'created_at', c.created_at) order by c.created_at, c.id)
      from time_capsules c where c.author_id = uid
    ), '[]'::jsonb)
  );
end $$;

-- (da migração dos objetivos) + as cápsulas que escrevi saem comigo. Só o servidor chama isto.
create or replace function leave_space_db(p_user uuid, p_space uuid) returns void
language plpgsql security definer set search_path = public as $$
declare partner uuid;
begin
  perform 1 from members
    where space_id = p_space and user_id = p_user and status in ('active', 'archived')
    for update;
  if not found then raise exception 'no_space'; end if;

  -- só o par ainda ativo neste espaço (quem já saiu/arquivou não tem avisos deste espaço)
  select user_id into partner from members
    where space_id = p_space and user_id <> p_user and status = 'active' limit 1;

  update diary_entries set body = null, deleted = true, updated_at = now()
    where space_id = p_space and author_id = p_user;
  delete from moments where space_id = p_space and author_id = p_user;

  -- perguntas: as minhas respostas apagam-se (nas reveladas o par fica só com a dele); as perguntas
  -- nossas que criei saem comigo, menos as que ainda têm respostas do par, que ficam sem autor
  delete from question_answers where space_id = p_space and author_id = p_user;
  delete from questions q
    where q.space_id = p_space and q.deck = 'custom' and q.author_id = p_user
      and not exists (select 1 from question_answers a where a.question_id = q.id);
  update questions set author_id = null
    where space_id = p_space and deck = 'custom' and author_id = p_user;

  -- objetivos e contagens: os que criei saem comigo; os do par que eu cumpri ficam cumpridos, sem
  -- dizer por quem
  delete from goals where space_id = p_space and author_id = p_user;
  delete from countdowns where space_id = p_space and author_id = p_user;
  update goals set done_by = null where space_id = p_space and done_by = p_user;

  -- cápsulas: as que escrevi saem comigo (abertas ou não); as que o par me escreveu são dele e ficam
  delete from time_capsules where space_id = p_space and author_id = p_user;
  -- e os meus avisos "tens uma cápsula para abrir" deste espaço que ainda não saíram
  delete from notifications a
    where a.recipient_id = p_user and a.sent_at is null and a.kind = 'capsule_ready'
      and a.data ->> 'capsule_id' in (select c.id::text from time_capsules c where c.space_id = p_space);

  update spaces set icon_photo = null
    where id = p_space and starts_with(coalesce(icon_photo, ''), p_space::text || '/' || p_user::text || '/');
  update members set status = 'left' where space_id = p_space and user_id = p_user;
  update spaces set closed = true where id = p_space;

  -- num espaço de duas pessoas, estes avisos pendentes só podem vir de quem sai (ou das cápsulas dele)
  if partner is not null then
    delete from notifications
      where recipient_id = partner and sent_at is null
        and kind in ('partner_wrote', 'revealed', 'partner_answered', 'answers_revealed',
                     'capsule_ready', 'capsule_opened');
  end if;
end $$;

-- As permissões ficam como estavam; repetem-se aqui, iguais às da migração 0400.
revoke execute on function export_my_data(), leave_space_db(uuid, uuid) from public, anon, authenticated;
grant execute on function export_my_data() to authenticated;
grant execute on function leave_space_db(uuid, uuid) to service_role;
