# XDN Alliance Platform

XDN's multilingual alliance workspace.

## Implemented modules

- **XDN Hub:** username/password member access, alliance chat, leadership announcements and player guide.
- **Rank Bot:** Owner/Leader-only weekly evidence collection, hunting report, manual player recommendations and printable Arabic summary. Automatic screenshot reading/scoring is intentionally deferred until representative screenshots are supplied.
- **War & Ally:** alliance diplomacy, allies/enemies/open alliances, membership status, war calendar and updates.
- **Hard Management:** Owner-only control panel. The Owner can change member ranks (Leader/Admin/Member) and edit the alliance display name/default language. The Owner account is protected from being changed or demoted in this panel; no other role can access it.
- **Languages:** English, Arabic, French, Indonesian, German, Russian and Turkish, including Arabic RTL.

## Release gates

The database schema and username authentication function are deployed to the Seal X1 Supabase project. The Owner control panel and translation endpoint are committed and the Owner/translation migration has been applied. The Cloudflare AI translation provider still needs its two secrets configured. The GitHub Pages build must finish successfully before the site is treated as live. Rank Bot image analysis/scoring remains deferred by design.

## Access model

- Owner: all modules, including Hard Management.
- Leader: operational modules and Rank Bot; no Hard Management.
- Admin: Hub and War & Ally; no Rank Bot or Hard Management.
- Member: standard Hub and War & Ally access.
- Hard Management and rank changes are protected by database-side Owner checks, not just hidden UI controls.

## Security

- Username/password authentication uses a trusted server-side username-to-auth-identity mapping.
- Supabase service-role credentials stay in Edge Function secrets and are never shipped to the browser.
- RLS is enabled for XDN tables; Owner role changes run through a security-definer function with an explicit Owner check.
- Rank Bot uploads and records are restricted to Owner and Leader.
- Translation results are cached server-side; the cache is not readable by browser clients.

## Development

```bash
npm install
npm run dev
npm run build
```

## Deployment

The GitHub Actions workflow at `.github/workflows/deploy.yml` publishes `dist` to GitHub Pages. Set the repository Pages source to **GitHub Actions** and configure repository Actions variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

The `username-auth` Edge Function is deployed with `verify_jwt=false` because it performs its own username/password authentication. Keep `SUPABASE_SERVICE_ROLE_KEY` only in Supabase Function Secrets.

### Free automatic translation

XDN uses Cloudflare Workers AI's multilingual `@cf/meta/m2m100-1.2b` translation model. Cloudflare documents a free allocation of 10,000 Neurons per day. The translation Edge Function caches each text/language pair so repeated views do not spend the free allocation again.

To activate it, create a Cloudflare API token with permission to run Workers AI models and set these two Supabase Edge Function secrets for the XDN project:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

The function also uses Supabase's built-in `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` runtime secrets. If the Cloudflare secrets are not configured or the daily free allocation is exhausted, posts remain readable in their original language; the app does not block chat or announcements.

Apply the SQL files in `supabase/migrations/` to the intended project. The production project for this build is **Seal X1**.
