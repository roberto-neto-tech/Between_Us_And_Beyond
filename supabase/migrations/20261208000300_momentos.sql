-- Momentos (recordações com fotos) e o bucket privado `fotos`.

create table momentos (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references espacos (id) on delete cascade,
  autor_id uuid not null references auth.users (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 120),
  dia date not null,
  categoria text check (char_length(categoria) <= 40),
  local text check (char_length(local) <= 120),
  texto text check (char_length(texto) <= 5000),
  fotos text[] not null default '{}' check (cardinality(fotos) <= 10),
  extra jsonb not null default '{}',
  legado_id text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (espaco_id, legado_id)
);
create index momentos_espaco_dia_idx on momentos (espaco_id, dia desc);

-- Cada foto tem de viver na pasta do próprio autor, dentro do espaço do momento;
-- atualizado_em acompanha cada alteração.
create function momentos_antes_de_gravar() returns trigger
language plpgsql set search_path = public as $$
declare f text;
begin
  foreach f in array new.fotos loop
    if f is null or not starts_with(f, new.espaco_id::text || '/' || new.autor_id::text || '/') then
      raise exception 'foto_invalida';
    end if;
  end loop;
  if tg_op = 'UPDATE' then new.atualizado_em := now(); end if;
  return new;
end $$;
create trigger momentos_fotos_validas before insert or update on momentos
  for each row execute function momentos_antes_de_gravar();

revoke all on momentos from anon, authenticated;
grant select, insert, update, delete on momentos to authenticated;
alter table momentos enable row level security;

create policy momentos_ler on momentos for select to authenticated using (sou_membro(espaco_id));
create policy momentos_criar on momentos for insert to authenticated
  with check (autor_id = auth.uid() and espaco_id = meu_espaco());
create policy momentos_editar on momentos for update to authenticated
  using (autor_id = auth.uid() and espaco_id = meu_espaco())
  with check (autor_id = auth.uid() and espaco_id = meu_espaco());
create policy momentos_apagar on momentos for delete to authenticated
  using (autor_id = auth.uid() and espaco_id = meu_espaco());

-- Armazenamento: bucket privado, caminho {espaco_id}/{autor_id}/{uuid}.jpg
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false)
on conflict do nothing;

-- Conversão segura: nomes fora do padrão (outros buckets, lixo) dão null em vez de erro.
create function pasta_espaco(p_nome text) returns uuid
language sql immutable set search_path = public as $$
  select case when (storage.foldername(p_nome))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    then ((storage.foldername(p_nome))[1])::uuid end
$$;
revoke execute on function pasta_espaco(text), momentos_antes_de_gravar() from public, anon;
grant execute on function pasta_espaco(text) to authenticated;

create policy fotos_ler on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and sou_membro(pasta_espaco(name)));
create policy fotos_criar on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and pasta_espaco(name) = meu_espaco());
create policy fotos_alterar on storage.objects for update to authenticated
  using (bucket_id = 'fotos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and pasta_espaco(name) = meu_espaco())
  with check (bucket_id = 'fotos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and pasta_espaco(name) = meu_espaco());
create policy fotos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'fotos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and pasta_espaco(name) = meu_espaco());
