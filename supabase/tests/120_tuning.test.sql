-- Afinação (avisos do Supabase): auxiliares das regras fora de `public`, políticas com
-- `(select auth.uid())` e índices nas chaves estrangeiras. Para quem usa a app, nada muda.

-- as quatro auxiliares estão em `private` e já não existem em `public` (logo, não há /rest/v1/rpc/)
do $$
declare f text; n int;
begin
  foreach f in array array['is_member', 'partner_of', 'photo_readable', 'space_folder'] loop
    select count(*) into n from pg_proc where proname = f and pronamespace = 'public'::regnamespace;
    assert n = 0, f || ' ainda está em public';
    select count(*) into n from pg_proc where proname = f and pronamespace = 'private'::regnamespace;
    assert n = 1, f || ' devia estar em private';
  end loop;
  -- mantêm o que eram: as três primeiras security definer, space_folder não
  select count(*) into n from pg_proc where pronamespace = 'private'::regnamespace and prosecdef
    and proname in ('is_member', 'partner_of', 'photo_readable', 'space_folder');
  assert n = 3, 'esperavam-se 3 funções security definer entre as quatro, há ' || n;
  assert not (select prosecdef from pg_proc where pronamespace = 'private'::regnamespace and proname = 'space_folder'),
    'space_folder não devia ser security definer';
  -- (as migrações seguintes juntam outras auxiliares a `private`; as permissões de todas elas são
  -- verificadas no bloco abaixo)
end $$;

-- permissões: anon não chega ao esquema nem às funções; authenticated executa (a RLS precisa);
-- PUBLIC não tem nada
do $$
declare f regprocedure;
begin
  assert not has_schema_privilege('anon', 'private', 'usage'), 'anon com usage em private';
  assert not has_schema_privilege('anon', 'private', 'create'), 'anon com create em private';
  assert has_schema_privilege('authenticated', 'private', 'usage'), 'authenticated sem usage em private';
  assert not has_schema_privilege('authenticated', 'private', 'create'), 'authenticated com create em private';
  assert not has_schema_privilege('service_role', 'private', 'usage'), 'service_role não precisa de private';
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'private'::regnamespace loop
    assert not has_function_privilege('anon', f, 'execute'), 'anon executa ' || f;
    assert has_function_privilege('authenticated', f, 'execute'), 'authenticated não executa ' || f;
    assert not exists (
      select 1 from pg_proc p, aclexplode(p.proacl) a where p.oid = f and a.grantee = 0
    ), 'PUBLIC executa ' || f;
  end loop;
end $$;

-- anon não as consegue chamar, nem pelo nome antigo nem pelo novo
do $$
declare u uuid := gen_random_uuid();
begin
  set role anon;
  perform tests.throws(format('select is_member(%L)', u), 'function is_member(%) does not exist');
  perform tests.throws(format('select public.is_member(%L)', u), 'function public.is_member(%) does not exist');
  perform tests.throws(format('select public.partner_of(%L, %L)', u, u), 'function public.partner_of(%) does not exist');
  perform tests.throws('select public.photo_readable(''a/b/c.jpg'')', 'function public.photo_readable(%) does not exist');
  perform tests.throws('select public.space_folder(''a/b/c.jpg'')', 'function public.space_folder(%) does not exist');
  perform tests.throws(format('select private.is_member(%L)', u), 'permission denied for schema private');
  perform tests.throws(format('select private.partner_of(%L, %L)', u, u), 'permission denied for schema private');
  perform tests.throws('select private.photo_readable(''a/b/c.jpg'')', 'permission denied for schema private');
  perform tests.throws('select private.space_folder(''a/b/c.jpg'')', 'permission denied for schema private');
  perform tests.as_admin();
end $$;

-- authenticated também já não as encontra pelo nome antigo (era por aí que a API as expunha)
do $$
declare r uuid := tests.make_user('r120@t', 'R');
begin
  perform tests.as_user(r);
  perform tests.throws(format('select is_member(%L)', r), 'function is_member(%) does not exist');
  perform tests.throws(format('select public.partner_of(%L, %L)', r, r), 'function public.partner_of(%) does not exist');
  perform tests.as_admin();
end $$;

-- a RLS continua igual: quem é membro lê o espaço, os membros e os perfis; quem não é, não lê
do $$
declare r uuid := tests.make_user('r121@t', 'R'); m uuid := tests.make_user('m121@t', 'M', 'she');
  x uuid := tests.make_user('x121@t', 'X'); e spaces; n int;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_user(m); perform tests.join_space_code(e.code);

  perform tests.as_user(r);
  select count(*) into n from spaces where id = e.id;
  assert n = 1, 'R devia ler o seu espaço';
  select count(*) into n from members where space_id = e.id;
  assert n = 2, 'R devia ler os dois membros';
  select count(*) into n from profiles where user_id in (r, m);
  assert n = 2, 'R devia ler o seu perfil e o do par';
  select count(*) into n from profiles where user_id = x;
  assert n = 0, 'R leu o perfil de um estranho';

  perform tests.as_user(x);
  select count(*) into n from spaces where id = e.id;
  assert n = 0, 'X leu um espaço alheio';
  select count(*) into n from members where space_id = e.id;
  assert n = 0, 'X leu os membros de um espaço alheio';
  select count(*) into n from profiles;
  assert n = 1, 'X só devia ler o seu perfil, leu ' || n;

  -- profiles_update: cada um só muda o seu
  perform tests.as_user(r);
  update profiles set reminder_enabled = false where user_id in (r, m);
  perform tests.as_admin();
  select count(*) into n from profiles where user_id in (r, m) and not reminder_enabled;
  assert n = 1, 'R só devia mudar o seu perfil';
  assert not (select reminder_enabled from profiles where user_id = r), 'o perfil de R não mudou';
end $$;

-- as funções recriadas continuam a funcionar pelo caminho da app (diário e aviso ao par)
do $$
declare r uuid := tests.make_user('r122@t', 'R'); m uuid := tests.make_user('m122@t', 'M', 'she');
  x uuid := tests.make_user('x122@t', 'X'); e spaces; n int;
  today date := (now() at time zone 'Europe/Lisbon')::date;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_user(m); perform tests.join_space_code(e.code);
  perform tests.as_user(r); perform write_diary(today, 'o meu dia');
  perform tests.as_user(m); perform write_diary(today, 'o dia dela');
  select count(*) into n from diary_days() where my_text = 'o dia dela' and partner_text = 'o meu dia';
  assert n = 1, 'M devia ler o dia revelado';
  select days_together into n from diary_stats();
  assert n = 1, 'esperava-se 1 dia a dois';
  perform tests.as_user(x);
  perform tests.throws(format('select * from diary_days(%L)', e.id), 'no_space');
  perform tests.throws(format('select * from diary_stats(%L)', e.id), 'no_space');
  perform tests.as_admin();
  -- write_diary usa partner_of: um aviso para cada um
  select count(*) into n from notifications where recipient_id = m and kind = 'partner_wrote';
  assert n = 1, 'M devia ter o aviso de que R escreveu';
  select count(*) into n from notifications where recipient_id = r and kind = 'revealed';
  assert n = 1, 'R devia ter o aviso de revelado';
end $$;

-- momentos (moments_create/update/delete) e dispositivos (devices_own): só os próprios
do $$
declare r uuid := tests.make_user('r123@t', 'R'); m uuid := tests.make_user('m123@t', 'M', 'she');
  x uuid := tests.make_user('x123@t', 'X'); e spaces; mid uuid; n int;
begin
  perform tests.as_user(r); e := create_space();
  perform register_device('ExponentPushToken[r123]', 'ios');
  perform tests.as_user(m); perform tests.join_space_code(e.code);
  perform register_device('ExponentPushToken[m123]', 'android');

  perform tests.as_user(r);
  insert into moments (space_id, author_id, title, day) values (e.id, r, 'Praia', '2026-08-01') returning id into mid;
  perform tests.throws(
    format('insert into moments (space_id, author_id, title, day) values (%L, %L, %L, %L)', e.id, m, 'Falso', '2026-08-01'),
    'new row violates row-level security policy%');
  update moments set title = 'Praia grande' where id = mid;

  -- o par lê, mas não muda nem apaga
  perform tests.as_user(m);
  select count(*) into n from moments where id = mid and title = 'Praia grande';
  assert n = 1, 'M devia ler o momento de R';
  update moments set title = 'Mudado' where id = mid;
  delete from moments where id = mid;
  select count(*) into n from moments where id = mid and title = 'Praia grande';
  assert n = 1, 'M mudou ou apagou o momento de R';
  -- dispositivos: cada um só vê e só apaga os seus
  select count(*) into n from devices;
  assert n = 1, 'M só devia ver o seu dispositivo, viu ' || n;
  delete from devices;
  perform tests.as_admin();
  select count(*) into n from devices where user_id = r;
  assert n = 1, 'M apagou o dispositivo de R';

  perform tests.as_user(x);
  select count(*) into n from moments;
  assert n = 0, 'X leu momentos alheios';
  perform tests.throws(
    format('insert into moments (space_id, author_id, title, day) values (%L, %L, %L, %L)', e.id, x, 'Intruso', '2026-08-01'),
    'new row violates row-level security policy%');

  perform tests.as_user(r);
  delete from moments where id = mid;
  perform tests.as_admin();
  select count(*) into n from moments where id = mid;
  assert n = 0, 'R devia apagar o seu momento';
end $$;

-- fotos: a regra de leitura (photo_readable + space_folder) e a lista de órfãs continuam a funcionar
do $$
declare r uuid := tests.make_user('r124@t', 'R'); m uuid := tests.make_user('m124@t', 'M', 'she');
  x uuid := tests.make_user('x124@t', 'X'); e spaces; n int;
begin
  perform tests.as_user(r); e := create_space();
  perform tests.as_user(m); perform tests.join_space_code(e.code);
  -- cada um envia para a sua pasta (photos_create usa space_folder); para a do par, não
  insert into storage.objects (bucket_id, name, owner) values ('photos', e.id || '/' || m || '/m.jpg', m);
  perform tests.throws(
    format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'photos', e.id || '/' || r || '/falsa.jpg'),
    'new row violates row-level security policy%');
  perform tests.as_user(r);
  insert into storage.objects (bucket_id, name, owner) values ('photos', e.id || '/' || r || '/r.jpg', r);
  select count(*) into n from storage.objects where bucket_id = 'photos' and starts_with(name, e.id::text || '/');
  assert n = 2, 'R devia ler as duas fotos, leu ' || n;
  perform tests.as_user(x);
  select count(*) into n from storage.objects;
  assert n = 0, 'X leu fotos alheias';
  perform tests.throws(
    format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'photos', e.id || '/' || x || '/x.jpg'),
    'new row violates row-level security policy%');

  perform tests.as_service();
  select count(*) into n from orphan_photos() o where starts_with(o, e.id::text || '/');
  assert n = 0, 'não devia haver órfãs enquanto os dois são membros';
  perform leave_space_db(r, e.id);
  select count(*) into n from orphan_photos() o where starts_with(o, e.id::text || '/');
  assert n = 1, 'a foto de quem saiu devia ser órfã';
  perform tests.as_user(m);
  select count(*) into n from storage.objects where bucket_id = 'photos' and starts_with(name, e.id::text || '/');
  assert n = 1, 'M só devia ler a sua depois de R sair, leu ' || n;
  perform tests.as_admin();
end $$;

-- as seis políticas usam (select auth.uid()) e já não têm nenhum auth.uid() solto
do $$
declare p record; def text; n int := 0;
begin
  for p in
    select tablename, policyname, cmd, roles, coalesce(qual, '') || ' ' || coalesce(with_check, '') as def
    from pg_policies
    where schemaname = 'public' and (tablename, policyname) in (
      ('profiles', 'profiles_read'), ('profiles', 'profiles_update'), ('devices', 'devices_own'),
      ('moments', 'moments_create'), ('moments', 'moments_update'), ('moments', 'moments_delete'))
  loop
    n := n + 1;
    def := lower(p.def);
    assert def like '%select auth.uid() as uid%', p.policyname || ' sem (select auth.uid()): ' || p.def;
    assert replace(def, 'select auth.uid() as uid', '') not like '%auth.uid()%',
      p.policyname || ' ainda tem auth.uid() solto: ' || p.def;
    assert p.roles = '{authenticated}', p.policyname || ' com papéis ' || p.roles::text;
  end loop;
  assert n = 6, 'esperavam-se 6 políticas, há ' || n;

  -- comando e cláusulas iguais aos de antes
  assert (select cmd = 'SELECT' and qual is not null and with_check is null from pg_policies where policyname = 'profiles_read');
  assert (select cmd = 'UPDATE' and qual is not null and with_check is not null from pg_policies where policyname = 'profiles_update');
  assert (select cmd = 'ALL' and qual is not null and with_check is not null from pg_policies where policyname = 'devices_own');
  assert (select cmd = 'INSERT' and qual is null and with_check is not null from pg_policies where policyname = 'moments_create');
  assert (select cmd = 'UPDATE' and qual is not null and with_check is not null from pg_policies where policyname = 'moments_update');
  assert (select cmd = 'DELETE' and qual is not null and with_check is null from pg_policies where policyname = 'moments_delete');

  -- nenhuma política de `public` ficou com auth.uid() solto, e nenhuma regra se perdeu
  select count(*) into n from pg_policies
  where schemaname = 'public'
    and replace(lower(coalesce(qual, '') || ' ' || coalesce(with_check, '')), 'select auth.uid() as uid', '') like '%auth.uid()%';
  assert n = 0, 'há políticas em public com auth.uid() solto';
  -- (só as tabelas que existiam nesta migração; as tabelas novas têm os seus próprios testes)
  select count(*) into n from pg_policies where schemaname = 'public'
    and tablename in ('profiles', 'spaces', 'members', 'devices', 'diary_entries', 'moments', 'notifications', 'code_attempts');
  assert n = 10, 'esperavam-se 10 políticas nas tabelas de então, há ' || n;
  select count(*) into n from pg_policies where schemaname = 'storage' and tablename = 'objects';
  assert n = 4, 'esperavam-se 4 políticas das fotos, há ' || n;
  -- as que não foram recriadas seguiram a função para o esquema novo
  select count(*) into n from pg_policies
  where policyname in ('spaces_read', 'members_read', 'moments_read') and qual like '%private.is_member(%';
  assert n = 3, 'spaces_read, members_read e moments_read deviam usar private.is_member';
  assert (select qual like '%private.photo_readable(%' from pg_policies where policyname = 'photos_read');
end $$;

-- índices nas chaves estrangeiras: existem e começam pela coluna certa
do $$
declare i record; n int := 0;
begin
  for i in
    select c.relname as idx, t.relname as tab, a.attname as col
    from pg_index x
    join pg_class c on c.oid = x.indexrelid
    join pg_class t on t.oid = x.indrelid
    join pg_attribute a on a.attrelid = t.oid and a.attnum = x.indkey[0]
    where t.relnamespace = 'public'::regnamespace and x.indpred is null
      and (t.relname, a.attname) in (
        ('diary_entries', 'author_id'), ('moments', 'author_id'), ('notifications', 'recipient_id'))
  loop
    n := n + 1;
  end loop;
  assert n = 3, 'esperavam-se 3 índices a começar pela chave estrangeira, há ' || n;
  assert to_regclass('public.diary_entries_author_idx') is not null, 'falta diary_entries_author_idx';
  assert to_regclass('public.moments_author_idx') is not null, 'falta moments_author_idx';
  assert to_regclass('public.notifications_recipient_idx') is not null, 'falta notifications_recipient_idx';
end $$;

-- pg_net (migração à parte, `20261214000300_pg_net_schema.sql`): sem pg_net (testes locais) não o
-- instala; onde já existe, fica em `extensions`
do $$
begin
  assert not exists (
    select 1 from pg_extension x join pg_namespace n on n.oid = x.extnamespace
    where x.extname = 'pg_net' and n.nspname <> 'extensions'
  ), 'pg_net fora de extensions';
end $$;
