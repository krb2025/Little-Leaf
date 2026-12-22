# Project memory

## Product intent & audience

- **Little Leaf**: e-commerce site selling digital + physical creative products (planners, coloring pages, stickers, etc.), built on Vite + React with Supabase backend.
- Two audiences: **customers** (browse, purchase, download digital files) and a **single store owner** (manage products, orders, customers, offers, settings).
- Auth UX: role-selection welcome screen with separate User and Owner login flows and separate dashboards.

## Brand personality & voice

- Cute, friendly, warm, playful — "your little world of creativity."
- Gentle, personal language ("I'm here to explore and shop!"); security-denial states are friendly (mascot screen explaining "This is the owner door").

## Visual design & UX direction

- Light parrot-green primary theme, cream backgrounds, pastel palette, black outlines on buttons/cards.
- Cartoon "Little Leaf" mascot ("Leafy") is central to branding — never replace or remove it, or existing illustrations/animations.
- Owner-auth screens use a soft blue "Owner panel" accent; user screens stay green.
- Card-based layouts with themed icons per option; cute badge labels (Customer / Owner panel).

## Decisions, constraints & rationale

- **Do not redesign**: preserve fonts, buttons, cards, layout, animations, mascot, homepage branding. Changes are additive only.
- Backend security model (unchanged): `user_roles` table + `is_owner()` check + RLS on all ~20 tables; signup trigger assigns "customer" role; owner granted only via manual SQL (`supabase/migrations/make_owner.sql`). No duplicate auth system.
- No public owner registration; owner login page intentionally omits signup. Users cannot self-promote to owner (verified at DB level).
- Single-owner policy: exactly one authorized owner account. **Owner role has been granted to `krbofficial2007@gmail.com`** (the script previously had a misspelled email; corrected and applied). Setup step is done.
- Frontend role gate: DB role decides dashboard; customers hitting owner paths see a friendly denial screen. Security never relies on hidden buttons or frontend-only checks — DB RLS enforces everything.
- Route flow: New visitor → Welcome → User Login / Owner Login → respective Dashboard; logged-in users skip to their dashboard.
- Existing Supabase tables (`profiles`, `user_roles`, `products`, `orders`, `brand_settings`) and all data must never be deleted/overwritten; owner operations use `₹` currency.
- Edge functions for payments/downloads are deployed and verified: order creation, payment verification, secure downloads, payment webhook. Build passes; migrations applied. Supabase is fully integrated — never re-provision or reconnect it.
- Key files: `src/components/WelcomeScreen.tsx`, `src/components/OwnerAuth.tsx`, `src/components/AuthScreen.tsx`, `src/App.tsx`, `src/lib/types.ts`, `src/lib/api.ts`.
- Scope guardrail from user: authorization-only changes; never touch Razorpay integration code, payment gateways, API keys, or secrets.

## Open questions & assumptions

- **Razorpay not connected yet**: checkout shows "Online payments are not enabled" until the owner's TEST keys are added as Edge Function secrets (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) and the webhook is registered in the Razorpay Dashboard. Owner was told to share test keys when ready — awaiting user.
- Google login only if already supported (not confirmed present); full live-browser walkthrough still pending user verification (owner should log out/in and choose "Continue as Owner" to confirm dashboard access).
- Assume all non-owner accounts remain "customer" role; no other admin accounts should ever exist.