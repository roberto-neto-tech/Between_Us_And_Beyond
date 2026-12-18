-- Imita as partes do Supabase usadas pelas migrações (papéis, auth, storage).
create extension if not exists pgcrypto;

do $$ begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

create schema if not exists auth;
create schema if not exists storage;
grant usage on schema auth, storage, public to anon, authenticated, service_role;

create table auth.users (id uuid primary key, email text);

create function auth.uid() returns uuid language sql stable as
$$ select (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid $$;

create table storage.buckets (
  id text primary key, name text, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);

create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text,
  name text,
  owner uuid
);
alter table storage.objects enable row level security;

create function storage.foldername(name text) returns text[] language sql immutable as
$$ select (string_to_array(name, '/'))[1:greatest(cardinality(string_to_array(name, '/')) - 1, 0)] $$;

grant all on all tables in schema auth, storage to service_role;
grant select, insert, update, delete on storage.objects to authenticated;

-- Privilégios por omissão como nos projetos Supabase novos: as tabelas, sequências e funções que
-- as migrações criam em `public` NÃO ficam abertas a anon, authenticated nem service_role. Cada
-- permissão tem de estar escrita numa migração (como na base de dados real). As funções também
-- não ficam com execute para PUBLIC: no projeto real, pg_default_acl do dono postgres é
-- {postgres=X/postgres}. Não alargar isto para fazer passar um teste: o que falhar aqui falha
-- em produção.
alter default privileges revoke execute on functions from public;
