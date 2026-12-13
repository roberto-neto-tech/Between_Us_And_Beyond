-- Polimento da revisão final: `entrar_com_codigo` deixa de esperar pelo cadeado da conta.
-- Com `pg_advisory_xact_lock`, pedidos em paralelo da mesma conta ficavam em fila, cada um a segurar
-- uma ligação à base de dados. Agora, se já houver um pedido da mesma conta a meio, o segundo recebe
-- logo `{erro:'demasiadas_tentativas'}` (a contagem continua a não poder ser contornada, porque só um
-- pedido de cada vez chega a contar). O resto fica igual: 20 tentativas falhadas por hora e por conta.
create or replace function entrar_com_codigo(p_codigo text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  e espacos;
  n int;
  msg text;
begin
  if uid is null then return jsonb_build_object('erro', 'sem_perfil'); end if;
  -- um pedido de cada vez por conta, para a contagem não ser contornada; os outros não ficam à espera
  if not pg_try_advisory_xact_lock(hashtextextended('tentativas_codigo:' || uid::text, 0)) then
    return jsonb_build_object('erro', 'demasiadas_tentativas');
  end if;
  select count(*) into n from tentativas_codigo
    where user_id = uid and em > now() - interval '1 hour';
  if n >= 20 then return jsonb_build_object('erro', 'demasiadas_tentativas'); end if;

  begin
    e := entrar_espaco(p_codigo);
  exception when raise_exception then
    get stacked diagnostics msg = message_text;
    if msg in ('codigo_invalido', 'espaco_cheio') then
      insert into tentativas_codigo (user_id) values (uid);
    end if;
    return jsonb_build_object('erro', msg);
  end;
  return jsonb_build_object('espaco', to_jsonb(e));
end $$;
revoke execute on function entrar_com_codigo(text) from public, anon;
grant execute on function entrar_com_codigo(text) to authenticated;
