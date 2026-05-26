# AutoPilot UI Recorder

AutoPilot UI Recorder is a local-first browser extension that records UI actions and generates Java automation scripts for Playwright and Selenium.

It is designed as an MVP for fast test bootstrap: record user interactions, inspect selector quality, then export starter automation code.

## Highlights

- Manifest V3 Chrome/Edge extension
- Records click, input, and select actions
- Sanitizes metadata before persistence
- Generates selector candidates per step
- Ranks selectors with optional local Ollama support
- Falls back to deterministic ranking when Ollama is unavailable
- Generates Java code for Playwright and Selenium

## Tech Stack

- TypeScript
- React
- Vite
- Chrome Extension APIs (Manifest V3)
- chrome.storage.local for local persistence

## Repository Layout

```text
.
|-- docs/
|   |-- architecture.md
|   `-- privacy.md
|-- examples/
|   |-- playwright-java/
|   `-- selenium-java/
|-- extension/
|   |-- manifest.json
|   |-- package.json
|   |-- popup.html
|   `-- src/
`-- README.md
```

## Prerequisites

- Node.js 18+
- npm 9+
- Chrome or Edge (latest stable)

## Quick Start

1. Install dependencies:

```bash
cd extension
npm install
```

2. Build the extension:

```bash
npm run build
```

3. Load the unpacked extension:

- Chrome:
  1. Open chrome://extensions
  2. Enable Developer mode
  3. Click Load unpacked
  4. Select extension/dist

- Edge:
  1. Open edge://extensions
  2. Enable Developer mode
  3. Click Load unpacked
  4. Select extension/dist

## Development Commands

From extension/:

```bash
npm run dev
```

Builds in watch mode for iterative development.

```bash
npm run build
```

Creates a production extension bundle in extension/dist.

```bash
npm run clean
```

Removes extension/dist.

## Usage Flow

1. Open your target web page.
2. Open the extension popup and start recording.
3. Interact with the page (click/input/select).
4. Stop recording from popup or the floating page badge.
5. Inspect selector decisions and confidence per step.
6. Generate Playwright Java or Selenium Java output.
7. Copy generated code and adapt it to your test framework.

## Optional Local Ollama Integration

Selector ranking can call a local Ollama server. If unavailable, the app automatically uses deterministic fallback ranking.

Supported Vite environment variables:

- VITE_OLLAMA_ENDPOINT (default: http://127.0.0.1:11434)
- VITE_OLLAMA_MODEL (default: llama3.2:latest)
- VITE_OLLAMA_TIMEOUT_MS (default: 10000)

Create extension/.env.local from extension/ollama.env.example and adjust values as needed.

If you receive Ollama HTTP 403, whitelist your extension origin in OLLAMA_ORIGINS and restart Ollama.

PowerShell example:

```powershell
$env:OLLAMA_ORIGINS="chrome-extension://<your_extension_id>"
```

Bash example:

```bash
export OLLAMA_ORIGINS="chrome-extension://<your_extension_id>"
```

## Privacy and Safety Notes

- Full HTML or full DOM snapshots are not collected.
- Password values are never collected.
- URL query strings are dropped by default.
- Only sanitized metadata and selector candidates are stored.

See docs/privacy.md for details.

## Current Limitations

- MVP scope only, no cloud backend
- No in-extension automation execution engine
- No screenshot or video recording pipeline
- Generated Java code is starter output and may require project-specific tuning

## Documentation

- Architecture: docs/architecture.md
- Privacy: docs/privacy.md
- Example placeholders: examples/playwright-java and examples/selenium-java
- Changelog: CHANGELOG.md

## Contributing

See CONTRIBUTING.md for setup and contribution workflow.

## Code of Conduct

Please review CODE_OF_CONDUCT.md before participating in discussions or pull requests.

## Security

See SECURITY.md for responsible disclosure guidelines.

## License

This project is licensed under the MIT License. See LICENSE.
