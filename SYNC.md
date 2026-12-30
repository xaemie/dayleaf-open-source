# Optional private progress sync

Dayleaf still works without an account, a cloud connection or a subscription. The
optional relay is a small Node service included with the editable project. The
static private website does not run the relay: on that website, private backups
are the working way to move data. No new service or account has been activated.

## What moves between devices

The relay synchronises session completion dates (including undo), numeric
page/passage and playback positions, practice-card due dates and recall state,
practice correctness/confidence and minutes recorded. It does **not** send the
learner profile, the original materials, titles, written notes, questions, source
passages, private answers, lesson files, free-text bookmarks or activity descriptions.
A matching activity is updated without changing a local description; a new
synced activity displays only its recorded date and minutes. A synced practice
attempt shows the matching locally stored card and not the original written answer.

Use the same private Dayleaf backup to initialise the second device before pairing.
This preserves material, session and card IDs without putting documents on the
relay. New material or lesson files later created on another device must still be
moved separately. Remote progress for unknown items is held encrypted and applied
once matching IDs are available. Full-library backups are unchanged and can be
merged with review; replacing a library pauses its progress pair and clears the
local sync comparison history. The next explicitly resumed sync starts from the
shared version where the same record exists.

## Try it on a local Node server

1. Install Node 20 or later and extract the project.
2. From the project folder, choose a new private data folder **outside** the
   website's dist folder. Run:

   Unix/macOS:

       DAYLEAF_SYNC_DIR="$HOME/.dayleaf-progress" npm start

   Windows PowerShell:

       $env:DAYLEAF_SYNC_DIR="$HOME\.dayleaf-progress"
       npm start

3. Open the local Dayleaf address printed by the server on localhost. In **Device,
   offline and backup settings > Sync learning progress**, confirm that the
   optional service is ready.
4. Create a pairing code and choose *Connect and sync*. Keep that code private.
5. Open the same address in another browser profile on your machine for a test.
   Restore a matching private backup there, then choose *Enter a pairing code*.
6. Mark a lesson complete on the first browser, press *Sync now*, then sync on the
   second browser. The saved completion should appear. Undo it in the second
   browser and sync both again.
7. Automatic sync runs every 30 seconds while the browser is open, online and has
   no modal dialog open. It uses browser tab coordination; unsupported browsers
   offer manual sync. Offline study still saves normally and is compared at the
   next successful sync. Closed-browser sync is not a supported background job.

The pairing code contains 256 random bits and is held only on paired browsers.
Client-side AES-256-GCM protects the encrypted progress payload. A separate
domain-separated derived bearer token authenticates the mailbox. The relay stores
only opaque encrypted data and a revision. It cannot decrypt the learning progress
and never receives the pairing code. Delivery is same-origin with no cross-site
CORS. Logical revisions and deterministic tie-breaks handle simultaneous edits;
a first-time device accepts existing shared progress for overlapping records.
The relay uses compare-and-swap revisions to reject stale writes and a single
process serialises atomic file replacements. A removed record is retained as a
tombstone to prevent old backups from reviving it. Local writes remain usable if
the server is unreachable.

## Optional deployment to real devices

The included server listens on 127.0.0.1 only. To sync devices on separate
computers or phones, deploy the Node app on a trusted machine and expose the
app and /api/dayleaf-sync through a **same-origin HTTPS reverse proxy**. Set
DAYLEAF_SYNC_ORIGIN to the exact public HTTPS origin and keep the relay directory
private and outside served files. Require a secure context; cross-device plain
HTTP is not supported. Do not expose the private data directory or record
Authorization headers in access logs. Restrict the proxy to authorised users or
an approved private network. No shared hosted instance is configured or
externally tested.

The relay has no dependency on paid cloud services. Running it on your own
existing machine has no app service fee, but hosting, uptime, TLS, network and
storage costs depend on your chosen deployment. It is intentionally a small
single-process private relay: the default maximum is 40 mailboxes, each with
at most 6,000 versioned records and 800 KB of plaintext progress. It is not
a multi-tenant public service, nor a replacement for encrypted private backups.
Production needs an explicit infrastructure choice, authentication/rate-limiting,
privacy review and testing with real consenting participants. Do not enable
this optional relay on a public site without those decisions.

## Stop or remove sync

*Pause automatic sync* leaves the pairing code and local progress intact.
*Disconnect this device* removes the code and local sync metadata from the browser.
*Delete shared progress* removes the encrypted relay payload and permanently
retires the old mailbox so another offline device cannot restore it accidentally.
Other devices keep their local learning records; they must pair again with a new
code. Relay storage keeps a small deletion marker, so retired mailboxes count
toward the configured capacity. If a pairing code is lost, there is no recovery
of its encrypted mailbox; private backups remain the fallback. Anyone who gains
a code could read or edit the shared progress. Use it only on trusted devices.

## Verification

Run node --test tests/device-sync-launch.test.cjs to exercise two independent clients
against an actual temporary HTTP relay with synthetic data. Tests cover the
progress allowlist, AES-GCM round trip and wrong-key/tamper rejection, mailbox
isolation, revision conflicts, deterministic merge, completion and undo, positions,
practice and activity progress, delayed local changes, late old-backup import,
retirement/deletion, authorization/origin checks, unavailable and disabled relay,
and untrusted fields. No real learner data was used and no cloud/provider was
connected. A physical-device and production-host test remain necessary.
