# AutoPilot UI Recorder

**Record browser interactions. Review ranked locators. Generate Java Playwright or Selenium starter tests.**

AutoPilot UI Recorder is a **local-first, Manifest V3 browser extension** for Chrome and Edge. It captures common UI interactions, derives candidate selectors, and generates Java test code to help engineers bootstrap browser automation.

The project explores a practical test-automation problem: **how can recorded user actions become maintainable test code without blindly relying on brittle locators?** It combines metadata-aware selector candidates with an optional local Ollama ranking step, while retaining a deterministic fallback when Ollama is unavailable.

> **Project status:** MVP / engineering prototype. Generated scripts are starting points and require review and adaptation to your application's test architecture. The extension does not execute the generated tests.

## What it does

| Capability | Description |
| --- | --- |
| Browser action recording | Captures click, input, and select interactions. |
| Locator candidate generation | Produces selector candidates from sanitized element metadata. |
| Locator ranking | Supports optional local Ollama ranking and deterministic fallback. |
| Java test generation | Produces starter code for **Playwright Java** and **Selenium Java**. |
| Local-first persistence | Uses `chrome.storage.local`; no cloud backend is part of the MVP. |
| Sensitive-data minimization | Documents password-value exclusion, URL query-string removal, and avoidance of full DOM snapshots. |

## How it works

**1. Record** → **2. Analyze** → **3. Rank** → **4. Review** → **5. Generate**

| Stage | What happens |
| --- | --- |
| **Record** | Capture browser click, input, and select interactions. |
| **Analyze** | Sanitize recorded metadata and generate candidate locators. |
| **Rank** | Use optional local Ollama ranking or deterministic fallback. |
| **Review** | Inspect recorded actions and locator selections. |
| **Generate** | Export Java Playwright or Selenium starter code. |

**Output:** Review and adapt the generated code in your automation framework.

*See [Architecture](docs/architecture.md) for the detailed design.*

## Engineering decisions and trade-offs

### 1. Make locator decisions inspectable

A recorder that emits selectors without explanation is difficult to trust or maintain. AutoPilot UI Recorder surfaces locator candidates and ranking information for review before code generation. Engineers remain responsible for validating selector stability in their target application.

### 2. Keep AI optional

The local Ollama integration is an **optional ranking aid**, not a hard dependency. Deterministic ranking preserves a usable path when a model is unavailable or times out. This avoids making a routine test-bootstrap workflow wholly dependent on an LLM.

### 3. Generate starter code, not a completed framework

The extension exports Java Playwright/Selenium code for further adaptation. It does **not** replace a project's assertions, fixtures, test data strategy, execution environment, or CI/CD design.

### 4. Minimize recorded data

The MVP is designed to work without full-page HTML or DOM snapshots. Password values are not collected, URL query strings are dropped by default, and recorded metadata is sanitized before persistence. Review [`docs/privacy.md`](docs/privacy.md) for the documented privacy behavior and limitations before using the extension on sensitive applications.

## Technology

- **Browser extension:** Chrome/Edge, Manifest V3
- **Application:** TypeScript, React, Vite
- **Persistence:** `chrome.storage.local`
- **Optional local model:** Ollama
- **Generated targets:** Java Playwright and Java Selenium

## Get started

### Prerequisites

- Node.js 18+
- npm 9+
- Current Chrome or Edge browser

### Build

```bash
cd extension
npm install
npm run build
```

### Load the extension

1. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
2. Enable **Developer mode**.
3. Select **Load unpacked**.
4. Choose the generated `extension/dist` directory.

### Record and generate

1. Navigate to a page you are authorized to test.
2. Open the extension popup and start recording.
3. Perform supported actions: click, type into inputs, or choose select options.
4. Stop recording from the popup or floating page badge.
5. Review recorded steps, selector decisions, and displayed confidence information.
6. Generate **Playwright Java** or **Selenium Java** code.
7. Copy, inspect, and adapt the output to your automation project.

> **Demo evidence to add:** a short screen recording showing one test flow and the corresponding generated Java output. Only publish recordings and data from public/demo applications.

## Optional Ollama configuration

Selector ranking can use a locally running Ollama model. Without Ollama, the documented workflow uses deterministic ranking.

Create `extension/.env.local` using `extension/ollama.env.example` as the starting point. Supported Vite environment variables:

```dotenv
VITE_OLLAMA_ENDPOINT=http://127.0.0.1:11434
VITE_OLLAMA_MODEL=llama3.2:latest
VITE_OLLAMA_TIMEOUT_MS=10000
```

If Ollama responds with HTTP 403 due to origin restrictions, configure `OLLAMA_ORIGINS` with the extension origin and restart Ollama. Follow your local security requirements before widening allowed origins.

## Development commands

Run from `extension/`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Watch-mode development build |
| `npm run build` | Production extension bundle in `extension/dist` |
| `npm run clean` | Remove `extension/dist` |

## Repository guide

```text
.
├── docs/
│   ├── architecture.md       # Documented design
│   └── privacy.md            # Privacy behavior and boundaries
├── examples/
│   ├── playwright-java/      # Example area (currently documented as placeholder)
│   └── selenium-java/        # Example area (currently documented as placeholder)
├── extension/                # Extension source and build configuration
├── CHANGELOG.md
├── CONTRIBUTING.md
├── SECURITY.md
└── README.md
```

## Current limitations

- MVP scope: **no cloud backend**.
- **No in-extension automation execution engine**.
- **No screenshot/video capture pipeline**.
- Generated Java code is **starter code** and may require project-specific corrections or enhancements.
- The `examples/` directories are described as placeholders in the currently published README; they should not be presented as validated end-to-end demos until populated and tested.

## Documentation

- [Architecture](docs/architecture.md)
- [Privacy](docs/privacy.md)
- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md)
- [Code of conduct](CODE_OF_CONDUCT.md)
- [Security](SECURITY.md)
- [MIT license](LICENSE)

### Code Generator Verification

The Java Playwright and Selenium generators were evaluated
using 13 source-level checks with synthetic recorded actions.

**Results:** 9 passed, 4 failed.

The report documents verified functionality, identified
limitations, and recommended improvements.

[View Verification Report](docs/verification/VERIFICATION_REPORT.md)

## Suggested next improvements

- Add a real **record-to-generated-code demonstration** using a public demo site.
- Publish tested Playwright Java and Selenium Java sample outputs.
- Add automated build checks and a CI badge **after** a working workflow exists.
- Document locator-ranking evaluation cases, including ambiguous and unstable selectors.

---

**AutoPilot UI Recorder is an experimental tool for accelerating test creation while keeping locator selection and final test quality under engineering review.**
