-- LITTLE LEAF — core schema (Phase 2). Run once in Supabase SQL Editor.
create extension if not exists pg_trgm;

create type app_role as enum ('owner', 'customer');
create type product_status as enum ('draft', 'published', 'archived');

create function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────── profiles (one per auth user) ─────────
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Roles live in their own table so a customer can never edit their own role.
create table user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create function is_owner() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = 'owner')
$$;
-- UI hint only. Real enforcement is is_owner() inside the RLS policies below.
create function my_role() returns text language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then 'guest' when is_owner() then 'owner' else 'customer' end
$$;

create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, full_name, email) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email);
  insert into user_roles(user_id, role) values (new.id, 'customer');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- ───────── products ─────────
create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 160),
  description text not null default '' check (char_length(description) <= 5000),
  category text not null default 'Other Digital Downloads',
  price numeric(10,2) not null check (price >= 0),
  original_price numeric(10,2) check (original_price is null or original_price > price),
  image_url text,
  image_path text,                 -- storage object path, used to replace/delete old images safely
  digital_file_path text,          -- private bucket path (delivery phase)
  file_format text,
  status product_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_status_idx on products(status, created_at desc);
create index products_name_trgm on products using gin (name gin_trgm_ops);
create index products_desc_trgm on products using gin (description gin_trgm_ops);
create index products_cat_trgm  on products using gin (category gin_trgm_ops);

-- ───────── brand_settings (exactly one row) ─────────
create table brand_settings (
  id int primary key default 1 check (id = 1),
  brand_name text not null default 'Little Leaf',
  brand_description text not null default '',
  brand_email text not null default '',
  phone_number text not null default '',
  brand_logo_url text,
  brand_logo_path text,
  updated_at timestamptz not null default now()
);
insert into brand_settings(id, brand_name, brand_description, brand_email, phone_number) values (
  1, 'Little Leaf',
  'Little Leaf is your friendly destination for affordable and thoughtfully designed digital products. Discover creative coloring books, journals, planners, educational resources, and other useful digital downloads at great prices. Enjoy attractive offers, convenient online shopping, instant digital access after purchase, and a simple, delightful shopping experience.',
  'KRBofficial2007@gmail.com', '');   -- phone intentionally empty: the owner enters it

-- ───────── orders ─────────
create table orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete restrict,
  total_amount numeric(10,2) not null check (total_amount >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  order_status text not null default 'placed' check (order_status in ('placed','completed','cancelled')),
  created_at timestamptz not null default now()
);
create index orders_customer_idx on orders(customer_id, created_at desc);
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  product_name text not null,
  price numeric(10,2) not null check (price >= 0),
  quantity int not null default 1 check (quantity >= 1)
);
create index order_items_order_idx on order_items(order_id);

do $$ declare t text; begin
  foreach t in array array['profiles','products','brand_settings'] loop
    execute format('create trigger trg_%1$s_updated before update on %1$s for each row execute function set_updated_at()', t);
  end loop; end $$;

-- ───────── Row Level Security ─────────
alter table profiles enable row level security;
alter table user_roles enable row level security;
alter table products enable row level security;
alter table brand_settings enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;

create policy profiles_read on profiles for select using (id = auth.uid() or is_owner());
create policy profiles_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on profiles from authenticated;
grant update (full_name) on profiles to authenticated;           -- email/id are not client-editable

create policy roles_read on user_roles for select using (user_id = auth.uid() or is_owner());
revoke insert, update, delete on user_roles from anon, authenticated;   -- roles are granted only via SQL editor

create policy products_read on products for select using (status = 'published' or is_owner());
create policy products_insert on products for insert with check (is_owner());
create policy products_update on products for update using (is_owner()) with check (is_owner());
create policy products_delete on products for delete using (is_owner());

create policy brand_read on brand_settings for select using (true);
create policy brand_update on brand_settings for update using (is_owner()) with check (is_owner() and id = 1);
revoke insert, delete on brand_settings from anon, authenticated;

create policy orders_read on orders for select using (customer_id = auth.uid() or is_owner());
create policy items_read on order_items for select using (
  exists (select 1 from orders o where o.id = order_id and (o.customer_id = auth.uid() or is_owner())));
revoke insert, update, delete on orders, order_items from anon, authenticated;  -- written only by trusted server code (checkout phase)

-- ───────── search (RLS still applies: customers only ever see published rows) ─────────
create function search_products(p_query text)
returns setof products language sql stable security invoker set search_path = public as $$
  with q as (select '%' || replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat)
  select p.* from products p, q
  where p.status = 'published'
    and (p.name ilike q.pat or p.description ilike q.pat or p.category ilike q.pat)
  order by (p.name ilike q.pat) desc, p.created_at desc
  limit 100
$$;

-- ───────── storage ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('brand-assets',   'brand-assets',   true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('product-files',  'product-files',  false, 104857600, null)       -- private; signed URLs only (delivery phase)
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "public can view images" on storage.objects for select using (bucket_id in ('product-images','brand-assets'));
create policy "owner uploads images"   on storage.objects for insert with check (bucket_id in ('product-images','brand-assets','product-files') and is_owner());
create policy "owner replaces images"  on storage.objects for update using (bucket_id in ('product-images','brand-assets','product-files') and is_owner());
create policy "owner deletes images"   on storage.objects for delete using (bucket_id in ('product-images','brand-assets','product-files') and is_owner());
create policy "owner reads private files" on storage.objects for select using (bucket_id = 'product-files' and is_owner());
