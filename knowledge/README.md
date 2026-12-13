# Knowledge files

The bot answers only from these files.

- `articles/<page-id>.md`: one file per article page. The sample article is original POC content.
- `services.md`, `home.md`, `offerings.json`, `levels.json`, `reasons.json`: **placeholder sample content**, so the POC runs anywhere.

Real company copy goes in `../knowledge.local/` with the same file names. That folder is gitignored and never committed. When a file exists there, the server uses it instead of the sample here.
