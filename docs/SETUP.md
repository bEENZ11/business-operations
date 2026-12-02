# Setting up Business Ops on your computer

This guide gets a new developer (Craig, this means you) from nothing to the app running on your own machine, with your own key, so you can work on it alongside Matt. It takes about 20 minutes.

Everything lives in one private GitHub repository. Each of us works on our own copy on our own computer, and changes come together through pull requests, so neither of us needs access to the other's machine.

## 1. Get access

**GitHub.** Matt invites you to the repository: on GitHub, `bEENZ11/business-operations` → Settings → Collaborators → Add people. Accept the invite from your email.

**Anthropic (the AI).** The bots run on Claude. The simplest setup is for Matt to invite you to the Anthropic Console organisation (console.anthropic.com → Settings → Members), so we share one bill. Then create **your own** API key under API keys, rather than sharing Matt's, so each of us can see our own spend and a key can be switched off on its own if it ever leaks. Set a monthly spend limit for the organisation under Limits; £10 to £20 is plenty while we build.

Keep your key in a password manager. Never paste it into a chat, an email, a screenshot or a commit.

## 2. Install the basics

- **Node.js 22.22 or newer** from nodejs.org (check with `node -v`).
- **Git** (on a Mac, running `git --version` in Terminal offers to install it).
- **Claude Code**, optional but recommended. It reads `CLAUDE.md` in the repository, so it already knows the project and the ground rules.

## 3. Get the code

In Terminal:

```bash
git clone https://github.com/bEENZ11/business-operations.git
cd business-operations
git checkout business-ops-base
npm ci
```

`business-ops-base` is our working branch. `main` is behind it for now.

## 4. Add your settings

```bash
cp .env.example .env
openssl rand -hex 32
```

Open `.env` in a text editor and:

1. Paste your Anthropic key after `ANTHROPIC_API_KEY=`.
2. Paste the long string from `openssl` after `SESSION_SECRET=`.
3. Leave `DEV_LOGIN=1` as it is.

`.env` is ignored by Git, so it never leaves your computer. Leave the model lines commented out: the defaults are the ones we've agreed (Haiku, Sonnet and Opus).

## 5. Run it

Open two Terminal windows in the project folder:

```bash
npm run dev -w server     # window 1: the API on http://localhost:8787
npm run dev -w web        # window 2: the web app
```

Open **http://localhost:5173**. On the sign-in screen, type any email (say `craig@example.test`), leave the password empty, and click **Continue with just the email above** under "Dev sign-in". You'll meet Quinn, the Chief of Staff bot. Say hello to check Claude is answering.

Your data (accounts, bots, chats) is stored in the `data/` folder on your own machine. It isn't shared with Matt's copy and is never committed.

## How the bots choose a model

Each bot's **Thinking effort** (in its settings) decides which Claude model it uses:

| Effort | Model | Use it for |
| --- | --- | --- |
| Low | Claude Haiku | High-volume, simple work: the enquiries bot |
| Medium or High | Claude Sonnet | Everyday work: the marketing bot and Quinn, the Chief of Staff |
| Max | Claude Opus | Only the hardest problems |

Quinn stays on Sonnet and can pass a single tricky case (a complaint, a dispute, an unusual quote) to a helper running on Opus, so we only pay Opus prices when it matters.

## Working together

1. Start each piece of work on a new branch: `git checkout -b craig/short-description`.
2. Before pushing, run the checks. They use pretend AI servers, so they need no key and cost nothing:
   ```bash
   npm run typecheck
   npm run test:smoke
   ```
3. Push your branch and open a pull request into `business-ops-base`. The other person reviews it before it's merged.
4. Pick up each other's work with `git checkout business-ops-base && git pull`, then `npm ci` if `package-lock.json` changed.

The ground rules in `CLAUDE.md` apply to everyone: a human approves anything that goes out, no client data or keys in the code, and no new monthly bills until a client is paying us.

## If something goes wrong

- **"Missing env ANTHROPIC_API_KEY"** when the server starts: the key isn't in `.env`, or `.env` isn't in the project's top folder.
- **The bots reply with an error about authentication:** the key was mistyped or has been switched off. Create a new one in the Console.
- **Port already in use:** another copy is still running. Close the other Terminal windows, or restart your computer.
