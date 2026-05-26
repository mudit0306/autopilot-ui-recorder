# Contributing to AutoPilot Recorder

Thanks for your interest in improving AutoPilot Recorder.

## Development Setup

1. Install Node.js 18+ and npm 9+.
2. From extension, install dependencies:

```bash
cd extension
npm install
```

3. Build once before loading unpacked extension:

```bash
npm run build
```

4. Load extension/dist in Chrome or Edge developer extensions page.

## Local Development Flow

Use watch mode while iterating:

```bash
cd extension
npm run dev
```

Then reload the unpacked extension in the browser after updates.

## Coding Guidelines

- Keep changes scoped and minimal.
- Preserve privacy-first behavior in recorder and sanitizer paths.
- Add or update docs when behavior changes.
- Prefer explicit names over terse abstractions.

## Pull Request Checklist

- Build passes locally with npm run build in extension.
- README and docs are updated if user-facing behavior changed.
- No secrets, tokens, or private URLs are committed.
- Generated output samples are sanitized.

## Reporting Issues

Please include:

- Browser and version
- Steps to reproduce
- Expected result
- Actual result
- Console errors if any
