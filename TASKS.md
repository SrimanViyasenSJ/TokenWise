# TokenWise implementation plan
- [x] Foundation — strict TypeScript, Vite MV3 builds, local database and tests
- [x] Core — opt-in capture, estimation, streaming reconciliation and counter
- [x] Interface — onboarding, popup and analytics
- [x] Intelligence — suggestions, evidence, ranking and scoring
- [x] Advanced — three adapters, tasks, handoff, budgets, prices and portability
- [x] QA — unit, integration, Chromium, layout and release checks
- [x] Release — guides, screenshots, icons and ZIP

## Verification
- Strict typecheck, lint, Vite preview smoke test and production packaging passed.
- 18 Vitest checks and 2 Playwright scenarios passed in Chromium.
- All 22 ZIP entries matched the build output byte for byte.

## Follow-up
- Verify native optional site grants and all three adapters on live sites.
- Profile large archives, improve localized editor detection and calibrate fallback estimates.
