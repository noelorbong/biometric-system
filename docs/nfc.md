# NFC lookup and reader-owned SMS

Live web screens: see [Live NFC display](nfc-live-display.md) for reader filtering, fullscreen mode, SSE/polling, and opening the display from another computer.

The default desktop flow is:

`tap -> biometric API -> display name/photo -> reader background worker -> SMS gateway API`

`POST /api/nfc/scans` authenticates with a reader token and `X-Reader-ID`. Its body includes `event_id`, `uid`, `scanned_at`, `sms_enabled`, and `sms_delivery: "reader"`. The response includes `user.name`, `user.mobile`, `user.message`, photo URLs, `messaging_enabled`, and an optional `sms` object containing the designated recipient, rendered message, and stable idempotency key. Mobile numbers come from the user's selected registered contact; message text is returned only when notification conditions are met.

Reader-owned notifications are stored with `delivery=reader`. The Laravel `nfc:notifications` command excludes them. The reader durably queues them, displays the name, submits through its configured SMS gateway, polls the gateway message ID, and reports status through authenticated `POST /api/nfc/notification-status`. That endpoint can update only reader-owned notifications belonging to the authenticated reader. Gateway credentials are configured locally and are not returned by user lookup.

Apply all three NFC migrations, including `2026_11_26_000003_add_nfc_notification_delivery.php`. The new flow needs the reader and the Python gateway API/modem worker running; it does not need `schedule:work`. Older clients that omit `sms_delivery` retain server-owned delivery and its scheduler requirement. Existing server-owned jobs are never handed to the local SMS worker.

Super Admins manage global messaging/templates and scan history under **NFC Cards** (`/main/nfc`). Manage assignments and user SMS preferences through **Users > Machine Action > Enroll NFC Card**. Enable messaging for the user, select a registered international-format contact, and save the card. Preferences apply to all cards belonging to the same user. The reader SMS checkbox and global scan notification setting must also be on. No recipient or disabled messaging means name lookup succeeds without an SMS.

Supported template fields: `{name}`, `{time}`, `{reader}`. Template time uses `APP_TIMEZONE` and a readable 12-hour format, for example `November 26, 2026 at 4:30 PM`; scan timestamps are UTC. The gateway validates SMS encoding and single-segment length. Repeat taps within the cooldown display the user but never generate another SMS. Disabled cards/users and unknown cards cannot send. NFC scans do not alter attendance records.

The reader uses `nfc-<event UUID>` for idempotent gateway submissions. It never automatically resends terminal `unknown` or `failed` outcomes. `submitted` is modem submission rather than confirmed phone delivery. Reporting outages do not trigger another send. Pending messages retain the user/message snapshot from the lookup; messages already accepted by the gateway cannot be recalled.

Full installation, settings, and operating instructions: [reader guide](../../nfc-reader/README.md). Backend tests: `php vendor/phpunit/phpunit/phpunit --filter NfcIntegrationTest`. Reader tests: `.venv/Scripts/python.exe -m unittest discover -s tests -v` from the reader project. Tests use fake SMS responses and send no real texts.
