-- Privacidade ao sair e ao apagar a conta: o que deixa de se ver e o que deixa de ficar guardado.

-- 1. Perfil de quem saiu: o ex-par deixa de o ler. Até aqui bastava ter havido um espaço em comum,
--    mesmo que a outra pessoa já tivesse saído. Agora os dois têm de ser membros (ativo ou arquivado)
--    do mesmo espaço. O próprio perfil lê-se sempre.
drop policy perfis_ler on perfis;
create policy perfis_ler on perfis for select to authenticated using (
  user_id = auth.uid()
  or exists (
    select 1 from membros m
    where m.user_id = perfis.user_id
      and m.estado in ('ativo', 'arquivado')
      and sou_membro(m.espaco_id)
  )
);

-- 2. Avisos: saber de quem fala cada aviso, para se poder tirar o nome dessa pessoa.
--    `de` é quem escreveu (par_escreveu, revelado) ou o par de quem recebe o lembrete.
--    Sem chave estrangeira de propósito: ao apagar a conta, quem limpa é `perfis_antes_de_apagar`
--    (com uma cascata `set null` aqui, a ordem entre as duas não era garantida).
alter table avisos add column de uuid;
create index avisos_de_idx on avisos (de) where de is not null;

create function avisos_antes_de_inserir() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.de is not null then return new; end if;
  if new.tipo in ('par_escreveu', 'revelado') then
    new.de := auth.uid(); -- criado dentro de escrever_diario, pela pessoa que escreveu
  elsif new.tipo = 'lembrete' and new.dados ? 'par_nome' then
    select pm.user_id into new.de
    from membros eu
    join membros pm on pm.espaco_id = eu.espaco_id and pm.user_id <> eu.user_id and pm.estado = 'ativo'
    where eu.user_id = new.para and eu.estado = 'ativo'
    limit 1;
  end if;
  return new;
end $$;
create trigger avisos_antes_de_inserir before insert on avisos
  for each row execute function avisos_antes_de_inserir();

-- Tira o nome e o tratamento de `p_de` dos avisos (enviados ou por enviar). `p_para` limita aos
-- avisos de uma pessoa; null apanha todos. Um lembrete por enviar sem nome sai com o texto genérico.
create function tirar_nome_dos_avisos(p_de uuid, p_para uuid default null) returns void
language sql security definer set search_path = public as $$
  update avisos
  set dados = dados - 'autor_nome' - 'autor_tratamento' - 'par_nome' - 'par_tratamento', de = null
  where de = p_de and (p_para is null or para = p_para)
$$;

-- Ao sair de um espaço: os avisos que os outros membros desse espaço receberam deixam de ter o nome.
create function membros_depois_de_sair() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update avisos a
  set dados = a.dados - 'autor_nome' - 'autor_tratamento' - 'par_nome' - 'par_tratamento', de = null
  where a.de = new.user_id
    and a.para in (select m.user_id from membros m where m.espaco_id = new.espaco_id and m.user_id <> new.user_id);
  return null;
end $$;
create trigger membros_depois_de_sair after update of estado on membros
  for each row when (new.estado = 'saiu' and old.estado is distinct from 'saiu')
  execute function membros_depois_de_sair();

-- Ao apagar a conta (o perfil vai em cascata com auth.users): o nome sai de todos os avisos que
-- falavam dessa pessoa, em qualquer espaço.
create function perfis_antes_de_apagar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform tirar_nome_dos_avisos(old.user_id);
  return old;
end $$;
create trigger perfis_antes_de_apagar before delete on perfis
  for each row execute function perfis_antes_de_apagar();

-- 3. Limpeza diária do que já não é de ninguém (chamada por `limpar-fotos`, depois das fotos):
--    - espaços sem nenhum membro ativo ou arquivado (os dois saíram ou apagaram a conta), com tudo o
--      que depende deles: as marcas "Apagado" do diário, momentos e linhas de membros (em cascata);
--    - avisos enviados há mais de 30 dias (ou que desistiram há mais de 30 dias).
--    As fotos desses espaços já são órfãs para `fotos_orfas` (o dono não é membro), antes e depois.
create function limpeza_diaria() returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_espacos int; n_avisos int;
begin
  with apagados as (
    delete from espacos e
    where not exists (
      select 1 from membros m where m.espaco_id = e.id and m.estado in ('ativo', 'arquivado')
    )
    returning 1
  )
  select count(*) into n_espacos from apagados;

  with apagados as (
    delete from avisos where enviado_em < now() - interval '30 days' returning 1
  )
  select count(*) into n_avisos from apagados;

  return jsonb_build_object('espacos', n_espacos, 'avisos', n_avisos);
end $$;

revoke execute on function avisos_antes_de_inserir(), tirar_nome_dos_avisos(uuid, uuid),
  membros_depois_de_sair(), perfis_antes_de_apagar(), limpeza_diaria()
  from public, anon, authenticated;
grant execute on function limpeza_diaria() to service_role;
