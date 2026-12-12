# Shada · شذى

Shada is an animated camel that helps home makers sell at the Al Dhafra heritage souq. It runs on a big screen at a maker's stall. Visitors talk to it by voice or touch. It explains the maker's products, suggests gifts, builds a basket, and sends the visitor to the maker's counter to pay. Before they leave, visitors scan a QR code that opens a recap of their visit on their phone, with a button to order again from the maker.

Built for the Tatweer Hackathon (Al Dhafra edition), Community track.

> **Status:** in development. The sections below describe the app we are building; features land over the coming days.

## The problem

- **Visitors forget.** People enjoy the festival, but leave with nothing that keeps them connected to Al Dhafra or the makers they met.
- **Makers are busy and on their own.** Many sellers in the souq are home-based makers, often mothers, who make perfumes, incense, crafts and food themselves. Explaining every product to every visitor takes time, and hiring a salesperson costs money.
- **Reordering is hard.** A visitor who loved a perfume often has no easy way to find the maker and buy it again once the festival is over.

We are still testing the second and third points with makers at the souq.

## What Shada does

1. **Greets visitors.** While idle, the camel blinks, chews and flicks its ears, with a "Tap to talk / اضغط وتكلم" banner.
2. **Answers questions.** Visitors ask by voice (English, with Arabic on the way) or by tapping. The camel explains what a product is, how to use it, who made it and what it costs.
3. **Recommends.** In a few questions (gift or for home, soft or strong scent, budget) it suggests up to four products.
4. **Builds a basket.** Visitors add items, and the camel shows a handoff slip with an order number and total in AED. **Payment happens at the maker's counter, not in the app.**
5. **Sends the visitor home with a recap.** A QR code opens "Your Al Dhafra Edition", a newspaper-style page with the products they looked at, the maker's story and an **Order again** button that opens WhatsApp with a ready message.

### Honest by design

- The camel only uses product information the maker has approved. If it doesn't know something, it says so and suggests asking the maker.
- No health claims, no invented heritage stories, no pressure tactics, and it never asks for or reveals recipes.
- It says it is an AI guide if asked.
- A maker's contact details appear only for the channels she has switched on.
- Shada collects no personal data from visitors and does not store voice recordings. Voice is processed by OpenAI to answer the visitor.

## How it works

```
 Visitor ──voice──▶ Kiosk (Next.js) ◀──WebRTC──▶ OpenAI Realtime
                         │                         (listens, thinks, speaks)
                         │ tool calls
                         ▼
                    API (Express) ──▶ Supabase (Postgres)
                                       products, makers, orders
```

The kiosk streams the visitor's voice to OpenAI. When the model needs a fact, such as a product's price, it calls a tool. The kiosk forwards that call to our API, which reads only maker-approved fields from the database. The OpenAI key never reaches the browser: the API hands the kiosk a short-lived session key for each visit.

If something fails, the app falls back step by step: from live voice to a slower voice pipeline, then to text and touch, then to offline browsing. It never shows a blank screen.

## Tech stack

| Part                           | Built with                                     |
| ------------------------------ | ---------------------------------------------- |
| Kiosk, recap page, maker admin | Next.js (App Router), TypeScript, Tailwind CSS |
| API                            | Express, TypeScript, zod                       |
| Database, auth, images         | Supabase (Postgres with row-level security)    |
| Voice and conversation         | OpenAI Realtime API                            |
| Camel animation                | Rive, with an SVG and Motion fallback          |
| Monorepo                       | pnpm workspaces, Turborepo                     |
| Tests                          | Vitest, Playwright                             |

## Project layout

```
apps/
  kiosk/      Next.js app for the stall screen (later also the recap page and maker admin)
  api/        Express API that the kiosk talks to
packages/
  shared/     zod schemas and types shared by the apps
  camel/      the camel avatar
supabase/     database migrations, access policies and sample data
```

## Getting started

### Requirements

- Node.js 24 (see `.nvmrc`)
- pnpm 12 (run `corepack enable` once; the version is pinned in `package.json`)
- Docker, for the local Supabase database

### Install

```bash
git clone https://github.com/Paul-Apo/Shadha.git
cd Shadha
pnpm install
```

Then install the git pre-commit hook once. Before each commit it scans for secrets with [gitleaks](https://github.com/gitleaks/gitleaks#installing) (install it first), runs the repository checks and formats staged files:

```bash
pnpm exec lefthook install
```

### Configure

Create your environment files from the examples:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/kiosk/.env.example apps/kiosk/.env.local
```

| Variable                       | App   | What it is                                                                                       |
| ------------------------------ | ----- | ------------------------------------------------------------------------------------------------ |
| `PORT`                         | API   | Port for the API (default 4000)                                                                  |
| `CORS_ORIGINS`                 | API   | Comma-separated list of allowed origins, e.g. `http://localhost:3000`                            |
| `SUPABASE_URL`                 | API   | URL of your Supabase project                                                                     |
| `SUPABASE_SERVICE_ROLE_KEY`    | API   | Supabase service role key; keep it secret                                                        |
| `OPENAI_API_KEY`               | API   | Your OpenAI key; keep it secret                                                                  |
| `OPENAI_REALTIME_MODEL`        | API   | The OpenAI Realtime model to use                                                                 |
| `OPENAI_TEXT_MODEL`            | API   | The text model used when live voice is unavailable                                               |
| `KIOSK_TOKEN`                  | API   | Shared secret the kiosk sends with each request; at least 32 characters (`openssl rand -hex 32`) |
| `PUBLIC_RECAP_BASE_URL`        | API   | Base URL of the recap page, e.g. `http://localhost:3000/r`                                       |
| `RECAP_TTL_DAYS`               | API   | Days a recap link keeps working (default 90)                                                     |
| `TRUST_PROXY_HOPS`             | API   | Proxies in front of the API, for rate limiting by client IP (default 1)                          |
| `API_URL`                      | Kiosk | Where the API runs, e.g. `http://localhost:4000`. Server only                                    |
| `KIOSK_TOKEN`                  | Kiosk | The same value as the API's `KIOSK_TOKEN`. Server only                                           |
| `KIOSK_PIN`                    | Kiosk | 6–12 digit PIN the operator enters once on `/pair`                                               |
| `KIOSK_COOKIE_SECRET`          | Kiosk | Signs the pairing cookie; at least 32 characters                                                 |
| `KIOSK_ID`                     | Kiosk | Name of this screen in visit records (default `kiosk-1`)                                         |
| `NEXT_PUBLIC_IDLE_RESET_MS`    | Kiosk | Milliseconds without a touch before the kiosk resets (default 60000)                             |
| `NEXT_PUBLIC_DEFAULT_LANGUAGE` | Kiosk | Language a new visit starts in: `en` (default) or `ar`                                           |
| `NEXT_PUBLIC_CAMEL_ENGINE`     | Kiosk | Camel animation: `motion` (default) or `rive`; see [packages/camel](packages/camel/README.md)    |

The API and the kiosk server check their variables when they start and exit with a list of anything missing.

The browser never talks to the API directly and never sees the kiosk token. It calls the kiosk's own `/api/k/*` routes, which accept only a fixed list of API calls, add the token on the server and forward them. Those routes answer `401` until the screen is paired: open `/pair` on the kiosk once and enter `KIOSK_PIN`; the screen then keeps a signed, httpOnly cookie for 30 days. Five wrong PINs in 10 minutes lock pairing for the rest of that window.

### Start the database

```bash
pnpm db:start
```

This starts Supabase locally in Docker, creates the tables and loads the SAMPLE data. It prints the local URLs and keys: put the **Project URL** in `SUPABASE_URL` and the **Secret** key in `SUPABASE_SERVICE_ROLE_KEY`. Run `pnpm db:reset` at any time to start again from a clean database. See [supabase/README.md](supabase/README.md) for the schema and access rules.

### Run

```bash
pnpm dev
```

- Kiosk: <http://localhost:3000>
- API: <http://localhost:4000>. Check it with `curl localhost:4000/health`, which returns `{"status":"ok","version":"0.1.0"}`.

For a stall or a big screen, open the kiosk in Chrome's kiosk mode:

```bash
google-chrome --kiosk http://localhost:3000
```

### Test and other commands

Run these from the repository root:

| Command          | What it does                                                            |
| ---------------- | ----------------------------------------------------------------------- |
| `pnpm dev`       | Runs the kiosk and the API with live reload                             |
| `pnpm build`     | Builds every app and package                                            |
| `pnpm test`      | Runs the tests                                                          |
| `pnpm e2e`       | Runs the kiosk's browser tests (see [apps/kiosk](apps/kiosk/README.md)) |
| `pnpm lint`      | Lints the code                                                          |
| `pnpm typecheck` | Type-checks the code                                                    |
| `pnpm format`    | Formats the code with Prettier                                          |
| `pnpm hygiene`   | Checks for files that must not be committed                             |
| `pnpm db:test`   | Tests the database access rules                                         |
| `pnpm db:stop`   | Stops the local database                                                |

## API

The kiosk talks to the API over HTTP. Every endpoint except `/health` and the visitor's recap links needs the kiosk's shared token in the `x-kiosk-token` header. Endpoints that return text take `?lang=en` (default) or `?lang=ar`; empty Arabic text falls back to English.

| Method | Path                     | What it returns                                                                                                                                                                                                                                                                             |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`                | `{ "status": "ok", "version": "…" }`                                                                                                                                                                                                                                                        |
| GET    | `/catalog/index`         | A compact list of every approved product                                                                                                                                                                                                                                                    |
| GET    | `/products`              | Product summaries. Filters: `q` (text), `category`, `strength`, `occasion`, `max_price` (AED)                                                                                                                                                                                               |
| GET    | `/products/:id`          | One approved product with its approved FAQ answers and a maker summary                                                                                                                                                                                                                      |
| GET    | `/makers/:id`            | A maker's profile with only the contacts they've switched on and consented to show on the screen                                                                                                                                                                                            |
| POST   | `/sessions`              | Starts a visit. Body: `{ "kioskId": "stall-1", "language": "en" }`. Returns `{ sessionId, language }`                                                                                                                                                                                       |
| PATCH  | `/sessions/:id`          | Switches the visit language. Body: `{ "language": "ar" }`                                                                                                                                                                                                                                   |
| POST   | `/sessions/:id/end`      | Ends the visit                                                                                                                                                                                                                                                                              |
| POST   | `/sessions/:id/checkout` | Hands the basket to the makers. Body: `{ "items": [{ "productId": "…", "quantity": 2 }] }`. Prices come from the catalog. Places one order per maker, numbered `SH-001`, `SH-002`, … per maker per day, ends the visit, and returns the orders, the total and the recap URL for the QR code |
| POST   | `/events`                | Records an anonymous event. Body: `{ "sessionId": "…", "type": "product_viewed", "productId": "…" }`. Types: `product_viewed`, `product_added`. Checkout, recap and reorder events are recorded by the API                                                                                  |

A visit with no activity for 5 minutes counts as ended: writes to an ended visit return `409` with the code `session_ended`, and the kiosk starts a new session.

### Recap links (public)

The visitor scans a QR code to open their recap. These endpoints need no token and are limited to 30 requests a minute per IP.

| Method | Path                         | What it does                                                                                                                                                                                                                                                           |
| ------ | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/recap/:token`              | The visit's recap: date, language, the products viewed or ordered with their stories, and each maker's story, recap contacts and reorder links. `?lang=en\|ar` overrides the visit's language. `404` for an unknown token, `410` once it's older than `RECAP_TTL_DAYS` |
| GET    | `/r/:token/reorder/:makerId` | Counts the tap, then redirects to the maker's WhatsApp with a ready-made message. Only for makers who consented to share WhatsApp on the recap                                                                                                                         |

The recap holds no session id and nothing about the visitor. Events store only the event type, time, product and maker: no IP address or user agent. Reorder messages are in `apps/api/src/reorder/messages.ts`.

The full API reference, including the OpenAPI spec at `GET /openapi.json`, environment variables and deployment, is in [`apps/api/README.md`](apps/api/README.md).

Errors look like `{ "error": { "code": "not_found", "message": "Product not found", "request_id": "…" } }`. The request id is also in the `x-request-id` response header and in the API's logs.

## Using Shada

### As a visitor

1. Tap the screen, or hold the talk button, and ask a question, for example _"What is bakhoor?"_ or _"I need a gift for my mother under 150 dirhams."_
2. Release the button when you finish speaking. What the camel heard appears on screen as captions.
3. Prefer not to talk? Tap the suggested questions or browse the product grid.
4. Tap **Add to basket** on anything you like, then **Checkout**.
5. Show the handoff slip to the maker and pay at the counter.
6. Scan the QR code to keep your recap. Tap **Order again** any time to message the maker on WhatsApp.

The kiosk resets itself after 60 seconds of no activity, ready for the next visitor.

### At the stall (operator)

- **Souq mode** (default) uses push-to-talk, so background noise doesn't confuse the camel. **Quiet mode** listens automatically and suits calm rooms.
- The hidden operator panel opens with a long press on a screen corner and a PIN. From there you can reset the kiosk, lock the language, mute the camel and see today's orders.

### As a maker

Makers sign in at `/admin` to edit their products, prices and stories, and choose which contact details (WhatsApp, Instagram, phone and so on) visitors can see on the screen and on the recap.

## Sample data

Until a maker agrees to share their real products, the app runs on clearly labelled **SAMPLE** makers and products with placeholder contacts. Real maker data is never committed to this repository.
