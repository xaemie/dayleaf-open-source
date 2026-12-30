# Dayleaf product upgrade: research and design brief

This release builds on Dayleaf 0.6.7, preserving the five main destinations, all existing learning-profile and material choices, actual saved recordings, 15 learning games, existing source and lesson workflows and local backups. Changes should be additive or rearrange the same controls without deleting features.

## What leading learning apps do well
Sources checked Dec 30 2026, official product documentation:
- [Duolingo Practice Hub](https://blog.duolingo.com/guide-to-duolingo-practice-hub/): revisit mistakes and targeted exercises with on-demand repetition. Dayleaf should make an honest retry of actual missed questions easy.
- [Duolingo learner guide](https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo/): approachable short lessons and personal practice. Dayleaf should offer a practical daily path, a small session on a busy day and a clear progress story.
- [Gemini Notebook notebook guide](https://support.google.com/gemininotebook/answer/16206563?hl=en-IE): organizing sources, turning them into several study outputs and linking the learner back to source information. Dayleaf should keep source organization, readiness, search, saved passages and lesson creation connected.
- [Gemini Notebook Audio Overview](https://support.google.com/gemininotebook/answer/16212820?hl=en): multiple formats and lengths, audio playback controls. Dayleaf should improve its private local audio experience, preserve continuous files and label provider-specific functions separately.
- [Gemini Notebook Video Overview](https://support.google.com/gemininotebook/answer/16454555?hl=en): provider-generated video. Dayleaf should provide source-grounded preparation and manual handoff, not falsely claim a hosted video generator.
- [Quizlet Learn](https://help.quizlet.com/hc/en-au/articles/360030986971-Studying-with-Learn): personalized paths and different practice question types; [Write](https://help.quizlet.com/hc/en-us/articles/360030990531-Studying-with-Write-mode) focuses on errors. Dayleaf's question sessions should be linked to a real lesson and support targeted review.
- [Anki studying](https://docs.ankiweb.net/manual/studying) and [deck options](https://docs.ankiweb.net/manual/deck-options): due cards, review choices, manageable workloads. Dayleaf should keep a real schedule and avoid awarding retention or success from repeated guessing in one sitting.

## Dayleaf differentiation
The learner supplies their own materials and decides what matters. Dayleaf is local-first; no learner content is sent to a new service in this upgrade. Local study guidance is not a general-purpose cloud AI, and NotebookLM/Gemini Notebook external generation remains opt-in/manual unless an authorized connection is genuinely available. No fake XP, learning claims, or artificial streak penalties.

## Integration priorities
1. Make the next real action obvious: start now, resume actual unfinished study, choose a small target, recover missed work.
2. Make the material usable: organize, find exact source passages, save useful excerpts, and turn them into a session.
3. Make learning active: review mistakes and due questions, repeat without inflating evidence, learning-day streaks based on real records.
4. Make the lesson usable: straightforward listening and editable source-grounded learning outputs with actual playback time where available.
5. Make the learner setup meaningful: personal goals, accessibility, privacy, backups and guided first actions.
6. Make navigation and mobile controls accessible across all 15 material worlds; preserve full-face button designs.
7. Provide local quick-find across pages, saved materials, lessons and recordings.

## Verification
The final integration will record exact implemented changes, automated checks, browser checks and features not yet verified. Real learner trials, full-length audio performance on low-memory devices and authorized cross-device/provider integration cannot be inferred from unit tests.
