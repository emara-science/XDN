# XDN Alliance Platform

XDN's multilingual alliance workspace.

## Current release status

The repository currently contains:
- Responsive multilingual home screen (English, Arabic, French, Indonesian, German, Russian and Turkish).
- RTL support for Arabic.
- Dedicated workspace entry pages for XDN Hub, Rank Bot and War & Ally.
- Hard Management intentionally remains unavailable until its specification is supplied.
- GitHub Actions workflow for building and publishing the Vite site to GitHub Pages.

**Important:** The current workspace pages are interface foundations. Live authentication, chat, announcements, guide editing, alliance diplomacy, war scheduling, Rank Bot uploads/PDF generation, translation service, and server-enforced role permissions are not yet connected. Do not use this build as a production alliance system or enter real credentials.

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

A GitHub Actions workflow is included at `.github/workflows/deploy.yml`. Configure the repository's Pages source to **GitHub Actions** if it is not already selected. The workflow builds the Vite app and publishes the `dist` directory.
