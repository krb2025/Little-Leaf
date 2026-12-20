# Project memory

## Product intent & audience

- **Little Leaf**: e-commerce site selling digital + physical creative products (planners, coloring pages, stickers, etc.), built on Vite + React with Supabase backend.
- Two distinct audiences: **customers** (browse, purchase, download digital files) and a **single store owner** (manage products, orders, customers, offers, settings).
- Latest upgrade: split the single shared login into a role-selection welcome screen with separate User and Owner login flows and separate dashboards — explicitly an upgrade, not a redesign.

## Brand personality & voice

- Cute, friendly, warm, playful — "your little world of creativity."
- Messaging uses gentle, personal language ("I'm here to explore and shop!"); security-denial states are also friendly (mascot screen explaining "This is the owner door").

## Visual design & UX direction

- Light parrot-green primary theme, cream backgrounds, pastel palette, black outlines on buttons/cards.
- Cartoon "Little Leaf" mascot ("Leafy") is central to branding — never replace or remove it, or existing illustrations/animations.
- Owner-auth screens differentiate via a soft blue "Owner panel" accent; user screens stay in the green theme.
- Card-based layouts with themed icons per option; cute badge labels (Customer / Owner panel).

## Decisions, constraints & rationale

- **Do not redesign**: preserve fonts, buttons, cards, layout, animations, mascot, homepage branding. Changes are additive only.
- Backend was already secure and unchanged: `user_roles` table + `is_owner()` check + RLS on all ~20 tables; signup trigger assigns "customer" role; owner granted only via manual SQL (`make_owner.sql`). No duplicate auth system was created.
- No public owner registration; owner login page intentionally omits signup.
- Frontend role gate: after login, DB role decides dashboard; customers navigating to owner path see a friendly denial screen, never owner content. Security never relies on hidden buttons — DB RLS enforces everything.
- Route flow: New visitor → Welcome → User Login / Owner Login → respective Dashboard; logged-in users skip straight to their dashboard.
- Files added/changed: `src/components/WelcomeScreen.tsx`, `src/components/OwnerAuth.tsx` (new); `src/components/AuthScreen.tsx` (repurposed as User login), `src/App.tsx` (role-based routing). Minor pre-existing type fixes in `src/lib/types.ts` and `src/lib/api.ts`.
- Existing Supabase tables (`profiles`, `user_roles`, `products`, `orders`, `brand_settings`) must never be deleted/overwritten; owner operations use `₹` currency.

## Open questions & assumptions

- Owner identity: exactly one owner, to be assigned by running `make_owner.sql` with the owner's email — not yet confirmed done by the user.
- Google login only if already supported (not confirmed present); user-facing live-browser walkthrough still pending user verification.