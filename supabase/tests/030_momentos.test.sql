-- Momentos e fotos.

-- Prepara R e M no mesmo espaço e X (estranho) noutro; guarda ids numa tabela temporária.
create table tests.m30 (chave text primary key, v text);
grant all on tests.m30 to public;
do $$
declare r uuid := tests.utilizador('r30@t', 'R'); m uuid := tests.utilizador('m30@t', 'M', 'ela');
  x uuid := tests.utilizador('x30@t', 'X'); e espacos; ex espacos; mid uuid;
begin
  perform tests.como(r); e := criar_espaco();
  perform tests.como(m); perform entrar_espaco(e.codigo);
  perform tests.como(x); ex := criar_espaco();
  perform tests.como(r);
  insert into momentos (espaco_id, autor_id, titulo, dia, fotos)
  values (e.id, r, 'Praia', '2026-07-01', array[e.id || '/' || r || '/a.jpg']) returning id into mid;
  perform tests.como_admin();
  insert into tests.m30 values ('r', r::text), ('m', m::text), ('x', x::text), ('e', e.id::text), ('ex', ex.id::text), ('mid', mid::text);
  insert into storage.objects (bucket_id, name, owner) values ('fotos', e.id || '/' || r || '/a.jpg', r);
end $$;

-- par_ve / estranho_nao_ve
do $$
declare n int;
begin
  perform tests.como((select v::uuid from tests.m30 where chave = 'm'));
  select count(*) into n from momentos; assert n = 1, 'M devia ver 1, viu ' || n;
  perform tests.como((select v::uuid from tests.m30 where chave = 'x'));
  select count(*) into n from momentos; assert n = 0, 'X devia ver 0, viu ' || n;
  perform tests.como_admin();
end $$;

-- par_nao_edita (update/delete afetam 0 linhas) e estranho idem
do $$
declare n int; t text;
begin
  perform tests.como((select v::uuid from tests.m30 where chave = 'm'));
  update momentos set titulo = 'hack'; get diagnostics n = row_count; assert n = 0, 'M editou';
  delete from momentos; get diagnostics n = row_count; assert n = 0, 'M apagou';
  perform tests.como((select v::uuid from tests.m30 where chave = 'x'));
  update momentos set titulo = 'hack'; get diagnostics n = row_count; assert n = 0, 'X editou';
  delete from momentos; get diagnostics n = row_count; assert n = 0, 'X apagou';
  perform tests.como_admin();
  select titulo into t from momentos; assert t = 'Praia';
end $$;

-- autor pode editar o seu, mas não mudar o autor nem passar para outro espaço
do $$
declare r uuid := (select v::uuid from tests.m30 where chave = 'r');
  m uuid := (select v::uuid from tests.m30 where chave = 'm');
  x uuid := (select v::uuid from tests.m30 where chave = 'x');
  n int; antes timestamptz; depois timestamptz;
begin
  select atualizado_em into antes from momentos;
  perform pg_sleep(0.01);
  perform tests.como(r);
  update momentos set titulo = 'Praia 2'; get diagnostics n = row_count; assert n = 1, 'R não editou o seu';
  perform tests.erro(format('update momentos set fotos = ''{}'', autor_id = %L', m), '%row-level security%');
  perform tests.erro(format('update momentos set fotos = ''{}'', espaco_id = %L', (select v::uuid from tests.m30 where chave = 'ex')), '%row-level security%');
  perform tests.como_admin();
  select atualizado_em into depois from momentos;
  assert depois > antes, 'atualizado_em não mudou';
end $$;

-- insert: autor tem de ser quem escreve; espaço tem de ser o meu
do $$
declare r uuid := (select v::uuid from tests.m30 where chave = 'r');
  m uuid := (select v::uuid from tests.m30 where chave = 'm');
  x uuid := (select v::uuid from tests.m30 where chave = 'x');
  e uuid := (select v::uuid from tests.m30 where chave = 'e');
begin
  perform tests.como(r);
  perform tests.erro(format('insert into momentos (espaco_id, autor_id, titulo, dia) values (%L, %L, ''t'', current_date)', e, m), '%row-level security%');
  perform tests.como(x);
  perform tests.erro(format('insert into momentos (espaco_id, autor_id, titulo, dia) values (%L, %L, ''t'', current_date)', e, x), '%row-level security%');
  perform tests.como_admin();
end $$;

-- checks: max_fotos, título, extra
do $$
declare r uuid := (select v::uuid from tests.m30 where chave = 'r'); e uuid := (select v::uuid from tests.m30 where chave = 'e');
  fotos text;
begin
  select string_agg(quote_literal(e || '/' || r || '/' || i || '.jpg'), ',') into fotos from generate_series(1, 11) i;
  perform tests.como(r);
  perform tests.erro(format('insert into momentos (espaco_id, autor_id, titulo, dia, fotos) values (%L, %L, ''t'', current_date, array[%s])', e, r, fotos), '%check constraint%');
  perform tests.erro(format('insert into momentos (espaco_id, autor_id, titulo, dia) values (%L, %L, '''', current_date)', e, r), '%check constraint%');
  perform tests.como_admin();
end $$;

-- foto_de_outro_caminho
do $$
declare r uuid := (select v::uuid from tests.m30 where chave = 'r'); m uuid := (select v::uuid from tests.m30 where chave = 'm');
  e uuid := (select v::uuid from tests.m30 where chave = 'e');
begin
  perform tests.como(r);
  perform tests.erro(format('insert into momentos (espaco_id, autor_id, titulo, dia, fotos) values (%L, %L, ''t'', current_date, array[%L])', e, r, e || '/' || m || '/x.jpg'), 'foto_invalida');
  perform tests.erro(format('update momentos set fotos = array[%L]', e || '/' || m || '/x.jpg'), 'foto_invalida');
  perform tests.como_admin();
end $$;

-- storage_par_le
do $$
declare n int;
begin
  perform tests.como((select v::uuid from tests.m30 where chave = 'm'));
  select count(*) into n from storage.objects where bucket_id = 'fotos'; assert n = 1, 'M devia ler a foto de R';
  perform tests.como((select v::uuid from tests.m30 where chave = 'x'));
  select count(*) into n from storage.objects where bucket_id = 'fotos'; assert n = 0, 'X leu foto alheia';
  perform tests.como_admin();
end $$;

-- storage_so_na_pasta_propria (insert, update, delete)
do $$
declare r uuid := (select v::uuid from tests.m30 where chave = 'r'); m uuid := (select v::uuid from tests.m30 where chave = 'm');
  x uuid := (select v::uuid from tests.m30 where chave = 'x'); e uuid := (select v::uuid from tests.m30 where chave = 'e');
  n int;
begin
  perform tests.como(m);
  perform tests.erro(format('insert into storage.objects (bucket_id, name) values (''fotos'', %L)', e || '/' || r || '/b.jpg'), '%row-level security%');
  update storage.objects set name = name || 'x'; get diagnostics n = row_count; assert n = 0, 'M alterou foto de R';
  delete from storage.objects; get diagnostics n = row_count; assert n = 0, 'M apagou foto de R';
  insert into storage.objects (bucket_id, name) values ('fotos', e || '/' || m || '/ok.jpg');
  perform tests.como(x);
  perform tests.erro(format('insert into storage.objects (bucket_id, name) values (''fotos'', %L)', e || '/' || x || '/b.jpg'), '%row-level security%');
  delete from storage.objects; get diagnostics n = row_count; assert n = 0, 'X apagou';
  perform tests.como(r);
  delete from storage.objects where name like '%/a.jpg'; get diagnostics n = row_count; assert n = 1, 'R não apagou a sua';
  perform tests.como_admin();
end $$;

-- outros buckets e nomes estranhos não rebentam nem abrem acesso
do $$
declare n int;
begin
  perform tests.como_admin();
  insert into storage.objects (bucket_id, name) values ('outro', 'abc'), ('fotos', 'lixo.jpg');
  perform tests.como((select v::uuid from tests.m30 where chave = 'm'));
  select count(*) into n from storage.objects; assert n = 1, 'esperava-se só a foto própria, viu ' || n;
  perform tests.como_admin();
end $$;

-- espaço fechado: o membro restante cria e edita; o autor apaga o seu
do $$
declare m uuid := (select v::uuid from tests.m30 where chave = 'm'); e uuid := (select v::uuid from tests.m30 where chave = 'e');
  n int; mid uuid;
begin
  perform tests.como_admin();
  update espacos set fechado = true where id = e;
  perform tests.como(m);
  insert into momentos (espaco_id, autor_id, titulo, dia) values (e, m, 'Depois', current_date) returning id into mid;
  update momentos set titulo = 'Depois 2' where id = mid; get diagnostics n = row_count; assert n = 1, 'M não editou em espaço fechado';
  delete from momentos where id = mid; get diagnostics n = row_count; assert n = 1, 'M não apagou o seu';
  perform tests.como_admin();
end $$;

-- bucket privado existe
do $$ begin
  assert (select not public from storage.buckets where id = 'fotos'), 'bucket fotos devia ser privado';
end $$;

drop table tests.m30;
