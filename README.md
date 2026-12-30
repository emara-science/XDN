# XDN Alliance Platform

Initial foundation for the XDN Alliance website.

## Current foundation
- English is the default language.
- Seven interface languages are registered: English, Arabic, French, Indonesian, German, Russian and Turkish.
- Arabic switches the document to RTL; other languages use LTR.
- Four home modules are represented: XDN Hub, Rank Bot, War & Ally, and Hard Management.
- Hard Management is intentionally inactive and has no implementation in this phase.
- Hub, Rank Bot and War & Ally currently have placeholder routes only.
- Responsive first-page layout with the requested red, blue, white and navy palette.

## Planned access model
- Owner: full access, including Hard Management.
- Leader: all operational areas except Hard Management.
- Admin: Hub and War & Ally administration; no Rank Bot access.
- Member: standard member access to Hub and War & Ally.
- Rank Bot: Owner and Leader only.

Authorization must be enforced by the backend, not only by hiding interface elements.

## Important implementation notes
- Authentication is planned around username and password (no email-based sign-up), with persistent sessions.
- Do not implement authentication using local-only credentials or browser storage. A secure backend and password hashing are required.
- Message translation and the Rank Bot ingestion/reporting workflow are planned features, not implemented yet.
- No secrets or service-role keys belong in this repository.

## Development
```bash
npm install
npm run dev
```

Build:
```bash
npm run build
```
