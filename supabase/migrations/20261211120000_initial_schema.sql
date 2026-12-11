-- Initial schema: makers, their contacts and products, kiosk sessions, orders
-- and anonymous events.
--
-- Access model
-- ------------
-- * The API server is the only regular client of this database. It connects
--   with the service role key, which bypasses row-level security (RLS).
-- * The kiosk and the recap page never talk to the database directly, so the
--   `anon` role gets no privileges and no policies on any table: anonymous
--   access is denied everywhere, even if the anon key leaks.
-- * Maker admins sign in with Supabase Auth (role `authenticated`). The
--   `maker_users` table links an auth user to the maker(s) they manage. RLS
--   lets them read and update only their own maker's profile, contacts,
--   products and FAQ answers, and read their own maker's orders. They can't
--   insert or delete anything, and can't touch sessions or events.
-- * Policies look up the current user's makers through
--   `private.user_maker_ids()`, a SECURITY DEFINER function in a schema the
--   API doesn't expose. This avoids giving users direct access to
--   `maker_users` (which has RLS on and no policies).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Types (keep in sync with packages/shared)
-- ---------------------------------------------------------------------------

create type public.contact_channel as enum ('whatsapp', 'instagram', 'phone', 'website', 'pickup_note');

create type public.product_category as enum (
  'perfume_oil', 'attar', 'oud', 'bakhoor', 'dukhoon', 'mukhammariyya', 'craft', 'food', 'accessory'
);

create type public.product_strength as enum ('soft', 'medium', 'strong');

create type public.kiosk_language as enum ('en', 'ar');

create type public.order_status as enum ('pending', 'fulfilled', 'cancelled');

create type public.event_type as enum ('product_viewed', 'product_added', 'reorder_tapped');

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.makers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  display_name_en text not null check (length(trim(display_name_en)) > 0),
  display_name_ar text not null check (length(trim(display_name_ar)) > 0),
  bio_en text not null default '',
  bio_ar text not null default '',
  story_en text not null default '',
  story_ar text not null default '',
  stall_label text not null default '',
  photo_url text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per channel per maker. Every channel is hidden until the maker
-- switches it on for a place and has given consent (consent_at).
create table public.maker_contacts (
  id uuid primary key default gen_random_uuid(),
  maker_id uuid not null references public.makers (id) on delete cascade,
  channel public.contact_channel not null,
  value text not null check (length(trim(value)) > 0),
  label text not null default '',
  show_on_screen boolean not null default false,
  show_on_recap boolean not null default false,
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (maker_id, channel)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  maker_id uuid not null references public.makers (id) on delete cascade,
  name_en text not null check (length(trim(name_en)) > 0),
  name_ar text not null check (length(trim(name_ar)) > 0),
  category public.product_category not null,
  description_en text not null default '',
  description_ar text not null default '',
  how_to_use_en text not null default '',
  how_to_use_ar text not null default '',
  scent_notes text[] not null default '{}',
  strength public.product_strength,
  occasions text[] not null default '{}',
  price_aed numeric(10, 2) not null check (price_aed >= 0),
  size_label text not null default '',
  in_stock boolean not null default true,
  image_url text,
  story_en text not null default '',
  story_ar text not null default '',
  approved_at timestamptz,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.product_faq (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  question_en text not null check (length(trim(question_en)) > 0),
  question_ar text not null check (length(trim(question_ar)) > 0),
  answer_en text not null check (length(trim(answer_en)) > 0),
  answer_ar text not null check (length(trim(answer_ar)) > 0),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A kiosk visit. Holds no personal data. The recap token is 16 random bytes
-- as hex, used in the visitor's recap link.
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  language public.kiosk_language not null default 'en',
  recap_token text not null unique
    default encode(extensions.gen_random_bytes(16), 'hex')
    check (recap_token ~ '^[0-9a-f]{32}$'),
  kiosk_id text not null check (length(trim(kiosk_id)) > 0),
  check (ended_at is null or ended_at >= started_at)
);

-- Payment happens at the maker's counter, not in the app. Orders keep their
-- session and maker (no cascade) so order history isn't lost by accident.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete restrict,
  maker_id uuid not null references public.makers (id) on delete restrict,
  order_no text not null check (length(trim(order_no)) > 0),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 0),
  total_aed numeric(10, 2) not null check (total_aed >= 0),
  status public.order_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (maker_id, order_no)
);

-- Anonymous usage counts.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  type public.event_type not null,
  product_id uuid references public.products (id) on delete set null,
  at timestamptz not null default now()
);

-- Links a Supabase Auth user to a maker they manage.
create table public.maker_users (
  maker_id uuid not null references public.makers (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (maker_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Indexes on foreign keys (those not already covered by a unique or primary key)
-- ---------------------------------------------------------------------------

create index products_maker_id_idx on public.products (maker_id);
create index product_faq_product_id_idx on public.product_faq (product_id);
create index orders_session_id_idx on public.orders (session_id);
create index events_session_id_idx on public.events (session_id);
create index events_product_id_idx on public.events (product_id);
create index maker_users_user_id_idx on public.maker_users (user_id);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create trigger makers_set_updated_at before update on public.makers
  for each row execute function public.set_updated_at();
create trigger maker_contacts_set_updated_at before update on public.maker_contacts
  for each row execute function public.set_updated_at();
create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger product_faq_set_updated_at before update on public.product_faq
  for each row execute function public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

-- Start from nothing for the API-facing roles, then grant only what maker
-- admins need. The service role keeps its default full access.
revoke all on
  public.makers, public.maker_contacts, public.products, public.product_faq,
  public.sessions, public.orders, public.events, public.maker_users
  from anon, authenticated;

revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- Maker admins: read their rows, and update only the fields they own.
grant select on public.makers, public.maker_contacts, public.products, public.product_faq, public.orders
  to authenticated;

grant update (
  display_name_en, display_name_ar, bio_en, bio_ar, story_en, story_ar, stall_label, photo_url
) on public.makers to authenticated;

grant update (value, label, show_on_screen, show_on_recap, consent_at)
  on public.maker_contacts to authenticated;

grant update (
  name_en, name_ar, category, description_en, description_ar, how_to_use_en, how_to_use_ar,
  scent_notes, strength, occasions, price_aed, size_label, in_stock, image_url,
  story_en, story_ar, approved_at
) on public.products to authenticated;

grant update (question_en, question_ar, answer_en, answer_ar, approved_at)
  on public.product_faq to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.makers enable row level security;
alter table public.maker_contacts enable row level security;
alter table public.products enable row level security;
alter table public.product_faq enable row level security;
alter table public.sessions enable row level security;
alter table public.orders enable row level security;
alter table public.events enable row level security;
alter table public.maker_users enable row level security;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- The makers the signed-in user manages.
create function private.user_maker_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select maker_id from public.maker_users where user_id = (select auth.uid());
$$;

revoke execute on function private.user_maker_ids() from public, anon;
grant execute on function private.user_maker_ids() to authenticated;

-- makers
create policy "Makers can read their own profile" on public.makers
  for select to authenticated
  using (id in (select private.user_maker_ids()));

create policy "Makers can update their own profile" on public.makers
  for update to authenticated
  using (id in (select private.user_maker_ids()))
  with check (id in (select private.user_maker_ids()));

-- maker_contacts
create policy "Makers can read their own contacts" on public.maker_contacts
  for select to authenticated
  using (maker_id in (select private.user_maker_ids()));

create policy "Makers can update their own contacts" on public.maker_contacts
  for update to authenticated
  using (maker_id in (select private.user_maker_ids()))
  with check (maker_id in (select private.user_maker_ids()));

-- products
create policy "Makers can read their own products" on public.products
  for select to authenticated
  using (maker_id in (select private.user_maker_ids()));

create policy "Makers can update their own products" on public.products
  for update to authenticated
  using (maker_id in (select private.user_maker_ids()))
  with check (maker_id in (select private.user_maker_ids()));

-- product_faq (owned through the product)
create policy "Makers can read their own FAQ answers" on public.product_faq
  for select to authenticated
  using (
    product_id in (
      select id from public.products where maker_id in (select private.user_maker_ids())
    )
  );

create policy "Makers can update their own FAQ answers" on public.product_faq
  for update to authenticated
  using (
    product_id in (
      select id from public.products where maker_id in (select private.user_maker_ids())
    )
  )
  with check (
    product_id in (
      select id from public.products where maker_id in (select private.user_maker_ids())
    )
  );

-- orders (read only)
create policy "Makers can read their own orders" on public.orders
  for select to authenticated
  using (maker_id in (select private.user_maker_ids()));

-- sessions, events and maker_users: no policies. Only the service role can
-- use them.
