# Dayleaf v0.11.23 — audited public source edition

This update tracks the January 2 live v66 application code, including the glossy emerald redesign, Ask, redesigned learning profiles, audio controls and logo favicon. The live website is unchanged. This public edition deliberately omits private design reference artwork, tutorial videos, unverified redistribution assets, proprietary account-authentication bridge, model weights, bundled speech/OCR runtime and learner data. Device speech, the original source-based lesson and local Ask routes stay available. The four study profiles use neutral open-source botanical artwork rather than the character illustrations of the hosted edition. No new private account or API is required.

The Dayleaf name and original logo are included as the owner-authorized identity of this project; MIT applies to the original application code, not a separate licence for trademarks or third-party assets. See THIRD-PARTY.md.

## Preview-only validation

This branch is an audited public preview, not a replacement for the last stable repository release. Run `npm run test:current` for the five current-release smoke tests (all passed). Current automated checks covered 51 scripts and 260 HTML/service-worker/manifest references; no missing CSS asset references. A browser preview opened Today, Library, Schedule, Progress and Play and returned the labeled built-in practical guide for an example client-acquisition question in Ask. No broken visible image was observed in those pages. This browser test used synthetic local QA data, not personal learner records.

The complete retained older test suite plus these smoke tests reported 427 tests: 356 passed, 62 failed, 9 skipped. Its failures include superseded 0.9.9 layout assertions, changed feature selectors and loopback relay tests that could not run in the restricted verification environment. Do not interpret this as full production readiness. Full accessibility, mobile, model integrations, audio rendering and cross-device data synchronization were not verified on this candidate. Keep the stable main branch until the legacy failures are reviewed.
