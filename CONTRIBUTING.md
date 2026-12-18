# Contributing

Use Node.js 22.20 and npm ci. Run npm run dev for the isolated UI. Build and load dist/ to test Chrome APIs. Keep provider selectors in src/adapter.ts, processing independent of React and storage updates transactional.

Use synthetic fixtures without personal conversations, tokens, cookies or account identifiers. Changes to permissions, data retention or estimate semantics should include privacy and documentation updates. Add a regression test for each fixed failure.

Before submitting, run npm run format, npm run lint, npm run typecheck, npm run test, npm run build and npm run e2e. Review screenshots and the staged diff. Keep generated builds, browser profiles and local exports out of Git.
