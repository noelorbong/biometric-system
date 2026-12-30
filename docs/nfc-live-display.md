# Live NFC web display

Open **Live NFC Display** in the sidebar, or `/main/nfc/display`. Sign in as a Super Admin. Select one reader or **All readers**, and use **Fullscreen** for a reception/display screen. A reader filter is saved in the URL, for example `/main/nfc/display?reader_id=front-desk`.

The screen shows the latest scanned name/photo, accepted/duplicate/unknown/disabled result, scan time, reader location, SMS status, and twenty recent scans. An SMS update for an older scan updates its history entry without replacing the current person. Mobile numbers, message bodies, card UIDs, gateway details, and API tokens are excluded from the display feed. Sessions that expire clear the displayed names and require signing in again.

## Setup

Apply the additive migration and build the frontend:

```powershell
php artisan migrate --path=database/migrations/2026_11_26_000004_create_nfc_live_events.php
npm.cmd run build
```

These steps have already been completed for the current local installation. No change to the reader or SMS settings is required.

## Open from another computer

The web server must listen on a network address. The existing local server may listen only on `127.0.0.1`.

For SSE on Windows, keep the existing biometric PHP server running on port **8000**, then double-click `run-nfc-display-lan.cmd`. This now starts a concurrent Node front server on port **8003**, which serves the same app and holds browser SSE connections outside PHP. It needs only the existing Node installation, with no additional packages.

Alternatively run:

```powershell
node scripts/nfc-display-server.mjs --host 0.0.0.0 --port 8003 --upstream http://127.0.0.1:8000
```

Open `http://SERVER-LAN-IP:8003/main/nfc/display`, sign in, and select the reader. On the server itself, use `http://127.0.0.1:8003/main/nfc/display`. The live connection badge should show **SSE**. Use port 8003 instead of the old PHP-only port 8002. Keep both the PHP server and Node front server running. The reader can keep using its existing port 8000 URL.

The front server forwards normal pages, assets, login, session cookies, and API requests to PHP. It intercepts only the live stream and advertises SSE in display metadata. Each stream is authorized by Laravel before opening and on every internal event check. The front server checks Laravel's committed event feed every 250 ms, then pushes new events over the browser's persistent connection. These internal checks do not appear as repeated browser XHR requests. It is browser SSE with server-side polling, rather than a direct database push subscription.

Streams send heartbeats, resume from their last cursor, and rotate after twenty minutes. A slow/disconnected client is closed without unbounded buffering. Expired/revoked sessions close the stream; the normal frontend fallback checks authorization and clears protected names. Mobile/message/credential filtering remains enforced by Laravel.

Use the computer's Wi-Fi/Ethernet IPv4 address, not `localhost` or `0.0.0.0`, on another computer. Allow port 8003 through Windows Firewall for the intended private network if needed. The remote computer needs only a browser. The old PHP-only server on 8002 can remain running, but it will continue to use polling.

For an existing deployed web server, use its normal hostname/URL instead. Laravel Sanctum's stateful domains must include that hostname and port for browser session authentication; this installation already has a wildcard stateful-domain setting. Use the same web origin for the app and its API. An explicitly configured `VITE_API_BASE_URL` must be reachable from the viewing computer and must not point to that computer's localhost.

## SSE and fallback

- Concurrent web servers (for example Apache or PHP-FPM) use SSE automatically. The server checks committed display events every 200 ms and flushes changes immediately. This is the server-side observation interval, not a guaranteed end-to-end latency.
- Direct connections to PHP's built-in `artisan serve` server on Windows process one request at a time. A persistent SSE request there would block reader lookups and SMS reports, so this setup automatically uses one-second browser polling. The header shows **Polling** when connecting directly to PHP. Use the Node front server on port 8003 for SSE on Windows. Multiple Windows PHP CLI workers are not supported.
- SSE streams send heartbeats and rotate every twenty seconds. Clients resume from a numeric cursor. A broken/buffered stream falls back to polling; SSE is retried later. Reader changes close the old connection, and leaving the page closes all timers/streams.
- Set `NFC_DISPLAY_SSE_ENABLED=false` to force polling behind a proxy that cannot stream. With nginx, allow unbuffered responses for `/api/nfc/display/stream`, disable caching, and allow a response timeout longer than the twenty-second stream. The endpoint already returns `X-Accel-Buffering: no` and no-cache headers. Serve through a server with sufficient concurrent workers for the number of display screens.

The web display neither sends SMS nor requires a Laravel queue worker/scheduler. It reads committed scans and the status updates already reported by the reader. Legacy server-owned NFC SMS also publishes updates when processed.

## Event storage and APIs

`nfc_live_events` stores ordered display events. Publishing a scan happens inside the scan transaction, and repeated requests for the same scan ID do not publish a second scan. Notification status changes publish `sms` events. A shared publication lock preserves commit/cursor order across readers. Existing scans from before the migration remain available in the initial snapshot.

All display endpoints require an authenticated Super Admin:

- `GET /api/nfc/display`: initial snapshot and reader list. Supply `after=<cursor>` for incremental changes and optional `reader_id=<id>` to filter. Responses contain at most 100 changes; `has_more` signals immediate continuation.
- `GET /api/nfc/display/stream?after=<cursor>`: SSE events `ready`, `change`, `heartbeat`, `reset`, and `reconnect`. The stream honors `Last-Event-ID`. Unsupported single-worker servers return 204; their snapshot metadata advertises polling so browsers do not open the stream.

A database restore that invalidates the cursor resets the screen to its latest snapshot. Display history uses the recorded user/photo snapshot. Stored localhost photo URLs are rewritten to the server origin viewed by the browser so remote screens do not request images from their own computers.

## Verification

```powershell
php vendor/phpunit/phpunit/phpunit --filter NfcIntegrationTest
node --test tests/nfc-display-feed.test.mjs tests/nfc-display-server.test.mjs
node tests/nfc-display-browser-check.mjs
npm.cmd run build
```

The front-server tests use isolated fake HTTP servers to verify authentication, cookies, POST forwarding, SSE/cursor delivery, normal-request concurrency, and session expiry. No real messages are sent.

The browser check uses the bundled NativePHP Electron dependency, a hidden window, fake APIs, and a fake EventSource. It checks name updates, SMS status, current-person ordering, fullscreen controls, fallback, reader filtering, and mobile layout. It does not scan cards or send SMS.

References: [PHP development-server concurrency](https://www.php.net/commandline.webserver), [SSE framing and proxy buffering](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events).
