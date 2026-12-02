# Phase 1: Build the Demo, Step by Step

The goal of phase 1 is a working demo of a pretend Harrogate roofing firm. An enquiry comes in, a bot drafts an accurate quote from the price list, suggests survey slots and waits for the owner's approval before anything is sent.

**Budget:** about £5 to £10. **Time:** roughly four weeks of evenings. **Runs on:** Matt's Mac for now. The app is lightweight, the AI runs in the cloud, and nothing needs to wait for the Mac mini.

## Step 1: Set up the accounts (about 30 minutes)

- **GitHub:** where our copy of the code lives.
- **OpenRouter:** add £5 of credit, set a credit limit so it can't run away, and create an API key.
- **Orgo:** sign up on the free tier (it comes with $5 of starting credit), then note the API key and workspace ID.
- **Composio:** sign up for the free Hobby plan, which is hard-capped with no card needed, and create an API key.
- **A spare Gmail account** for the pretend roofing firm, so no real inboxes are involved.

Keep every key in a password manager, never in a chat or an email.

## Step 2: Install the basics on the Mac

- **Node.js 22.22 or newer,** which the project needs.
- **Git.**
- **Claude Code,** which does most of the heavy lifting from here.

## Step 3: Make our own private copy of the code

A normal GitHub fork of a public project stays public, so create a new **private** repository instead and push a copy of Grokbot Clone into it. Claude Code can do this for you.

Then, in the project folder:

```
npm ci
cp .env.example .env
openssl rand -hex 32
```

Paste the result of the last command into `SESSION_SECRET` in the `.env` file, and fill in `COMPOSIO_API_KEY`, `ORGO_API_KEY` and `ORGO_WORKSPACE_ID`. Leave `DEV_LOGIN=1` switched on for local testing. The `.env` file must never be committed to GitHub.

## Step 4: Swap the AI models to OpenRouter

The project is built for xAI's Grok models. This is the biggest change in phase 1, so hand it to Claude Code with a clear brief, something like:

> Read the README, docs/ARCHITECTURE.md and docs/xai-and-composio.md. Replace the Grok text model layer with OpenRouter, using an `OPENROUTER_API_KEY` from `.env`. Use one setting for the default model (a Qwen model for routine work) and another for the heavier model (Claude, for quoting and anything involving the computer screen). Keep streaming, tool calls, memory and approval handling working. Turn off the voice features for now. Explain your plan before changing anything, then run the typecheck and build.

Check the exact model names on OpenRouter's site before setting them.

## Step 5: First run

In two terminal windows:

```
npm run dev -w server
npm run dev -w web
```

Open localhost:5173, log in with the local email option and say hello to the primary bot. Then:

- Ask it a simple question to check the models are working.
- Give it one small computer task to confirm an Orgo computer starts and you can watch it.
- Check the spend on OpenRouter and Orgo afterwards, so you know what a typical task costs.

## Step 6: Build the pretend roofing firm

Invent a firm, for example "Ridge and Slate Roofing, Harrogate", and create:

- **A price list** in a Google Sheet: ridge tile repairs, slipped tiles, flashing, gutters, call-out charge and so on.
- **A quote template** in a Google Doc. Craig could design this so it looks the part.
- **A calendar** on the spare Gmail account, with a few busy slots already booked.
- **Five sample enquiries**, sent from your own email to the demo inbox. Make them varied: a clear one, a vague one, one with photos, one outside the area and one that's really a complaint.

## Step 7: Connect the apps

In the app's connections page, sign the demo Gmail account into Gmail, Calendar and Google Drive through Composio. Check that write actions, such as sending or booking, pause for approval.

## Step 8: Set up the bots

Start with three, each with a clear role:

- **Office manager (the primary bot):** your single point of contact, which hands work to the others and reports back.
- **Enquiries bot:** reads new enquiries, works out what job they're about, pulls out the name, address and details, and flags anything odd.
- **Quoting bot:** drafts quotes strictly from the price list using the quote template, suggests survey slots from the calendar and drafts the reply email.

Give every bot the same rule: never send, book or change anything without the owner's approval.

## Step 9: Build the enquiry-to-quote flow

Set up a routine or trigger so a new email in the demo inbox starts the flow. Then run all five sample enquiries through it, one at a time, and keep a simple log of what went wrong and how you fixed it. Expect a few rounds of tweaking the bots' instructions here. This is the real work of phase 1.

## Step 10: Basic safety habits from day one

- Use only made-up data, never a real client's details.
- Keep spending limits on OpenRouter and Orgo.
- Let idle Orgo computers sleep so the credit lasts.
- Leave `DEV_LOGIN` on only while testing locally, and never put the app on the internet in this phase.

## Step 11: Record the demo

Record a two-minute screen video of an enquiry coming in and an approved quote going out. This is what we'll show to the people on our contact lists in phase 2.

## Meanwhile, Craig

- Shortlist names for the venture and sketch a simple look and feel.
- Design the quote template for the pretend roofing firm.
- List 25 people he knows who run a business or work high up in one.

## Phase 1 is done when

- Five enquiries in a row are handled correctly, with quotes that match the price list.
- Nothing is ever sent without approval.
- Total spend is still under £10.
- We'd both be happy showing the demo video to a real business owner.

If all four are true, move on to phase 2 and the first free pilot. If not, we fix or rethink before going further.

## Sources

- Grokbot Clone repository and setup guide: https://github.com/nickvasilescu/grokbot-clone
- Orgo free credit: https://docs.orgo.ai/guides/instance-types
- Composio pricing: https://composio.dev/pricing
- OpenRouter Qwen models: https://openrouter.ai/qwen
