-- Exportar os meus dados, sair do espaço (chamado pelo servidor) e lembretes diários.

create function exportar_meus_dados() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sem_sessao'; end if;
  return jsonb_build_object(
    'perfil', (select jsonb_build_object('nome', p.nome, 'tratamento', p.tratamento)
               from perfis p where p.user_id = uid),
    'diario', coalesce((
      select jsonb_agg(jsonb_build_object('espaco_id', d.espaco_id, 'dia', d.dia, 'texto', d.texto)
                       order by d.dia, d.espaco_id)
      from diario d where d.autor_id = uid and not d.apagado
    ), '[]'::jsonb),
    'momentos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'espaco_id', m.espaco_id, 'titulo', m.titulo, 'dia', m.dia,
        'categoria', m.categoria, 'local', m.local, 'texto', m.texto,
        'fotos', to_jsonb(m.fotos), 'extra', m.extra) order by m.dia, m.criado_em)
      from momentos m where m.autor_id = uid
    ), '[]'::jsonb)
  );
end $$;

-- Só o servidor (Edge Function com service_role) chama isto.
create function sair_do_espaco_bd(p_user uuid, p_espaco uuid) returns void
language plpgsql security definer set search_path = public as $$
declare par uuid;
begin
  perform 1 from membros
    where espaco_id = p_espaco and user_id = p_user and estado in ('ativo', 'arquivado')
    for update;
  if not found then raise exception 'sem_espaco'; end if;

  -- só o par ainda ativo neste espaço (quem já saiu/arquivou não tem avisos deste espaço)
  select user_id into par from membros
    where espaco_id = p_espaco and user_id <> p_user and estado = 'ativo' limit 1;

  update diario set texto = null, apagado = true, atualizado_em = now()
    where espaco_id = p_espaco and autor_id = p_user;
  delete from momentos where espaco_id = p_espaco and autor_id = p_user;
  update espacos set icone_foto = null
    where id = p_espaco and starts_with(coalesce(icone_foto, ''), p_espaco::text || '/' || p_user::text || '/');
  update membros set estado = 'saiu' where espaco_id = p_espaco and user_id = p_user;
  update espacos set fechado = true where id = p_espaco;

  -- num espaço de duas pessoas, estes avisos pendentes só podem vir de quem sai
  if par is not null then
    delete from avisos
      where para = par and enviado_em is null and tipo in ('par_escreveu', 'revelado');
  end if;
end $$;

create function criar_lembretes(p_agora timestamptz) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with candidatos as (
    select p.user_id, m.espaco_id,
           (p_agora at time zone p.fuso)::date as hoje
    from perfis p
    join membros m on m.user_id = p.user_id and m.estado = 'ativo'
    join espacos e on e.id = m.espaco_id and not e.fechado
    where p.lembrete_ativo
      and (p_agora at time zone p.fuso)::time >= p.lembrete_hora
      and p.ultimo_lembrete is distinct from (p_agora at time zone p.fuso)::date
      and not exists (
        select 1 from diario d
        where d.espaco_id = m.espaco_id and d.autor_id = p.user_id
          and d.dia = (p_agora at time zone p.fuso)::date and not d.apagado)
  ),
  atualizados as (
    update perfis p set ultimo_lembrete = c.hoje
    from candidatos c where p.user_id = c.user_id
      and p.ultimo_lembrete is distinct from c.hoje -- reavaliado após esperar pelo bloqueio da linha
    returning p.user_id
  ),
  inseridos as (
    insert into avisos (para, tipo, dados)
    select c.user_id, 'lembrete',
           jsonb_build_object('par_nome', pp.nome, 'par_tratamento', pp.tratamento)
    from candidatos c
    join atualizados a on a.user_id = c.user_id
    left join membros pm on pm.espaco_id = c.espaco_id and pm.user_id <> c.user_id and pm.estado = 'ativo'
    left join perfis pp on pp.user_id = pm.user_id
    returning 1
  )
  select count(*) into n from inseridos;
  return n;
end $$;

revoke execute on function exportar_meus_dados(), sair_do_espaco_bd(uuid, uuid), criar_lembretes(timestamptz)
  from public, anon, authenticated;
grant execute on function exportar_meus_dados() to authenticated;
grant execute on function sair_do_espaco_bd(uuid, uuid), criar_lembretes(timestamptz) to service_role;
