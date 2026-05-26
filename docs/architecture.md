# Architecture (MVP)

AutoPilot Recorder is a local-only browser extension MVP with no backend.

## Components

- Popup UI (React): controls recording, displays steps, inspects selectors, generates Java scripts.
- Content Script Recorder: captures click/input/select actions on regular pages.
- Selector Engine: creates candidate selectors in priority order.
- Sanitizer: removes or masks sensitive values before persistence or AI ranking.
- AI Layer (Mock): deterministic ranking via `MockAIClient` behind an interface.
- Storage: `chrome.storage.local` stores recording state and step list.
- Codegen: generates Playwright Java and Selenium Java scripts.

## Data Flow

1. User starts recording from popup.
2. Content script receives start message and records supported events.
3. Event data is transformed to minimal metadata + selector candidates.
4. Metadata is sanitized and stored in `chrome.storage.local`.
5. User inspects steps in popup; AI ranker picks a best selector per step.
6. Popup generates Java output from inspected steps.
