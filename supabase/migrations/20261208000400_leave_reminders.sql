-- Exportar os meus dados, sair do espaço (chamado pelo servidor) e lembretes diários.

create function export_my_data() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'no_session'; end if;
  return jsonb_build_object(
    'profile', (select jsonb_build_object('name', p.name, 'pronoun', p.pronoun)
               from profiles p where p.user_id = uid),
    'diary', coalesce((
      select jsonb_agg(jsonb_build_object('space_id', d.space_id, 'day', d.day, 'text', d.text)
                       order by d.day, d.space_id)
      from diary_entries d where d.author_id = uid and not d.deleted
    ), '[]'::jsonb),
    'moments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'space_id', m.space_id, 'title', m.title, 'day', m.day,
        'category', m.category, 'location', m.location, 'text', m.text,
        'photos', to_jsonb(m.photos), 'extra', m.extra) order by m.day, m.created_at)
      from moments m where m.author_id = uid
    ), '[]'::jsonb)
  );
end $$;

-- Só o servidor (Edge Function com service_role) chama isto.
create function leave_space_db(p_user uuid, p_space uuid) returns void
language plpgsql security definer set search_path = public as $$
declare partner uuid;
begin
  perform 1 from members
    where space_id = p_space and user_id = p_user and status in ('active', 'archived')
    for update;
  if not found then raise exception 'no_space'; end if;

  -- só o par ainda ativo neste espaço (quem já saiu/arquivou não tem avisos deste espaço)
  select user_id into partner from members
    where space_id = p_space and user_id <> p_user and status = 'active' limit 1;

  update diary_entries set text = null, deleted = true, updated_at = now()
    where space_id = p_space and author_id = p_user;
  delete from moments where space_id = p_space and author_id = p_user;
  update spaces set icon_photo = null
    where id = p_space and starts_with(coalesce(icon_photo, ''), p_space::text || '/' || p_user::text || '/');
  update members set status = 'left' where space_id = p_space and user_id = p_user;
  update spaces set closed = true where id = p_space;

  -- num espaço de duas pessoas, estes avisos pendentes só podem vir de quem sai
  if partner is not null then
    delete from notifications
      where recipient_id = partner and sent_at is null and type in ('partner_wrote', 'revealed');
  end if;
end $$;

create function create_reminders(p_now timestamptz) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with candidates as (
    select p.user_id, m.space_id,
           (p_now at time zone p.timezone)::date as today
    from profiles p
    join members m on m.user_id = p.user_id and m.status = 'active'
    join spaces e on e.id = m.space_id and not e.closed
    where p.reminder_enabled
      and (p_now at time zone p.timezone)::time >= p.reminder_time
      and p.last_reminder_date is distinct from (p_now at time zone p.timezone)::date
      and not exists (
        select 1 from diary_entries d
        where d.space_id = m.space_id and d.author_id = p.user_id
          and d.day = (p_now at time zone p.timezone)::date and not d.deleted)
  ),
  updated as (
    update profiles p set last_reminder_date = c.today
    from candidates c where p.user_id = c.user_id
      and p.last_reminder_date is distinct from c.today -- reavaliado após esperar pelo bloqueio da linha
    returning p.user_id
  ),
  inserted as (
    insert into notifications (recipient_id, type, data)
    select c.user_id, 'reminder',
           jsonb_build_object('partner_name', pp.name, 'partner_pronoun', pp.pronoun)
    from candidates c
    join updated a on a.user_id = c.user_id
    left join members pm on pm.space_id = c.space_id and pm.user_id <> c.user_id and pm.status = 'active'
    left join profiles pp on pp.user_id = pm.user_id
    returning 1
  )
  select count(*) into n from inserted;
  return n;
end $$;

revoke execute on function export_my_data(), leave_space_db(uuid, uuid), create_reminders(timestamptz)
  from public, anon, authenticated;
grant execute on function export_my_data() to authenticated;
grant execute on function leave_space_db(uuid, uuid), create_reminders(timestamptz) to service_role;
