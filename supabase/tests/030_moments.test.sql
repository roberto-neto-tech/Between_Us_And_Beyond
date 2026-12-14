-- Momentos e fotos.

-- Prepara R e M no mesmo espaço e X (estranho) noutro; guarda ids numa tabela temporária.
create table tests.m30 (chave text primary key, v text);
grant all on tests.m30 to public;
do $$
declare r uuid := tests.make_user('r30@t', 'R'); m uuid := tests.make_user('m30@t', 'M', 'she');
  x uuid := tests.make_user('x30@t', 'X'); e spaces; ex spaces; mid uuid;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_user(m); perform tests.join_space_code(e.code);
  perform tests.as_user(x); ex := create_space();
  perform tests.as_user(r);
  insert into moments (space_id, author_id, title, day, photos)
  values (e.id, r, 'Praia', '2026-07-01', array[e.id || '/' || r || '/a.jpg']) returning id into mid;
  perform tests.as_admin();
  insert into tests.m30 values ('r', r::text), ('m', m::text), ('x', x::text), ('e', e.id::text), ('ex', ex.id::text), ('mid', mid::text);
  insert into storage.objects (bucket_id, name, owner) values ('photos', e.id || '/' || r || '/a.jpg', r);
end $$;

-- par_ve / estranho_nao_ve
do $$
declare n int;
begin
  perform tests.as_user((select v::uuid from tests.m30 where chave = 'm'));
  select count(*) into n from moments; assert n = 1, 'M devia ver 1, viu ' || n;
  perform tests.as_user((select v::uuid from tests.m30 where chave = 'x'));
  select count(*) into n from moments; assert n = 0, 'X devia ver 0, viu ' || n;
  perform tests.as_admin();
end $$;

-- par_nao_edita (update/delete afetam 0 linhas) e estranho idem
do $$
declare n int; t text;
begin
  perform tests.as_user((select v::uuid from tests.m30 where chave = 'm'));
  update moments set title = 'hack'; get diagnostics n = row_count; assert n = 0, 'M editou';
  delete from moments; get diagnostics n = row_count; assert n = 0, 'M apagou';
  perform tests.as_user((select v::uuid from tests.m30 where chave = 'x'));
  update moments set title = 'hack'; get diagnostics n = row_count; assert n = 0, 'X editou';
  delete from moments; get diagnostics n = row_count; assert n = 0, 'X apagou';
  perform tests.as_admin();
  select title into t from moments; assert t = 'Praia';
end $$;

-- autor pode editar o seu, mas não mudar o autor nem passar para outro espaço
do $$
declare r uuid := (select v::uuid from tests.m30 where chave = 'r');
  m uuid := (select v::uuid from tests.m30 where chave = 'm');
  x uuid := (select v::uuid from tests.m30 where chave = 'x');
  n int; antes timestamptz; depois timestamptz;
begin
  select updated_at into antes from moments;
  perform pg_sleep(0.01);
  perform tests.as_user(r);
  update moments set title = 'Praia 2'; get diagnostics n = row_count; assert n = 1, 'R não editou o seu';
  perform tests.throws(format('update moments set photos = ''{}'', author_id = %L', m), '%row-level security%');
  perform tests.throws(format('update moments set photos = ''{}'', space_id = %L', (select v::uuid from tests.m30 where chave = 'ex')), '%row-level security%');
  perform tests.as_admin();
  select updated_at into depois from moments;
  assert depois > antes, 'updated_at não mudou';
end $$;

-- insert: autor tem de ser quem escreve; espaço tem de ser o meu
do $$
declare r uuid := (select v::uuid from tests.m30 where chave = 'r');
  m uuid := (select v::uuid from tests.m30 where chave = 'm');
  x uuid := (select v::uuid from tests.m30 where chave = 'x');
  e uuid := (select v::uuid from tests.m30 where chave = 'e');
begin
  perform tests.as_user(r);
  perform tests.throws(format('insert into moments (space_id, author_id, title, day) values (%L, %L, ''t'', current_date)', e, m), '%row-level security%');
  perform tests.as_user(x);
  perform tests.throws(format('insert into moments (space_id, author_id, title, day) values (%L, %L, ''t'', current_date)', e, x), '%row-level security%');
  perform tests.as_admin();
end $$;

-- checks: max_fotos, título, extra
do $$
declare r uuid := (select v::uuid from tests.m30 where chave = 'r'); e uuid := (select v::uuid from tests.m30 where chave = 'e');
  photos text;
begin
  select string_agg(quote_literal(e || '/' || r || '/' || i || '.jpg'), ',') into photos from generate_series(1, 11) i;
  perform tests.as_user(r);
  perform tests.throws(format('insert into moments (space_id, author_id, title, day, photos) values (%L, %L, ''t'', current_date, array[%s])', e, r, photos), '%check constraint%');
  perform tests.throws(format('insert into moments (space_id, author_id, title, day) values (%L, %L, '''', current_date)', e, r), '%check constraint%');
  perform tests.as_admin();
end $$;

-- foto_de_outro_caminho
do $$
declare r uuid := (select v::uuid from tests.m30 where chave = 'r'); m uuid := (select v::uuid from tests.m30 where chave = 'm');
  e uuid := (select v::uuid from tests.m30 where chave = 'e');
begin
  perform tests.as_user(r);
  perform tests.throws(format('insert into moments (space_id, author_id, title, day, photos) values (%L, %L, ''t'', current_date, array[%L])', e, r, e || '/' || m || '/x.jpg'), 'invalid_photo');
  perform tests.throws(format('update moments set photos = array[%L]', e || '/' || m || '/x.jpg'), 'invalid_photo');
  perform tests.as_admin();
end $$;

-- storage_par_le
do $$
declare n int;
begin
  perform tests.as_user((select v::uuid from tests.m30 where chave = 'm'));
  select count(*) into n from storage.objects where bucket_id = 'photos'; assert n = 1, 'M devia ler a foto de R';
  perform tests.as_user((select v::uuid from tests.m30 where chave = 'x'));
  select count(*) into n from storage.objects where bucket_id = 'photos'; assert n = 0, 'X leu foto alheia';
  perform tests.as_admin();
end $$;

-- storage_so_na_pasta_propria (insert, update, delete)
do $$
declare r uuid := (select v::uuid from tests.m30 where chave = 'r'); m uuid := (select v::uuid from tests.m30 where chave = 'm');
  x uuid := (select v::uuid from tests.m30 where chave = 'x'); e uuid := (select v::uuid from tests.m30 where chave = 'e');
  n int;
begin
  perform tests.as_user(m);
  perform tests.throws(format('insert into storage.objects (bucket_id, name) values (''photos'', %L)', e || '/' || r || '/b.jpg'), '%row-level security%');
  update storage.objects set name = name || 'x'; get diagnostics n = row_count; assert n = 0, 'M alterou foto de R';
  delete from storage.objects; get diagnostics n = row_count; assert n = 0, 'M apagou foto de R';
  insert into storage.objects (bucket_id, name) values ('photos', e || '/' || m || '/ok.jpg');
  perform tests.as_user(x);
  perform tests.throws(format('insert into storage.objects (bucket_id, name) values (''photos'', %L)', e || '/' || x || '/b.jpg'), '%row-level security%');
  delete from storage.objects; get diagnostics n = row_count; assert n = 0, 'X apagou';
  perform tests.as_user(r);
  delete from storage.objects where name like '%/a.jpg'; get diagnostics n = row_count; assert n = 1, 'R não apagou a sua';
  perform tests.as_admin();
end $$;

-- outros buckets e nomes estranhos não rebentam nem abrem acesso
do $$
declare n int;
begin
  perform tests.as_admin();
  insert into storage.objects (bucket_id, name) values ('outro', 'abc'), ('photos', 'lixo.jpg');
  perform tests.as_user((select v::uuid from tests.m30 where chave = 'm'));
  select count(*) into n from storage.objects; assert n = 1, 'esperava-se só a foto própria, viu ' || n;
  perform tests.as_admin();
end $$;

-- espaço fechado: o membro restante cria e edita; o autor apaga o seu
do $$
declare m uuid := (select v::uuid from tests.m30 where chave = 'm'); e uuid := (select v::uuid from tests.m30 where chave = 'e');
  n int; mid uuid;
begin
  perform tests.as_admin();
  update spaces set closed = true where id = e;
  perform tests.as_user(m);
  insert into moments (space_id, author_id, title, day) values (e, m, 'Depois', current_date) returning id into mid;
  update moments set title = 'Depois 2' where id = mid; get diagnostics n = row_count; assert n = 1, 'M não editou em espaço fechado';
  delete from moments where id = mid; get diagnostics n = row_count; assert n = 1, 'M não apagou o seu';
  perform tests.as_admin();
end $$;

-- bucket privado existe
do $$ begin
  assert (select not public from storage.buckets where id = 'photos'), 'bucket fotos devia ser privado';
end $$;

drop table tests.m30;
