# Knowledge files

The bot answers only from these files.

- `articles/<page-id>.md`: one file per article page. Test articles:

  | File | Source | Licence |
  |---|---|---|
  | `ai-agents-for-business.md` | Written for this POC | Same as this repo |
  | `intelligent-agents.md` | Wikipedia, "Intelligent agent" (adapted) | CC BY-SA 4.0: keep the credit line, and adaptations stay CC BY-SA |
  | `uk-ai-playbook-principles.md` | AI Playbook for the UK Government, Principles section | Open Government Licence v3.0: keep the credit line |

  Only add articles you're allowed to republish. Anything else goes in `../knowledge.local/articles/` (never committed). The demo page lists both folders.
- `services.md`, `home.md`, `offerings.json`, `levels.json`, `reasons.json`: **placeholder sample content**, so the POC runs anywhere.

Real company copy goes in `../knowledge.local/` with the same file names. That folder is gitignored and never committed. When a file exists there, the server uses it instead of the sample here.
