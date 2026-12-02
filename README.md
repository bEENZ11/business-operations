# Business Ops

AI teammates that take the admin off UK small business owners' plates, from enquiries and quotes to chasing invoices. The owner stays in control: anything that goes out waits for their approval.

This is a private working repository for Matt and Craig. The plan and progress live in [`docs/plan/`](docs/plan/README.md), and [`CLAUDE.md`](CLAUDE.md) has the context any developer or Claude session needs before changing code.

> Started from [Orgo Teammates](https://github.com/nickvasilescu/orgo-teammates) by Nick Vasilescu (MIT licence, kept in `LICENSE`). We've since removed its third-party services (Orgo computers, Composio app connections and sign-in, xAI models and voice) and run the bots on Claude with our own app connections.

## What it does today

- **Bots with roles.** Each Bot has a name, look, instructions, thinking effort, skills and memories. One is your primary point of contact.
- **Claude models, matched to the job.** Claude Haiku for high-volume work like sorting enquiries, Claude Sonnet for everyday work, and Claude Opus for the tricky cases, picked by each Bot's Thinking effort. Anthropic directly by default, or OpenRouter, as a setting rather than code.
- **Teamwork.** Bots hand work to each other, start helper subagents and join group chats.
- **Routines and check-ins.** Scheduled jobs, plus check-ins from the primary Bot at times you pick.
- **Memory.** Durable facts, recall, and automatic summarising of long conversations.
- **Library.** Files Bots save (quotes, reports, notes) are kept on the server to download.
- **Approvals.** A built-in approval system for any action that changes something in a connected app.
- **Email and password sign-in,** plus a passwordless dev sign-in on localhost.

## What's next

1. **App connections** in `server/src/integrations/`: Gmail, Google Calendar and Google Sheets first.
2. **A watchable browser** in a Docker container, so owners can see what their Bots are doing.
3. **The roofing firm demo:** an enquiry comes in, a quote is drafted from the price list, the owner approves it.

See [`docs/plan/README.md`](docs/plan/README.md) for the full list.

## Quick start

Install **Node.js 22.22 or newer**, then:

```bash
npm ci
cp .env.example .env
openssl rand -hex 32        # paste into SESSION_SECRET in .env
```

Add your `ANTHROPIC_API_KEY` to `.env` (set a spend limit on it at console.anthropic.com). Leave `DEV_LOGIN=1` for local testing. Step-by-step for a new developer: [`docs/SETUP.md`](docs/SETUP.md).

```bash
npm run dev -w server       # terminal 1: API on http://localhost:8787
npm run dev -w web          # terminal 2: open http://localhost:5173
```

Create an account (or use dev sign-in) and say hello to your first Bot.

### Run a built version

```bash
npm run build
npm start                   # serves the web app and API on http://localhost:8787
```

## Development

```bash
npm run typecheck           # both workspaces
npm run test:smoke          # full chat loop against fake Anthropic and OpenRouter servers: no keys, no cost
```

How the pieces fit together: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Safe deployment: [`SECURITY.md`](SECURITY.md).

## Licence and credits

MIT, see [`LICENSE`](LICENSE). Based on Orgo Teammates by Nick Vasilescu. Third-party notices are in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
