# AI Ops for SMEs: Brief and Plan of Action

Prepared for Matt and Craig. Venture name to be confirmed.

## The idea

We set up AI "teammates" for small and medium-sized UK businesses that take care of the background admin owners never have time for: handling enquiries, drafting quotes from their own price lists, chasing invoices, keeping the website up to date and reporting back. The owner can watch what the bots are doing on screen and approves anything that goes out.

Most SME owners have heard they "should be doing AI" but have no idea where to start, and nobody local and trustworthy is offering to do it for them. That's the gap.

## Who does what

- **Matt:** the technical build. Setting up and adapting the bot platform, connecting client apps, building each client's bots, and keeping things running.
- **Craig:** site architecture and the client side. Leading discovery sessions (sitting with an owner while they walk through their manual tasks), building the bundled websites, and driving outreach and demos.

This split is a starting point to agree between us.

## Ground rules

1. **No monthly bills until a client is paying us.** Every stage below is designed around that.
2. **A human approves anything that goes out.** Bots can read and draft freely, but sending, booking and paying wait for the owner's OK.
3. **Warm introductions only.** No cold selling. Every client comes through someone we know or a referral from a happy client.
4. **Client data is treated properly from day one.** UK GDPR, a simple data processing agreement, and each client kept separate.

## What we're building on

We looked at both open-source projects from the videos and set Bops aside. Its licence rules out offering it to others as a service, it runs as a Mac app on your own machine, and it only works with OpenAI for now. Instead, we fork our own version from Grokbot Clone and make it ours.

### Grokbot Clone (nickvasilescu/grokbot-clone)

The project built in the second video. It's rough around the edges, but it's a solid starting point:

- **MIT licence,** so we can fork it, rebrand it and use it commercially. Third-party artwork and trademarks are excluded.
- **A normal web app** (Node, React and a small SQLite database) that runs on a Linux server, so it can move to a cheap VPS later.
- **The features we want:** bots with roles, memory, routines, voice, app connections through Composio with approval on write actions, and a desktop you can watch or take over through Orgo.

The catches to plan for:

- **It's experimental and hasn't had a security audit.** Approvals don't cover everything a bot can do in its browser or shell, so we harden it before any real client data goes near it.
- **It's built for xAI's Grok models.** We'll adapt the model layer to OpenRouter so we can use Qwen for routine work and Claude for the trickier jobs. This is a contained job for Claude Code.
- **It relies on Orgo for the bots' computers.** That's fine for now. Later, we can decide whether to keep Orgo or run the desktop on our own VPS.

**Decision:** fork Grokbot Clone as our base.

## The demo we'll build first

A pretend Harrogate roofing firm, run end to end:

1. A homeowner sends an enquiry through a website form, with photos.
2. A bot reads it, works out the job and pulls out the details.
3. It drafts a quote from the firm's price list and fills in the quote template.
4. It checks the calendar and suggests survey slots.
5. It checks its own work on screen, then drafts the reply.
6. The owner gets a notification, reviews the quote and approves it with one tap.

If this works smoothly, it's the demo we show every prospect.

## Tech stack and costs by stage

| Piece | What it does | Stage 1 (play) | Stage 2 (free pilot) | Stage 3 (paying clients) |
| --- | --- | --- | --- | --- |
| Grokbot Clone fork | The bot platform | Runs on Matt's Mac (lightweight) | DigitalOcean London server | Same, sized up as needed |
| OpenRouter | The thinking (Qwen and Claude) | About £5 credit, hard limit | Pay per use, pennies per task | Pay per use, passed on to clients |
| Orgo | The bots' watchable computers | Free tier with $5 starting credit | Pay as you go | Plan sized to clients |
| Composio | Gmail, calendar and other app connections | Free Hobby plan, hard-capped, no card | Free Hobby plan | Paid plan if usage grows |
| Server | Keeps it running 24/7 | Not needed | DigitalOcean new-account credit ($200 for 60 days) | Paid monthly, covered by client fees |

**Expected outlay to find out whether this works: roughly £5 to £10 and our time.**

Self-hosting Qwen on our own GPU server or a dedicated Mac mini comes later, once paying clients cover it. Because the model layer goes through one setting, that switch shouldn't need a rebuild.

## Plan of action

### Stage 0: get our bearings (this week)

- Agree roles, the venture name and how we'll split any income.
- Agree how many hours a week each of us can realistically give.
- Read the Grokbot Clone README and architecture guide together, with the build video open alongside.
- Set up accounts: GitHub, OpenRouter (with a spending limit), Orgo (free tier) and Composio (free plan).

### Stage 1: build the demo (weeks 1 to 4)

- Fork Grokbot Clone and get it running on Matt's Mac.
- Swap the model layer to OpenRouter, with Qwen as the default and Claude for quoting and screen checks.
- Rebrand it with our own name and design. Craig leads the look and feel.
- Build the roofing firm demo, using a spare Gmail account and a made-up price list.
- Record a two-minute walkthrough video to use when talking to people.

**Checkpoint:** does the demo work reliably enough that we'd be happy showing it to a real business owner? If not, fix or rethink before moving on.

### Stage 2: first free pilot (weeks 5 to 10)

- Each of us lists 25 people we know who run a business or work high up in one, and we start calling.
- Pick one friendly business for a free build. In return, we ask for a case study and introductions to three similar businesses.
- Run a discovery session where the owner shares their screen and walks through two or three manual tasks.
- Move the platform to a DigitalOcean London server using the new-account credit.
- Harden security before any real data goes in: separate accounts per client, locked-down access and a basic data processing agreement.
- Build their bots, run them for a few weeks and measure the hours saved.

**Checkpoint:** did it save the business real time, and would they pay for it? If the pilot goes nowhere, delete the server before the credit runs out and we've spent next to nothing.

### Stage 3: first paying clients (from week 11)

- Turn the pilot into a case study and follow up the three referrals.
- Package the offer: setup fee, monthly support, and a bundled website or calculator from Craig.
- Decide whether to stay on Orgo or move the bots' desktops to our own server.
- Review whether self-hosting Qwen is now worth it for privacy-sensitive clients.

## Pricing to test

The US figures in the videos ($25,000 upfront plus $3,000 a month) won't work for UK SMEs. A sensible starting hypothesis to test with the first few clients:

- **Setup:** £2,000 to £7,000, depending on the number of bots and connections.
- **Monthly support and hosting:** £300 to £1,000.
- **Sweeteners:** a free website refresh or lead-generating calculator, and a money-back promise if agreed results aren't met.

These are starting assumptions, not researched figures. The pilot and first conversations will tell us where the real numbers sit.

## Risks and open questions

- **Licensing:** confirm the Grokbot Clone MIT licence covers everything we use, and keep clear of Bops code and branding.
- **Security:** the base project is experimental. We harden it and limit what bots can reach before real client data goes in.
- **Reliance on Orgo and Composio:** both are young companies with changing prices. Keep our own code loosely tied to them so we can switch.
- **Model quality:** cheaper models make more mistakes. Owner approval on everything outgoing is our safety net.
- **Data protection:** client data passes through third-party services, including Alibaba Cloud when using Qwen through OpenRouter. Check each provider's terms and data handling before the pilot.
- **Time:** agree how many hours a week each of us can realistically give this, so it doesn't stall.

## Sources

- Bops repository: https://github.com/OrgoAI/bops
- Grokbot Clone repository: https://github.com/nickvasilescu/grokbot-clone
- Orgo instance types and free credit: https://docs.orgo.ai/guides/instance-types
- Composio pricing: https://composio.dev/pricing
- OpenRouter Qwen models: https://openrouter.ai/qwen
- DigitalOcean pricing: https://digitalocean.com/pricing
