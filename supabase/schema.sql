-- ============================================================================
-- Maurício Barber — esquema do Supabase
-- ============================================================================
-- Como usar:
--   1. Crie um projeto gratuito em https://supabase.com
--   2. Abra "SQL Editor" → "New query"
--   3. Cole TODO este arquivo e clique em "Run"
--   4. Siga os passos do SETUP.md para criar a conta da administradora e
--      vinculá-la à tabela public.admin_users.
--
-- Este arquivo pode ser executado mais de uma vez sem apagar dados.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Conteúdo do site (linha única, id = 1)
-- ----------------------------------------------------------------------------
create table if not exists public.site_content (
  id smallint primary key default 1 check (id = 1),
  content jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- A cada UPDATE: incrementa a versão (controle de edição simultânea) e
-- atualiza a data. O painel envia a versão que carregou; se outra pessoa
-- salvou antes, o UPDATE não encontra a linha e o painel avisa o conflito.
create or replace function public.touch_site_content()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.version := coalesce(old.version, 0) + 1;
  return new;
end;
$$;

drop trigger if exists site_content_touch on public.site_content;
create trigger site_content_touch
before update on public.site_content
for each row execute function public.touch_site_content();

insert into public.site_content (id, content, version)
values (1, '{}'::jsonb, 1)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 2. Lista de administradoras autorizadas
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Retorna true somente para contas presentes em admin_users.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ----------------------------------------------------------------------------
-- 3. Mensagens recebidas pelo formulário de contato
-- ----------------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 2 and 120),
  phone text not null check (char_length(phone) between 8 and 30),
  phone_digits text not null check (char_length(phone_digits) between 10 and 15),
  message text not null check (char_length(message) between 5 and 2000),
  status text not null default 'new' check (status in ('new', 'read', 'archived')),
  consent_at timestamptz not null default now()
);

create index if not exists messages_created_at_idx on public.messages (created_at desc);
create index if not exists messages_status_idx on public.messages (status);
create index if not exists messages_phone_digits_idx on public.messages (phone_digits, created_at desc);

-- Única porta de entrada pública para mensagens: função SECURITY DEFINER
-- com validação, honeypot e limites simples contra spam. O público NÃO tem
-- permissão de SELECT/UPDATE/DELETE na tabela.
create or replace function public.submit_message(
  p_name text,
  p_phone text,
  p_message text,
  p_honeypot text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_message text := btrim(coalesce(p_message, ''));
begin
  -- Campo armadilha preenchido: descarta em silêncio (provável robô).
  if coalesce(p_honeypot, '') <> '' then
    return;
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  if char_length(v_digits) < 10 or char_length(v_digits) > 15 or char_length(v_phone) > 30 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  if char_length(v_message) < 5 or char_length(v_message) > 2000 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  -- Limite por telefone: no máximo 3 mensagens a cada 10 minutos.
  if (
    select count(*) from public.messages m
    where m.phone_digits = v_digits
      and m.created_at > now() - interval '10 minutes'
  ) >= 3 then
    raise exception 'rate_limit' using errcode = 'P0001';
  end if;

  -- Limite geral: no máximo 25 mensagens a cada 5 minutos.
  if (
    select count(*) from public.messages m
    where m.created_at > now() - interval '5 minutes'
  ) >= 25 then
    raise exception 'rate_limit' using errcode = 'P0001';
  end if;

  insert into public.messages (name, phone, phone_digits, message)
  values (v_name, v_phone, v_digits, v_message);
end;
$$;

revoke all on function public.submit_message(text, text, text, text) from public;
grant execute on function public.submit_message(text, text, text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. Privilégios e Row Level Security (RLS)
-- ----------------------------------------------------------------------------
revoke all on public.site_content from anon, authenticated;
revoke all on public.messages from anon, authenticated;
revoke all on public.admin_users from anon, authenticated;

grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;

grant select, update, delete on public.messages to authenticated;

grant select on public.admin_users to authenticated;

alter table public.site_content enable row level security;
alter table public.messages enable row level security;
alter table public.admin_users enable row level security;

-- site_content: leitura pública; escrita somente para administradoras.
drop policy if exists "site_content_public_read" on public.site_content;
create policy "site_content_public_read"
  on public.site_content for select
  to anon, authenticated
  using (true);

drop policy if exists "site_content_admin_insert" on public.site_content;
create policy "site_content_admin_insert"
  on public.site_content for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "site_content_admin_update" on public.site_content;
create policy "site_content_admin_update"
  on public.site_content for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "site_content_admin_delete" on public.site_content;
create policy "site_content_admin_delete"
  on public.site_content for delete
  to authenticated
  using (public.is_admin());

-- messages: somente administradoras leem/atualizam/apagam; inserção é feita
-- apenas pela função submit_message() acima.
drop policy if exists "messages_admin_read" on public.messages;
create policy "messages_admin_read"
  on public.messages for select
  to authenticated
  using (public.is_admin());

drop policy if exists "messages_admin_update" on public.messages;
create policy "messages_admin_update"
  on public.messages for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "messages_admin_delete" on public.messages;
create policy "messages_admin_delete"
  on public.messages for delete
  to authenticated
  using (public.is_admin());

-- admin_users: somente administradoras enxergam a lista (o público e contas
-- sem permissão não leem nada). Inserções/remoções são feitas manualmente no
-- SQL Editor (ver SETUP.md).
drop policy if exists "admin_users_admin_read" on public.admin_users;
create policy "admin_users_admin_read"
  on public.admin_users for select
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 5. Armazenamento das fotos (bucket público "site-images")
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-images',
  'site-images',
  true,
  10485760,
  array['image/webp', 'image/jpeg', 'image/png', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Leitura pública das fotos do site.
drop policy if exists "site_images_public_read" on storage.objects;
create policy "site_images_public_read"
  on storage.objects for select
  to public
  using (bucket_id = 'site-images');

-- Somente administradoras autenticadas podem enviar, substituir ou apagar.
drop policy if exists "site_images_admin_insert" on storage.objects;
create policy "site_images_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'site-images' and public.is_admin());

drop policy if exists "site_images_admin_update" on storage.objects;
create policy "site_images_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'site-images' and public.is_admin())
  with check (bucket_id = 'site-images' and public.is_admin());

drop policy if exists "site_images_admin_delete" on storage.objects;
create policy "site_images_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'site-images' and public.is_admin());

-- ============================================================================
-- DEPOIS DE CRIAR A CONTA DA ADMINISTRADORA (Auth → Users → Add user),
-- rode o comando abaixo trocando o e-mail:
--
-- insert into public.admin_users (user_id)
-- select id from auth.users where lower(email) = lower('seu@email.com')
-- on conflict (user_id) do nothing;
--
-- Para conferir:
--   select u.email, a.created_at
--   from public.admin_users a join auth.users u on u.id = a.user_id;
-- ============================================================================
