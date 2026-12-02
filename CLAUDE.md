# Business Ops

Read this first. It's the shared context for anyone (or any Claude session) working in this repo.

## What we're building

Business Ops sets up AI "teammates" for UK small and medium-sized businesses. They take the background admin off the owner's plate: answering enquiries, drafting quotes from the business's own price lists, checking the calendar, chasing invoices and reporting back. The owner approves anything that goes out.

In one line: **we build AI assistants that take the admin off small business owners' plates, from enquiries and quotes to chasing invoices.**

Run by Matt (technical build) and Craig (site architecture, design and the client side). The venture name is still to be confirmed; "Business Ops" is the working name.

The full plan lives in `docs/plan/`. Read `docs/plan/README.md` for where things stand.

## Ground rules

1. **No monthly bills until a client is paying us.** Prefer free tiers, pay-per-use and our own code over subscriptions.
2. **A human approves anything that goes out.** Bots read and draft freely. Sending, booking, changing, deleting or paying waits for the owner's OK. Never weaken this.
3. **Client data is treated properly from day one.** UK GDPR, each client kept separate, least access needed, no secrets in code or logs.
4. **Own the important parts.** We deliberately removed the upstream project's third-party services (Orgo for computers, Composio for app connections and sign-in, xAI for models and voice). Don't add them back, or similar paid platforms, without Matt and Craig agreeing.

## How it's built

- `server/` is Node + TypeScript (Hono, SQLite via better-sqlite3). `web/` is React + Vite + zustand. Shared types live in `server/src/types.ts` (imported by the web app as `@shared/types`).
- **AI models:** Claude, configured in one place: `server/src/llm.ts`. By default we call Anthropic directly with `ANTHROPIC_API_KEY` (`server/src/llm-anthropic.ts` translates to the Messages API); `LLM_PROVIDER=openrouter` switches to OpenRouter with no code changes. The agent loop itself speaks the OpenAI Responses API shape, and stored history uses Responses items, with Claude's original blocks kept under `anthropic` so thinking and search results can be replayed unchanged.
- **Which model a bot uses** comes from its Thinking effort: Low uses Haiku (`LLM_MODEL_LIGHT`), Medium and High use Sonnet (`LLM_MODEL`), Max uses Opus (`LLM_MODEL_HEAVY`). A bot can hand one tricky case to an Opus helper with `spawn_subagent`'s `tricky` option. Plan: enquiries bot on Low, marketing bot and Chief of Staff on Medium.
- **Agent loop:** `server/src/agent/loop.ts`. Each bot has a serial queue; each turn streams the model, runs tool calls (pausing for approval where needed), and repeats.
- **Built-in tools:** `server/src/agent/tools.ts` (memory, routines, tasks, Library files, bot-to-bot messages, subagents, group chats, questions to the user).
- **App connections (our own):** `server/src/integrations/`. Each integration exports an `Integration` (see `types.ts`) and is listed in `index.ts`. Tool names must start with the integration id, e.g. `gmail_create_draft`. Mark a tool `readOnly: true` only if it never changes anything; everything else needs approval by default. None are built yet: Gmail, Google Calendar and Google Sheets come first.
- **Sign-in:** email and password (`server/src/lib/passwords.ts`, scrypt). `DEV_LOGIN=1` adds a passwordless option that only works on localhost.
- **Library:** files bots save with `save_file` live on the server under `data/files/<botId>/` (`server/src/library.ts`).
- **Watchable computer:** removed with Orgo. Planned replacement: our own browser in a Docker container (Playwright for actions, a live view for the owner). Not built yet.
- **Voice:** removed with xAI. May come back later on another provider.

## Working conventions

- UK English in everything user-facing (bots are told to write in UK English too).
- Keep changes small and on a branch; open a pull request into `business-ops-base` (our working branch; `main` is behind it).
- Run `npm run typecheck` and `npm run test:smoke` before pushing. The smoke test runs the whole chat loop against a fake Anthropic and a fake OpenRouter, so it needs no keys and costs nothing.
- Never commit `.env`, keys, real client data or the `data/` folder.
- Keep the MIT licence and `THIRD_PARTY_NOTICES.md` intact; this project started from Nick Vasilescu's Orgo Teammates.

## Running it

New to the project (Craig, this is you)? Follow [`docs/SETUP.md`](docs/SETUP.md). The short version:

```
npm ci
cp .env.example .env      # add ANTHROPIC_API_KEY and SESSION_SECRET (openssl rand -hex 32)
npm run dev -w server     # terminal 1
npm run dev -w web        # terminal 2, then open http://localhost:5173
```
