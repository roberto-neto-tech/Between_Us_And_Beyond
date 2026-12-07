-- Perfis, espaços (o "nosso" lugar de cada casal), membros e dispositivos.

create table perfis (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  tratamento text not null check (tratamento in ('ele', 'ela', 'neutro')),
  fuso text not null default 'Europe/Lisbon',
  lembrete_ativo boolean not null default true,
  lembrete_hora time not null default '21:00',
  ultimo_lembrete date,
  criado_em timestamptz not null default now()
);

create table espacos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  inicio_relacao date,
  plano text not null default 'gratis' check (plano in ('gratis', 'pago')),
  fechado boolean not null default false,
  nome text check (nome is null or char_length(btrim(nome)) between 1 and 30),
  icone_emoji text check (char_length(icone_emoji) <= 16),
  icone_cor text check (icone_cor in ('ambar', 'coral', 'rosa', 'lilas', 'azul', 'menta', 'verde', 'cinza')),
  icone_foto text,
  criado_em timestamptz not null default now()
);

create table membros (
  espaco_id uuid not null references espacos (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  estado text not null check (estado in ('ativo', 'arquivado', 'saiu')),
  entrou_em timestamptz not null default now(),
  primary key (espaco_id, user_id)
);
create unique index membros_um_ativo_por_utilizador on membros (user_id) where estado = 'ativo';
create index membros_user_idx on membros (user_id);

create table dispositivos (
  token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plataforma text check (plataforma in ('ios', 'android', 'web')),
  atualizado_em timestamptz not null default now()
);
create index dispositivos_user_idx on dispositivos (user_id);

-- Funções auxiliares (security definer para não esbarrarem na RLS das tabelas que leem).
create function meu_espaco() returns uuid
language sql stable security definer set search_path = public as $$
  select espaco_id from membros where user_id = auth.uid() and estado = 'ativo'
$$;

create function sou_membro(p_espaco uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from membros
    where espaco_id = p_espaco and user_id = auth.uid() and estado in ('ativo', 'arquivado')
  )
$$;

create function par_de(p_espaco uuid, p_user uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select user_id from membros where espaco_id = p_espaco and user_id <> p_user limit 1
$$;

-- RLS e permissões
revoke all on perfis, espacos, membros, dispositivos from anon, authenticated;

alter table perfis enable row level security;
-- nome, tratamento e fuso só mudam por guardar_perfil (valida o fuso); insert também só por aí.
grant select on perfis to authenticated;
grant update (lembrete_ativo, lembrete_hora) on perfis to authenticated;
create policy perfis_ler on perfis for select to authenticated using (
  user_id = auth.uid()
  or exists (
    select 1 from membros m where m.user_id = perfis.user_id and sou_membro(m.espaco_id)
  )
);
create policy perfis_atualizar on perfis for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table espacos enable row level security;
grant select on espacos to authenticated;
grant update (inicio_relacao, nome, icone_emoji, icone_cor, icone_foto) on espacos to authenticated;
create policy espacos_ler on espacos for select to authenticated using (sou_membro(id));
create policy espacos_atualizar on espacos for update to authenticated
  using (id = meu_espaco())
  with check (id = meu_espaco() and (icone_foto is null or starts_with(icone_foto, id::text || '/')));

alter table membros enable row level security;
grant select on membros to authenticated;
create policy membros_ler on membros for select to authenticated using (sou_membro(espaco_id));

alter table dispositivos enable row level security;
grant select, insert, update, delete on dispositivos to authenticated;
create policy dispositivos_meus on dispositivos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- RPCs
create function guardar_perfil(p_nome text, p_tratamento text, p_fuso text) returns perfis
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r perfis;
begin
  if uid is null then raise exception 'sem_sessao'; end if;
  if not exists (select 1 from pg_timezone_names where name = p_fuso) then
    raise exception 'fuso_invalido';
  end if;
  insert into perfis (user_id, nome, tratamento, fuso)
  values (uid, btrim(p_nome), p_tratamento, p_fuso)
  on conflict (user_id) do update
    set nome = excluded.nome, tratamento = excluded.tratamento, fuso = excluded.fuso
  returning * into r;
  return r;
end $$;

-- Código de 6 caracteres (sem 0/O/1/I/L), a partir de bytes aleatórios do servidor.
create function gerar_codigo_espaco() returns text
language plpgsql volatile set search_path = public as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := substring(uuid_send(gen_random_uuid()) from 1 for 6);
  b int; resultado text := '';
begin
  -- os bytes 6 e 8 de um uuid v4 têm bits fixos, por isso usa-se só os primeiros 6 (0..5)
  for i in 0..5 loop
    b := get_byte(bytes, i);
    resultado := resultado || substr(alfabeto, (b % 31) + 1, 1);
  end loop;
  return resultado;
end $$;

create function criar_espaco() returns espacos
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); ativo uuid; e espacos; n int; novo_codigo text;
begin
  if uid is null or not exists (select 1 from perfis where user_id = uid) then
    raise exception 'sem_perfil';
  end if;

  select espaco_id into ativo from membros where user_id = uid and estado = 'ativo';
  if ativo is not null then
    select * into e from espacos where id = ativo for update;
    select count(*) into n from membros where espaco_id = ativo and estado = 'ativo';
    if n >= 2 then raise exception 'ja_tem_par'; end if;
    if not e.fechado then return e; end if;
    update membros set estado = 'arquivado' where espaco_id = ativo and user_id = uid;
  end if;

  loop
    novo_codigo := gerar_codigo_espaco();
    exit when not exists (select 1 from espacos where codigo = novo_codigo);
  end loop;
  insert into espacos (codigo) values (novo_codigo) returning * into e;
  insert into membros (espaco_id, user_id, estado) values (e.id, uid, 'ativo');
  return e;
end $$;

create function entrar_espaco(p_codigo text) returns espacos
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cod text; e espacos; meu uuid; n int;
begin
  if uid is null or not exists (select 1 from perfis where user_id = uid) then
    raise exception 'sem_perfil';
  end if;
  cod := upper(regexp_replace(coalesce(p_codigo, ''), '\s', '', 'g'));

  select * into e from espacos where codigo = cod for update;
  if not found or e.fechado then raise exception 'codigo_invalido'; end if;

  select espaco_id into meu from membros where user_id = uid and estado = 'ativo';
  if meu = e.id then raise exception 'proprio_espaco'; end if;

  select count(*) into n from membros where espaco_id = e.id;
  if n >= 2 then raise exception 'espaco_cheio'; end if;

  if meu is not null then
    select count(*) into n from membros where espaco_id = meu and estado = 'ativo';
    if n >= 2 then raise exception 'ja_tem_par'; end if;
    update membros set estado = 'arquivado' where espaco_id = meu and user_id = uid;
    -- o código antigo deixa de servir: ninguém entra num espaço arquivado.
    update espacos set fechado = true where id = meu;
  end if;

  insert into membros (espaco_id, user_id, estado) values (e.id, uid, 'ativo');
  return e;
end $$;

revoke execute on function meu_espaco(), sou_membro(uuid), par_de(uuid, uuid),
  guardar_perfil(text, text, text), criar_espaco(), entrar_espaco(text), gerar_codigo_espaco()
  from public, anon;
grant execute on function meu_espaco(), sou_membro(uuid), par_de(uuid, uuid),
  guardar_perfil(text, text, text), criar_espaco(), entrar_espaco(text) to authenticated;
revoke execute on function gerar_codigo_espaco() from authenticated;
