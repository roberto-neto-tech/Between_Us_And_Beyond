-- Fotos de quem saiu: deixam de ser legíveis pelo par e entram na limpeza.

create function tests.casal7(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e spaces;
begin
  perform tests.as_user(p_r); e := create_space();
  perform tests.as_user(p_m); perform tests.join_space_code(e.code);
  perform tests.as_admin();
  return e.id;
end $$;

create function tests.visiveis7() returns text language sql as
$$ select coalesce(string_agg(regexp_replace(name, '^.*/', ''), ',' order by regexp_replace(name, '^.*/', '') collate "C"), '') from storage.objects where bucket_id = 'photos' $$;

-- par_nao_le_fotos_de_quem_saiu (e continua a ler as de quem fica)
do $$
declare r uuid := tests.make_user('r70@t', 'R'); m uuid := tests.make_user('m70@t', 'M', 'she');
  x uuid := tests.make_user('x70@t', 'X'); e uuid := tests.casal7(r, m); v text;
begin
  insert into storage.objects (bucket_id, name, owner) values
    ('photos', e || '/' || r || '/r.jpg', r),
    ('photos', e || '/' || r || '/icone-r.jpg', r),
    ('photos', e || '/' || m || '/m.jpg', m);
  -- antes de sair: os dois leem tudo, quem é de fora não lê nada
  perform tests.as_user(m); v := tests.visiveis7(); assert v = 'icone-r.jpg,m.jpg,r.jpg', 'M devia ler tudo: ' || v;
  perform tests.as_user(r); v := tests.visiveis7(); assert v = 'icone-r.jpg,m.jpg,r.jpg', 'R devia ler tudo: ' || v;
  perform tests.as_user(x); assert tests.visiveis7() = '', 'X leu fotos alheias';
  -- R sai e as fotos dele ficam por apagar (o passo do Storage falhou)
  perform tests.as_service(); perform leave_space_db(r, e);
  perform tests.as_user(m); v := tests.visiveis7();
  assert v = 'm.jpg', 'M só devia ler as suas depois de R sair, leu: ' || v;
  -- quem saiu ainda chega às suas (são dele), mas já não às do par
  perform tests.as_user(r); v := tests.visiveis7();
  assert v = 'icone-r.jpg,r.jpg', 'R só devia ler as suas, leu: ' || v;
  perform tests.as_admin();
end $$;

-- espaco_arquivado_continua_legivel (os dois ainda são membros, só para leitura)
do $$
declare r uuid := tests.make_user('r71@t', 'R'); m uuid := tests.make_user('m71@t', 'M', 'she');
  e uuid := tests.casal7(r, m); v text;
begin
  insert into storage.objects (bucket_id, name, owner) values ('photos', e || '/' || r || '/r.jpg', r), ('photos', e || '/' || m || '/m.jpg', m);
  update members set status = 'archived' where space_id = e;
  perform tests.as_user(m); v := tests.visiveis7(); assert v = 'm.jpg,r.jpg', 'arquivado devia ler as duas: ' || v;
  perform tests.as_admin();
end $$;

-- caminhos_fora_do_padrao_nao_se_leem
do $$
declare r uuid := tests.make_user('r72@t', 'R'); m uuid := tests.make_user('m72@t', 'M', 'she');
  e uuid := tests.casal7(r, m);
begin
  insert into storage.objects (bucket_id, name) values
    ('photos', 'lixo.jpg'), ('photos', e || '/solto.jpg'), ('photos', e || '/' || r || '/sub/fundo.jpg'), ('outro', e || '/' || r || '/a.jpg');
  perform tests.as_user(m); assert tests.visiveis7() = '', 'M leu caminhos fora do padrão: ' || tests.visiveis7();
  perform tests.as_admin();
end $$;

-- orphan_photos: quem saiu, conta apagada, espaço que já não existe; nunca as de quem é membro
do $$
declare r uuid := tests.make_user('r73@t', 'R'); m uuid := tests.make_user('m73@t', 'M', 'she');
  a uuid := tests.make_user('a73@t', 'A'); b uuid := tests.make_user('b73@t', 'B', 'she');
  e uuid := tests.casal7(r, m); e2 uuid := tests.casal7(a, b); fantasma uuid := gen_random_uuid(); v text; n int;
begin
  delete from storage.objects;
  insert into storage.objects (bucket_id, name) values
    ('photos', e || '/' || r || '/saiu.jpg'),
    ('photos', e || '/' || m || '/fica.jpg'),
    ('photos', e2 || '/' || a || '/arquivado.jpg'),
    ('photos', e2 || '/' || fantasma || '/sem-conta.jpg'),
    ('photos', fantasma || '/' || r || '/sem-espaco.jpg'),
    ('photos', 'lixo.jpg'),
    ('outro', e || '/' || r || '/outro-bucket.jpg');
  update members set status = 'archived' where space_id = e2 and user_id = a;
  perform tests.as_service(); perform leave_space_db(r, e);
  select string_agg(regexp_replace(f, '^.*/', ''), ',' order by f collate "C") into v from orphan_photos() f;
  perform tests.as_admin();
  assert v is not null and (select count(*) from regexp_split_to_table(v, ',')) = 3, 'órfãs: ' || coalesce(v, '(nenhuma)');
  assert v like '%saiu.jpg%' and v like '%sem-conta.jpg%' and v like '%sem-espaco.jpg%', 'órfãs: ' || v;
  -- o limite conta
  perform tests.as_service(); select count(*) into n from orphan_photos(2); perform tests.as_admin();
  assert n = 2, 'limite: ' || n;
  -- depois de apagadas (é o que a função cleanup-photos faz pela API), não sobra nada: correr outra vez não faz mal
  delete from storage.objects o using (select f from orphan_photos() f) x where o.name = x.f and o.bucket_id = 'photos';
  perform tests.as_service(); select count(*) into n from orphan_photos(); perform tests.as_admin();
  assert n = 0, 'ainda há órfãs: ' || n;
  assert (select count(*) from storage.objects where bucket_id = 'photos' and name like '%/fica.jpg') = 1, 'apagou a foto de quem fica';
  assert (select count(*) from storage.objects where bucket_id = 'photos' and name like '%/arquivado.jpg') = 1, 'apagou a foto de um membro arquivado';
end $$;

-- orphan_photos é só para o servidor
do $$
declare r uuid := tests.make_user('r74@t', 'R');
begin
  perform tests.as_user(r);
  perform tests.throws('select orphan_photos()', '%permission denied%');
  perform tests.as_admin();
end $$;
