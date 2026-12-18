# TokenWise

TokenWise is a local Chrome extension for understanding how much text you send to AI assistants and how much they return. Long chats, copied code and repeated instructions can be hard to compare across sites. TokenWise estimates visible tokens, highlights recurring patterns and lets you review a shorter prompt before sending it yourself.

![TokenWise analytics with synthetic data](docs/dashboard.png)

## Get started

Use Node.js 22.20 or later in the Node 22 line and npm. In PowerShell, use `npm.cmd` if script execution is disabled.

```sh
npm install
npm run build
```

1. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, then select the **dist/** directory containing manifest.json. If using TokenWise.zip, extract it first and select its root.
2. Choose **Enable** for an individual site in the onboarding tab and grant the matching host permission. Refresh existing chat tabs if needed. The extension starts with no sites selected.
3. Open a conversation on chatgpt.com, claude.ai or gemini.google.com. The counter follows the draft. **Optimize** opens a review panel. Apply only after checking the changes. Undo is available while the applied draft is intact.
4. Pin TokenWise for quick access to today's estimates, tracking controls and the dashboard. **Explore demo** loads an isolated 30-day sample. Exit to return to your records.

![Popup with tracking disabled](docs/popup.png)

## Workflows

- **Overview and Usage Analytics** compare visible input and output, daily patterns, models and platforms. Date filters use local first observation time. Weekly comparison always uses two trailing seven-day windows.
- **Conversations** supports search, numeric filters and sorting. Open an ID to select messages for a task, rate the outcome or prepare a handoff. The summary template works without saved text. Excerpts require prior opt-in. Task names can contain personal information.
- **Token Waste and Recommendations** expose evidence and uncertainty. Mark a finding intentional or dismiss an entire category. Use Reset feedback to reconsider previous decisions.
- **Prompt Optimizer** works independently. The standalone editor stays ephemeral. **Savings** separates potential reductions, accepted in-page edits and edits later matched to visible submissions.
- **Budgets** supports daily, weekly, monthly, per-site daily and monthly cost limits. Select alert thresholds for a toolbar badge. The badge title lists the latest crossings. Use Settings to enter API prices and exchange rates. Review cost limits when changing currency.
- **Settings** controls theme, widget position, similarity threshold, score weights, retention, backups and deletion. See [privacy](PRIVACY.md).

## Development

| Command | Purpose |
| --- | --- |
| `npm install` | Install dependencies. Use npm ci to reproduce the lockfile. |
| `npm run dev` | Vite dashboard preview at the printed local URL. Use demo mode. The preview has a separate browser origin without extension APIs. |
| `npm run typecheck` | Strict TypeScript |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm run test` | Vitest, Testing Library and IndexedDB tests |
| `npm run build` | Production dashboard, popup, service worker and content script in dist/ |
| `npx playwright install chromium` | Install the Chromium test browser |
| `npm run e2e` | Run against the most recent build and capture screenshots |
| `npm run zip` | Rebuild and package TokenWise.zip with manifest at its root |

Reload the unpacked extension and refresh chat tabs after rebuilding. No server, account, hosted code, telemetry or API key is required at runtime.

## How it works

```mermaid
flowchart LR
  A[Opted-in chat DOM] --> B[Site adapter and shadow widget]
  B -->|Validated messages| C[MV3 service worker]
  C --> D[Local tokenizer and fingerprints]
  D --> E[(Dexie IndexedDB)]
  E --> F[React dashboard and popup]
  F --> G[Chrome local preferences]
  G --> C
  H[Isolated demo] --> F
```

Vite builds React, strict TypeScript, Tailwind CSS, a local shadcn-style Button using Radix Slot and CVA, Lucide, Recharts and Framer Motion. IndexedDB holds message metrics, conversation and daily aggregates, optimization history, prices, budgets, tasks and feedback. Preferences use chrome.storage.local. Findings are computed for the selected period.

- **src/** contains entry points, adapters, database, engines and views. **public/** contains the MV3 manifest and icons. **scripts/** packages releases.
- **tests/** contains unit and integration suites, DOM fixtures and Playwright flows. **docs/** contains screenshots and implementation guides.

## Measurement limits

js-tiktoken encodes visible GPT text locally for recognized model labels. Other labels use a lower-confidence byte estimate. The app cannot infer hidden instructions, retries, caching, reasoning, attachment costs, prior context actually resent or billed usage. API-equivalent amounts use user-selected prices. Fixed subscriptions may be unaffected. See [estimation](docs/TOKEN_ESTIMATION.md), [optimization](docs/OPTIMIZATION_ENGINE.md) and [scoring](docs/SCORING.md).

## Known limitations and roadmap

The three site adapters have fixture coverage. Live interfaces, localized selectors, remote model names, native permission prompts and rich editors still require verification. Existing visible history is dated when first observed. Virtualized history, branch changes, interrupted streams and chats without stable URLs may yield incomplete counts. Reloading a deleted conversation while tracking is enabled can record it again. Long imports and large analytics windows can be slow. Charts display up to 366 days starting at the selected date.

Next milestones are live compatibility checks, more tokenizer coverage, incremental analysis of large archives and optional provider-reported usage imports. Future synchronization or AI-assisted handoffs would require separate consent.

Read [architecture](docs/ARCHITECTURE.md), [adapter notes](docs/PLATFORM_ADAPTERS.md), [testing](docs/TESTING.md), [contribution guidance](CONTRIBUTING.md) and [release history](CHANGELOG.md).
