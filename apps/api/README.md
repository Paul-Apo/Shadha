# Shada API

Express 5 + TypeScript API for the Shada kiosk. It serves the approved catalog, runs kiosk visits and checkout, and serves the visitor's recap page data and WhatsApp reorder links. The kiosk API talks to Supabase (Postgres) with the service role; the kiosk and visitors' phones never reach the database directly.

The kiosk API description is at `GET /openapi.json` (OpenAPI 3.1, generated from the shared zod schemas in `packages/shared`).

## Authentication

- **Kiosk endpoints** need the shared kiosk token in the `x-kiosk-token` header. A missing or wrong token gets `401`, including on unknown paths.
- **Public endpoints** (`/health`, `/openapi.json`, recap links) need no token. Recap links are protected by their unguessable 128-bit token and expire after `RECAP_TTL_DAYS`.

## Maker and operator access

Add the kiosk origin to `CORS_ORIGINS` and its exact `/admin` URL to the Supabase Auth redirect allowlist. Set `SUPABASE_ANON_KEY` on the API using the project's anon or publishable key. The browser uses this key for Auth only.

From the repository root run `pnpm admin:invite <email> <makerId>` locally with the API environment configured. This creates a new account linked to an existing maker. Open `/admin` on an unpaired browser and request a sign-in link. The API verifies the Supabase access token and uses the maker's database permissions for all catalog and storage requests. Only `GET /admin/auth` and `POST /admin/login` allow anonymous access under this prefix.

On a paired kiosk hold the upper-left corner for three seconds and enter `KIOSK_PIN`. The panel locks after 30 seconds of inactivity. The server uses the kiosk token for `POST /operator/orders`. Settings survive a visitor reset and clear on reload.

## Counter orders and alerts

Apply pending migrations with `pnpm exec supabase migration up --local` on a local stack. Use a separate VAPID key pair for each deployment. Generate a production pair in a private terminal and store it in the API host's secret manager.

```sh
pnpm --filter @shada/api exec web-push generate-vapid-keys --json
```

Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (a monitored `mailto:` address) and restart the API. Only the public key goes to authenticated clients. Use HTTPS on both origins. For iPhone use iOS 16.4 or later, Share → Add to Home Screen and open the installed studio. See [WebKit's installation guidance](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).

1. Sign in at `/admin`, choose the stall, open **Orders** and tap **Turn on order alerts**. Grant permission. Each device subscribes separately.
2. Put the app in the background. Check out two units at the kiosk and verify the order number, quantity and AED total. Only the selected maker's devices should receive the alert.
3. The Orders tab refreshes every five seconds and shows today's orders in Dubai time. Open it with a tap to enable the chime. Vibration depends on device support. Mark an order **Ready**, then **Fulfilled**. Turn off alerts before sharing a device.

The order list remains available without push keys. Alerts are best effort. Delivery starts after the order commits, and an atomic claim prevents duplicate sends on sync retries. The API removes subscriptions rejected with HTTP 404 or 410. A missed delivery is visible in the live list.

For optional email set `RESEND_API_KEY` and a verified sender in `RESEND_FROM` (defaults to the Resend test sender). This sends each linked maker user's confirmed account a separate [Resend email](https://resend.com/docs/api-reference/emails/send-email) with the same order summary. Leave the key unset to skip email.

## Voice and recap

`CAMEL_PERSONA_GENDER` accepts `neutral` (default) or `female`. The voice defaults to `ash` when unset or blank. To override it, set `OPENAI_TTS_VOICE` to a [Realtime voice](https://developers.openai.com/api/docs/guides/realtime-conversations). For preview generation set `OPENAI_TTS_MODEL` in the API environment. The [speech previews](https://developers.openai.com/api/docs/guides/text-to-speech) include three extra choices, fable, nova and onyx, which are unavailable in Realtime.

The profile editor lets a maker opt in to showing a photo on visitor recaps. The recap can download a vCard or follow an Instagram link when consent permits it. Both actions check current consent and require a valid recap for that maker. A saved download cannot be revoked remotely.

## Endpoints

| Method | Path                         | Auth   | Description                                                                                                        |
| ------ | ---------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------ |
| GET    | `/health`                    | public | `{ status, version }`; used by the host's health check                                                             |
| GET    | `/openapi.json`              | public | OpenAPI 3.1 spec                                                                                                   |
| GET    | `/catalog/index`             | kiosk  | Approved products. Add `?summary=true` for items plus localized makers, counts, AED range and available highlights |
| GET    | `/products`                  | kiosk  | Search approved products: `q`, `category`, `strength`, `occasion`, `max_price`                                     |
| GET    | `/products/:id`              | kiosk  | One approved product with approved FAQ answers and a maker summary                                                 |
| GET    | `/makers/:id`                | kiosk  | Maker profile with contacts consented for the screen                                                               |
| POST   | `/sessions`                  | kiosk  | Start a visit: `{ kioskId, language }` → `{ sessionId, language }`                                                 |
| PATCH  | `/sessions/:id`              | kiosk  | Switch language: `{ language }`                                                                                    |
| POST   | `/sessions/:id/end`          | kiosk  | End the visit                                                                                                      |
| POST   | `/sessions/:id/checkout`     | kiosk  | `{ items: [{ productId, quantity }] }` → one order per maker (`SH-001`…) and the recap URL                         |
| POST   | `/events`                    | kiosk  | Anonymous event: `{ sessionId, type, productId }`; `product_viewed` or `product_added`                             |
| GET    | `/recap/:token`              | public | The visitor's recap; `?lang=en\|ar`. `404` unknown, `410` expired                                                  |
| GET    | `/r/:token/reorder/:makerId` | public | Counts the tap and redirects (`302`) to the maker's consented WhatsApp                                             |

Text endpoints take `?lang=en` (default) or `?lang=ar`. Prices are in AED and always come from the catalog.

A visit with no writes for 5 minutes counts as ended. Writes to an ended visit, including a second checkout, get `409` with the code `session_ended`.

Errors are always `{ "error": { "code", "message", "request_id" } }`, never a stack trace. The request id is also in the `x-request-id` header and the logs.

## Security

- `helmet` headers; CORS limited to `CORS_ORIGINS`, the kiosk's methods and headers.
- JSON bodies up to 50 kb.
- Rate limits per IP: 120 requests/min on kiosk routes, 30/min on public routes. `/health` isn't limited.
- `TRUST_PROXY_HOPS` tells Express how many proxies sit in front, so limits apply to the real client IP and `X-Forwarded-For` can't be spoofed.
- Logs hold the method, path, status and request id only: no IP addresses, user agents, headers, query strings or recap tokens.
- Events store the type, time, product and maker only.
- The kiosk token is compared in constant time.

## Environment variables

Copy `.env.example` to `.env`. The API checks every variable at startup and exits listing anything missing.

| Variable                    | Required | Description                                                          |
| --------------------------- | -------- | -------------------------------------------------------------------- |
| `PORT`                      | no       | Port to listen on (default 4000; hosts usually set it)               |
| `CORS_ORIGINS`              | yes      | Comma-separated browser origins allowed to call the API              |
| `SUPABASE_URL`              | yes      | Supabase project URL                                                 |
| `SUPABASE_ANON_KEY`         | yes      | Anon or publishable key for maker authentication                     |
| `SUPABASE_SERVICE_ROLE_KEY` | yes      | Service role (secret) key. Server only                               |
| `OPENAI_API_KEY`            | yes      | OpenAI key for the voice and text guide                              |
| `OPENAI_REALTIME_MODEL`     | yes      | Realtime model name                                                  |
| `OPENAI_TEXT_MODEL`         | yes      | Text model name                                                      |
| `KIOSK_TOKEN`               | yes      | Shared kiosk secret, at least 32 characters (`openssl rand -hex 32`) |
| `PUBLIC_RECAP_BASE_URL`     | yes      | Recap page base URL; the QR code points to `<base>/<token>`          |
| `RECAP_TTL_DAYS`            | no       | Days a recap link works (default 90)                                 |
| `TRUST_PROXY_HOPS`          | no       | Proxies in front of the API (default 1)                              |
| `LOG_LEVEL`                 | no       | pino log level (default `info`)                                      |

## Running and testing

From the repository root:

```sh
pnpm install
pnpm db:start && pnpm db:reset   # local Supabase with SAMPLE data
pnpm --filter @shada/api dev     # http://localhost:4000
```

| Command                          | What it runs                                                                           |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| `pnpm --filter @shada/api test`  | Unit tests: no database needed                                                         |
| `pnpm db:test`                   | Database tests against local Supabase, including a full visit from greeting to reorder |
| `pnpm --filter @shada/api build` | Compiles to `dist/`                                                                    |

## Deployment

The API ships as a Docker image built from the repository root:

```sh
docker build -f apps/api/Dockerfile -t shada-api .
docker run --env-file apps/api/.env -p 4000:4000 shada-api
```

The image holds only the API and `packages/shared`, runs as a non-root user, and starts with `node apps/api/dist/server.js`.

`railway.json` at the repository root configures Railway: it builds with this Dockerfile, redeploys only when the API, the shared package or the lockfile change, and checks `/health` before switching traffic. Follow the [deployment guide](../../docs/deployment.md) to preview and apply migrations to an explicit hosted project and configure the service.

## Voice and text guide

All guide routes require a kiosk token. `POST /realtime/session` checks the active visit, prepares localized instructions and tools, and returns a short-lived OpenAI client secret for WebRTC. It returns HTTP 503 when `VOICE_ENABLED=false`. `POST /tools/:name` accepts the server catalog tools. `POST /chat/text` uses the same instructions and catalog tools and returns a reply and pending screen actions.

| Variable                     | Description                                                                 |
| ---------------------------- | --------------------------------------------------------------------------- |
| `OPENAI_API_KEY`             | Server-only key for the OpenAI project                                      |
| `OPENAI_REALTIME_MODEL`      | Realtime speech model available to the project                              |
| `OPENAI_TEXT_MODEL`          | Model with Responses API function calling                                   |
| `OPENAI_TRANSCRIPTION_MODEL` | Realtime input-audio transcription model                                    |
| `OPENAI_TTS_VOICE`           | Realtime voice (defaults to `ash`)                                          |
| `VOICE_ENABLED`              | Set to `true` to allow voice. Defaults to `false`. Text still works.        |
| `OPENAI_SESSION_MAX_SECONDS` | Maximum voice connection time on the kiosk, 1–300 seconds. Defaults to 300. |

Set the dedicated OpenAI project's approved monthly spend limit in **Limits** and enable hard enforcement. Add a spend alert below the limit and allow only the models used by the kiosk. Enforcement can lag tracked spending. The kiosk closes WebRTC when its voice timer expires or the visit ends, while the project limit applies to upstream spend. [OpenAI project spend controls](https://help.openai.com/en/articles/9186755-managing-projects-in-the-api-platform)

Usage logs contain the visit ID, channel, secret-mint count or token counts. Shada keeps audio and captions out of server logs and storage. Text requests use `store: false`. Check the project's OpenAI data controls before enabling public voice. [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data)

### Checking voice

- `GET /realtime/health` (kiosk token) checks the key, each model and the session settings against OpenAI, and says how to fix anything that fails. It never returns the key.
- `pnpm voice:smoke` from the root mints a session with the real settings and tools, then asks one text question over the Realtime API. It costs a fraction of a cent.
- On the kiosk, `/lab/voice` (development, or a paired screen) runs every step live: secure page, proxy and pairing, API settings, text chat, microphone, session, WebRTC call, audio and Realtime events.
- When OpenAI refuses a request, the API logs `OpenAI request failed` with the status, error code and rejected field, never the message.

Run `pnpm eval:smoke` from the root for 12 endpoint checks with mocked OpenAI and SAMPLE data. To run the four-case live subset, start a local API on the approved SAMPLE database and run `EVAL_API_URL=http://localhost:4001 pnpm eval:smoke --live`. The live command loads credentials from the API environment and checks the catalog before sending questions.
