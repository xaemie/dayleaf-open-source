# Day Leaf — small private learner test

**Status:** Test plan and invitation draft. No participants recruited, no invitations sent, no real-user results yet.

## Start small
Invite 5–8 consenting adult learners with different aims (exam study, professional development, reading for enjoyment, and self-directed skills). Recruit people who already want to study; invite them individually, not through an unsolicited group blast. One week, one 15–25 minute onboarding session and two short check-ins. Keep the owner-only preview private until the owner chooses exactly who may access it. A tester can instead run the downloadable local application on their own computer.

Use only their own notes or freely licensed sample content. Do not ask for grades, health details, exact age, workplace documents, passwords, private books or recordings. Collect feedback separately from the learner's library. Let participants withdraw and delete any collected answers. No analytics or account creation is required for the local features.

## Invitation draft (not sent)
Hi! I’m testing Day Leaf, a small tool that helps you turn notes and books into a study plan. Would you like to try it for a week and tell me what feels easy or confusing? It takes around 20 minutes to set up. You can use your own material or the sample notes. Your files stay on your device unless you choose to connect a service. You can stop at any time.

## Test journey
1. **First impression:** Open Day Leaf without instruction. Find where to start a lesson and where to add notes. Ask what the person thinks the app does.
2. **Setup:** Choose 20 minutes on weekdays. Skip any optional personal question. Add two short materials. Find one passage by searching.
3. **Personalisation:** Choose a study goal, take a starting-level check then mark a lesson confusing. See the change explained; choose whether to undo it.
4. **Scheduling:** Create a one-week plan, deliberately miss a sample date and check the next available slot. Lock an important session and ensure it stays put.
5. **Materials:** Open an audio/video clip or attach a transcript. View a timestamped segment. Find a relationship between two books and inspect the evidence. Note when words are not actually supported by sources.
6. **Lesson:** Open the generated prompt and use the supported manual NotebookLM route with only material that the tester explicitly agrees to share. A configured account can test real provider actions separately.
7. **Progress:** Complete a short recall exercise, look at the review plan and open a saved lesson again.
8. **Reminders & sync:** Try device reminders and a test-only paired second device. Never enable a personal calendar or send a real notification until the tester understands and grants permission.
9. **Exit:** Export a backup and see where to delete the test data. Ask whether the person wants to return tomorrow.

## Feedback (anonymous tester code; no contact details in this sheet)
| Task | Finished alone / with help / not finished | Minutes | What confused you? | Severity |
|---|---|---|---|---|
| Create a plan | | | | |
| Add/search material | | | | |
| Open a lesson | | | | |
| Catch up | | | | |
| Review progress | | | | |

Ask each person: What did you expect? What was hardest? What would make you return? Is there a feature you would pay for? How much would you feel comfortable paying monthly? Optional; do not promise a price.

## Release gate (criteria, not findings)
- At least 4 of 5 or 80% of testers independently add a source, create a plan and open a lesson.
- No critical data loss, account leakage, unwanted external writes, duplicated reminders or unreadable layouts.
- Every external integration offered has a verified real-account test with explicit permission or is honestly marked optional/unconnected.
- Fix all high-severity issues and rerun relevant journeys. Keep a dated log of test devices and results.
- Collect genuine opt-in interest before adding paid services.
