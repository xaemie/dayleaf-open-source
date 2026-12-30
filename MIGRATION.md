# Safely upgrade from Dayleaf 0.1.0, 0.2.0 or 0.2.1

## Before updating

Open the original app in the browser profile you use. Library → Back up → Download backup. Keep the unencrypted .dayleaf archive somewhere private. Never clear browser data to upgrade. Use the exact same origin (protocol, host, port) and browser profile.

## Upgrade

1. Extract the v0.3.0 repo beside the old copy. Keep the old folder and archive.
2. Stop the old local server and run npm start in the new folder. Open the same http://127.0.0.1:4173. On the hosted private preview, the address is unchanged.
3. Existing profile, source records and blobs, sessions, outputs and done markers are stored in the original IndexedDB database dayleaf-study, schema version 1. New fields are created only when you use them. There is no destructive migration or forced new login.
4. Open a source and a saved lesson, verify a completed date and make a new backup. The cache may need one refresh on supported browsers. New origins have independent databases.
5. To move to a different device, copy the private archive, then use Device settings → Merge backup (review conflicts first) or Library → Back up → Restore (replace).
6. To return to 0.1.0, stop the new server and load the original folder at the old origin. The original app reads the version 1 database; new formats may not be recognised by the old UI, so for guaranteed rollback restore the pre-upgrade 0.1.0 backup. Do not load a new backup containing new formats into the old app.

## Verified migration

The original Git commit 8509720 was used to produce a synthetic 0.1.0 backup with profile, note/file, one session, saved lesson link and completed occurrence. The actual v0.2.0 preview restored it; source file text, profile, lesson and Done marker were visible. A second reload preserved everything. Tests also exercise original-format and extended-field backup round trips, reject truncated/malformed backups, and preview merge conflicts before choosing a version. Replacing a library clears all new optional fields from the former library; original browser data is not transmitted.

No real data or calendar events were changed during testing.

## Version 0.3.0 notes
New automation, job and transcript records are additive. Automatic adaptation/catch-up, Google Calendar, reminders and progress relay are disabled until selected and authorised. Restoring a whole backup pauses any existing progress pair for review. Pairing and OAuth information stays device-local and is not included in library exports. Keep the original backup and exact browser origin.


## v0.5.6 practice refresh

On visiting a lesson's practice, a v3 question set is created only from relevant source sentences. Earlier auto-generated cards that no longer belong are archived, never removed. Their IDs, attempts, historical evidence and completed learning history remain. A replacement with an unchanged question/answer carries forward its due date and previous result; a changed question starts a new recall check. Paused/faulty questions remain paused. If the lesson focus changes and later returns, previously generated in-scope cards can be reactivated without duplication. The backup schema remains compatible; no existing saved lesson audio is replaced or re-rendered by the migration.
