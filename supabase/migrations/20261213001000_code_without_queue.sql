-- Polimento da revisão final: `join_with_code` deixa de esperar pelo cadeado da conta.
-- Com `pg_advisory_xact_lock`, pedidos em paralelo da mesma conta ficavam em fila, cada um a segurar
-- uma ligação à base de dados. Agora, se já houver um pedido da mesma conta a meio, o segundo recebe
-- logo `{error:'too_many_attempts'}` (a contagem continua a não poder ser contornada, porque só um
-- pedido de cada vez chega a contar). O resto fica igual: 20 tentativas falhadas por hora e por conta.
create or replace function join_with_code(p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  e spaces;
  n int;
  msg text;
begin
  if uid is null then return jsonb_build_object('error', 'no_profile'); end if;
  -- um pedido de cada vez por conta, para a contagem não ser contornada; os outros não ficam à espera
  if not pg_try_advisory_xact_lock(hashtextextended('code_attempts:' || uid::text, 0)) then
    return jsonb_build_object('error', 'too_many_attempts');
  end if;
  select count(*) into n from code_attempts
    where user_id = uid and attempted_at > now() - interval '1 hour';
  if n >= 20 then return jsonb_build_object('error', 'too_many_attempts'); end if;

  begin
    e := join_space(p_code);
  exception when raise_exception then
    get stacked diagnostics msg = message_text;
    if msg in ('invalid_code', 'space_full') then
      insert into code_attempts (user_id) values (uid);
    end if;
    return jsonb_build_object('error', msg);
  end;
  return jsonb_build_object('space', to_jsonb(e));
end $$;
revoke execute on function join_with_code(text) from public, anon;
grant execute on function join_with_code(text) to authenticated;
