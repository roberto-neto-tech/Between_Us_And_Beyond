-- Diário a dois às cegas: cada um escreve o seu dia; o texto do par só se lê depois de escrever o próprio.
-- O cliente não toca nas tabelas: só nas funções abaixo (security definer).

create table diario (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references espacos (id) on delete cascade,
  autor_id uuid references auth.users (id) on delete set null,
  dia date not null,
  texto text,
  apagado boolean not null default false,
  sempre_visivel boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (espaco_id, autor_id, dia),
  check (apagado or char_length(btrim(texto)) between 1 and 2000)
);
create index diario_espaco_dia_idx on diario (espaco_id, dia desc);

create table avisos (
  id bigserial primary key,
  para uuid not null references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('par_escreveu', 'revelado', 'lembrete')),
  dados jsonb not null default '{}',
  criado_em timestamptz not null default now(),
  enviado_em timestamptz,
  erro text
);
create index avisos_por_enviar_idx on avisos (criado_em) where enviado_em is null;

-- Sem políticas: com RLS ativa e sem grants, o cliente não lê nem escreve diretamente.
alter table diario enable row level security;
alter table avisos enable row level security;
revoke all on diario, avisos from public, anon, authenticated;
revoke all on sequence avisos_id_seq from public, anon, authenticated;

create function escrever_diario(p_dia date, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  e espacos;
  p perfis;
  hoje date;
  t text := btrim(p_texto);
  par uuid;
  primeira boolean;
  par_ja_escreveu boolean;
begin
  if uid is null then raise exception 'sem_espaco'; end if;
  select * into e from espacos where id = meu_espaco();
  if not found then raise exception 'sem_espaco'; end if;
  if e.fechado then raise exception 'espaco_fechado'; end if;

  select * into p from perfis where user_id = uid;
  hoje := (now() at time zone coalesce(p.fuso, 'Europe/Lisbon'))::date;
  if p_dia is null or p_dia < hoje - 7 or p_dia > hoje then raise exception 'dia_fora_do_limite'; end if;

  if t is null or t = '' then raise exception 'texto_vazio'; end if;
  if char_length(t) > 2000 then raise exception 'texto_longo'; end if;

  -- serializa as escritas do mesmo dia no espaço, para o "revelado" não se perder entre os dois
  perform pg_advisory_xact_lock(hashtextextended(e.id::text || '/' || p_dia::text, 0));

  insert into diario (espaco_id, autor_id, dia, texto)
  values (e.id, uid, p_dia, t)
  on conflict (espaco_id, autor_id, dia) do update
    set texto = excluded.texto, apagado = false, atualizado_em = now()
  returning (xmax = 0) into primeira;

  if not primeira then return; end if;

  par := par_de(e.id, uid);
  if par is null or not exists (
    select 1 from membros where espaco_id = e.id and user_id = par and estado = 'ativo'
  ) then
    return;
  end if;

  select exists (
    select 1 from diario
    where espaco_id = e.id and autor_id = par and dia = p_dia and not apagado
  ) into par_ja_escreveu;

  -- nunca levar o texto no aviso
  insert into avisos (para, tipo, dados)
  values (
    par,
    case when par_ja_escreveu then 'revelado' else 'par_escreveu' end,
    jsonb_build_object('autor_nome', p.nome, 'autor_tratamento', p.tratamento, 'dia', p_dia)
  );
end $$;

create function dias_diario(
  p_espaco uuid default null,
  p_antes date default null,
  p_limite int default 40,
  p_procura text default null
) returns table (dia date, meu_texto text, par_escreveu boolean, par_texto text, par_apagado boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  esp uuid := coalesce(p_espaco, meu_espaco());
  procura text := nullif(btrim(p_procura), '');
begin
  if uid is null or esp is null or not sou_membro(esp) then raise exception 'sem_espaco'; end if;

  return query
  with por_dia as (
    select
      d.dia,
      max(d.texto) filter (where d.autor_id = uid and not d.apagado) as meu,
      max(d.texto) filter (where d.autor_id is distinct from uid and not d.apagado) as dele,
      bool_or(d.autor_id is distinct from uid and not d.apagado) as dele_existe,
      bool_or(d.autor_id is distinct from uid and not d.apagado and d.sempre_visivel) as dele_sempre,
      bool_or(d.autor_id is distinct from uid and d.apagado) as dele_apagado
    from diario d
    where d.espaco_id = esp and d.dia < coalesce(p_antes, 'infinity'::date)
    group by d.dia
  ),
  visivel as (
    select
      pd.dia,
      pd.meu,
      coalesce(pd.dele_existe, false) as escreveu,
      case when pd.dele_existe and (pd.meu is not null or pd.dele_sempre) then pd.dele end as dele_visivel,
      coalesce(pd.dele_apagado, false) and not coalesce(pd.dele_existe, false) as apagado
    from por_dia pd
    where pd.meu is not null or pd.dele_existe
  )
  select v.dia, v.meu, v.escreveu, v.dele_visivel, v.apagado
  from visivel v
  where procura is null
     or v.meu ilike '%' || procura || '%'
     or v.dele_visivel ilike '%' || procura || '%'
  order by v.dia desc
  limit greatest(least(coalesce(p_limite, 40), 100), 0);
end $$;

create function estatisticas_diario(p_espaco uuid default null) returns table (dias_juntos int)
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); esp uuid := coalesce(p_espaco, meu_espaco());
begin
  if uid is null or esp is null or not sou_membro(esp) then raise exception 'sem_espaco'; end if;
  return query
  select count(*)::int from (
    select d.dia from diario d
    where d.espaco_id = esp and not d.apagado
    group by d.dia
    having bool_or(d.autor_id = uid) and bool_or(d.autor_id is distinct from uid)
  ) j;
end $$;

revoke execute on function escrever_diario(date, text), dias_diario(uuid, date, int, text),
  estatisticas_diario(uuid) from public, anon;
grant execute on function escrever_diario(date, text), dias_diario(uuid, date, int, text),
  estatisticas_diario(uuid) to authenticated;
