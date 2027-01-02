# Day Leaf

A local-first learning studio for books, notes and recordings. Day Leaf helps you decide what to study next, read your own documents, practise what you have learned and plan lessons without sending your library to a cloud service by default.

> Public source edition of v0.9.9. The private edition is maintained separately.

## Try Day Leaf

- [Open the live learning studio](https://dayleaf-study-studio.gardenelephant6.chatgpt.site/) — the hosted application.
- [See the newer public code preview (v0.11.23)](https://github.com/xaemie/dayleaf-open-source/tree/v0.11.23-public-preview) — a separate audited preview branch. See its [release notes](https://github.com/xaemie/dayleaf-open-source/blob/v0.11.23-public-preview/RELEASE-v0.11.23.md) for differences from the hosted studio and test status. The stable main branch remains v0.9.9.

## Get started

1. Extract or clone the approved source release.
2. Install Node.js 20 or later.
3. In the project folder run `npm start`.
4. Open http://127.0.0.1:4173 in your browser.

No npm package installation, account or paid API is needed for the core studio. Open the app once with its files available to install the offline cache. Keep the same browser profile and address; each origin has its own saved library. Save a private backup regularly.

## What works locally

- Personal learning preferences and a themed study space with neatly divided sections, matching study styles and responsive navigation.
- Immersive EPUB and PDF reading, original embedded covers, aligned book cases, complete available title and author metadata, bookmarks, saved reading places and notes.
- Organise files, extract readable text, search passages and prepare source-linked lessons.
- Study schedules, review questions and 15 lesson-related games.
- Editable lesson and NotebookLM prompt preparation, progress views and private backups.
- Device playback where supported. Automatic OCR and speech transcription are not bundled. Import a transcript or written notes; original PDF pages remain readable including scanned pages. External integrations have separate requirements.

Source materials do not always contain readable text. Protected or damaged ebooks may need a readable copy. Metadata may differ from a printed cover; you can correct it. Local teaching templates are not a general-purpose AI model. Review extracted passages and generated guidance.

## Optional connections

External links, calendar and NotebookLM require network access. The manual routes work without enabling provider accounts. Live Google Calendar and enterprise NotebookLM integrations require their own credentials and approval, and have not been tested against a real account. The optional local encrypted progress relay requires separate setup. See the integration docs.

## Privacy

Your imported materials and progress stay in your browser by default. Backups are not encrypted; do not publish or share them. Optional connections only send the information disclosed in their setup. Do not add private study material, logs, tokens or backups to this repository.

## Develop and test

```sh
npm test
npm start
```

The editable browser application is in `dist/`; the Node loopback development server is in `scripts/`. Synthetic tests are in `tests/`. This version's existing local server runs on 127.0.0.1. Never serve learner backups from the web root.

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to report bugs and make changes, [SECURITY.md](SECURITY.md) for private security reports, and [THIRD-PARTY.md](THIRD-PARTY.md) for upstream components.

## Release-specific availability and licence

Original Day Leaf code is offered under MIT. Third-party files retain their own licences; see THIRD-PARTY.md. This edition omits the bundled natural-voice recording runtime and its weights, OCR runtime and speech recognition runtime, and replaces private-edition pictures and carved navigation artwork with simple public-edition illustrations and label graphics. Built-in device speech, script download, imported audio playback and original text guides remain available. It does not offer a downloadable natural-voice WAV.

Day Leaf is an independent project, not affiliated with OpenAI or Google.
