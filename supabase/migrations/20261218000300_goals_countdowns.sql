-- Objetivos e contagens: a lista do que o casal quer fazer e os dias que espera.
--
--   - Não há nada escondido aqui: as duas tabelas leem-se e escrevem-se por RLS simples.
--   - Qualquer um dos dois edita (e cumpre) o que está no espaço; só quem criou apaga.
--   - "Cumprido por" (`goals.done_by`) é escrito só pelo trigger: a app não o consegue forjar, nem ao
--     criar nem ao editar.

-- 1. Tabelas -----------------------------------------------------------------------------------------

create table goals (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  category text not null default 'other' check (category in ('travel', 'milestones', 'dates', 'home', 'other')),
  note text check (char_length(note) <= 1000),
  target_date date,
  done_at timestamptz,
  done_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index goals_space_idx on goals (space_id);
create index goals_author_idx on goals (author_id);
create index goals_done_by_idx on goals (done_by);

-- `yearly`: repete-se todos os anos (aniversários); a app calcula a próxima ocorrência.
create table countdowns (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 60),
  day date not null,
  emoji text check (char_length(emoji) <= 16),
  yearly boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index countdowns_space_idx on countdowns (space_id);
create index countdowns_author_idx on countdowns (author_id);

-- 2. Triggers ----------------------------------------------------------------------------------------

-- `updated_at` acompanha cada alteração, e `done_by` segue `done_at`:
--   - ao criar: quem cria já cumprido fica como quem cumpriu (o `done_by` que vier é ignorado);
--   - ao editar: por cumprir -> cumprido guarda quem o fez; cumprido -> por cumprir limpa.
-- Fora destas passagens `done_by` não se mexe aqui: a app não tem permissão de update nessa coluna, e
-- `leave_space_db` e a chave estrangeira (`on delete set null`) têm de o poder pôr a nulo.
create function private.goals_before_save() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.done_by := case when new.done_at is not null then auth.uid() end;
    return new;
  end if;
  new.updated_at := now();
  if old.done_at is null and new.done_at is not null then
    new.done_by := auth.uid();
  elsif old.done_at is not null and new.done_at is null then
    new.done_by := null;
  end if;
  return new;
end $$;

create function private.countdowns_before_save() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- (como as outras auxiliares de `private`: sem PUBLIC/anon; um trigger corre sem esta permissão)
revoke execute on function private.goals_before_save(), private.countdowns_before_save() from public, anon;
grant execute on function private.goals_before_save(), private.countdowns_before_save() to authenticated;

create trigger goals_before_save before insert or update on goals
  for each row execute function private.goals_before_save();
create trigger countdowns_before_save before update on countdowns
  for each row execute function private.countdowns_before_save();

-- Num espaço fechado a app não cria nem altera nada (da migração das perguntas: só insert/update e só
-- para `authenticated`; sair, as chaves estrangeiras e a limpeza diária passam).
create trigger goals_reject_closed_space before insert or update on goals
  for each row execute function private.reject_closed_space();
create trigger countdowns_reject_closed_space before insert or update on countdowns
  for each row execute function private.reject_closed_space();

-- 3. RLS e permissões --------------------------------------------------------------------------------

revoke all on goals, countdowns from public, anon, authenticated;
grant select, insert, update, delete on goals, countdowns to service_role;

alter table goals enable row level security;
alter table countdowns enable row level security;

-- Update só nas colunas editáveis: quem criou, o espaço e `done_by` não são da app.
grant select, insert, delete on goals, countdowns to authenticated;
grant update (title, category, note, target_date, done_at) on goals to authenticated;
grant update (title, day, emoji, yearly) on countdowns to authenticated;

-- Lê quem é membro (também de um espaço anterior, arquivado); escreve-se só no espaço ativo. As
-- políticas de escrita têm de manter `space_id = my_space()`: é por aí que `reject_closed_space`
-- consegue ler o espaço com a RLS de quem escreve.
create policy goals_read on goals for select to authenticated using (private.is_member(space_id));
create policy goals_create on goals for insert to authenticated
  with check (author_id = (select auth.uid()) and space_id = my_space());
-- Qualquer um dos dois edita e cumpre.
create policy goals_update on goals for update to authenticated
  using (space_id = my_space()) with check (space_id = my_space());
-- Ninguém apaga o que o outro criou.
create policy goals_delete on goals for delete to authenticated
  using (author_id = (select auth.uid()) and space_id = my_space());

create policy countdowns_read on countdowns for select to authenticated using (private.is_member(space_id));
create policy countdowns_create on countdowns for insert to authenticated
  with check (author_id = (select auth.uid()) and space_id = my_space());
create policy countdowns_update on countdowns for update to authenticated
  using (space_id = my_space()) with check (space_id = my_space());
create policy countdowns_delete on countdowns for delete to authenticated
  using (author_id = (select auth.uid()) and space_id = my_space());

-- 4. Resumo de Nós -----------------------------------------------------------------------------------

-- (da migração das perguntas) Mesma assinatura; entram os objetivos do meu espaço. As cápsulas
-- continuam a zero até à migração seguinte.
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
    0
$$;

revoke execute on function nos_summary() from public, anon;
grant execute on function nos_summary() to authenticated;

-- 5. A minha cópia e sair do espaço ------------------------------------------------------------------

-- (da migração das perguntas) + os objetivos e as contagens que criei.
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
    ), '[]'::jsonb)
  );
end $$;

-- (da migração das perguntas) + os objetivos e as contagens que criei saem comigo. Só o servidor
-- chama isto.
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
