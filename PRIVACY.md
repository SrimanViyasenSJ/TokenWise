# Privacy and controls

TokenWise starts disabled. Enabling a site requests an optional HTTPS origin for that site. The scripting permission registers a top-frame adapter. Storage keeps local preferences and alarms trigger housekeeping. No broad all-sites access is requested.

The adapter reads rendered user and assistant messages, the conversation path identifier, a visible model selector and the supported prompt editor. This includes old messages displayed when a chat opens. It does not inspect network requests, session cookies, passwords or other form fields. No analytics, text or telemetry is sent to an external service. Clipboard copy, file export and pasting into a provider are user actions.

Drafts and rendered messages are processed in memory, including a per-tab comparison cache. Stored data includes site, model, timestamps, role, token counts, hashed identifiers, SHA-256 fingerprints, sampled hashed terms, repeated-content flags, preference categories and editing metrics. Task names, ratings, durations, budgets and prices are also local. Unsalted fingerprints can reveal matches and short strings can be guessed. Anyone with access to the browser profile could inspect the database.

Raw retention is off by default. Enabling it stores newly observed message text unencrypted for extractive handoffs. Disabling it removes retained text during settings cleanup. JSON backups can contain this text. Protect exported files yourself. CSV omits message bodies. Import replaces analytics after confirmation and strips raw content when retention is disabled.

Pause from the popup or Settings. Resuming can capture visible history from the paused period. Disable a platform to release access. Retention defaults to 90 days and runs at startup, preference changes and roughly every 12 hours. It covers dated messages and optimization history. Tasks lose deleted messages and disappear when empty. Configuration and category feedback persist until cleared.

Delete individual records in Conversations. Delete all data in Settings disables tracking and clears analytics and preferences. Files already exported, clipboard contents and the provider's chat history remain outside TokenWise. Remove the extension through Chrome to remove its local storage.
