# AutoPilot UI Recorder

**Record browser interactions. Review locator candidates. Generate Java Playwright or Selenium starter code.**

AutoPilot UI Recorder is a **local-first, Manifest V3 browser extension MVP** for Chrome and Edge. It captures supported browser interactions, derives candidate selectors from element metadata, and generates Java test-code starters.

The project explores a practical automation problem: how can recorded user actions become more maintainable test code without blindly depending on a single brittle locator?

> **Project status: MVP / engineering prototype.** AutoPilot generates starter code; it does not execute the generated tests or replace a complete automation framework. Generated code must be reviewed and adapted to the target application's test architecture.

## At a glance

| Area | Current implementation |
| --- | --- |
| Browser extension | Chrome / Edge, Manifest V3 |
| UI | React, TypeScript, Vite |
| Recording | Supported click, input, and select interactions |
| Locator strategy | Candidate generation from sanitized element metadata |
| Ranking | Optional local Ollama ranking with deterministic fallback |
| Persistence | `chrome.storage.local` |
| Code generation | Java Playwright and Java Selenium starter code |
| Backend | No cloud backend in the MVP |

## How it works

The workflow is intentionally review-driven:

1. **Record** — Start a recording from the extension popup and perform supported actions in the browser.
2. **Extract** — The content script captures action details and relevant element metadata.
3. **Sanitize** — Sensitive values are filtered or minimized before persistence and ranking.
4. **Generate candidates** — The selector engine derives candidate locators for each recorded action.
5. **Rank and review** — The selector-ranking layer uses optional local Ollama ranking; if that request fails or is unavailable, it falls back to deterministic ranking. The user can inspect the recorded steps and selector decisions.
6. **Generate** — Export Java Playwright or Selenium starter code for review and adaptation.

### Component responsibilities

| Component | Responsibility |
| --- | --- |
| React popup | Starts/stops recording, displays recorded steps, supports selector review, and triggers code generation |
| Content script | Captures supported browser interactions |
| DOM extractor and selector engine | Builds minimal element metadata and candidate selectors |
| Sanitizer | Removes or masks sensitive values before storage or ranking |
| Selector-ranking layer | Requests optional local-model ranking and uses deterministic fallback when needed |
| Local storage | Persists recording state and step data using `chrome.storage.local` |
| Java generators | Produce Playwright Java and Selenium Java starter code |

## Engineering decisions and trade-offs

### Keep locator decisions inspectable

The extension derives candidate selectors rather than treating a single generated locator as unquestionable. The user can review selector choices before exporting code. This supports engineering review, but it does not guarantee that a selected locator is stable or semantically correct in every target application.

### Keep model ranking optional

The selector-ranking layer can use a locally running Ollama model. A deterministic fallback is available when the local model request fails or is unavailable. This keeps the basic workflow from depending entirely on a model service.

### Generate starter code, not a complete test framework

The generated Java is intended as a starting point. Application-specific assertions, fixtures, test data management, waits, environment configuration, reporting, and CI/CD integration remain the responsibility of the consuming test project.

### Minimize captured data

The documented MVP behavior avoids collecting full-page HTML or full DOM snapshots. Password values are not collected, hidden input values are ignored, and URL query strings are dropped by default. See [Privacy Notes](docs/privacy.md) for the documented behavior and boundaries.

## Technology

- **Browser extension:** Chrome / Edge, Manifest V3
- **Frontend:** React, TypeScript, Vite
- **Persistence:** `chrome.storage.local`
- **Optional local model:** Ollama
- **Generated code targets:** Java Playwright and Java Selenium

## Build and load the extension

### Prerequisites

- Node.js 18 or later
- npm 9 or later
- Chrome or Edge

### Build

Run the following from the repository root:

```bash
cd extension
npm install
npm run build
```

The build creates the extension bundle under `extension/dist`.

### Load unpacked

1. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
2. Enable **Developer mode**.
3. Select **Load unpacked**.
4. Choose the generated `extension/dist` directory.

### Record and generate

1. Navigate to a page you are authorized to test.
2. Open the extension popup and start recording.
3. Perform supported click, input, or select actions.
4. Stop recording from the popup or the page recording control.
5. Review the recorded steps and selector candidates.
6. Generate Java Playwright or Selenium starter code.
7. Inspect and adapt the output in your own automation project.

## Optional local Ollama configuration

Ollama can be used as an optional local selector-ranking service. The deterministic fallback remains available when model ranking cannot be used.

Create `extension/.env.local` using `extension/ollama.env.example` as a reference:

```dotenv
VITE_OLLAMA_ENDPOINT=http://127.0.0.1:11434
VITE_OLLAMA_MODEL=llama3.2:latest
VITE_OLLAMA_TIMEOUT_MS=10000
```

If Ollama rejects the extension origin, review its origin configuration and your local security requirements before changing allowed origins.

## Development commands

Run from `extension/`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Watch-mode development build |
| `npm run build` | Production extension bundle |
| `npm run clean` | Remove the generated `dist` directory |

## Repository guide

```text
.
├── docs/
│   ├── architecture.md
│   └── privacy.md
├── examples/
│   ├── playwright-java/
│   └── selenium-java/
├── extension/
│   ├── src/
│   │   ├── ai/
│   │   ├── background/
│   │   ├── codegen/
│   │   ├── content/
│   │   ├── popup/
│   │   └── shared/
│   ├── manifest.json
│   └── package.json
├── CHANGELOG.md
├── CONTRIBUTING.md
├── SECURITY.md
└── README.md
```

## Current scope and limitations

- This is an MVP with no cloud backend.
- The extension does not execute generated automation tests.
- It does not include a screenshot or video capture pipeline.
- Generated Java is starter code and may need project-specific changes.
- The `examples/` directories are placeholders until tested sample projects are added.
- Selector ranking and candidate visibility do not prove that a locator is stable or semantically correct for every application.

## Documentation

- [Architecture](docs/architecture.md)
- [Privacy Notes](docs/privacy.md)
- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [License](LICENSE)

## Potential next improvements

- Add a verified record-to-generated-code example using a public demo application.
- Add automated tests for Java code generation, including escaping and invalid selector cases.
- Add a CI build check after confirming the workflow runs successfully.
- Document locator-ranking evaluation cases, including ambiguous, duplicate, and unstable candidates.

---

AutoPilot UI Recorder is an experimental tool for accelerating test creation while keeping locator selection and final test quality under engineering review.
