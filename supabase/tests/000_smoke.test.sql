do $$ begin
  assert auth.uid() is null;
  perform tests.como('00000000-0000-0000-0000-000000000001');
  assert auth.uid() = '00000000-0000-0000-0000-000000000001';
  perform tests.erro('select 1/0', '%division%');
end $$;

-- tests.erro tem de falhar quando o padrão não corresponde e quando não há erro.
do $$
declare falhou boolean;
begin
  falhou := false;
  begin
    perform tests.erro('select 1/0', '%outro_padrao%');
  exception when others then falhou := true;
  end;
  assert falhou, 'tests.erro devia falhar com padrão diferente';

  falhou := false;
  begin
    perform tests.erro('select 1', '%qualquer%');
  exception when others then falhou := true;
  end;
  assert falhou, 'tests.erro devia falhar sem erro';
end $$;
