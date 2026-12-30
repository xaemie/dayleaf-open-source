# Day Leaf launch checklist

Start with a private local-first beta. Keep the free version useful by itself. Save the release source and backups separately. Payments, public hosting changes, public GitHub publishing and external messaging are not included without the owner's approval.

## Product promise
Turn your books, notes and recordings into a study plan that fits your day. Learn at your pace. See your progress. Keep your own copy.

## Costs
- The local website, IndexedDB files, text search, evidence links, prompts, calendar exports and backups need no paid API. The learner needs a device and storage.
- Remote provider accounts, licences, storage, network use and optional model downloads depend on the provider and the learner's environment. Never promise free unlimited generation. Use optional integrations, clear consent and provider-specific limits.
- Use the official, authorised NotebookLM generation routes only. A paid/enterprise account is not enabled by default.
- Google Calendar connection needs a configured OAuth project and user consent. Calendar integration must not silently access an existing account or write unrelated events.
- Background notifications can need a supported operating system, browser permission or a connected calendar. Do not promise delivery while the application is closed.
- Cross-device syncing can use a small self-hosted service; external hosting is optional and may cost money.

## Preflight
- [ ] Run the full automated suite and list actual browser checks with date and version.
- [ ] Restore a synthetic old backup and confirm no files or history are lost.
- [ ] Check phone, tablet, desktop, keyboard and reduced motion.
- [ ] Check provider unavailable, permission-denied and offline recovery.
- [ ] Review third-party library and model licences.
- [ ] Verify that no secrets, live account data or private test files are packed.
- [ ] Complete and record the private learner test in BETA-TEST.md.
- [ ] Get explicit approval before giving real testers access or making a public launch.
- [ ] Publish versioned sources, a short installation guide and accurate feature/permission statuses.
