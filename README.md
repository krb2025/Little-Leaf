# Little Leaf — digital products store

React + Vite + TypeScript + Tailwind + Supabase (Postgres, Auth, Storage, Edge Functions) + Razorpay.

## 1. Database (Supabase SQL Editor, in this order)
1. `supabase/migrations/0001_little_leaf_core.sql`
2. `supabase/migrations/0002_full_platform.sql`
3. `supabase/tests/phase2_checks.sql` (run block by block; expected results are in comments)

## 2. App config
    cp .env.example .env.local     # fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (public values only)
    npm install
    npm run build                  # type-check + production build — fix any error it prints
    npm run dev

## 3. Become the owner
Sign up in the app with your owner email, then run `supabase/migrations/make_owner.sql` (with your email) in the SQL Editor, and log in again.

## 4. Payments & downloads (Edge Functions)
    npm i -g supabase && supabase login && supabase link --project-ref <your-ref>
    supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=xxx ALLOWED_ORIGINS=http://localhost:5173
    supabase functions deploy create-order verify-payment get-download-url
    supabase functions deploy razorpay-webhook --no-verify-jwt
In Razorpay Dashboard → Webhooks, add `https://<ref>.supabase.co/functions/v1/razorpay-webhook` with events
`payment.captured, order.paid, payment.failed, refund.processed` and the same secret. Use TEST keys first.

## Security notes
Roles live in `user_roles` (no client write access). Prices, coupons and totals are computed in Postgres.
Orders are marked paid only by `fulfill_order()` after server-side signature + payment verification (idempotent).
Private files are served only through short-lived signed URLs after an ownership check.
Never put the service-role or Razorpay secret in `.env.local` or any frontend file.
