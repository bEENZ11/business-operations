# Project plan

Planning documents for Business Ops. The live, editable versions are Claude Docs; these copies sit in the repo so Claude Code and anyone working on the code can read them.

- [Brief and plan of action](brief-and-plan-of-action.md): the idea, who does what, ground rules, stack, costs and stages.
- [Phase 1: build the demo](phase-1-build-the-demo.md): the step-by-step for the pretend roofing firm demo.

## Change of direction (2 December 2026)

Both documents above were written when the plan was to keep Orgo (the bots' computers) and Composio (app connections). We've since decided to **own those parts ourselves**:

- **AI:** OpenRouter only. Qwen for everyday work, Claude for harder jobs. xAI and voice are gone.
- **App connections:** our own code in `server/src/integrations/` instead of Composio.
- **Sign-in:** email and password instead of Google sign-in through Composio.
- **Watchable computer:** our own browser in a Docker container instead of Orgo (to build).

Where the documents mention Orgo or Composio, read them with this in mind. Accounts needed now: GitHub, OpenRouter, and a spare Gmail account for the demo. Orgo and Composio accounts are no longer needed.

## Models (2 December 2026)

We've since moved from Qwen on OpenRouter to Claude, called directly with an Anthropic key: Haiku for the enquiries bot, Sonnet for the marketing bot and the Chief of Staff, and Opus only for tricky cases. OpenRouter is still available as a setting (`LLM_PROVIDER=openrouter`).

## Progress

| Step | Status |
| --- | --- |
| Private repo with the starting code | Done |
| Swap the AI to OpenRouter | Done (later moved to Anthropic directly) |
| Remove Orgo, Composio and xAI | Done |
| Email and password sign-in | Done |
| Plug-in point for our own app connections | Done (`server/src/integrations/`) |
| Smoke test that runs the chat loop with no keys | Done (`npm run test:smoke`) |
| Claude models direct from Anthropic: Haiku, Sonnet, Opus for tricky cases | Done |
| Setup guide for a second developer (`docs/SETUP.md`) | Done |
| First run on Matt's Mac with a real Anthropic key | **Next** |
| Gmail connection (read enquiries, save draft replies) | To do |
| Google Sheets (price list) and Google Calendar (survey slots) | To do |
| Watchable browser in a container | To do |
| Pretend roofing firm, three bots, enquiry-to-quote flow | To do |
| Record the demo | To do |
