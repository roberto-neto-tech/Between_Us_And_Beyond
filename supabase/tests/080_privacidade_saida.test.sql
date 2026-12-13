-- Privacidade ao sair e ao apagar a conta: perfil do ex-par, nomes nos avisos, limpeza diária.

create function tests.casal8(p_r uuid, p_m uuid) returns uuid language plpgsql as $$
declare e espacos;
begin
  perform tests.como(p_r); e := criar_espaco();
  perform tests.como(p_m); perform entrar_espaco(e.codigo);
  perform tests.como_admin();
  return e.id;
end $$;

create function tests.hoje8() returns date language sql as
$$ select (now() at time zone 'Europe/Lisbon')::date $$;

-- Quantos perfis (além do próprio) a conta `p_quem` consegue ler.
create function tests.perfis_de_outros(p_quem uuid) returns int language plpgsql as $$
declare n int;
begin
  perform tests.como(p_quem);
  select count(*) into n from perfis where user_id <> p_quem;
  perform tests.como_admin();
  return n;
end $$;

-- perfil_do_par_le_se_enquanto_os_dois_sao_membros
do $$
declare r uuid := tests.utilizador('r80@t', 'R'); m uuid := tests.utilizador('m80@t', 'M', 'ela');
  x uuid := tests.utilizador('x80@t', 'X'); e uuid := tests.casal8(r, m); n int;
begin
  assert tests.perfis_de_outros(r) = 1, 'R devia ler o perfil da M';
  assert tests.perfis_de_outros(m) = 1, 'M devia ler o perfil do R';
  assert tests.perfis_de_outros(x) = 0, 'X leu perfis alheios';
  -- arquivado ainda é membro: continua a ler-se
  update membros set estado = 'arquivado' where espaco_id = e;
  assert tests.perfis_de_outros(r) = 1 and tests.perfis_de_outros(m) = 1, 'arquivado devia continuar a ler';
  update membros set estado = 'ativo' where espaco_id = e;
  -- R sai: M deixa de ler o perfil de R, e R o de M
  perform tests.como_servico(); perform sair_do_espaco_bd(r, e); perform tests.como_admin();
  assert tests.perfis_de_outros(m) = 0, 'M ainda lê o perfil de quem saiu';
  assert tests.perfis_de_outros(r) = 0, 'R (que saiu) ainda lê o perfil da M';
  -- cada um continua a ler o seu
  perform tests.como(r); select count(*) into n from perfis where user_id = r; assert n = 1, 'R não lê o próprio perfil';
  perform tests.como(m); select count(*) into n from perfis where user_id = m; assert n = 1, 'M não lê o próprio perfil';
  perform tests.como_admin();
end $$;

-- avisos_guardam_de_quem_falam
do $$
declare r uuid := tests.utilizador('r81@t', 'Rui'); m uuid := tests.utilizador('m81@t', 'Mia', 'ela');
  e uuid := tests.casal8(r, m); a avisos;
begin
  perform tests.como(m); perform escrever_diario(tests.hoje8(), 'texto da Mia');
  perform tests.como_admin();
  select * into a from avisos where para = r and tipo = 'par_escreveu';
  assert a.de = m, 'par_escreveu devia apontar para quem escreveu';
  assert a.dados ->> 'autor_nome' = 'Mia';
  -- lembrete: fala do par de quem o recebe
  update perfis set lembrete_hora = '00:00', ultimo_lembrete = null where user_id = r;
  perform tests.como_servico(); perform criar_lembretes(now()); perform tests.como_admin();
  select * into a from avisos where para = r and tipo = 'lembrete';
  assert found, 'não criou o lembrete';
  assert a.de = m and a.dados ->> 'par_nome' = 'Mia', 'lembrete devia apontar para o par: ' || a.dados::text;
end $$;

-- sair_tira_o_nome_dos_avisos_do_par (enviados e por enviar)
do $$
declare r uuid := tests.utilizador('r82@t', 'Rui'); m uuid := tests.utilizador('m82@t', 'Bia', 'ela');
  e uuid := tests.casal8(r, m); n int;
begin
  perform tests.como(m); perform escrever_diario(tests.hoje8(), 'texto da Bia');
  perform tests.como(r); perform escrever_diario(tests.hoje8(), 'texto do Rui');
  perform tests.como_admin();
  update perfis set lembrete_hora = '00:00', ultimo_lembrete = null where user_id = r;
  delete from diario where autor_id = r; -- para o lembrete de R sair
  perform tests.como_servico(); perform criar_lembretes(now()); perform tests.como_admin();
  -- os avisos de M para R já foram enviados; o lembrete de R ainda não
  update avisos set enviado_em = now() where para = r and tipo <> 'lembrete';
  select count(*) into n from avisos where para = r and dados::text like '%Bia%';
  assert n >= 2, 'faltam avisos com o nome antes de sair: ' || n;

  perform tests.como_servico(); perform sair_do_espaco_bd(m, e); perform tests.como_admin();
  select count(*) into n from avisos where dados::text like '%Bia%';
  assert n = 0, 'ficaram avisos com o nome de quem saiu: ' || n;
  select count(*) into n from avisos where de = m;
  assert n = 0, 'ficaram avisos ligados a quem saiu';
  -- o resto do aviso mantém-se (o dia), e o lembrete por enviar fica sem nome (sai com o texto genérico)
  select count(*) into n from avisos where para = r and tipo = 'lembrete' and enviado_em is null and not dados ? 'par_nome';
  assert n = 1, 'o lembrete por enviar devia ficar, sem nome';
  -- os avisos que M recebeu continuam a ter o nome de R (R não saiu de lado nenhum)
  select count(*) into n from avisos where para = m and dados ->> 'autor_nome' = 'Rui';
  assert n >= 1, 'o nome de quem ficou não devia ter saído';
end $$;

-- sair_de_um_espaco_nao_mexe_nos_avisos_de_outro
do $$
declare r uuid := tests.utilizador('r83@t', 'Rui'); m uuid := tests.utilizador('m83@t', 'Mia', 'ela');
  z uuid := tests.utilizador('z83@t', 'Zé'); e uuid := tests.casal8(r, m); n int;
begin
  -- um aviso antigo em que M falava a Z (de outro espaço)
  insert into avisos (para, tipo, dados, de, enviado_em) values (z, 'par_escreveu', '{"autor_nome":"Mia"}', m, now());
  perform tests.como_servico(); perform sair_do_espaco_bd(m, e); perform tests.como_admin();
  select count(*) into n from avisos where para = z and dados ->> 'autor_nome' = 'Mia' and de = m;
  assert n = 1, 'sair de um espaço mexeu nos avisos de outro';
end $$;

-- apagar_a_conta_tira_o_nome_de_todos_os_avisos
do $$
declare r uuid := tests.utilizador('r84@t', 'Rui'); m uuid := tests.utilizador('m84@t', 'Lia', 'ela');
  z uuid := tests.utilizador('z84@t', 'Zé'); e uuid := tests.casal8(r, m); n int;
begin
  perform tests.como(m); perform escrever_diario(tests.hoje8(), 'texto da Lia');
  perform tests.como_admin();
  update avisos set enviado_em = now() where para = r;
  insert into avisos (para, tipo, dados, de, enviado_em) values (z, 'lembrete', '{"par_nome":"Lia","par_tratamento":"ela"}', m, now());
  -- a conta é apagada sem passar por sair_do_espaco_bd (o pior caso)
  delete from auth.users where id = m;
  select count(*) into n from avisos where dados::text like '%Lia%';
  assert n = 0, 'ficaram avisos com o nome da conta apagada: ' || n;
  select count(*) into n from avisos where de = m;
  assert n = 0, 'ficaram avisos ligados à conta apagada';
  select count(*) into n from avisos where para in (r, z);
  assert n = 2, 'os avisos dos outros não deviam ser apagados, só perder o nome';
end $$;

-- limpeza_diaria_apaga_espacos_sem_ninguem (e as marcas "Apagado"), e só esses
do $$
declare r uuid := tests.utilizador('r85@t', 'R'); m uuid := tests.utilizador('m85@t', 'M', 'ela');
  r2 uuid := tests.utilizador('r86@t', 'R2'); m2 uuid := tests.utilizador('m86@t', 'M2', 'ela');
  r3 uuid := tests.utilizador('r87@t', 'R3'); m3 uuid := tests.utilizador('m87@t', 'M3', 'ela');
  s uuid := tests.utilizador('s88@t', 'S');
  e uuid := tests.casal8(r, m); e2 uuid := tests.casal8(r2, m2); e3 uuid := tests.casal8(r3, m3); e4 espacos;
  j jsonb; n int;
begin
  perform tests.como(s); e4 := criar_espaco(); -- espaço só com uma pessoa, à espera do par
  perform tests.como(r); perform escrever_diario(tests.hoje8(), 'texto do R');
  perform tests.como(m); perform escrever_diario(tests.hoje8(), 'texto da M');
  perform tests.como(r2); perform escrever_diario(tests.hoje8(), 'texto do R2');
  perform tests.como_admin();
  insert into momentos (espaco_id, autor_id, titulo, dia) values (e2, m2, 'momento da M2', tests.hoje8());
  insert into storage.objects (bucket_id, name, owner) values ('fotos', e || '/' || r || '/r.jpg', r);

  perform tests.como_servico();
  -- e: os dois saem. e2: só um sai. e3: os dois arquivados (só para leitura).
  perform sair_do_espaco_bd(r, e); perform sair_do_espaco_bd(m, e);
  perform sair_do_espaco_bd(r2, e2);
  perform tests.como_admin();
  update membros set estado = 'arquivado' where espaco_id = e3;
  select count(*) into n from diario where espaco_id = e and apagado; assert n = 2, 'faltam as marcas "Apagado"';

  -- só o serviço pode limpar
  perform tests.como(r);
  perform tests.erro('select limpeza_diaria()', '%permission denied%');
  perform tests.como_servico();
  -- as fotos do espaço vazio são órfãs antes e depois de o espaço ser apagado
  select count(*) into n from fotos_orfas(1000) where fotos_orfas like e || '/%'; assert n = 1, 'a foto devia ser órfã antes';
  j := limpeza_diaria();
  assert (j ->> 'espacos')::int = 1, 'devia apagar só um espaço: ' || j::text;
  select count(*) into n from fotos_orfas(1000) where fotos_orfas like e || '/%'; assert n = 1, 'a foto devia continuar órfã depois';
  perform tests.como_admin();

  assert not exists (select 1 from espacos where id = e), 'o espaço sem ninguém ficou';
  assert not exists (select 1 from diario where espaco_id = e), 'ficaram marcas do diário';
  assert not exists (select 1 from membros where espaco_id = e), 'ficaram linhas de membros';
  assert exists (select 1 from espacos where id = e2), 'apagou um espaço onde ainda está uma pessoa';
  assert exists (select 1 from momentos where espaco_id = e2), 'apagou momentos de quem ficou';
  select count(*) into n from diario where espaco_id = e2; assert n = 1, 'a marca de quem saiu fica enquanto o par lá estiver';
  assert exists (select 1 from espacos where id = e3), 'apagou um espaço arquivado';
  assert exists (select 1 from espacos where id = e4.id), 'apagou um espaço à espera do par';
  -- correr outra vez não faz nada
  perform tests.como_servico(); j := limpeza_diaria(); perform tests.como_admin();
  assert (j ->> 'espacos')::int = 0, 'a segunda corrida apagou espaços: ' || j::text;
  -- conta apagada: o último membro desaparece e o espaço vai na limpeza seguinte
  delete from auth.users where id = m2;
  perform tests.como_servico(); j := limpeza_diaria(); perform tests.como_admin();
  assert (j ->> 'espacos')::int = 1 and not exists (select 1 from espacos where id = e2), 'o espaço da conta apagada ficou: ' || j::text;
end $$;

-- limpeza_diaria_apaga_avisos_enviados_ha_mais_de_30_dias
do $$
declare r uuid := tests.utilizador('r89@t', 'R'); j jsonb; n int;
begin
  delete from avisos;
  insert into avisos (para, tipo, enviado_em) values
    (r, 'lembrete', now() - interval '31 days'),
    (r, 'lembrete', now() - interval '29 days'),
    (r, 'lembrete', null);
  insert into avisos (para, tipo, enviado_em, erro) values (r, 'lembrete', now() - interval '40 days', 'sem_dispositivo');
  perform tests.como_servico(); j := limpeza_diaria(); perform tests.como_admin();
  assert (j ->> 'avisos')::int = 2, 'devia apagar os dois antigos: ' || j::text;
  select count(*) into n from avisos; assert n = 2, 'ficaram ' || n;
end $$;
