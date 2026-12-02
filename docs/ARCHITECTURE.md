# Architecture

Business Ops is a web app (`web/`) plus a Node server (`server/`) that runs every Bot's agent loop. Models are Claude, from Anthropic directly (or OpenRouter), behind an OpenAI Responses-style client set up in `server/src/llm.ts`. App connections are our own code in `server/src/integrations/`.

## Components

| Piece | Where | What it does |
|---|---|---|
| API and realtime | `server/src/routes*.ts`, `lib/hub.ts` | JSON over HTTP, plus one Server-Sent Events stream per user (`GET /api/events`) carrying row updates, live state, roster and connection changes |
| Sign-in | `server/src/routes.ts`, `lib/auth.ts`, `lib/passwords.ts` | Email and password (scrypt), 30-day session cookie, simple rate limit on failed logins. `DEV_LOGIN=1` adds passwordless sign-in on localhost only |
| Models | `server/src/llm.ts` | The only place that knows about the AI provider. `LLM_MODEL` for everyday work, `LLM_MODEL_HEAVY` when a Bot is on high effort or an image is in recent context. `LLM_BASE_URL` can point at any OpenAI-compatible server |
| Agent loop | `server/src/agent/loop.ts` | Per-Bot serial queue. Each turn builds the system prompt and history, streams the model with our function tools plus web search, runs tool calls (pausing for approval when needed) and repeats until the model answers |
| Built-in tools | `server/src/agent/tools.ts` | Memory (`remember`, `recall`), routines, tasks, `save_file` (Library), `send_to_bot`, subagents, group chats, `ask_user`, `set_checkins`, `stay_silent` |
| App connections | `server/src/integrations/` | Each integration declares its tools, whether a user has connected it, and how to connect (usually OAuth). Only connected apps' tools are offered to the model. None are built yet |
| Memory | `server/src/agent/memory.ts`, `agent/prompt.ts` | Summarises long histories to save space, consolidates durable facts after a chat goes idle, keeps a bounded memory section in the prompt |
| Library | `server/src/library.ts`, `routes-config.ts` | Files saved by Bots, stored under `data/files/<botId>/`, listed and downloaded through the API |
| Scheduling | `server/src/routines.ts`, `proactive.ts` | Cron routines (croner) and check-ins from the primary Bot |
| UI | `web/src` | React and zustand: sidebar, chat, details panel (activity, tasks, Library), modals, settings |

## Transcript model

A conversation is an append-mostly list of **rows**: `seq` (position), `updatedSeq` (a per-Bot revision counter), `kind` and a JSON `body`.

- **Streaming:** a streaming reply is the same row rewritten with a higher `updatedSeq`, so clients upsert by `seq`.
- **Resetting:** a per-Bot `generation` counter starts a new conversation.
- **Model history:** Responses API input items live separately in `llm_items` (`store: false`). Reasoning items are not sent back, because a Bot may switch between models mid-conversation. Orphaned tool calls from an interrupted turn are repaired before the next call.

Row kinds: `message`, `tool-call` (shown as an activity line and step list), `card` (approval, question, connect, draft), `event`, `notice`.

## Approvals

Before running each tool call the loop asks `policyFor` in `agent/tools.ts`:

- Built-in tools always run.
- An app-connection tool follows the user's saved choice for that tool (`policies` table). With no saved choice, tools marked `readOnly` run and everything else waits for approval.
- Unknown tool names are refused.

An approval shows as a card in the chat with **Allow once**, **Always allow** and **Deny**. The turn pauses (`pending_turns`) and resumes when the user decides. A new message from the user while an approval is pending denies it. Saved choices can be removed in Settings, Permissions.

## Adding an app connection

1. Create `server/src/integrations/<id>.ts` exporting an `Integration` (see `integrations/types.ts`).
2. Give every tool a name starting `<id>_`, a JSON Schema, a short activity label and an honest `readOnly` flag.
3. Store each user's tokens in the database (never in logs), keep them per user, and implement `isConnected`, `connect`, `completeConnect` and `disconnect`.
4. Add it to the `INTEGRATIONS` list in `integrations/index.ts`.
5. Add any settings (OAuth client id and secret) to `.env.example`.

The OAuth callback route is already in place (`GET /api/apps/callback?slug=<id>`), and the Apps screen in the web app lists whatever is registered.

## Data

One SQLite file (`data/teammates.db` by default) holds users, sessions, Bots, rows, model history, approvals, policies, routines, tasks, memories and skills. Library files sit next to it in `data/files/`. Back up the `data/` folder; never commit it.
