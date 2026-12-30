# NotebookLM connection: what Dayleaf actually does

## Start for free

Open a session, choose audio, graphic, video, mind map or slides and copy or download its prepared teaching prompt. Open **Generation and status** to record your progress and use **Lesson queue** to revisit those records. You decide which source files to add in NotebookLM. You can still work offline on the prompt and sources. Once your output is available, download it from Notebook Studio and use **Save lesson** to store the file in Dayleaf. A saved audio/video file shows its measured duration if this browser can read it.

No account connection, generation request, upload or fee is necessary for these basic Dayleaf features. Internet access and your own eligible Google account are necessary to generate the lesson in NotebookLM.

## Official optional business audio request

**This is not an integration with the personal NotebookLM account. It is disabled by default.** Google currently calls its enterprise product Gemini Notebook for business; the underlying Cloud Notebook API is a preview feature. The official licence guide currently describes a business trial and paid subscriptions with a 15-licence minimum for subscriptions. Do not buy licences simply to use Dayleaf. The free manual workflow is the recommended launch choice. Existing eligible enterprise customers can enable an optional local adapter at their own discretion, after checking their entitlement, quota, contract and pricing.

Sources (official documentation checked 29 December 2026):

- [Business Notebook licensing](https://docs.cloud.google.com/gemini/enterprise/notebooklm-enterprise/docs/set-up-licensing)
- [Notebook management API and authenticated user prerequisite](https://docs.cloud.google.com/gemini/enterprise/notebooklm-enterprise/docs/api-notebooks)
- [Create an audio overview and verify/download it in Studio](https://docs.cloud.google.com/gemini/enterprise/notebooklm-enterprise/docs/api-audio-overview)
- [REST create audio reference](https://docs.cloud.google.com/gemini/enterprise/docs/reference/rest/v1alpha/projects.locations.notebooks.audioOverviews/create)
- [REST method index for the actually exposed notebook operations](https://docs.cloud.google.com/gemini/enterprise/docs/reference/rest)
- [Source management and source IDs](https://docs.cloud.google.com/gemini/enterprise/notebooklm-enterprise/docs/api-notebooks-sources)

The published REST reference documents the create request as a `generationOptions` object; the tutorial currently shows a flattened example. Dayleaf follows the typed REST reference. That interface, credentials and live billing behavior still require an authorized real-account smoke test. No network request to this API was sent during development.

### Set up the local server (only with your own authorised licensed account)

1. Install Node 20 or newer and, optionally, the Google Cloud CLI. Use the Cloud project assigned by your administrator with the Discovery Engine API enabled for the same region as your business Notebook subscription. You must have a licensed Google **user account** with the appropriate Cloud NotebookLM User role, not somebody else's credentials.
2. Sign in to your authorised account with `gcloud auth login`. Do not put access tokens, private keys or cloud credentials into the browser or Dayleaf backup. The server can invoke `gcloud auth print-access-token` with fixed arguments. Alternatively an administrator can supply a short-lived `DAYLEAF_NOTEBOOK_ACCESS_TOKEN` through the process environment, using their secret handling policy. Dayleaf does not keep or echo access tokens.
3. Enable the adapter explicitly in your own terminal. Replace the example project number and region (allowed values: global, eu or us):

   Bash:
   ```sh
   DAYLEAF_NOTEBOOK_ENABLE=1 DAYLEAF_NOTEBOOK_PROJECT=123456789012 DAYLEAF_NOTEBOOK_REGION=global npm start
   ```

   Windows PowerShell:
   ```powershell
   $env:DAYLEAF_NOTEBOOK_ENABLE = "1"
   $env:DAYLEAF_NOTEBOOK_PROJECT = "123456789012"
   $env:DAYLEAF_NOTEBOOK_REGION = "global"
   npm start
   ```

   Keep the server bound to 127.0.0.1. Do not expose this single-user endpoint through a reverse proxy or public service. The static-site preview does not include or run this server.
4. Create a dedicated business notebook containing the permitted sources for **one** lesson. Use an existing notebook with no audio overview. In the official notebook/source API or your administrator's approved tools, get the notebook ID and the exact source IDs. Dayleaf does not open or read any cloud notebooks or upload files for you. Never omit the IDs: that could cause the service to use unintended sources.
5. Open Dayleaf at the loopback address printed by the server. In an audio session choose **Generation and status → Set up a single audio request**. The project/region come from the server. Input your notebook and selected source IDs, language code and review the exact teaching text. Remove details you don't want to share. Confirm the notebook has no existing audio output and that you accept this single request and any charges under your existing plan. The server sends the reviewed focus text and source references to Google, not your local files or whole learner profile.
6. Dayleaf records a pending job before calling the documented create method. It makes one POST only, interprets the response conservatively and stores the outcome privately. A Google “complete” response does **not** mark a lesson as saved; only storing the verified file or your chosen accessible link does that. The job can be revisited after a reload.
7. Open the business notebook Studio; verify the content and actual length, and use your account's download control. Save the downloaded file in Dayleaf. The official business notebook API does not currently expose a documented read/poll/download method for Audio Overviews, nor documented generation methods for infographics, video, mind maps and slides. Dayleaf therefore does not pretend to automate delivery or the four other formats. It does not use unofficial endpoints, scrape Google, automate Studio controls or delete any result.
8. If an error, lost connection or reload leaves a request uncertain, check Studio first. There is no automatic retry, replacement or failing-open. If Google denied the request without accepting it, correct credentials, permissions, source IDs or quota before a new explicit attempt. For an uncertain attempt, use the next notebook only after checking the old one. To clear the local record, open the job and confirm you've checked Studio. This does not cancel/delete anything in Google. The local adapter limits duplicate attempts per notebook in its running process as well.

## Verify against real learners

Use only public/synthetic example material during testing, unless a participant has knowingly allowed other content. A real provider test requires the participant's authorised business account, explicit permission to send the selected prompt/source IDs and approval of any related charges.

1. Start the server with the adapter disabled. Open a real local study session, choose **Generation and status**, verify the setup action reports disconnected and use the manual route as usual. Confirm no Google request is sent.
2. Choose each of the five lesson formats, record generation status, reopen the queue and reload. Verify status, attempts and prompt persist independently.
3. With an authorised account only, enable the adapter above and inspect the exact reviewed payload first. Submit **one** synthetic audio lesson. Record whether Google accepts it. Check Studio and download it yourself, then save it in the same lesson. Note measured runtime and whether content follows the source. No other format is automatically submitted.
4. With test-only credentials, simulate denial/interruption in a controlled environment. Check a running/uncertain job survives reload, no forced retry occurs, no token appears in browser data or backups and the manual prompt remains available.

`node --test tests/notebook-launch.test.cjs` checks request validation, mock provider responses, duplicate prevention, persisted state, error handling and an actual local HTTP route with adapter disabled. All Google call responses in the tests are simulated; no live licence, cloud project, credentials, private file, email or production account was used. The tests do not establish successful live Google generation or delivery.
