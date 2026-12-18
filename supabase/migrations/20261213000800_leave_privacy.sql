-- Privacidade ao sair e ao apagar a conta: o que deixa de se ver e o que deixa de ficar guardado.

-- 1. Perfil de quem saiu: o ex-par deixa de o ler. Até aqui bastava ter havido um espaço em comum,
--    mesmo que a outra pessoa já tivesse saído. Agora os dois têm de ser membros (ativo ou arquivado)
--    do mesmo espaço. O próprio perfil lê-se sempre.
drop policy profiles_read on profiles;
create policy profiles_read on profiles for select to authenticated using (
  user_id = auth.uid()
  or exists (
    select 1 from members m
    where m.user_id = profiles.user_id
      and m.status in ('active', 'archived')
      and is_member(m.space_id)
  )
);

-- 2. Avisos: saber de quem fala cada aviso, para se poder tirar o nome dessa pessoa.
--    `subject_id` é quem escreveu (partner_wrote, revealed) ou o par de quem recebe o lembrete.
--    Sem chave estrangeira de propósito: ao apagar a conta, quem limpa é `profiles_before_delete`
--    (com uma cascata `set null` aqui, a ordem entre as duas não era garantida).
alter table notifications add column subject_id uuid;
create index notifications_subject_idx on notifications (subject_id) where subject_id is not null;

create function notifications_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.subject_id is not null then return new; end if;
  if new.kind in ('partner_wrote', 'revealed') then
    new.subject_id := auth.uid(); -- criado dentro de write_diary, pela pessoa que escreveu
  elsif new.kind = 'reminder' and new.data ? 'partner_name' then
    select pm.user_id into new.subject_id
    from members me
    join members pm on pm.space_id = me.space_id and pm.user_id <> me.user_id and pm.status = 'active'
    where me.user_id = new.recipient_id and me.status = 'active'
    limit 1;
  end if;
  return new;
end $$;
create trigger notifications_before_insert before insert on notifications
  for each row execute function notifications_before_insert();

-- Tira o nome e o tratamento de `p_subject` dos avisos (enviados ou por enviar). `p_recipient` limita aos
-- avisos de uma pessoa; null apanha todos. Um lembrete por enviar sem nome sai com o texto genérico.
create function strip_name_from_notifications(p_subject uuid, p_recipient uuid default null) returns void
language sql security definer set search_path = public as $$
  update notifications
  set data = data - 'author_name' - 'author_pronoun' - 'partner_name' - 'partner_pronoun', subject_id = null
  where subject_id = p_subject and (p_recipient is null or recipient_id = p_recipient)
$$;

-- Ao sair de um espaço: os avisos que os outros membros desse espaço receberam deixam de ter o nome.
create function members_after_leave() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update notifications a
  set data = a.data - 'author_name' - 'author_pronoun' - 'partner_name' - 'partner_pronoun', subject_id = null
  where a.subject_id = new.user_id
    and a.recipient_id in (select m.user_id from members m where m.space_id = new.space_id and m.user_id <> new.user_id);
  return null;
end $$;
create trigger members_after_leave after update of status on members
  for each row when (new.status = 'left' and old.status is distinct from 'left')
  execute function members_after_leave();

-- Ao apagar a conta (o perfil vai em cascata com auth.users): o nome sai de todos os avisos que
-- falavam dessa pessoa, em qualquer espaço.
create function profiles_before_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform strip_name_from_notifications(old.user_id);
  return old;
end $$;
create trigger profiles_before_delete before delete on profiles
  for each row execute function profiles_before_delete();

-- 3. Limpeza diária do que já não é de ninguém (chamada por `cleanup-photos`, depois das fotos):
--    - espaços sem nenhum membro ativo ou arquivado (os dois saíram ou apagaram a conta), com tudo o
--      que depende deles: as marcas "Apagado" do diário, momentos e linhas de membros (em cascata);
--    - avisos enviados há mais de 30 dias (ou que desistiram há mais de 30 dias).
--    As fotos desses espaços já são órfãs para `orphan_photos` (o dono não é membro), antes e depois.
create function daily_cleanup() returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_spaces int; n_notifications int;
begin
  with deleted_rows as (
    delete from spaces e
    where not exists (
      select 1 from members m where m.space_id = e.id and m.status in ('active', 'archived')
    )
    returning 1
  )
  select count(*) into n_spaces from deleted_rows;

  with deleted_rows as (
    delete from notifications where sent_at < now() - interval '30 days' returning 1
  )
  select count(*) into n_notifications from deleted_rows;

  return jsonb_build_object('spaces', n_spaces, 'notifications', n_notifications);
end $$;

revoke execute on function notifications_before_insert(), strip_name_from_notifications(uuid, uuid),
  members_after_leave(), profiles_before_delete(), daily_cleanup()
  from public, anon, authenticated;
grant execute on function daily_cleanup() to service_role;
