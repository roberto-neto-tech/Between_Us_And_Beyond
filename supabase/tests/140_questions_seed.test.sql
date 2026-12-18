-- Perguntas de arranque (migração `20261218000200_questions_seed.sql`): contagens, ids fixos, datas
-- da "pergunta de hoje" e textos limpos.

-- contagens
do $$
declare esperado jsonb := '{"fun":15,"romantic":15,"deep":15,"future":15,"travel":15,"proust":26,"daily":60}';
  obtido jsonb;
begin
  select jsonb_object_agg(deck, n) into obtido from (select deck, count(*) as n from questions group by deck) c;
  assert obtido = esperado, 'contagens por baralho: ' || coalesce(obtido::text, 'nenhuma pergunta');
  assert not exists (select 1 from questions where deck = 'custom'), 'a migração não cria perguntas nossas';
  -- posições seguidas a começar em 1, sem saltos nem repetições
  assert not exists (
    select 1 from questions group by deck
    having min(position) <> 1 or max(position) <> count(*) or count(distinct position) <> count(*)
  ), 'posições com saltos ou repetidas';
end $$;

-- ids_fixos
do $$
begin
  assert exists (select 1 from questions
    where id = '00000000-0000-4000-8000-000000000101' and deck = 'fun' and position = 1), 'falta fun 1';
  assert exists (select 1 from questions
    where id = '00000000-0000-4000-8000-000000000626' and deck = 'proust' and position = 26), 'falta proust 26';
  assert exists (select 1 from questions
    where id = '00000000-0000-4000-8000-000000007060' and deck = 'daily' and position = 60), 'falta daily 60';
  -- todos os ids seguem a regra: dígito do baralho + posição (daily: 7000 + posição)
  assert not exists (
    select 1 from questions
    where id::text <> '00000000-0000-4000-8000-' || lpad((
      case deck when 'fun' then 100 when 'romantic' then 200 when 'deep' then 300 when 'future' then 400
                when 'travel' then 500 when 'proust' then 600 when 'daily' then 7000 end + position)::text, 12, '0')
  ), 'há ids fora da regra';
end $$;

-- datas_da_pergunta_de_hoje
do $$
declare primeira date; ultima date; dias int;
begin
  select min(publish_on), max(publish_on), count(distinct publish_on) into primeira, ultima, dias
  from questions where deck = 'daily';
  assert primeira = date '2026-12-21', 'primeira: ' || coalesce(primeira::text, 'nenhuma');
  assert ultima = date '2027-02-18', 'última: ' || coalesce(ultima::text, 'nenhuma');
  assert dias = 60, 'dias diferentes: ' || dias;
  assert not exists (
    select 1 from questions where deck = 'daily' and publish_on is distinct from date '2026-12-21' + (position - 1)
  ), 'a data não segue a posição';
  assert not exists (select 1 from questions where deck <> 'daily' and publish_on is not null),
    'só a pergunta de hoje tem data';
  -- os três dias marcados
  assert (select body from questions where publish_on = '2026-12-25') ilike '%Natal%', '25/12 é sobre o Natal';
  assert (select body from questions where publish_on = '2027-01-01') ilike '%ano novo%', '01/01 é sobre o ano novo';
  assert (select body from questions where publish_on = '2027-02-14') ilike '%Namorados%', '14/02 é sobre o Dia dos Namorados';
end $$;

-- textos_limpos
do $$
declare x record;
begin
  assert (select count(*) from questions) > 0, 'sem perguntas';
  for x in select id, body from questions
    where body <> btrim(body) or char_length(body) > 300 or body not like '%?' or body ~ '\s{2,}|[\n\r\t]'
  loop
    raise exception 'texto por limpar (%): %', x.id, x.body;
  end loop;
  for x in select lower(body) as b from questions group by lower(body) having count(*) > 1 loop
    raise exception 'pergunta repetida: %', x.b;
  end loop;
  assert (select count(distinct lower(body)) = count(*) from questions);
end $$;

-- todas_globais_ativas
do $$
begin
  assert (select count(*) from questions) > 0, 'sem perguntas';
  assert not exists (
    select 1 from questions where space_id is not null or author_id is not null or not active
  ), 'as perguntas de arranque são globais e ativas';
end $$;

-- repetir_nao_estraga: correr a migração outra vez não repõe o que foi corrigido ou tirado no painel
update questions set body = 'Corrigida no painel?' where id = '00000000-0000-4000-8000-000000000101';
update questions set active = false where id = '00000000-0000-4000-8000-000000007060';
\ir ../migrations/20261218000200_questions_seed.sql
do $$
begin
  assert (select count(*) from questions) = 161, 'repetir criou ou apagou perguntas';
  assert (select body from questions where id = '00000000-0000-4000-8000-000000000101') = 'Corrigida no painel?',
    'repetir repôs um texto corrigido';
  assert not (select active from questions where id = '00000000-0000-4000-8000-000000007060'),
    'repetir reativou uma pergunta tirada';
end $$;
