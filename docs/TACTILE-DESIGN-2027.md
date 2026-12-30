> **Historical private-edition document:** This file records full-edition implementation and testing, not features supplied in the public-source edition. This public edition intentionally omits the bundled natural-voice WAV engine, model downloads, Tesseract OCR, Vosk speech transcription, original decorative pictures and tutorial videos. Follow the current [README](../README.md) for installation and feature availability. Device speech, editable script downloads, PDF/EPUB reading, notes, imported transcripts and written guides remain available. Do not follow historical setup steps for excluded components.

# Dayleaf · Tactile studio design direction

Approved December 30, 2026, for January 2027. The goal is a calm tactile study studio, not a dashboard filled with decoration. The redesign keeps the learning engine, existing data model, 15 games, all 15 appearance worlds, source selection, offline files, audio and scheduling behavior.

## Material and layout
- Shared matte canvas, profile-specific full-face materials and meaningful raised artwork; no added texture behind long reading passages.
- Slim 30px navigation faces, smaller everyday action faces and a clear primary action. Keep target areas at least 44px where possible, keyboard focus visible and large text mode usable.
- One font family per appearance, quiet text hierarchy, consistent columns, no decorative animation when idle. Respect reduced motion and forced colors.
- Desktop and mobile: one reading order, natural wrap, no hidden primary actions or invented progress.

## Areas
- Opening quiz and results: four actual answers, progress tied to quiz, appearance sample and profile-specific artwork.
- Today: direct next lesson, borderless hero, chronological timeline and honest daily study target.
- Library: recognizable material types, source readiness, clean shelf-style list, search and multiple references.
- Learn now and Schedule: step-based flow, selected-reference count, preserved Back settings, calm calendar and agenda.
- Lesson/audio: true source evidence and runtime, distinct recording mode artwork, elapsed processing time, actual recording controls and recovery.
- Progress, practice, knowledge map: genuine completed study, meaningful feedback and source-linked ideas; no invented scores.
- Play and Learn: 15 genuine games; show the most relevant first and use visual material modes that explain the game.
- Settings: preserve privacy, backup and device controls; simple disclosures, one meaningful primary action.

## Artwork plan
The existing actual generated profile cutouts, landscapes and lesson pictures remain in the app. The image generator was temporarily rate-limited during this implementation, so no new generated raster artwork is claimed. New vector symbols are native code artwork and can be replaced or supplemented by purpose-specific optimized transparent 3D images after generation is available. Avoid text, logos, animals, raindrops, noisy objects and fake photographic source covers. Maintain the profile materials: Explorer glass/prism/obsidian; Planner jade/metal/wood; Maker ink/leather/paper; Storyteller book/silk/embroidery; Original pearl/porcelain/pressed leaves.

Documented performance results are in AUDIO-PERFORMANCE.md. Current visual edits do not claim improved speech speed or new external capabilities.

## Validation of v0.7.8
All 366 automated tests passed. Managed browser: checked the redesigned desktop Today, Library, Schedule, Progress, onboarding/results, settings, and Play & Learn; verified the 30px navigation faces and invisible hit areas in Emerald Glass; successfully created an instant lesson, answered a real source-based game question and generated and saved a 2.81-second continuous solo audio. Responsive browser preview used 390px and 768px embedded viewports, including mobile library, lesson wizard and audio, tablet calendar, progress and profile result. Corrected an empty tablet schedule column and checked that both panels fill the available lane. No claim of testing every feature on a physical device or every possible profile combination. New generated art remains pending until image generation becomes available, with an existing scheduled continuation.

## 0.7.9 material search alignment
The Library search now uses a fluid grid at desktop widths, with a centered icon and coordinated Add/Plan action. It expands across the tablet and uses separate rows on narrow phones. The higher-specificity scoped selectors prevent older world layouts from adding excessive gaps or stretching controls. No search/filter logic or stored material was changed.
Desktop managed preview: all three controls aligned within 0.01 CSS px; synthetic query, highlighted passage, no-match and clearing passed. All 366 existing automated tests passed.

## 0.8.0 bookshelf and reading room
- The existing material shelf displays actual content as tactile books/files with a distinct finish for each of the 15 style worlds. Search remains a readable excerpt list; clearing search returns to the bookshelf. Group tools, filters, source actions and saved lessons are retained.
- Reading room is a separate Library tab. Read EPUB text directly from a local original in OPF spine order; read extracted text from PDFs, Word documents and notes. Navigate between sections and pages, adjust type size, save one short note per page and resume the saved place. The reader does not execute imported scripts or fetch remote resources.
- EPUB reader supports original local archives up to 128 MB, with bounded entries. Complex layouts, illustrations, protected EPUBs and missing text remain unsupported; text reading does not pretend to reproduce a book's original design. Other file types show available extracted text with an explicit limitation.
- Browser QA: bookshelf click/search/clear, no horizontal overflow on 390px and 768px frames. Synthetic EPUB fixture used for actual local reading verification. 375 automated tests passed.

## 0.8.1 authentic book covers
- Display real embedded EPUB raster covers in original proportions, using explicit package metadata or cover guide. For PDF, show the actual first page, labelled in the shelf. Unsupported or absent cover images leave the existing themed file binding.
- Thumbnails are decoded locally, resized to at most 480px on the long edge and loaded only for visible/nearby shelf cards. No external fetch, no private material in public assets, bounded memory cache, released object URLs. The reading room also uses the exact same thumbnail.
- Verified real synthetic EPUB raster, PDF first page and coverless fallback in managed preview. Tests include EPUB3/EPUB2 cover selection, safe archive lengths, raster limits, guide reference and no external cover guessing.

## 0.8.2 full book details
- Full EPUB metadata with main title, explicitly identified subtitles and all credited authors in display order; PDF title/author via XMP or Info. Learner-corrected cover details take priority if metadata differs from printed wording. No guessed names or cover-image OCR.
- Separate metadata keeps existing titles, original file IDs, notes, linked sessions and reading positions. New EPUB metadata is read on import; PDFs use the already-open extraction document; older materials are locally indexed and cached when their shelf is viewed. Queries also search recovered title/author information.
- Shelf, search, recent materials, source detail and Reading room use full title/author lines; long captions wrap instead of being truncated. Missing author is clearly marked.

### v0.8.3 — Book opening
Local book covers now open the reader itself. The shelf keeps the full original title, authors and cover, with a visible Read book or Continue reading cue. Image-only PDF pages render locally in a responsive reading canvas; EPUB reading advances through empty or unreadable sections rather than stopping on a cover. Material management remains reachable from the reading room. 
