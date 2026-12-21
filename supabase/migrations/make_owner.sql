-- Run ONCE, manually, in the Supabase SQL Editor AFTER you have signed up
-- through the website with the owner email below. There is intentionally
-- no public "admin signup" — this file is the only way to become Owner.
-- The final SELECT at the bottom lets you confirm it worked.
insert into user_roles (user_id, role)
select id, 'owner' from auth.users where lower(email) = 'khushibhardwaj742839@gmail.com'
on conflict (user_id, role) do nothing;

-- Confirm: should return exactly one row with role = owner for your email.
select u.email, r.role from public.user_roles r join auth.users u on u.id = r.user_id where r.role = 'owner';
