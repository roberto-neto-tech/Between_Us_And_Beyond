-- Momentos (recordações com fotos) e o bucket privado `photos`.

create table moments (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  day date not null,
  category text check (char_length(category) <= 40),
  location text check (char_length(location) <= 120),
  text text check (char_length(text) <= 5000),
  photos text[] not null default '{}' check (cardinality(photos) <= 10),
  extra jsonb not null default '{}',
  legacy_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (space_id, legacy_id)
);
create index moments_space_day_idx on moments (space_id, day desc);

-- Cada foto tem de viver na pasta do próprio autor, dentro do espaço do momento;
-- updated_at acompanha cada alteração.
create function moments_before_save() returns trigger
language plpgsql set search_path = public as $$
declare f text;
begin
  foreach f in array new.photos loop
    if f is null or not starts_with(f, new.space_id::text || '/' || new.author_id::text || '/') then
      raise exception 'invalid_photo';
    end if;
  end loop;
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  return new;
end $$;
create trigger moments_valid_photos before insert or update on moments
  for each row execute function moments_before_save();

revoke all on moments from anon, authenticated;
grant select, insert, update, delete on moments to authenticated;
alter table moments enable row level security;

create policy moments_read on moments for select to authenticated using (is_member(space_id));
create policy moments_create on moments for insert to authenticated
  with check (author_id = auth.uid() and space_id = my_space());
create policy moments_update on moments for update to authenticated
  using (author_id = auth.uid() and space_id = my_space())
  with check (author_id = auth.uid() and space_id = my_space());
create policy moments_delete on moments for delete to authenticated
  using (author_id = auth.uid() and space_id = my_space());

-- Armazenamento: bucket privado, caminho {space_id}/{author_id}/{uuid}.jpg
insert into storage.buckets (id, name, public) values ('photos', 'photos', false)
on conflict do nothing;

-- Conversão segura: nomes fora do padrão (outros buckets, lixo) dão null em vez de erro.
create function space_folder(p_name text) returns uuid
language sql immutable set search_path = public as $$
  select case when (storage.foldername(p_name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    then ((storage.foldername(p_name))[1])::uuid end
$$;
revoke execute on function space_folder(text), moments_before_save() from public, anon;
grant execute on function space_folder(text) to authenticated;

create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and is_member(space_folder(name)));
create policy photos_create on storage.objects for insert to authenticated
  with check (bucket_id = 'photos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and space_folder(name) = my_space());
create policy photos_update on storage.objects for update to authenticated
  using (bucket_id = 'photos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and space_folder(name) = my_space())
  with check (bucket_id = 'photos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and space_folder(name) = my_space());
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and space_folder(name) = my_space());
