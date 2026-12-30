> **Historical private-edition document:** This file records full-edition implementation and testing, not features supplied in the public-source edition. This public edition intentionally omits the bundled natural-voice WAV engine, model downloads, Tesseract OCR, Vosk speech transcription, original decorative pictures and tutorial videos. Follow the current [README](README.md) for installation and feature availability. Device speech, editable script downloads, PDF/EPUB reading, notes, imported transcripts and written guides remain available. Do not follow historical setup steps for excluded components.

# Read recordings and find links between sources

## Read speech without a paid API

Dayleaf can extract audio/video information, accept timed subtitles and optionally
transcribe a compatible short media file with the free Vosk speech model.

1. Open **Library** and add a short audio or video file. The original stays on
   your device. Dayleaf reads duration and video dimensions where supported.
2. Open the material. Choose **Transcribe locally**.
3. Select the separate optional `Dayleaf-English-Speech-Model.tar.gz` file.
   It is about 40 MB. Click **Start local transcription** and wait. No microphone
   is used. Speech recognition runs on your device, not a remote API.
4. Correct the transcript in the review dialog before saving. Accuracy depends
   on the recording, language, accent and model. Times are approximate.
5. Search for any recognised word in Library. Open the source passage or use
   **Open at this time** to jump to that point in the original recording.

The recording limit is 64 MB and 10 minutes. The compressed model limit is
85 MB and expanded model limit 180 MB. Because the engine and model are loaded
only when requested, the rest of the app remains lightweight. Even a small
model can need several hundred MB of memory. Close other applications before
using it on a low-memory computer. Some browsers cannot decode certain
video soundtracks, and some hosted environments restrict worker execution.
Use a compatible WAV file or import an existing transcript if local
transcription fails. **Cancel** keeps the original and existing work unchanged.
The model is not stored in the learner's persistent browser storage.

For a different supported spoken language, obtain a compatible small Vosk
model from the [official models list](https://alphacephei.com/vosk/models).
The browser engine uses a gzip-compressed tar archive with one top-level model
folder, containing its `am`, `conf` and `graph` folders and any supplied
`ivector` folder. If you download a ZIP from the official site, extract it and
archive its model folder as `.tar.gz` before choosing it in Dayleaf. Do not
rename ZIP to TGZ. Choose only trusted model files.

A free alternate route is **Attach transcript**. Upload SRT/VTT/TXT or paste
text. Timed subtitles stay timed (adjacent short segments may be grouped into a
readable passage). No model download is needed. Existing transcript passages
can be replaced or removed independently of the original recording. Previously
saved lessons, practice questions and exported copies may retain transcript
excerpts until removed separately.

## What a video shows is different from speech

Open a video and seek to a moment. Choose **Add video note** and describe what
you see. Choose **Read text in current frame** to try English text recognition
using the bundled OCR engine. Review/edit the extracted frame text before
saving. These notes keep their timestamp and are labelled visual observations,
not speech. Dayleaf does not claim to identify objects, interpret gestures or
understand every video scene without a dedicated, authorised visual model.

## Book connections

Choose **Library → Find connections**, then two to eight materials with readable
passages. The app considers exact sentence excerpts from up to 60 passages per
source, with a bounded search. It recognises close wording, explicit negation,
opposing terms and numerical differences, and clue words showing where an
explanation may complement a practical example. It presents the original
passage location on each side, the actual quoted sentence and why it might
matter. Click either evidence link to read the full passage.

These are conservative text-based suggestions, not proof of semantic agreement,
and they work best on English source text. Deep interpretation of meaning,
context and multilingual paraphrase still requires the learner or a dedicated
language model. Use **Review or correct** to choose a better relation and add
your own explanation, or dismiss an unhelpful suggestion. Dismissed results can
be restored. Your work is retained in backups.

## Model and source provenance

- Browser engine: `vosk-browser@0.0.8` from npm, Apache-2.0; see the vendor notice.
- Optional model: Vosk v0.15 small US English, Alpha Cephei, Apache-2.0; source:
  https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip
- Original ZIP SHA-256: `30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498`.
- Optional repackaged model tar.gz SHA-256:
  `9b16163bc844f5131ff9926684b2bb0a12e21cd429a1c755231693bfcacd0c11`.
- No speech model, credentials, private source files or test recordings are
  bundled into the primary Dayleaf ZIP.
- The original speech model was unchanged; a license file accompanied the model
  before it was repackaged for the browser.

### Optional computer-only fallback

If your browser cannot run the local model, the source repository includes
`scripts/transcribe-local.py`. It uses an installed Python Vosk engine and
optionally an installed FFmpeg executable for video/audio conversion.
One-time setup on a computer that has Python:

```sh
python -m pip install vosk==0.3.45
```

Once installed, use no internet or paid service:

```sh
python scripts/transcribe-local.py --input "recording.wav" --model "Dayleaf-English-Speech-Model.tar.gz" --output "checked-words.vtt"
```

This example assumes the recording and model files are in your current folder;
use their full paths if needed. For video, install the free FFmpeg executable
and put it on PATH, or provide its local soundtrack in mono 16 kHz PCM WAV
format. The script limits file size and recording length, refuses remote URL
protocols and existing output files, extracts the selected model into a
temporary directory, and creates a subtitle only when timed speech is recognised.
Then open the recording in Dayleaf, choose **Attach transcript** and select
the generated VTT. No learner recording is uploaded.
