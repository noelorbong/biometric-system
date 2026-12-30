# SMS messaging

Super Admins can open **Messages** from the sidebar (`/main/messages`) to compose SMS, reply to incoming messages, and view outgoing status. This feature is independent of attendance.

The chat layout groups incoming and outgoing SMS by phone number. Search numbers or loaded message text, filter unread conversations, and select a chat to reply using the bottom composer. The pencil button starts a new conversation. Enter sends; Shift + Enter inserts a newline. On smaller screens, the back arrow returns to the chat list. Drafts are retained while switching chats within the screen.

Unread markers are local to this browser and account. Opening a conversation marks its loaded incoming messages read. This is not a carrier read receipt. History loads in batches; use the history buttons to load more messages. Conversation details explain encoding and delivery status.

## Setup

1. Start the Python SMS gateway API and worker, or use its desktop application's **Start gateway** button. Use a version with `GET /api/incoming-messages`.
2. Give Python a port separate from Laravel. For example, set `GATEWAY_PORT=8001` in the gateway's settings.
3. Set these values in the biometric application's `.env`:

   ```dotenv
   SMS_GATEWAY_URL=http://127.0.0.1:8001
   SMS_GATEWAY_TOKEN=the_same_value_as_python_GATEWAY_API_TOKEN
   ```

4. If Laravel configuration is cached, run `php artisan config:cache`. Restart running application processes after changing configuration.

The token stays on the Laravel server. For separate hosts, use the gateway computer's reachable address and configure its API binding accordingly. Use HTTPS when traffic crosses an untrusted network.

No SMS migration or Laravel queue worker is needed: Python owns the persistent incoming and outgoing history. The Messages screen polls every 10 seconds while visible and loads incoming history in batches of 100. Keep the gateway database when upgrading. The API alone can accept sends but requires its worker to process them or receive SMS.

## Behavior

- Use international recipient numbers, for example `+639171234567`.
- Sending supports one SMS segment: 160 GSM-7 units (some characters count twice), or 70 UCS-2 characters. Most emoji are unsupported. Python performs encoding validation.
- Choose automatic modem routing or pin a message to a modem. A pinned message waits if that modem is unavailable.
- A submitted SMS is not confirmed delivered. Failed or unknown messages display the gateway's error; uncertain submissions are not automatically resent.
- The browser retains an unconfirmed send and its request key in session storage for that user/tab. Retry it unchanged after a timeout. Navigating back or reloading the same tab preserves it; closing the tab clears session storage. Check outgoing history before creating another message if acceptance is uncertain.
- Inbox replies select the receiving modem. Incoming multipart/header-bearing or unsupported SMS remain available as raw PDUs, without multipart assembly.
- The gateway does not automatically delete received messages from modem storage. Monitor its capacity.
- Mock mode sends no real SMS. Actual sending and receiving require modem/SIM/carrier validation.

## Checks

Run `php tests/sms-gateway-check.php` for isolated HTTP-fake checks (no SMS or database writes), `node --test tests/sms-conversations.test.mjs` for conversation grouping/polling/read-state checks, and `npm run build` for frontend compilation.

On Windows with the bundled NativePHP Electron dependencies installed, `node tests/sms-chat-browser-check.mjs` also runs the real screen in a hidden browser against sample data. It checks search, conversation drafts, receiving-modem selection, send timeout/retry, recipient validation, dark mode, and mobile navigation without contacting the gateway. Screenshots are written to the temporary folder printed by the check.
