# ZizaStay setup

ZizaStay provides hotel owner, front-desk, and guest QR booking portals.

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set your project values.
3. Run `supabase/schema.sql` in the Supabase SQL editor.
4. Disable email confirmations in Supabase Auth for the username-based `@login.ziza.invalid` signup flow. Hotel and owner-staff records are created together by the `auth.users` trigger.
5. Start with `npm run dev`. Run `npm run build` for a production build.

Keep the Paystack secret and Supabase service-role key server-only. Configure live Paystack keys for live payments. The guest portal verifies transactions with Paystack before recording a paid reservation.

## Routes

- `/h/[slug]` — branded guest room browsing and booking.
- `/desk` — receptionist queue, room board, and walk-in check-in.
- `/dashboard` — hotel branding, revenue, activity logs, and printable booking QR.
- `/login` and `/signup` — staff login and new hotel registration.
