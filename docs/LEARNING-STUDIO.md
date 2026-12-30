# Learning studio: study kit and listening tools

## What was added

- Audio target choices: a quick review (five-minute target) and a deeper study target (30 minutes) alongside the plan's own duration, without duplicate choices. Each combination of listening format and target retains its own edited draft while the audio studio is open. The exact listening estimate remains source-dependent; the interface also estimates the expected 24 kHz mono WAV storage size.
- Current local natural audio still creates one continuous WAV. Every speech segment must arrive before the recording is accepted. Actual PCM sample counts determine the optional read-along chapter offsets. These are section start times, not word-level alignment. Invalid, partial or old recordings without verified timing use the original untimed transcript.
- Saved audio can hold up to 100 private timestamp bookmarks with optional notes. The recording and listening position stay intact when a bookmark is removed. A manually chosen listen-next list prefers recordings from the same lesson; nothing plays automatically.
- Newly generated audio stores the selected source passage references locally, for later inspection. These are draft inputs, not a guarantee that user-edited words are accurate.
- Study notes show exact matching passages, original imagined practice situations, questions with hidden source answers and the learner's selected next-step intention. Notes are downloadable plain text and can be copied into another editor. Missing relevant evidence is reported, not replaced by unrelated material.
- A private video plan gives source-labeled scenes, captions and visual directions ready for a separate video editor or manual NotebookLM workflow. Day Leaf does not claim to create a video or automatically send sources. Existing attachment and NotebookLM instructions remain.

## Product comparison

Google's official Audio Overview guidance describes different formats, length choices and playback speed: https://support.google.com/gemininotebook/answer/16212820?hl=en . Its Video Overview guidance describes actual external video generation and producer controls: https://support.google.com/gemininotebook/answer/16454555?hl=en . Day Leaf gains local, editable, source-traceable study notes and exact recorded-audio navigation while retaining explicit manual external handoff; no live AI host question answering or automatic video generation is claimed.

## Tests and limits

The isolated 0.6.7 development baseline with these additive changes passed 299 tests with zero failures/skips, including six new targeted checks for mode/length drafts, timestamp/bookmark/queue interactions, actual source guide screens and downloadable guide data, complete measured PCM offsets and goal-directed learning. Existing natural audio rendering and memory policy tests remain. The controlled DOM and simulated PCM tests do not establish the output of the real model on a particular device; real browser smoke testing should verify a short continuous WAV, reopening/looking up a bookmark and the responsive layout. Existing backups remain compatible because the new fields are optional on saved recording records.
