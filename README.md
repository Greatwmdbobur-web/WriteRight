# Writing Academy — web app (Phase 3: auth and Supabase)

Next.js 16 (App Router, `proxy.ts`), TypeScript, Tailwind CSS 4, Supabase Auth via `@supabase/ssr`,
next-intl (Uzbek default, English), zod. Database schema and RLS live in `supabase/migrations`.

## What Phase 3 includes
- Open sign-up (new users are students; an email invite sets admin/teacher role or a class), sign in, sign out, password reset, Google sign-in.
- E-mail confirmation and recovery links: `/auth/callback` (PKCE code) and `/auth/confirm` (token hash).
- Session refresh and route protection in `src/proxy.ts`; every protected page also checks the user
  on the server (`requireUser`), and role pages check the role stored in `profiles` (`requireRole`).
- Roles: student, teacher, admin. Admin creates invitations (any role); teachers create classes and
  student invitations for their own classes.
- Settings: profile, exam goals, interface and explanation language, sharing with a teacher,
  data export (`/api/me/export`), permanent account deletion.
- Security headers, safe redirect targets, no secrets in the browser.

## Migrations (run in order)
1. `20261222000001_schema.sql` — 35 tables, enums, functions, triggers
2. `20261222000002_rls.sql` — row-level security on every table
3. `20261222000003_official_specs.sql` — exam specifications, official Multilevel conversion table
4. `20261222000004_curriculum.sql` — 37 lessons, 107 exercises, 29 questions (status `in_review`).
   Optional: the same content can be loaded from the admin page (**Load lessons**), which uses
   `src/data/curriculum-rows.json` and never overwrites rows that already exist.
5. `20261222000005_invites.sql` — invites (role/class for an email)
6. `20261222000006_hardening.sql` — advisor fixes
7. `20261222000007_open_signup.sql` — open sign-up, invites optional

## Environment variables
See `.env.example`. `SUPABASE_SERVICE_ROLE_KEY` is server-only and used only for a user deleting
their own account. Never prefix it with `NEXT_PUBLIC_`.

## Supabase Auth settings
- Site URL: your production address (for local work: `http://localhost:3000`).
- Redirect URLs: `http://localhost:3000/**` and `https://YOUR-DOMAIN/**`.
- Email confirmation: on. Optional: change the confirm/recovery templates to
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` (or `type=recovery`).
- Google provider: add the OAuth client ID and secret from Google Cloud; authorised redirect URI
  is `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`.

## First admin
In the SQL editor, create an invitation for your own address, then sign up with it:
```sql
insert into public.invites (email, role) values (lower('you@example.com'), 'admin');
```

## Local development
```
npm install
cp .env.example .env.local   # fill in values
npm run dev
```
Checks: `npm run typecheck`, `npm run build`.
