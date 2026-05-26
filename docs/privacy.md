# Privacy Notes (MVP)

- Full page HTML is not collected.
- Full DOM snapshots are not collected.
- Raw input values are not collected by default.
- Password values are never collected.
- Hidden input values are ignored.
- URL query strings are dropped by default; origin + path are stored.
- Only sanitized element metadata and candidate selectors are used.
- AI integration is optional and isolated behind a mock interface in MVP.
- No cloud AI call is implemented in this version.
- Optional local Ollama calls may be used for selector ranking when enabled.
