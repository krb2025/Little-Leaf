-- LITTLE LEAF — 0002: remaining tables, pricing/offer logic, fulfilment, messaging, analytics.
-- Apply AFTER 0001. Does not modify 0001 objects except by ALTER.

create table categories (
  id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique,
  description text, image_url text, sort_order int not null default 0, created_at timestamptz not null default now());
insert into categories(name, slug, sort_order) values
 ('Digital Journals','digital-journals',1),('Planners & Organizers','planners-organizers',2),('Coloring Books','coloring-books',3),
 ('E-books','e-books',4),('Study Resources','study-resources',5),('Templates','templates',6),
 ('Creative Printables','creative-printables',7),('Other Digital Downloads','other-downloads',8);

create table product_images (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references products(id) on delete cascade,
  image_url text not null, image_path text not null, sort_order int not null default 0, created_at timestamptz not null default now());
create index product_images_product_idx on product_images(product_id);

alter table brand_settings
  add column tagline text not null default 'Grow Your Ideas, One Little Creation at a Time.',
  add column support_email text not null default '', add column business_address text not null default '',
  add column instagram_url text not null default '', add column website_url text not null default '',
  add column social_links jsonb not null default '{}'::jsonb;

create table store_settings (
  id int primary key default 1 check (id = 1),
  store_name text not null default 'Little Leaf', store_description text not null default '',
  currency text not null default 'INR' check (currency = 'INR'),
  store_open boolean not null default true, closed_message text not null default 'We are taking a short break. Please visit again soon!',
  support_info text not null default '', refund_policy text not null default '', terms text not null default '',
  download_limit int not null default 5 check (download_limit >= 0),     -- 0 = unlimited
  signed_url_seconds int not null default 60 check (signed_url_seconds between 10 and 600),
  auto_dm_enabled boolean not null default true, updated_at timestamptz not null default now());
insert into store_settings(id) values (1);

alter table orders
  add column order_number text unique default ('LL-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  add column subtotal numeric(10,2) not null default 0, add column discount_amount numeric(10,2) not null default 0,
  add column offer_id uuid, add column offer_code text, add column razorpay_order_id text unique, add column paid_at timestamptz;

create table cart_items (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade, created_at timestamptz not null default now(), unique (user_id, product_id));
create table wishlists (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade, created_at timestamptz not null default now(), unique (user_id, product_id));

create table offers (
  id uuid primary key default gen_random_uuid(), code text not null unique check (code = upper(code) and char_length(code) between 3 and 24),
  title text not null, description text not null default '', kind text not null check (kind in ('percent','fixed')),
  value numeric(10,2) not null check (value > 0), min_order numeric(10,2) not null default 0, max_uses int check (max_uses is null or max_uses > 0),
  used_count int not null default 0, per_user_limit int not null default 1 check (per_user_limit >= 1),
  starts_at timestamptz, expires_at timestamptz, is_active boolean not null default true, all_products boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100), check (expires_at is null or starts_at is null or expires_at > starts_at));
create table offer_products (offer_id uuid references offers(id) on delete cascade, product_id uuid references products(id) on delete cascade, primary key (offer_id, product_id));
alter table orders add constraint orders_offer_fk foreign key (offer_id) references offers(id) on delete set null;
create table offer_redemptions (
  id uuid primary key default gen_random_uuid(), offer_id uuid not null references offers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade, order_id uuid not null unique references orders(id) on delete cascade,
  discount_amount numeric(10,2) not null, created_at timestamptz not null default now());

create table payments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references orders(id) on delete cascade,
  razorpay_order_id text not null, razorpay_payment_id text not null unique, amount numeric(10,2) not null,
  refunded_amount numeric(10,2) not null default 0, status text not null check (status in ('captured','failed','refunded','partially_refunded')),
  method text, raw jsonb, created_at timestamptz not null default now());
create index payments_order_idx on payments(order_id);

create table digital_product_access (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade, order_id uuid not null references orders(id) on delete cascade,
  download_count int not null default 0, granted_at timestamptz not null default now(), last_download_at timestamptz, revoked_at timestamptz,
  unique (user_id, product_id));

create table customer_messages (          -- in-app "Auto DM" inbox. NOT WhatsApp/Instagram.
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  event text not null, title text not null, body text not null, order_id uuid references orders(id) on delete set null,
  is_read boolean not null default false, created_at timestamptz not null default now());
create index customer_messages_user_idx on customer_messages(user_id, created_at desc);
create table notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, body text, kind text not null default 'info', is_read boolean not null default false, created_at timestamptz not null default now());
create index notifications_user_idx on notifications(user_id, is_read, created_at desc);

create table auto_dm_settings (
  event text primary key check (event in ('cart_added','payment_pending','payment_success','order_confirmed','download_ready')),
  label text not null, template text not null check (char_length(template) between 1 and 1000), default_template text not null,
  is_enabled boolean not null default true, updated_at timestamptz not null default now());
insert into auto_dm_settings(event,label,template,default_template) values
 ('cart_added','Product added to cart','Hey! Thank you for choosing Little Leaf! 🌿 Your selected product has been added to your cart. Please complete your payment to unlock and access your digital product. Your purchase will be available after successful payment. Happy Shopping!',''),
 ('payment_pending','Payment pending','Your payment for order {order} is still pending. Complete it to unlock your digital product.',''),
 ('payment_success','Payment successful','Thank you! Your payment for order {order} was successful. 🌿',''),
 ('order_confirmed','Order confirmed','Your order {order} is confirmed. We hope you love your Little Leaf creations!',''),
 ('download_ready','Digital product ready','Your digital product is ready! Open My Downloads to access it.','');
update auto_dm_settings set default_template = template;

create table audit_logs (
  id bigint generated always as identity primary key, actor_id uuid, action text not null, entity text not null, entity_id text,
  details jsonb, created_at timestamptz not null default now());

-- triggers
do $$ declare t text; begin
  foreach t in array array['offers','store_settings','auto_dm_settings'] loop
    execute format('create trigger trg_%1$s_updated before update on %1$s for each row execute function set_updated_at()', t);
  end loop; end $$;

create function log_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into audit_logs(actor_id, action, entity, entity_id, details)
  values (auth.uid(), tg_op, tg_table_name, coalesce((to_jsonb(new)->>'id'), (to_jsonb(old)->>'id')), jsonb_build_object('new', to_jsonb(new) - 'raw'));
  return coalesce(new, old);
end $$;
do $$ declare t text; begin
  foreach t in array array['products','brand_settings','store_settings','offers','auto_dm_settings'] loop
    execute format('create trigger trg_%1$s_audit after insert or update or delete on %1$s for each row execute function log_change()', t);
  end loop; end $$;

-- ───── Auto DM engine (in-app only) ─────
create function queue_message(p_user uuid, p_event text, p_order uuid default null, p_order_no text default '') returns void
language plpgsql security definer set search_path = public as $$
declare s auto_dm_settings%rowtype;
begin
  if not (select auto_dm_enabled from store_settings where id = 1) then return; end if;
  select * into s from auto_dm_settings where event = p_event and is_enabled;
  if not found then return; end if;
  insert into customer_messages(user_id, event, title, body, order_id)
  values (p_user, p_event, s.label, replace(s.template, '{order}', p_order_no), p_order);
end $$;
revoke all on function queue_message(uuid,text,uuid,text) from public, anon, authenticated;

create function trg_cart_message() returns trigger language plpgsql security definer set search_path = public as $$
begin perform queue_message(new.user_id, 'cart_added'); return new; end $$;
create trigger cart_added_message after insert on cart_items for each row execute function trg_cart_message();

-- ───── Offer validation (single source of truth, server-side) ─────
create function compute_offer(p_user uuid, p_code text, p_ids uuid[])
returns table(offer_id uuid, discount numeric, error text) language plpgsql security definer set search_path = public as $$
declare o offers%rowtype; sub numeric; elig numeric; d numeric;
begin
  select * into o from offers where code = upper(trim(p_code));
  if not found or not o.is_active or (o.starts_at is not null and o.starts_at > now()) or (o.expires_at is not null and o.expires_at < now()) then
    return query select null::uuid, 0::numeric, 'This coupon is not valid.'; return; end if;
  if o.max_uses is not null and o.used_count >= o.max_uses then return query select null::uuid, 0::numeric, 'This coupon has reached its usage limit.'; return; end if;
  if (select count(*) from offer_redemptions r where r.offer_id = o.id and r.user_id = p_user) >= o.per_user_limit then
    return query select null::uuid, 0::numeric, 'You have already used this coupon.'; return; end if;
  select coalesce(sum(price),0) into sub from products where id = any(p_ids) and status = 'published';
  if sub < o.min_order then return query select null::uuid, 0::numeric, 'Minimum order for this coupon is ₹' || o.min_order; return; end if;
  if o.all_products then elig := sub; else
    select coalesce(sum(price),0) into elig from products where id = any(p_ids) and status = 'published'
      and id in (select product_id from offer_products where offer_id = o.id); end if;
  if elig <= 0 then return query select null::uuid, 0::numeric, 'This coupon does not apply to these products.'; return; end if;
  d := case when o.kind = 'percent' then round(elig * o.value / 100, 2) else least(o.value, elig) end;
  return query select o.id, least(d, sub), null::text;
end $$;
revoke all on function compute_offer(uuid,text,uuid[]) from public, anon, authenticated;

create function cart_summary(p_code text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ids uuid[]; sub numeric; r record; res jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select array_agg(c.product_id), coalesce(sum(p.price),0) into ids, sub
    from cart_items c join products p on p.id = c.product_id and p.status = 'published' where c.user_id = auth.uid();
  res := jsonb_build_object('subtotal', sub, 'discount', 0, 'total', sub, 'offer_code', null, 'error', null);
  if p_code is not null and trim(p_code) <> '' and ids is not null then
    select * into r from compute_offer(auth.uid(), p_code, ids);
    if r.error is null then res := jsonb_build_object('subtotal', sub, 'discount', r.discount, 'total', sub - r.discount, 'offer_code', upper(trim(p_code)), 'error', null);
    else res := res || jsonb_build_object('error', r.error); end if;
  end if;
  return res;
end $$;
grant execute on function cart_summary(text) to authenticated;

-- ───── Order creation / fulfilment (service_role only) ─────
create function create_pending_order(p_user uuid, p_code text default null)
returns table(order_id uuid, order_number text, total numeric) language plpgsql security definer set search_path = public as $$
declare ids uuid[]; sub numeric; r record; disc numeric := 0; oid uuid; tot numeric; oc text; oi uuid; o_id uuid; o_no text;
begin
  select array_agg(c.product_id), coalesce(sum(p.price),0) into ids, sub
    from cart_items c join products p on p.id = c.product_id and p.status = 'published' where c.user_id = p_user;
  if ids is null then raise exception 'Your cart is empty.'; end if;
  if exists (select 1 from digital_product_access a where a.user_id = p_user and a.product_id = any(ids) and a.revoked_at is null) then
    raise exception 'You already own one of these products.'; end if;
  if p_code is not null and trim(p_code) <> '' then
    select * into r from compute_offer(p_user, p_code, ids);
    if r.error is not null then raise exception '%', r.error; end if;
    disc := r.discount; oi := r.offer_id; oc := upper(trim(p_code)); end if;
  tot := sub - disc;
  if tot < 1 then raise exception 'Order total must be at least ₹1.'; end if;
  insert into orders(customer_id, subtotal, discount_amount, total_amount, offer_id, offer_code)
    values (p_user, sub, disc, tot, oi, oc) returning id, orders.order_number into o_id, o_no;
  insert into order_items(order_id, product_id, product_name, price)
    select o_id, p.id, p.name, p.price from products p where p.id = any(ids) and p.status = 'published';
  perform queue_message(p_user, 'payment_pending', o_id, o_no);
  return query select o_id, o_no, tot;
end $$;

create function fulfill_order(p_rzp_order_id text, p_rzp_payment_id text, p_amount_paise bigint, p_method text, p_raw jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare o orders%rowtype;
begin
  select * into o from orders where razorpay_order_id = p_rzp_order_id for update;
  if not found then raise exception 'order not found'; end if;
  if o.payment_status = 'paid' then return o.id; end if;                       -- idempotent
  if p_amount_paise <> round(o.total_amount * 100) then
    update orders set payment_status = 'failed' where id = o.id;
    insert into notifications(user_id,title,body,kind) select user_id,'Payment issue','Amount mismatch on '||o.order_number,'alert' from user_roles where role='owner';
    raise exception 'amount mismatch'; end if;
  insert into payments(order_id, razorpay_order_id, razorpay_payment_id, amount, status, method, raw)
    values (o.id, p_rzp_order_id, p_rzp_payment_id, o.total_amount, 'captured', p_method, p_raw) on conflict (razorpay_payment_id) do nothing;
  update orders set payment_status = 'paid', order_status = 'completed', paid_at = now() where id = o.id;
  insert into digital_product_access(user_id, product_id, order_id)
    select o.customer_id, product_id, o.id from order_items where order_id = o.id and product_id is not null
    on conflict (user_id, product_id) do update set revoked_at = null, order_id = excluded.order_id;
  if o.offer_id is not null then
    insert into offer_redemptions(offer_id, user_id, order_id, discount_amount) values (o.offer_id, o.customer_id, o.id, o.discount_amount) on conflict (order_id) do nothing;
    update offers set used_count = used_count + 1 where id = o.offer_id; end if;
  delete from cart_items where user_id = o.customer_id and product_id in (select product_id from order_items where order_id = o.id);
  perform queue_message(o.customer_id, 'payment_success', o.id, o.order_number);
  perform queue_message(o.customer_id, 'order_confirmed', o.id, o.order_number);
  perform queue_message(o.customer_id, 'download_ready', o.id, o.order_number);
  insert into notifications(user_id,title,body,kind) select user_id,'New order received', o.order_number||' · ₹'||o.total_amount,'order' from user_roles where role='owner';
  return o.id;
end $$;

create function record_refund(p_rzp_payment_id text, p_refunded numeric) returns void
language plpgsql security definer set search_path = public as $$
declare p payments%rowtype;
begin
  select * into p from payments where razorpay_payment_id = p_rzp_payment_id for update;
  if not found then return; end if;
  update payments set refunded_amount = least(p_refunded, amount),
    status = case when p_refunded >= amount then 'refunded' else 'partially_refunded' end where id = p.id;
  if p_refunded >= p.amount then
    update orders set payment_status = 'refunded' where id = p.order_id;
    update digital_product_access set revoked_at = now() where order_id = p.order_id; end if;
end $$;
revoke all on function create_pending_order(uuid,text), fulfill_order(text,text,bigint,text,jsonb), record_refund(text,numeric) from public, anon, authenticated;
grant execute on function create_pending_order(uuid,text), fulfill_order(text,text,bigint,text,jsonb), record_refund(text,numeric) to service_role;

-- ───── Owner analytics (revenue = captured payments minus refunds only) ─────
create function owner_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'revenue', coalesce((select sum(amount - refunded_amount) from payments where status in ('captured','partially_refunded','refunded')), 0),
    'paid_orders', (select count(*) from orders where payment_status = 'paid'),
    'products', (select count(*) from products),
    'published_products', (select count(*) from products where status = 'published'),
    'customers', (select count(*) from profiles where id not in (select user_id from user_roles where role = 'owner')),
    'best_sellers', coalesce((select jsonb_agg(x) from (select oi.product_name as name, count(*) as sales, sum(oi.price) as revenue
        from order_items oi join orders o on o.id = oi.order_id and o.payment_status = 'paid' group by oi.product_name order by sales desc limit 5) x), '[]'));
end $$;
create function revenue_series(p_range text) returns table(label text, revenue numeric) language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  if p_range = 'Weekly' then
    return query select to_char(d, 'Dy'), coalesce((select sum(amount - refunded_amount) from payments where created_at::date = d::date), 0)
      from generate_series(current_date - 6, current_date, '1 day') d order by d;
  elsif p_range = 'Yearly' then
    return query select to_char(d, 'YYYY'), coalesce((select sum(amount - refunded_amount) from payments where date_trunc('year', created_at) = d), 0)
      from generate_series(date_trunc('year', now()) - interval '4 years', date_trunc('year', now()), '1 year') d order by d;
  else
    return query select to_char(d, 'Mon'), coalesce((select sum(amount - refunded_amount) from payments where date_trunc('month', created_at) = d), 0)
      from generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), '1 month') d order by d;
  end if;
end $$;
grant execute on function owner_stats(), revenue_series(text) to authenticated;

-- ───── RLS ─────
do $$ declare t text; begin
  foreach t in array array['categories','product_images','store_settings','cart_items','wishlists','offers','offer_products','offer_redemptions',
    'payments','digital_product_access','customer_messages','notifications','auto_dm_settings','audit_logs'] loop
    execute format('alter table %I enable row level security', t); end loop; end $$;

create policy cat_read on categories for select using (true);
create policy cat_write on categories for all using (is_owner()) with check (is_owner());
create policy pimg_read on product_images for select using (exists (select 1 from products p where p.id = product_id and (p.status = 'published' or is_owner())));
create policy pimg_write on product_images for all using (is_owner()) with check (is_owner());
create policy store_read on store_settings for select using (true);
create policy store_update on store_settings for update using (is_owner()) with check (is_owner() and id = 1);
revoke insert, delete on store_settings from anon, authenticated;
create policy cart_own on cart_items for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from products p where p.id = product_id and p.status = 'published'));
create policy wish_own on wishlists for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy offers_public on offers for select using (is_active and (starts_at is null or starts_at <= now()) and (expires_at is null or expires_at > now()));
create policy offers_owner on offers for all using (is_owner()) with check (is_owner());
create policy offprod_read on offer_products for select using (true);
create policy offprod_owner on offer_products for all using (is_owner()) with check (is_owner());
create policy redeem_read on offer_redemptions for select using (user_id = auth.uid() or is_owner());
create policy pay_read on payments for select using (is_owner() or exists (select 1 from orders o where o.id = order_id and o.customer_id = auth.uid()));
create policy access_read on digital_product_access for select using (user_id = auth.uid() or is_owner());
create policy msg_read on customer_messages for select using (user_id = auth.uid());
create policy msg_update on customer_messages for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_read on notifications for select using (user_id = auth.uid());
create policy notif_update on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy dm_read on auto_dm_settings for select using (is_owner());
create policy dm_update on auto_dm_settings for update using (is_owner()) with check (is_owner());
create policy audit_read on audit_logs for select using (is_owner());
-- clients may only change read flags; everything else is server-written
revoke insert, update, delete on payments, digital_product_access, offer_redemptions, audit_logs from anon, authenticated;
revoke insert, delete on customer_messages, notifications from anon, authenticated;
revoke update on customer_messages, notifications from authenticated; grant update (is_read) on customer_messages, notifications to authenticated;
revoke insert, delete on auto_dm_settings from anon, authenticated;
revoke update on auto_dm_settings from authenticated; grant update (template, is_enabled) on auto_dm_settings to authenticated;
