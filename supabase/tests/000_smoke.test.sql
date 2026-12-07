do $$ begin
  assert auth.uid() is null;
  perform tests.como('00000000-0000-0000-0000-000000000001');
  assert auth.uid() = '00000000-0000-0000-0000-000000000001';
  perform tests.erro('select 1/0', '%division%');
end $$;
