> **Historical private-edition document:** This file records full-edition implementation and testing, not features supplied in the public-source edition. This public edition intentionally omits the bundled natural-voice WAV engine, model downloads, Tesseract OCR, Vosk speech transcription, original decorative pictures and tutorial videos. Follow the current [README](README.md) for installation and feature availability. Device speech, editable script downloads, PDF/EPUB reading, notes, imported transcripts and written guides remain available. Do not follow historical setup steps for excluded components.

# Day Leaf 0.3.4 — multi-file upload queue

123 automated tests pass. The real browser file chooser accepted two text files together, appended a third on a second visit, removed one and added it back. The three files saved in one operation with a shared folder, each with its own title and source text. A second attempt to add two original files skipped the duplicates and kept the existing records. Reload confirmed exactly one copy of each of the three test files. Extraction remains sequential to conserve device memory.

# Day Leaf 0.3.3 — profile choices

122 automated tests pass. On the private local synthetic profile, selected two interests, entered an additional custom interest and accessibility preferences. Verified the prompt preview shared none of them before explicit permission and showed both interests and accessibility settings after opting in. Saved and reopened the profile; all selections, custom text and preferences remained. Existing profiles keep previous free-text interests. Added plain-English accessibility explanation and responsive multi-select chips.

# Day Leaf 0.3.2 — startup flow

All 120 automated tests pass. The branded first paint replaces the old library-loading message. A local boolean records only whether a saved profile exists; IndexedDB remains authoritative. On a separate isolated synthetic browser database, the first visit opened the three-question learning-style quiz, then the optional seven-question assessment, then the editable profile. Saved test profile opened Today's plan directly on reload. An existing synthetic learner's dashboard and saved lessons were separately verified and preserved; no existing learner data was cleared. The clean raised leaves with no drops are retained.

# Day Leaf 0.3.1 visual patch — 29 December 2026

Restored the original dry raised leaf artwork in all three hero leaves and the button sprigs; preserved existing layout, hover motion, and app behavior. Versioned offline cache so the latest artwork replaces prior rain-covered leaves. All 119 tests pass.

# Day Leaf 0.3.0 private beta — 29 December 2026

**119 automated tests pass** (62 pre-existing tests and 57 additional tests). The original Git history, v0.1.0 and v0.2.0 tags and 0.2.1 design were retained. All features and data use the same app database name, version and origin. No real account was connected, real event created, email sent, money spent or tester recruited.

## Real browser checks (private local preview, synthetic data)

- The existing synthetic profile, materials, completed session, old saved lesson and audio from the original migration test remained available on reload after updating to v0.3.0.
- Opted into automatic adaptation and catch-up in Study automation. Created a synthetic lesson dated Monday Dec 28 at 7 a.m. and observed it automatically move to Wednesday Dec 30 at 7 a.m. for 15 minutes, respecting the daily limit and earlier work. Review changes showed the exact explanation. Undo restored Dec 28 and said it would leave the restored date alone.
- Recorded that the missed lesson was confusing and used feedback for future related lessons. Created a Dec 30 session with the same note. Opened it and saw the automatic teaching change, the worked-example instruction in the generated full prompt, suggested 15 minutes, reason and undo control. No existing calendar slot was edited by adaptive teaching.
- Real browser audio recognition: imported a synthetic 4.48-second PCM WAV, selected the separate 40 MB English Vosk model. Initial embedded worker failed to start under the restrictive CSP. Fixed it with an isolated same-origin worker. It recognized “project owners check deadlines the cake shop drax every order”, timed 00:00:00.180–00:00:04.350. Corrected the one word to “tracks”, saved the reviewed timestamped transcript, and searched “deadlines”; it opened the matching local speech evidence. Original recording remained retrievable. Independent native Vosk fallback also produced the same result.
- Real synthetic MP4 video import: the original file remained in the library, duration displayed 00:00:04, dimensions 640 × 360. Current-frame English OCR extracted “CHECK DEADLINES” correctly. Saved a separate timestamped visual note; it was not represented as speech.
- Compared the checked transcript with a synthetic note repeating the claim. Possible agreement displayed both exact sentences, source locations and the explanation. Changed the relationship to “May complement each other” and saved a learner explanation; it was shown as a correction.
- Opened Lesson queue and saw the separate dated statuses for the sample saved file and unfinished lesson. An optional business generation attempt was not sent: the setup page clearly reported that the adapter was disconnected and the manual prompt remained available.
- Google Calendar setup opened with clear scope, separate calendar, client ID requirement, neutral private title choice and local simulation. No Google sign-in or event write was performed.
- Study reminders settings opened and accepted synthetic 5-minute in-app notice plus quiet/rest preferences. No real system notification permission requested or calendar alerts sent; timing, duplicate prevention and quiet hours are automated checks.
- Device settings opened; backup and optional encrypted progress controls were visible. Static preview correctly reported the relay unavailable. Independent tests use real local HTTP clients to exchange only encrypted progress.
- Raised leaf-stroke wordmark loaded; borderless Today's plan had computed transparent background and 0px border. Three separate raised hero leaves and animated button leaves use local transparent assets; desktop, tablet and phone checked using the preview. Mobile/tablet frames are browser emulation, not physical hardware.

## Actual local services versus simulations

- Actual local server start/routing verified, static speech worker isolated in a separate file, notebook and device-sync capability routes disabled by default, and sensitive source/private paths unavailable.
- Nine progress relay tests include two independent real HTTP clients, simultaneous edits, queued recovery, AES-GCM integrity, wrong-key response, deletion/tombstones and denied/disabled paths. Browser UI was checked, but physical device pairing and remote HTTPS hosting remain unverified.
- Eleven NotebookLM adapter tests cover mocked official responses, a real disabled loopback endpoint, duplicate protection, exact-consent validation and ambiguous/failed requests. No real provider call, licence or credentials were used.
- Thirteen Google Calendar/reminder tests cover mock Calendar writes, per-date IDs, free/busy, conflict and ETag safety, deletion confirmation, quiet hours and reminder deduplication. Real Google authorisation and system notification delivery require approval and a test account.
- Ten adaptive tests include limit/clash/lock/undo and prompt behaviour. Eleven media/connection tests cover parsing, metadata, bounded models, connection classification and backup schema. Actual real browser recognition and OCR are verified above.
- Real learners: not recruited. A real beta test cannot be represented by simulated users; see docs/BETA-TEST.md for the consent-based pilot and release gate. No publishing or paying for services.

Re-run `npm test`, `npm start` and use a separate browser profile/test library. The release ZIP excludes browser test records, real user data, account credentials, the optional model and private Site deployment identity. The model is a separate optional asset with licences and checksum.

---

# Dayleaf 0.2.1 checks — 29 December 2026

All 62 tests pass. The three new checks cover decorative leaves and time-of-day artwork, the next lesson and calendar controls for a saved session and the offline image list.

- Reviewed the sample day and a populated plan on the local preview in Chrome. Inspected the desktop layout and responsive frames from 320 to 840 CSS pixels. These were browser checks on one device.
- Hovered over **New session** and used Tab to reach it. Checked the visible focus ring and the three separate animation delays. Switched **Reduce motion** on in an isolated demo and verified that each leaf stayed still on hover. Switched it off and confirmed that the motion returned.
- Opened the morning sample lesson, new session form, device settings, library, schedule and progress. Checked the prompt area, field contrast and button labels.
- The original data format is unchanged. The checks below record the previous release.

## Dayleaf 0.2.0 test results — 29 December 2026

Baseline from Git 8509720: 22/22 original automated tests passed. Existing static app started successfully. Upgraded release: 59 automated Node tests pass (including all 22 baseline), zero failures. Re-run npm test in this repository. Test code covers calendar civil-time logic and DST, exact 300-minute study plan, conflict/quiet-day and lock enforcement, stable occurrence keys including skipped days, source/evidence questions, five prompts and six-source combinations, compact prompts, OCR/PDF archive extraction constituents and fallback, binary byte-preserving backups, additive old format, manual merge conflict choice and unsafe backup rejection, service-worker asset coverage and mocked offline/server-error fallback.

## Actual integrated cloud-browser checks (synthetic data, private local preview)

- New profile: selected Planner from three responses; saved a synthetic profile, added project planning notes and kept data across reload.
- Created Jan 4–22 three-week study plan. 15 weekday meetings, 300/300 minutes, weekend dates empty, review, catch-up and mock exam. Updated preview one slot to 15 min (295 total), locked it, saved and attempted move; protected slot rejected.
- Opened saved date in Studio, reviewed a source-linked audio prompt. Set generation status to Needs action; the whole prompt and source links remained.
- Created source-derived flashcards, short answers, multiple choices and exercises. Wrong answer showed exact source sentence and review due the following day. The report identified the weak concept and source. Map/list navigation was inspected.
- Searched a note for "budget", opened exact passage and saved a bookmark. Bulk imported a synthetic two-page PDF and text image with local OCR enabled. Search "deadline" returned actual text from PDF page 1, image OCR and note. Original files retained. No file sent to provider.
- Selected all 15 dates in the simulated sync, saved snapshot, re-opened: 0 new, 0 changed, 15 unchanged. No external calendar account connected or written.
- Old v0.1.0 archive created with baseline storage module (not reconstructed v0.2 format) restored in upgraded app. Verified legacy profile, note file's original text, saved lesson, Done status and prior newer test data removed on replace.
- Saved a generated synthetic 8-second WAV in the session: actual runtime 0 min 08 sec. Changed speed to 1.25×, sought to 2.73 sec, played, paused, reopened at 2.73 sec and 1.25×.
- Stopped the preview server, reloaded the app from its actual service-worker cache, opened saved audio at the same position, generated three practice questions, answered one correctly and saw due-next-day evidence. Restarted server and reloaded: correct recall 1/1, one completed session, 30 planned minutes remained. This tests loss of the app server; it is not a device airplane-mode test or real external-provider outage.
- Responsive app checks using actual browser frames of 375, 768 and 1440 CSS pixels (content width after scrollbar 360/753/1425). Today and Schedule body scroll widths matched their viewport. Week-plan dialog fit without horizontal overflow at all sizes. Corrected tablet header so logo and navigation occupy separate rows; confirmed visually and measured no overlap. No additional CUA browser app errors observed (extension-related metadata logging was ignored).
- PDFs and notes, OCR, review, profile, schedule, offline and backup flows tested without real content or external service writes.

## Simulated or not fully verified

- Stable calendar sync only simulated; private title/ICS/recurrence/DST validated automatically. Actual external calendar availability, event write, push notification, email or provider API generation not performed.
- Manual provider unavailable path tested with Needs action state; no real provider account access assumed. Visual preferences tested in generated prompts only.
- Automatic OCR used for one PNG; scanned-PDF OCR shares renderer and engine, but not all scanned files and scripts verified. Generic office archive inflation tested, actual all office formats, encrypted PDF, enormous documents, low disk quota, device install, 200% zoom and physical touch are not exhaustively tested. OCR is English-only opt-in.
- Direct audio transcription and analysis of video imagery are not implemented. Media playback actual WAV verified; unsupported browser codecs show a fallback. Real cloud sync and payments are not connected.
- Validate private origin in hosting metadata; preview QA used a separate local origin and test data. The production app never imports QA fixtures.

## Reproduce

npm test; npm start; use a new browser profile and original sample content. Follow README five-minute walkthrough. To verify migrations, make a .dayleaf archive in an actual v0.1.0 checkout, restore in a fresh test profile on v0.2.0 and compare originals. For offline, open the app first, import a test audio file, pause part way, close the local server, reload and complete a practice item, restart the server and check progress. Do not test against actual user data or real calendar. To verify external jobs in a future authorised build use a disposable test account and mocked provider errors before any real writes.

## Release

git status --short, git fsck --full, npm test and all app script syntax checks. The private repository preserves original v0.1.0 tag and commit. No credentials, test data, calendar files or private user sources packaged.

## v0.4.0 audio workshop
- 127 automated tests pass, including evidence deduplication, two-host scripting, opt-in personalization, missing input, chunk length, invalid voice/speed and WAV header checks.
- Actual Kokoro quantized CPU rendering using two feminine voices produced a 72.7-second original educational sample. MP3 output 44.1 kHz mono; FFmpeg measured a mean -18.7 dB and peak -1.7 dB.
- Actual managed browser preview: selected verified 92.4 MB ONNX file, rendered two original test turns in separate voices to 13.88 seconds, playable 651 KB mono WAV, saved to an existing synthetic lesson. Reloaded page, reopened that lesson and verified audio remained present and browser media readyState=4 with the same duration. No real learner data or provider credentials used.
- Not verified: headphone listening quality across all six voices, a complete 30-minute recording, air-gapped generation after populating browser cache, physical mobile or 4 GB laptop performance, multi-user subjective comparison or full generative script quality. Model rendering itself works locally, but starter scripting is still rules-based. Real-user beta and private-source review remain necessary.

## v0.4.1 teaching
- 136 automated tests pass, including worked-example maths, different subject openings, adaptation, source overlap, late-page evidence, unrelated source warning and HTTP adapter validation. Tested local writer ready/unavailable and request validation using a simulated Ollama response; no actual user's data or credentials were submitted.
- Managed browser preview built an original reading-habit lesson from a synthetic profile and detected that the selected saved project-management passage was unrelated. Verified the warning, lesson structure, explanation, example, estimated length and preview's unavailable-local-writer fallback.
- Hosted app continues to support local voice recording as in v0.4.0. The optional writer requires a supported local service; real-user learning outcomes, Windows 4 GB performance and real Ollama setup remain unverified.

## v0.4.2 background sounds, themes and one-font typography
- 148 automated tests pass. Tests cover sound description/exclusion, 17 distinct deterministic waveforms, volume bounds, clipping, speech ducking, custom clip loop, theme/quiz matching, appearance override, accent contrast, font files and cache/voice-file validation.
- Managed browser preview generated a real 10-second playable rain/wind/fire blend (media readyState 4) and downloaded a 30.00-second 24 kHz mono WAV (1,440,044 bytes). A separate actual two-voice mix rendered 11.61 seconds (557,324 bytes) and saved to the synthetic lesson; FFmpeg measured combined peak -8.0 dB and mean -23.7 dB, no clipping. Imported the generated WAV as a custom sound and previewed it successfully. No real learner sources involved.
- All four learning personality choices changed the global theme and preview card immediately. A manual Moonlit Library appearance on a Planner persisted across reload without changing the learner's profile type. Desktop screenshot showed readable layout and no horizontal overflow. Computed browser headings, body and navigation use Glacial Indifference, matching the original PM portfolio font files byte-for-byte. Real mobile/touch testing for this specific release not repeated.
- Actual voice render succeeded but the browser preview denied storage of the additional full 92 MB copy (Quota exceeded). The fallback supports a remembered file reference on compatible browsers; persistent OS-file permission could not be tested in the managed preview. Actual downloaded model was verified served by the local route from models folder: status ready, exact 92,361,116-byte file and expected SHA-256. The model remains optional and is excluded from the ZIP. No paid service or real user data used.
- Additional native CPU test used a genuine Qwen2.5-1.5B GGUF via llama.cpp to generate a structured two-host draft using a synthetic version of the lesson-writing brief. Output followed the format but included an unsupported four-hour assumption; the built-in source-based worked example remains the recommended fallback. This was not a real Ollama installation test or a claim of superior generative writing quality.

## v0.4.3 Explorer profile
149 automated tests pass. Browser preview verified the new Explorer description, teal theme, non-overlapping desktop card, and working Explore connections action using synthetic materials. Automated test checks the library fallback for fewer than two readable sources.

## v0.5.0 public learning studios and videos

- 156 automated tests pass; new tests verify four distinct studio starts, image assets, profile-specific lesson direction, eight matching video prompts, all eight actual videos, VTT tracks and alpha cutouts. Progress tests check honest empty and populated states, 7/30-day reports and view controls.
- Browser QA changed the synthetic learner through all four studio types. Verified unique visual assets and button radii, distinct workflow order, correct setup actions and no horizontal overflow on desktop. Checked the Explorer's material comparison, Maker's practice action, Planner's week planner, Storyteller's saved lesson and all four Progress views. Practice and Knowledge Map controls render and work.
- Four final raised cutouts were verified RGBA with full transparent and opaque pixels; visual comparison confirmed no photo background/card border behind the primary art. Downloaded real final dashboard screenshots were used in the refreshed videos.
- All 8 MP4s were rendered from genuine synthetic browser captures, generated studio photography, caption text and local natural narration. Every file passed complete FFmpeg decoding, codec verification (960×540 H.264 + AAC) and duration check. Intros 42.00–44.79s, navigation 72.00–80.52s; all videos plus VTT and posters ~8.4 MB. The local server returned proper MP4 MIME and 206 byte-range response; VTT served as text/vtt. Actual browser Maker guide showed both players and real playback of introduction (media readyState 4; 44.79 s) and navigation (80.52 s). No autoplay.
- Real private/material content is not included in the deployment. Desktop real browser checked; physical mobile/touch, external provider credentials and full-user beta remain unverified.

## v0.5.1 practice
Synthetic browser learner: opened Progress → Practice, inspected raised Maker artwork, completed a three-question set containing correct recall, a self-checked exercise and an unknown answer, verified the session summary and saved totals. Added tests for format selection, the empty-state CTA, answer concealment and due-first sets. The last small due-only refinement is covered by an automated test. Physical mobile and tablet devices were not separately tested.

## v0.5.3 — Practice desk
Browser QA used a synthetic Maker learner. Selected an existing lesson, refreshed questions, turned a flashcard and verified a saved next review date. Then selected the built-in example, answered the decision question incorrectly, read feedback, turned a flashcard, entered the correct numerical answer and self-checked a written application. All four appeared in the session summary with separate checked/self-checked totals. No example attempts are added to personal progress. Unit checks cover lesson linkage, question identity, source evidence, sample isolation, numeric answers and confidence. Physical small-screen device verification remains outstanding.

## v0.5.4 — One-click natural voices
Browser test on the actual synthetic learner: automatic same-origin 92.4 MB download completed and passed integrity validation; the preview browser lacked sufficient persistent storage, so the verified model remained available in the tab. Without choosing any file, generated a genuine two-host recording of 8.46 seconds (397 KB, audio readyState 4); reopened the editor and confirmed the engine was still ready in that tab. No installed English device voice was found in the cloud test browser, and the fallback showed that accurately. Automated tests exercise exact checksums, bounded same-origin downloads, persistence/reuse with a test cache, corrupt and cancelled downloads, and the opt-in local-only fallback. Persistence across actual user-device restarts depends on that browser's quota; not independently verified on the user's laptop.

## v0.5.5 — Complete audio lesson
Browser QA on synthetic data verified both formats, hidden optional full transcript, automatic model setup on Create my audio and no displayed part counts. A solo script produced a single playable 14.54-second WAV and a two-host discussion produced a single playable 11.07-second WAV (both readyState 4). Automated tests cover richer counterarguments, only one narrator in solo, whole-sentence grouping, numerical punctuation, correct speaker switch, and preserving voiced samples while trimming excess boundary silence. Full-length long-device performance and subjective voice comparisons are not guaranteed; local inference depends on hardware.


## v0.5.6 — Lesson focus and distinct audio formats (30 December 2026)

- Full automated suite: **191 passed, zero failed or skipped**. The new roadmap regression uses one synthetic note with two sentences about poster contrast, one profit definition and one payment-receipt sentence. A 30-minute Contrast lesson selects only the two contrast passages and yields two distinct practice questions. A 30-minute Profit lesson selects only its one profit passage and yields one distinct practice question. Neither offers the receipt question.
- The first contrast question asks what to change when a poster date disappears into its background. The same real practice workspace action test confirms its source evidence is not shown until the answer is compared. The unrelated lesson receives no questions and no generated audio script.
- Regression tests cover explicit focus versus title, compound focus and evidence coverage, late-page/transcript time location, source-only distractors, v0.5.5 card archival with intact attempts/recordings, retained scheduling for unchanged questions, changing and restoring lesson focus, and keeping paused cards paused.
- For synthetic Explorer learner and the 30-minute target, Contrast solo transcript contained 410 words (estimated three minutes); debate 504 words (estimated four minutes). Profit solo contained 353 words (estimated three minutes); debate 460 words (estimated four minutes). These are estimates at a nominal 140 words/minute; they are not measured WAV duration. No unrelated claims were included; the contrast debate tests larger pale text versus darker text whereas the solo walks through a fix. The actual audio editor action test switches between formats, displays the shorter estimate, keeps one transcript and disables recording if a source-based draft cannot be created.
- The tests invoke the registered browser UI handlers using a controlled synthetic state. Real browser preview and deployment are separately verified; listening quality, 30-minute full recordings, real phone/tablet testing, storage on a 4 GB laptop, real learner trial and external integrations still need real-device/user checks. No live NotebookLM or Calendar API request or paid model was made.

- Podcast option: the three-format editor regression opens debate, switches to solo, switches to podcast, switches back, reopens with its remembered choice, and saves a synthetic podcast WAV through the existing save handler. It checks all three buttons have exclusive selected states, each script is distinct, the podcast has two separate voices in its speech plan, the chosen format is preserved in saved metadata and filenames, and missing evidence still blocks automatic recording. The optional installed writer accepts podcast mode and rejects a single-speaker podcast response. The source-grounded podcast script builds on ideas conversationally rather than defending opposing viewpoints. Tests verify a synthetic WAV save transaction, not the measured audible length or quality of a long podcast.

- Saved local WAV display: the real browser generated a 9.19-second podcast recording and reopened it. The saved lesson card previously rejected fractional seconds; it now rounds only the visible duration and keeps exact recorded seconds, handles sub-second audio explicitly, and reports unmeasured only for invalid/non-positive values. Regression covers fractional, minute rollover and sub-second values.


## v0.5.7 — Private listening studio

**198 automated tests passed, zero failures or skips.** Seven focused design and interaction regressions supplement the v0.5.6 suite. They verify all four profile artwork variants and the original raised leaf, manual appearance override, three accessible mutually exclusive format controls, exactly one primary creation action, study target and recording estimate, relevant-source handling and direct session edit action. They test mode-specific edited transcript retention and reset, optional local writer visibility, actual player handlers for play/pause, seeking, ten-second skip, playback rate, native-control fallback, original WAV download, exact fractional runtime and save, practice dispatch with the correct session ID, and actual progress/cancellation state. CSS checks verify the scoped studio layout, mobile breakpoints, focus, forced colour and reduced-motion rules; physical touch/screen-reader testing remains outstanding.

The independent real managed-browser QA in the live preview verified Maker amber and Original green themes, all three mode choices, presenter and background settings, and Add more material opening the actual Edit plan dialog. A synthetic short Podcast was rendered in a genuine continuous 4.755-second WAV. Its play, seek forward/back, 1.25× speed, standard browser controls and save were tested. This is an observed short test recording, not a measured full-length lesson. The user’s physical phone/tablet and low-memory laptop, accessibility testing with real assistive technology, longer source-rich audio and learner trial remain separate follow-up work.

## v0.5.8 — Integrated design review, deeper audio and games

- Combined automated suite: 236 tests passed, zero failed or skipped. Coverage includes quiz result and valid profile completion; returning lesson first; practice wording/occurrence date/archival; library search/readiness/contrast; scheduling and reminders; distinct source-grounded audio modes and long estimates; all 15 games' action/render handlers, sample isolation, evidence gates and grading.
- Browser preview, synthetic local learner: returning Today first action opened a saved podcast (4.755-second test file); saved listener opened linked practice; library search highlighted contrast and filters worked; selected-day calendar and move preview opened; original theme and retake quiz worked; Play & Learn sample matching game returned accurate feedback and 4/5 after one wrong move; real Contrast lesson showed evidence-based game availability; Profit podcast editor estimated 9 minutes from one short relevant passage and transcript contained no unrelated contrast material.
- Rich source regression: 61 passages produced estimated 29–30-minute scripts for all three formats. The actual full-length recording has not been rendered. A short podcast WAV was rendered and saved in v0.5.7 test, and replayed in v0.5.8. Natural local voice performance and full-duration rendering remain unverified on physical phones/laptops.
- Responsive layouts and reduced motion were checked via source/CSS and automated tests. Desktop browser preview visually inspected; physical mobile, screen-reader and large-import trials remain pending. External Google/NotebookLM/sync connections were not live tested, no participants recruited and no payment initiated.

## v0.5.9 — Direct startup and app-wide polish
- Full combined automated suite: 249 passed, no failures, cancellations or skips. Includes the release-coherent startup/offline worker tests, accessible profile validation, saved media player and lesson-linked game controls.
- Integrated preview with an existing synthetic learner opened directly to the actual next lesson after upgrade. Build 0.5.9 was visible, the old startup hero was absent and the loading attribute had cleared. A real 4.755-second saved recording played through one media element. Its linked practice opened the correct Contrast lesson, revealed a flashcard answer and opened the same lesson in Play & Learn.
- The Library and Schedule layout, all four profile screens, game buttons and real player received independent source and regression review. Physical mobile devices, full-length recording generation and live external integrations remain unverified.

## v0.6.0 — Clear, playful control labels
- 250 automated tests passed; no failures, skips or cancellations. Same action keys, protected data and consent/backup/delete behavior.
- Managed browser preview showed release 0.6.0 directly opening the saved Contrast lesson. Verified Schedule's What changed? opens the real change history; Library search finds and highlights contrast in the real note; Progress, Practice and all 15 sample game cards display new plain-English wording. One real sample match displayed Matched! and 1 of 4; first-row Play buttons had identical bottom positions.
- Prior full-length audio, physical handset, screen reader and external integration limitations remain. No user learner data was modified.

## v0.6.2 — Fifteen design worlds, calmer app
- Combined automated suite 261 passed, no failures, cancellations or skipped tests. FontTools validation separately confirmed 30 uniquely named and modified-outline fonts, all original 408 character mappings per face, OFL attribution, spacing and clipping bounds.
- Managed browser selected every one of the 15 design worlds from the grouped profile appearance select; observed matching world ID, distinct button background and font family, no horizontal overflow in profile dialog. Corrected light-world contrast after visual inspection; final Paper Theatre profile, Today, Schedule, game room and saved audio visually inspected. Existing synthetic learner retained actual next lesson on startup; saved new appearance without changing learning style. Verified native collapsed account, More menu, reminders, profile sections and game shelf. The three-game shelf exposes all 15 on opening More games.
- CSS uses original material-like treatments and existing raised artwork rather than external paid assets. Physical-device widths, long audio renders, live calendar/sync/NotebookLM permissions and real learner trials remain outstanding. No real user shelf records modified.

## v0.6.3 — Top navigation and Today menu
- All 265 automated tests passed, no failures or skips. Preview browser showed five distinct top destinations, exactly three contextual Today More actions, Play & Learn route with its own current-page state and heading, and Progress returning to its three subviews. The rest of the previous 0.6.2 verification and device/trial limitations remain.
