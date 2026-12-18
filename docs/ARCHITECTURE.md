# Architecture

Vite builds two HTML entries and an ES module background worker, followed by a single isolated content IIFE. This avoids remote code and module imports in content scripts. Model ranks, fonts, icons and scripts ship locally.

1. Preferences are validated with Zod. The worker reconciles registered scripts with optional permissions on installation, startup and setting changes.
2. The adapter observes mutations and navigation. Raw text goes through extension messaging to the worker. Sender ID, frame, site, permissions, tracking state and request shape are checked. A second preference check precedes message persistence.
3. The worker extracts counts, fingerprints and rule signals. Conversation IDs hash provider and path. Message IDs hash that key with role and DOM identity. IndexedDB read-write transactions upsert by identity, match applied drafts and refresh aggregates.
4. Dexie version 1 defines messages and optimizations. Version 2 adds conversations, dailyStatistics, tasks, prices, budgets and feedback. Message indexes cover conversation, timestamp and hash. Restore validates the versioned payload and rebuilds aggregates in one transaction. Invalid duplicate keys roll back.
5. Dexie live queries feed React. Detection and recommendation views derive from the current range and feedback. This avoids stale findings after edits or deletion. Demo writes update an independent in-memory dataset.
6. A future sync adapter could consume validated snapshots with opt-in and conflict handling. The handoff function accepts messages and returns editable text, providing a boundary for a future summary provider.
