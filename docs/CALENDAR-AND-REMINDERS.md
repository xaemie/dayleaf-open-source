# Google Calendar and reminders

## What works without a Google account
- Use the existing calendar file (`.ics`) or open a single Google Calendar template to save a calendar event yourself. Re-importing a file may duplicate events; use live sync for updates instead.
- Open **Schedule → Reminders** and choose a notice time, quiet hours and study days. Switch **Show reminders inside Dayleaf while it is open** on and save.
- Dayleaf shows the current due study session, with Start, Snooze 5 minutes and Dismiss. A completed or dismissed session does not produce the same alert again. Snoozing is not offered beyond the end of the planned study session or into quiet hours.
- A separate option allows operating-system notifications, after browser permission and saving. Notifications only say that you have planned study time, not the lesson title or source material.
- If the browser is closed, paused or the device sleeps, Dayleaf cannot reliably wake it. Import events into an external calendar or use the Google sync below for calendar-app reminders; their delivery depends on the calendar app and device permissions. Dayleaf sends no email or SMS.
- A calendar-file reminder is omitted on a recurrence if any trigger would fall within quiet hours. This conservatively prevents a night-time interruption on daylight-saving changes.

## Optional direct Google Calendar integration
This is a real Calendar API integration; it does not need a paid AI service or a Dayleaf server. It has **not yet been tested against a real Google account** because that requires your Google Cloud client ID, Google's consent flow and permission to create test calendar events. All API transport tests use simulated Google responses, not a live account.

1. Set up a Google Cloud project, enable the Google Calendar API, set up OAuth consent and create a **Web application** client ID. Add the precise origin where Dayleaf runs (for example `http://127.0.0.1:4173` if Google accepts it or run locally with `http://localhost:4173`; add the actual production HTTPS origin for a hosted release). Do not paste the OAuth client secret into Dayleaf.
2. Request the two scopes documented in Google Calendar API: `calendar.app.created` (manage only calendars made by this app) and `calendar.freebusy` (read busy ranges in your calendars). Register a test user or complete Google's required verification before public release. App consent may differ by account and organization policy; keep the integration disabled until approved.
3. In Dayleaf select **Schedule → Google Calendar**. Enter the client ID, choose 7, 30 or 90 upcoming days and set whether lesson titles may be shared. By default events say only “Study time · Dayleaf.” Any additional calendar IDs are optional and only used for busy ranges.
4. Save setup, click **Prepare Google sign-in** then **Authorize Google Calendar**. Dayleaf uses the official Google Identity Services library only at this point. Consent must grant both requested scopes. No token is saved in the library, device backups or local storage. A short-lived bearer token stays in this open tab only; reconnection requires a fresh user gesture.
5. Choose **Create dedicated calendar** and confirm. The app uses a separate secondary calendar and verifies its unique ownership marker before writing. No other calendar is edited and no invitations, file attachments, personal notes or prompts are sent. A failed/ambiguous create requires recovery using the calendar ID, or explicit confirmation that no calendar exists before trying again.
6. Choose **Preview live sync**. Dayleaf reads the dedicated calendar, checks primary and optional selected calendars for busy ranges, and reports only safe upcoming actions. The plan itself is unchanged. Another calendar event at the same time, inconsistent data, extra guests, external edits, manually deleted events, and uncertain recurrence conflicts are left for review.
7. Select **Send approved changes** to write safe new or updated events. Old Dayleaf events are removed only with the additional removal checkbox; history and events elsewhere stay unchanged. Conflicts are skipped. Each occurrence has a stable event ID. Google ETags prevent overwriting changes between preview and write. If a request fails mid-batch, Dayleaf stops and reports how many succeeded; open a new preview before retrying. A changed plan or calendar invalidates the preview.
8. When desired, repeat the preview after editing Dayleaf. Calendar sync is learner-initiated; no hidden ongoing polling of the Google account. A new tab requires consent again. Revoke permission using the available Google action to disconnect at the account level, or clear the local temporary token to disconnect this tab. Existing calendar events remain.

The dedicated calendar linkage is saved on this device, not in portable learning backups. To avoid duplicate calendars, don't set up a new separate Dayleaf calendar for the same schedule on another device. The integration does not silently modify a calendar that has been changed outside Dayleaf. Manage manually deleted Google events in Google Calendar or use a new Dayleaf plan identity to create a new occurrence.

The website needs a secure context for browser device notifications. The Google sign-in popup needs Google's supported hosting and cross-origin policy; set `Cross-Origin-Opener-Policy: same-origin-allow-popups` and the documented Google Identity Services CSP allowances where hosting supports them. Managed host controls may need a separate compatible deployment. The Google Calendar API is subject to Google's quota and account policies.

## Real-account acceptance checklist (after explicit approval)
Use a dedicated test Google account and synthetic study data only; never a real learner’s calendar.
1. With no ID configured, no request goes to Google. Open Schedule → Google Calendar and verify local simulation still opens.
2. Configure an OAuth test user; deny permission and check Dayleaf retains its local plans.
3. Grant both scopes; create one dedicated calendar and confirm primary calendar unchanged.
4. Create a recurring study plan on three upcoming dates. Preview three events; approve once. Open Google Calendar and verify exactly three private events without guests. Preview again; expect zero new events.
5. Change just one occurrence, confirm only its affected event row has changed, and leave other dates alone. Verify trying a busy time is blocked. Manually edit an event in Google Calendar and check Dayleaf refuses to replace it; manually remove an event and check it is not silently restored.
6. Remove an upcoming date locally. Preview it as outdated; without the removal checkbox nothing is deleted. Approve removal and verify precisely that event is absent.
7. Cancel consent, expire token or disconnect the network during a preview. No writes occur; local study still works.
8. Choose an upcoming synthetic study session, turn on in-app reminders with a 5-minute notice and permit native notifications only if you want them. Check the popup once and snooze/dismiss; test a completed session and one in quiet hours. Then test with the app closed after adding a calendar reminder. Google Calendar or the external calendar app handles that final notification; Dayleaf does not claim to wake a closed browser.
9. Remove the synthetic calendar from the test account and revoke test Google access when finished.

## Official documentation
- [Google Identity Services OAuth token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
- [Google OAuth web client and CSP/COOP setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
- [Google Calendar scopes](https://developers.google.com/workspace/calendar/api/auth)
- [Create secondary calendar](https://developers.google.com/workspace/calendar/api/v3/reference/calendars/insert)
- [Read availability without event content](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query)
- [Event IDs and private event fields](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert)
- [Conditional resource updates (ETags)](https://developers.google.com/workspace/calendar/api/guides/version-resources)
- [Browser notification permission](https://developer.mozilla.org/en-US/docs/Web/API/Notification/requestPermission_static)
- [Service worker notification delivery](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification)
