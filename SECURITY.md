# Security

## Reporting a problem

This is a private repository. Report anything worrying directly to Matt or Craig rather than in a public place.

## Deploying safely

- **Never expose it on a public URL without HTTPS.** The server listens on `127.0.0.1` by default. If you set `HOST=0.0.0.0` or put it behind a proxy, use HTTPS, keep `DEV_LOGIN` off, and set `ALLOWED_EMAILS` so only people you choose can create accounts.
- **Keep keys server-side.** `ANTHROPIC_API_KEY` (or `OPENROUTER_API_KEY`), `SESSION_SECRET` and any app-connection secrets belong only in the server's `.env`. Never put them in frontend code, commits, chats, emails or logs.
- **Set spend limits.** Put a monthly spend limit on the Anthropic key (or a credit limit on the OpenRouter key). Every signed-in user can start model calls billed to it.
- **Never show keys on screen or in recordings.** Hide `.env`, terminals and provider dashboards before recording or sharing your screen. If a key is exposed, rotate it straight away.
- **Keep the approval rule.** Bots act on real accounts through connected apps. Content they read (emails, web pages) can try to steer them, so anything that sends, books, changes, deletes or pays must wait for a human. Don't grant "Always allow" for actions you wouldn't want triggered by a stranger's email.
- **Keep client data separate and minimal.** One account per client, the narrowest app permissions that do the job, and no real client data in development or tests.
