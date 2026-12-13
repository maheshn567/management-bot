# Management bot: receptionist chatbot POC

A chat widget you can embed on any page of a company website. It acts like a receptionist:
- greets the visitor, adapting to the page they're on
- answers questions from the page's knowledge, with guardrails
- asks 7 quick card questions (tap, type or speak)
- shows an estimated AI-readiness level and the services that fit
- collects contact details, only with consent

See `DESIGN-BRIEF.md` for the screens and flows, and `DEMO.md` for a walkthrough. Knowledge files are explained in `knowledge/README.md`.

## You need
- Node.js 23.6 or newer (it runs TypeScript directly)
- **An Anthropic API key** for real AI answers. Without one, run it in `mock` mode: the cards, discovery, result and handoff all work, and only free-text answers are canned.

## Run it
Once: `cp .env.example .env`, then add your key to `ANTHROPIC_API_KEY` (or set `LLM_BACKEND=mock`) and set `COMPANY_NAME`.

Start both parts with one command from the repo root, and stop both with Ctrl+C:
```bash
./start.sh
```

Or by hand, in **two terminals**, because each command keeps running:
```bash
# Terminal 1: the chat server (http://localhost:8787)
cd server && npm install && npm start

# Terminal 2: the demo pages (http://localhost:5173)
cd demo && npm install && npm run dev
```
Demo pages: `http://localhost:5173/?page=home` and `http://localhost:5173/?page=article`. The article page has a switch to pick a test article (or open `?page=article&article=<file name without .md>`). Each article starts a new conversation.

## Make it yours
| What | Where (not committed) |
|---|---|
| Company name in the bot | `COMPANY_NAME` in `.env` |
| Company name in the demo pages | `VITE_COMPANY_NAME` in `demo/.env.local` |
| Real service copy, levels and reasons | `knowledge.local/` (same file names as `knowledge/`) |
| Brand colours | any `.css` file in `demo/src/brand/` that sets the `--c-*` variables |

## AI backends (`LLM_BACKEND`)
| Value | Use |
|---|---|
| `anthropic-api` | Default. Real answers using your API key. |
| `mock` | No AI and no key. Good for UI and flow work. |
| `claude-cli` | Only for local testing on a developer's machine with Claude Code logged in. Runs `claude -p` with no tools. Not for anything other people use. |

## Tests
```bash
cd server && npm test      # unit tests (sample knowledge)
cd server && npm run eval  # guardrail checks against the configured AI backend
```

## Don't
- Commit `.env`, `demo/.env.local`, `knowledge.local/`, `demo/src/brand/` or `data/`. They're gitignored for a reason.
- Paste API keys anywhere else.
