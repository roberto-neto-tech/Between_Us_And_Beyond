-- Fotos de quem saiu: deixam de ser legíveis pelo par e entram na limpeza.

create function tests.casal7(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e espacos;
begin
  perform tests.como(p_r); e := criar_espaco();
  perform tests.como(p_m); perform entrar_espaco(e.codigo);
  perform tests.como_admin();
  return e.id;
end $$;

create function tests.visiveis7() returns text language sql as
$$ select coalesce(string_agg(regexp_replace(name, '^.*/', ''), ',' order by regexp_replace(name, '^.*/', '') collate "C"), '') from storage.objects where bucket_id = 'fotos' $$;

-- par_nao_le_fotos_de_quem_saiu (e continua a ler as de quem fica)
do $$
declare r uuid := tests.utilizador('r70@t', 'R'); m uuid := tests.utilizador('m70@t', 'M', 'ela');
  x uuid := tests.utilizador('x70@t', 'X'); e uuid := tests.casal7(r, m); v text;
begin
  insert into storage.objects (bucket_id, name, owner) values
    ('fotos', e || '/' || r || '/r.jpg', r),
    ('fotos', e || '/' || r || '/icone-r.jpg', r),
    ('fotos', e || '/' || m || '/m.jpg', m);
  -- antes de sair: os dois leem tudo, quem é de fora não lê nada
  perform tests.como(m); v := tests.visiveis7(); assert v = 'icone-r.jpg,m.jpg,r.jpg', 'M devia ler tudo: ' || v;
  perform tests.como(r); v := tests.visiveis7(); assert v = 'icone-r.jpg,m.jpg,r.jpg', 'R devia ler tudo: ' || v;
  perform tests.como(x); assert tests.visiveis7() = '', 'X leu fotos alheias';
  -- R sai e as fotos dele ficam por apagar (o passo do Storage falhou)
  perform tests.como_servico(); perform sair_do_espaco_bd(r, e);
  perform tests.como(m); v := tests.visiveis7();
  assert v = 'm.jpg', 'M só devia ler as suas depois de R sair, leu: ' || v;
  -- quem saiu ainda chega às suas (são dele), mas já não às do par
  perform tests.como(r); v := tests.visiveis7();
  assert v = 'icone-r.jpg,r.jpg', 'R só devia ler as suas, leu: ' || v;
  perform tests.como_admin();
end $$;

-- espaco_arquivado_continua_legivel (os dois ainda são membros, só para leitura)
do $$
declare r uuid := tests.utilizador('r71@t', 'R'); m uuid := tests.utilizador('m71@t', 'M', 'ela');
  e uuid := tests.casal7(r, m); v text;
begin
  insert into storage.objects (bucket_id, name, owner) values ('fotos', e || '/' || r || '/r.jpg', r), ('fotos', e || '/' || m || '/m.jpg', m);
  update membros set estado = 'arquivado' where espaco_id = e;
  perform tests.como(m); v := tests.visiveis7(); assert v = 'm.jpg,r.jpg', 'arquivado devia ler as duas: ' || v;
  perform tests.como_admin();
end $$;

-- caminhos_fora_do_padrao_nao_se_leem
do $$
declare r uuid := tests.utilizador('r72@t', 'R'); m uuid := tests.utilizador('m72@t', 'M', 'ela');
  e uuid := tests.casal7(r, m);
begin
  insert into storage.objects (bucket_id, name) values
    ('fotos', 'lixo.jpg'), ('fotos', e || '/solto.jpg'), ('fotos', e || '/' || r || '/sub/fundo.jpg'), ('outro', e || '/' || r || '/a.jpg');
  perform tests.como(m); assert tests.visiveis7() = '', 'M leu caminhos fora do padrão: ' || tests.visiveis7();
  perform tests.como_admin();
end $$;

-- fotos_orfas: quem saiu, conta apagada, espaço que já não existe; nunca as de quem é membro
do $$
declare r uuid := tests.utilizador('r73@t', 'R'); m uuid := tests.utilizador('m73@t', 'M', 'ela');
  a uuid := tests.utilizador('a73@t', 'A'); b uuid := tests.utilizador('b73@t', 'B', 'ela');
  e uuid := tests.casal7(r, m); e2 uuid := tests.casal7(a, b); fantasma uuid := gen_random_uuid(); v text; n int;
begin
  delete from storage.objects;
  insert into storage.objects (bucket_id, name) values
    ('fotos', e || '/' || r || '/saiu.jpg'),
    ('fotos', e || '/' || m || '/fica.jpg'),
    ('fotos', e2 || '/' || a || '/arquivado.jpg'),
    ('fotos', e2 || '/' || fantasma || '/sem-conta.jpg'),
    ('fotos', fantasma || '/' || r || '/sem-espaco.jpg'),
    ('fotos', 'lixo.jpg'),
    ('outro', e || '/' || r || '/outro-bucket.jpg');
  update membros set estado = 'arquivado' where espaco_id = e2 and user_id = a;
  perform tests.como_servico(); perform sair_do_espaco_bd(r, e);
  select string_agg(regexp_replace(f, '^.*/', ''), ',' order by f collate "C") into v from fotos_orfas() f;
  perform tests.como_admin();
  assert v is not null and (select count(*) from regexp_split_to_table(v, ',')) = 3, 'órfãs: ' || coalesce(v, '(nenhuma)');
  assert v like '%saiu.jpg%' and v like '%sem-conta.jpg%' and v like '%sem-espaco.jpg%', 'órfãs: ' || v;
  -- o limite conta
  perform tests.como_servico(); select count(*) into n from fotos_orfas(2); perform tests.como_admin();
  assert n = 2, 'limite: ' || n;
  -- depois de apagadas (é o que a função limpar-fotos faz pela API), não sobra nada: correr outra vez não faz mal
  delete from storage.objects o using (select f from fotos_orfas() f) x where o.name = x.f and o.bucket_id = 'fotos';
  perform tests.como_servico(); select count(*) into n from fotos_orfas(); perform tests.como_admin();
  assert n = 0, 'ainda há órfãs: ' || n;
  assert (select count(*) from storage.objects where bucket_id = 'fotos' and name like '%/fica.jpg') = 1, 'apagou a foto de quem fica';
  assert (select count(*) from storage.objects where bucket_id = 'fotos' and name like '%/arquivado.jpg') = 1, 'apagou a foto de um membro arquivado';
end $$;

-- fotos_orfas é só para o servidor
do $$
declare r uuid := tests.utilizador('r74@t', 'R');
begin
  perform tests.como(r);
  perform tests.erro('select fotos_orfas()', '%permission denied%');
  perform tests.como_admin();
end $$;
