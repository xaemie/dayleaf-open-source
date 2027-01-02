# Third-party material: release inventory

The public edition omits the compiled Kokoro / eSpeak NG runtime, voice files and model weights, Tesseract OCR and Vosk speech-recognition runtimes. Original notices for OCR and Vosk are under third-party-notices/ocr and third-party-notices/vosk. The two original adapter source files are retained for future independent integrations; no such runtime is enabled. Historical notices for the excluded runtime are retained in third-party-notices/kokoro. The private design photography, raised navigation textures and tutorial videos are omitted. Public-edition illustrations are resized from the previously approved public botanical artwork. Navigation text is rasterised locally using DejaVu Sans Bold; its font files are not distributed.

| Component | Local evidence | Release requirement |
| --- | --- | --- |
| PDF.js 5.6.205 | dist/vendor/pdf/LICENSE | Preserve upstream license; retain original component-level notices. |
| PDF CMaps, standard fonts, WASM | dist/vendor/pdf/{cmaps,standard_fonts,wasm}/LICENSE* | Keep all font/encoding/library-specific texts and audit exact versions and obligations. |
| Tesseract.js 7.0.0, core, English data | dist/vendor/ocr/LICENSE, *.LICENSE.txt, eng-COPYRIGHT.txt | Keep notices; verify all linked WASM core components and corresponding source obligations. Preserve upstream data attribution. |
| Glacial Indifference + renamed modified world fonts | dist/vendor/fonts/OFL.md; worlds/OFL.md, NOTICE.txt; scripts/build-world-fonts.py | OFL 1.1; separate font licences and original reserved name/copyright; keep derivatives renamed. |
| Vosk-Browser 0.0.8/Vosk/Kaldi, UUID | dist/vendor/vosk/NOTICE.txt and LICENSE files | Apache-2.0 and MIT notices; retain modifications notice; inventory linked WASM dependencies, not just top-level license. Optional English model is not distributed in this repo; verify acquisition terms. |
| Kokoro.js 1.2.1 / Transformers.js 3.8.1 / Phonemizer | dist/vendor/kokoro/NOTICE.txt / LICENSE files | Apache-2.0 notices; bundled JS modifications documented; exact upstream package source/build provenance needed. |
| ONNX Runtime 1.22.0-dev | dist/vendor/kokoro/LICENSE-ONNXRuntime.txt | MIT; retain notice; inventory WASM dependencies. |
| eSpeak NG component | dist/vendor/kokoro/LICENSE-espeak-ng.txt and NOTICE.txt | GPL-3.0-or-later; blocker until corresponding-source, build, modification and distribution requirements reviewed and met for the distributed binary/bundle. A new project-level permissive licence does not override this. |
| Kokoro model weights/voice assets | dist/voice-engine/LICENSE.txt and NOTICE.txt; vendor/kokoro/NOTICE.txt | Apache-2.0; docs identify model revision 468588286ebb2dd77c25b9771e5d165896538cce; split weights are claimed byte-identical. Verify manifest and model/voice licences against exact pinned source, and retain notices. |
| Studio pictures, logos, tutorials/captions | docs/STUDIO-ARTWORK.md, profile-video-validation.json | Docs say AI-generated original scenes, synthetic screenshots, local Kokoro narration and original procedural ambience. Check owner authority and generation terms; no stock/protected assets claimed. Keep branding licence separate if desired. |

This inventory is based on the supplied source archive, not an independent confirmation of every upstream licence or rights. Preserve all existing notices, dependency attribution, modification notes and source availability obligations. A release can retain a functioning original-code open source edition while excluding separately acquired engines, but must test and disclose that difference. Never merely delete licence notices or distribute the existing compiled bundle with unverified GPL/source duties.

No user-owned ebooks, notes or saved learner data are required for the release.

## v0.11.23 public source update
The new private reference artwork and new reference font files are omitted. The existing public botanical illustrations are reused and resized for neutral replacements. Dayleaf name, original wordmark and favicon are included as owner-authorized project brand identifiers; no additional trademark or asset redistribution grant is implied by this code licence. Original font and component notices remain unchanged.
