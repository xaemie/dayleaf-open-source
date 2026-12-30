# Day Leaf v0.8.3 — public source edition

- Direct reading from EPUB/PDF bookshelf covers.
- Original locally embedded cover art and first-page PDF previews; readable fallback when no cover exists.
- Full available title, subtitle and all credited authors; metadata remains editable when printed cover differs.
- EPUB reading order, skipped blank/image-only sections and safe text extraction.
- Original PDF page display including scanned pages, local zoom and page navigation.
- Saved positions, notes, text size and existing study records preserved.

Private full-edition integration: 395 tests passed. Public-source edition: 391 passed, 9 explicitly skipped tests for intentionally excluded full-edition assets and natural-voice functionality; zero failures. Independent browser checks of the private full edition used original synthetic EPUB/PDF fixtures for direct opening, cover-first recovery, named entities, scanned PDF pages, zoom and resume.

Known limitations: EPUB images and complex layouts are not recreated in the text reader; protected/corrupt books may not read; some metadata is missing or inaccurate; PDF display depends on supported rendering and device memory. External providers and real-user beta results remain unverified. Original Day Leaf source is licensed under MIT; included third-party components retain their separate licences. This public edition has automated and loopback HTTP verification, not a separate real-browser/device test.

Public edition excludes automatic OCR and speech transcription runtimes. Original scanned PDF pages and manually attached notes/transcripts continue to work.
