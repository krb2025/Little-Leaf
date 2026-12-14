-- Run ONCE, manually, in the Supabase SQL Editor AFTER you have signed up with your owner email.
-- Replace the email, then run. There is intentionally no public "admin signup".
insert into user_roles (user_id, role)
select id, 'owner' from auth.users where email = 'REPLACE_WITH_YOUR_OWNER_EMAIL'
on conflict do nothing;
