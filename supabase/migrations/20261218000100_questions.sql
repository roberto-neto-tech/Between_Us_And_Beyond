-- Perguntas às cegas: catálogo de perguntas (igual para todos), perguntas nossas (de cada casal) e
-- respostas que só se revelam quando os dois responderam.
--
--   - `questions` lê-se por RLS: o texto de uma pergunta não é segredo.
--   - `question_answers` não tem políticas nem permissões para a app, como o diário: só as funções
--     `security definer` lhe chegam, e nunca devolvem a resposta do par antes de eu responder.
--   - Os avisos novos (`partner_answered`, `answers_revealed`) nunca levam a pergunta nem a resposta.

-- 1. Tabelas -----------------------------------------------------------------------------------------

-- Globais (`space_id` nulo): mudam só no painel do Supabase. `publish_on` agenda a "pergunta de
-- hoje"; para tirar uma pergunta põe-se `active = false`, sem apagar.
-- Nossas (`deck = 'custom'`): criadas por qualquer um dos dois, só o casal as vê.
create table questions (
  id uuid primary key default gen_random_uuid(),
  deck text not null check (deck in ('fun', 'romantic', 'deep', 'future', 'travel', 'proust', 'daily', 'custom')),
  body text not null check (char_length(btrim(body)) between 1 and 300),
  position int not null default 0,
  publish_on date,
  active boolean not null default true,
  space_id uuid references spaces (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((deck = 'custom') = (space_id is not null)),
  check (deck <> 'custom' or (char_length(btrim(body)) <= 200 and publish_on is null))
);
create index questions_deck_position_idx on questions (deck, position);
create index questions_space_idx on questions (space_id) where space_id is not null;
create index questions_author_idx on questions (author_id);

-- `question_id` sem `on delete` (NO ACTION) de propósito, e não `restrict` como diz o desenho:
-- bloqueia na mesma apagar uma pergunta que tenha respostas, mas só é verificada no fim da
-- instrução. Ao apagar um espaço (limpeza diária), as perguntas nossas e as respostas vão as duas em
-- cascata; com `restrict` a ordem das cascatas podia fazer falhar a limpeza.
create table question_answers (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces (id) on delete cascade,
  question_id uuid not null references questions (id),
  author_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (space_id, question_id, author_id)
);
create index question_answers_question_idx on question_answers (question_id);
create index question_answers_author_idx on question_answers (author_id);

-- 2. Auxiliares das regras (esquema `private`, fora da API) ------------------------------------------

-- Último dia de publicação que o servidor já mostra: amanhã, em UTC. Assim nenhum fuso fica sem a
-- pergunta do seu dia; a app filtra pela data local do telemóvel. É o único sítio onde esta regra
-- está escrita: usam-na a política `questions_read` e `question_visible`.
create function private.publish_cutoff() returns date
language sql stable set search_path = public as $$
  select (now() at time zone 'utc')::date + 1
$$;

-- Posso responder a esta pergunta? (global ativa já publicada, ou nossa do meu espaço ativo)
create function private.question_visible(p_question uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from questions q
    where q.id = p_question
      and q.active
      and (
        (q.space_id is null and (q.publish_on is null or q.publish_on <= private.publish_cutoff()))
        or (q.deck = 'custom' and q.space_id = my_space())
      )
  )
$$;

-- A política de apagar não pode ler `question_answers` (a app não tem permissões lá).
create function private.question_has_answers(p_question uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from question_answers a where a.question_id = p_question)
$$;

-- Trigger para as tabelas que a app escreve diretamente (perguntas nossas; objetivos e contagens
-- mais tarde): num espaço fechado não se cria nem se altera nada.
-- Só trava a app (`authenticated`), e só em insert/update. As funções `security definer`
-- (`leave_space_db`: o segundo a sair já sai de um espaço fechado), as chaves estrangeiras
-- `on delete set null` e a limpeza diária correm com o dono das tabelas e têm de passar. Apagar não
-- precisa de trigger: as políticas de delete já exigem `space_id = my_space()` e ser o autor.
-- Não é `security definer` (senão `current_user` seria sempre o dono): lê `spaces` com a RLS de quem
-- escreve, e quem é membro lê o seu espaço. Para quem não é membro, a política de insert recusa.
create function private.reject_closed_space() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated'
     and exists (select 1 from spaces e where e.id = new.space_id and e.closed) then
    raise exception 'space_closed';
  end if;
  return new;
end $$;

-- O texto de uma pergunta guarda-se sempre aparado (" Olá " fica "Olá"), venha da app (perguntas
-- nossas, por insert direto) ou do painel (globais, ao criar e ao corrigir). As regras de tamanho da
-- tabela são verificadas depois deste trigger.
create function private.trim_question_body() returns trigger
language plpgsql set search_path = public as $$
begin
  new.body := btrim(new.body);
  return new;
end $$;

revoke execute on function private.publish_cutoff(), private.question_visible(uuid),
  private.question_has_answers(uuid), private.reject_closed_space(), private.trim_question_body()
  from public, anon;
-- (`reject_closed_space` também: um trigger corre sem esta permissão, mas todas as auxiliares de
-- `private` ficam com as mesmas; uma função de trigger não se consegue chamar diretamente)
grant execute on function private.publish_cutoff(), private.question_visible(uuid),
  private.question_has_answers(uuid), private.reject_closed_space(), private.trim_question_body()
  to authenticated;

create trigger questions_reject_closed_space before insert or update on questions
  for each row when (new.deck = 'custom') execute function private.reject_closed_space();
create trigger questions_trim_body before insert or update of body on questions
  for each row execute function private.trim_question_body();

-- 3. RLS e permissões --------------------------------------------------------------------------------

revoke all on questions, question_answers from public, anon, authenticated;
grant select, insert, update, delete on questions, question_answers to service_role;

-- Sem políticas: com RLS ativa e sem grants, a app não lê nem escreve respostas diretamente.
alter table question_answers enable row level security;

alter table questions enable row level security;
-- Sem update: as globais mudam só no painel, e uma pergunta nossa não se edita (apaga-se e cria-se
-- outra, enquanto ninguém respondeu). `position`, `publish_on` e `active` não são da app.
grant select, insert (deck, body, space_id, author_id), delete on questions to authenticated;

create policy questions_read on questions for select to authenticated using (
  (space_id is null and active and (publish_on is null or publish_on <= private.publish_cutoff()))
  or (deck = 'custom' and private.is_member(space_id))
);
create policy questions_create on questions for insert to authenticated
  with check (deck = 'custom' and space_id = my_space() and author_id = (select auth.uid()));
-- Apaga só quem a criou, e só enquanto ninguém lhe respondeu.
create policy questions_delete on questions for delete to authenticated using (
  deck = 'custom' and author_id = (select auth.uid()) and space_id = my_space()
  and not private.question_has_answers(id)
);

-- 4. Avisos: tipos novos -----------------------------------------------------------------------------

alter table notifications
  drop constraint notifications_kind_check,
  add constraint notifications_kind_check
    check (kind in ('partner_wrote', 'revealed', 'reminder', 'partner_answered', 'answers_revealed'));

-- (da migração 0800) Os tipos novos também guardam de quem falam: quem respondeu.
create or replace function notifications_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.subject_id is not null then return new; end if;
  if new.kind in ('partner_wrote', 'revealed', 'partner_answered', 'answers_revealed') then
    new.subject_id := auth.uid(); -- criado dentro de write_diary / answer_question, por quem escreveu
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

-- 5. Responder e ler ---------------------------------------------------------------------------------

create function answer_question(p_question uuid, p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  e spaces;
  p profiles;
  t text := btrim(p_text);
  partner uuid;
  is_first boolean;
  partner_already_answered boolean;
begin
  if uid is null then raise exception 'no_space'; end if;
  select * into e from spaces where id = my_space();
  if not found then raise exception 'no_space'; end if;
  if e.closed then raise exception 'space_closed'; end if;

  if t is null or t = '' then raise exception 'empty_text'; end if;
  if char_length(t) > 1000 then raise exception 'text_too_long'; end if;

  if not private.question_visible(p_question) then raise exception 'question_not_found'; end if;

  -- serializa as respostas à mesma pergunta no espaço: se os dois responderem ao mesmo tempo, o
  -- segundo vê a resposta do primeiro e o aviso dele é "reveladas" (nunca dois "respondeu")
  perform pg_advisory_xact_lock(hashtextextended(e.id::text || '/q/' || p_question::text, 0));

  insert into question_answers (space_id, question_id, author_id, body)
  values (e.id, p_question, uid, t)
  on conflict (space_id, question_id, author_id) do update
    set body = excluded.body, updated_at = now()
  returning (xmax = 0) into is_first;

  if not is_first then return; end if; -- editar não avisa

  partner := private.partner_of(e.id, uid);
  if partner is null or not exists (
    select 1 from members where space_id = e.id and user_id = partner and status = 'active'
  ) then
    return;
  end if;

  select exists (
    select 1 from question_answers
    where space_id = e.id and question_id = p_question and author_id = partner
  ) into partner_already_answered;

  select * into p from profiles where user_id = uid;

  -- nunca levar a resposta nem o texto da pergunta no aviso: só o id, para o toque abrir a pergunta
  insert into notifications (recipient_id, kind, data)
  values (
    partner,
    case when partner_already_answered then 'answers_revealed' else 'partner_answered' end,
    jsonb_build_object('author_name', p.name, 'author_pronoun', p.pronoun, 'question_id', p_question)
  );
end $$;

-- Uma linha por pergunta com alguma resposta no espaço (o meu, ou um anterior de que ainda sou
-- membro, só para ler). A resposta do par (e a hora dela) só vem se eu já respondi, como no diário;
-- antes disso só `partner_answered`. Traz o texto da
-- pergunta para as respondidas se lerem mesmo que a pergunta tenha sido desativada entretanto.
create function question_answers_list(p_space uuid default null) returns table (
  question_id uuid, deck text, question_body text, question_active boolean,
  my_answer text, my_updated_at timestamptz,
  partner_answered boolean, partner_answer text, partner_updated_at timestamptz
)
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_space uuid := coalesce(p_space, my_space());
begin
  if uid is null or v_space is null or not private.is_member(v_space) then raise exception 'no_space'; end if;

  return query
  with by_question as (
    select
      a.question_id as qid,
      max(a.body) filter (where a.author_id = uid) as mine,
      max(a.updated_at) filter (where a.author_id = uid) as mine_at,
      max(a.body) filter (where a.author_id <> uid) as theirs,
      max(a.updated_at) filter (where a.author_id <> uid) as theirs_at
    from question_answers a
    where a.space_id = v_space
    group by a.question_id
  )
  select
    b.qid, q.deck, q.body, q.active,
    b.mine, b.mine_at,
    b.theirs is not null,
    case when b.mine is not null then b.theirs end,
    case when b.mine is not null then b.theirs_at end -- a hora também só depois de eu responder
  from by_question b
  join questions q on q.id = b.qid
  order by greatest(b.mine_at, b.theirs_at) desc, b.qid;
end $$;

-- Só números, para Nós. A assinatura já é a final: os objetivos e as cápsulas entram com
-- `create or replace` nas migrações seguintes. Devolve sempre uma linha (zeros sem espaço).
create function nos_summary() returns table (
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
    0, 0, 0
$$;

revoke execute on function answer_question(uuid, text), question_answers_list(uuid), nos_summary()
  from public, anon;
grant execute on function answer_question(uuid, text), question_answers_list(uuid), nos_summary()
  to authenticated;

-- 6. A minha cópia e sair do espaço ------------------------------------------------------------------

-- (da migração 0400) + as minhas respostas (com o texto da pergunta) e as perguntas nossas que criei.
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
    ), '[]'::jsonb)
  );
end $$;

-- (da migração 0400) + o que é meu nas perguntas sai comigo. Só o servidor chama isto.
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

  update spaces set icon_photo = null
    where id = p_space and starts_with(coalesce(icon_photo, ''), p_space::text || '/' || p_user::text || '/');
  update members set status = 'left' where space_id = p_space and user_id = p_user;
  update spaces set closed = true where id = p_space;

  -- num espaço de duas pessoas, estes avisos pendentes só podem vir de quem sai
  if partner is not null then
    delete from notifications
      where recipient_id = partner and sent_at is null
        and kind in ('partner_wrote', 'revealed', 'partner_answered', 'answers_revealed');
  end if;
end $$;

-- As permissões ficam como estavam; repetem-se aqui, iguais às da migração 0400.
revoke execute on function export_my_data(), leave_space_db(uuid, uuid) from public, anon, authenticated;
grant execute on function export_my_data() to authenticated;
grant execute on function leave_space_db(uuid, uuid) to service_role;
