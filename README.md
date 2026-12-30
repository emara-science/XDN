# XDN Alliance Platform

XDN's multilingual alliance workspace.

## Current release status

The repository currently contains:
- Responsive multilingual home screen (English, Arabic, French, Indonesian, German, Russian and Turkish) and Arabic RTL support.
- XDN Hub forms for username authentication, member chat, announcements and the player guide.
- War & Ally data views and leadership forms for diplomacy, alliance membership status, war events and updates.
- Rank Bot upload flow for weekly evidence, manual player recommendations and a printable Arabic recommendation summary.
- Supabase client setup, username-auth Edge Function source, private evidence-storage policies, role-based RLS policies and audit triggers.
- GitHub Actions workflow for building and publishing the Vite site to GitHub Pages.
- Hard Management intentionally remains unavailable until its specification is supplied.

**Release gate:** The frontend and backend source are committed, but the production Supabase migrations and Edge Function have not been applied/deployed, the Pages build has not produced a successful run, and automated image analysis, player scoring, automatic translation and generated PDF reporting remain unfinished. Do not use this as a production alliance system or enter real credentials until those release gates are completed.

## Access model to implement in the backend

- Owner: full access, including Hard Management.
- Leader: operational areas and Rank Bot; no Hard Management.
- Admin: Hub and War & Ally; no Rank Bot.
- Member: standard Hub and War & Ally access.
- Rank Bot: Owner and Leader only.

All authorization must be enforced by database policies and trusted server functions. Hiding a button in the client is not authorization.

## Security requirements

- Username/password sign-in must use a trusted server-side username-to-auth-identity mapping. Never store plaintext passwords or create client-side password checks.
- Never expose Supabase service-role or secret keys in browser code.
- Enable RLS on all exposed tables and validate role changes on the server.
- Keep Rank Bot uploads and reports restricted to Owner and Leader.
- Only clean up weekly source data after confirming the final report was saved.
- Keep an audit trail for role changes and sensitive administrative edits.

## Development

```bash
npm install
npm run dev
```

Build locally:

```bash
npm run build
```

## Deployment

A GitHub Actions workflow is included at `.github/workflows/deploy.yml`. Configure the repository's Pages source to **GitHub Actions** if it is not already selected. Add repository Actions variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the intended project; the publishable key is designed for browser use and must still be protected by RLS. Deploy the `username-auth` Edge Function with `verify_jwt=false`, and configure its `APP_ORIGIN` to the final site origin. Keep `SUPABASE_SERVICE_ROLE_KEY` only in Supabase Function Secrets—never in GitHub Pages or browser variables. Apply the SQL files in `supabase/migrations/` to the intended project before enabling member sign-in. The workflow builds the Vite app and publishes the `dist` directory.
