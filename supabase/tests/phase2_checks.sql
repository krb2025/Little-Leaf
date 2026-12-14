-- Run block by block in the Supabase SQL Editor. Expected result in the comment.
select count(*) from brand_settings;                                            -- 1
select brand_email, phone_number = '' as phone_empty from brand_settings;       -- KRBofficial2007@gmail.com | true
select relname, relrowsecurity from pg_class where relname in
 ('profiles','user_roles','products','brand_settings','orders','order_items','categories','product_images','store_settings',
  'cart_items','wishlists','offers','offer_products','offer_redemptions','payments','digital_product_access',
  'customer_messages','notifications','auto_dm_settings','audit_logs');         -- every row: true
select id, public from storage.buckets order by id;                             -- brand-assets t | product-files f | product-images t

-- Visitor (not logged in) must be unable to write. The transaction is required for SET LOCAL to work.
begin;
  set local role anon;
  do $$ begin
    begin insert into products(name, price) values ('x', 1); raise exception 'FAIL: anon could insert a product';
    exception when insufficient_privilege or others then
      if sqlerrm like 'FAIL%' then raise; else raise notice 'OK: anon insert blocked (%)', sqlerrm; end if; end; end $$;
  do $$ begin
    begin update brand_settings set phone_number = '999'; if found then raise exception 'FAIL: anon changed brand settings'; end if; raise notice 'OK: anon update affected 0 rows';
    exception when insufficient_privilege then raise notice 'OK: anon update blocked'; end; end $$;
rollback;

-- After you have an owner + a customer, test as the customer (replace the UUID with the CUSTOMER'S auth.users id):
-- begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"CUSTOMER-UUID","role":"authenticated"}',true);
--   select my_role();                                  -- customer
--   update products set price = 1;                     -- must affect 0 rows
--   insert into user_roles values ('CUSTOMER-UUID','owner');   -- must ERROR: permission denied
-- rollback;
