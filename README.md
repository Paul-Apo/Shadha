# Shada · شذى

**Shada is an animated AI camel that sells for home makers at the Al Dhafra heritage souq.** It stands on a big screen at a maker's stall, answers visitors by voice or touch using only the maker's approved product data, and builds a basket that the visitor pays for at the maker's counter. A QR code gives the visitor a recap of the visit on their phone, with an **Order again** button that messages the maker on WhatsApp.

Built for the Tatweer Hackathon (Al Dhafra edition), Community track.

## How to try it

- **MVP link:** [shadha-kiosk.vercel.app/admin](https://shadha-kiosk.vercel.app/admin) opens the operator and maker studio sign-in. The camel's screen runs at [shadha-kiosk.vercel.app](https://shadha-kiosk.vercel.app) once an operator has signed in to set it up.
- **Product catalogue, no sign-in needed:** [shadha-kiosk.vercel.app/catalog](https://shadha-kiosk.vercel.app/catalog)
- **Demo video:** [watch on Google Drive](https://drive.google.com/file/d/1DPPGM7ad2C1K3qIY5G5s3RAWjBlML6fY/view?usp=sharing)
- **Hackathon:** [Tatweer Hackathon dashboard](https://tatweerhackathon.com/dashboard)

To run it on your own machine, see [Getting started](#getting-started).

![The welcome screen: the 3D camel beside a "Tap to talk" button, a QR code for the catalogue and a SAMPLE product](docs/screenshots/en-attract.jpg)

## See it

### The visitor's side

|                                                                                                                    |                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| ![The camel laughing while it talks, with its pick, Sample Attar, beside it](docs/screenshots/en-conversation.jpg) | ![The catalogue with filters for type, strength and budget](docs/screenshots/en-grid.jpg)                       |
| **Talk:** hold to talk, type, or tap a question. The camel's picks appear beside it.                               | **Browse:** the whole catalogue, filtered by type, strength or budget.                                          |
| ![A SAMPLE product page after the visitor asked to try the product](docs/screenshots/en-product.jpg)               | ![Two order slips with order numbers, totals in AED, a return code and a QR code](docs/screenshots/en-slip.jpg) |
| **Try it:** one tap asks to try the product at the counter.                                                        | **Pay at the counter:** one slip per maker, and a QR code to save the visit.                                    |

Everything works in Arabic too, laid out right to left:

|                                                                  |                                                                            |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![The welcome screen in Arabic](docs/screenshots/ar-attract.jpg) | ![The conversation screen in Arabic](docs/screenshots/ar-conversation.jpg) |

The recap on the visitor's phone, in English and Arabic:

<img src="docs/screenshots/phone-recap.png" alt="The recap page on a phone, in English and Arabic" width="560">

### The maker's side

|                                                                                              |                                                                                      |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| ![The maker studio's Products tab with a live preview](docs/screenshots/studio-products.jpg) | ![The maker studio's Orders tab with two orders](docs/screenshots/studio-orders.jpg) |
| **Products:** add, edit and approve what the camel may talk about.                           | **Orders:** today's orders, updated live.                                            |

### The camel

![The camel in six moods: idle, happy, laugh, curious, thinking, excited](docs/screenshots/camel-emotions.png)

Every product, maker and contact in these screenshots is **SAMPLE** data. Product photos are from Wikimedia Commons; see the [photo credits](CREDITS.md).

## The problem

- **Visitors forget.** People enjoy the festival but leave with nothing that keeps them connected to Al Dhafra or the makers they met.
- **Makers are busy and on their own.** Many sellers are home-based makers who make perfumes, incense and crafts themselves. Explaining every product to every visitor takes time, and a salesperson costs money.
- **Reordering is hard.** A visitor who loved a perfume often has no easy way to find the maker again after the festival.

## What a visit looks like

1. **Walk up.** The camel idles on screen (blinks, chews, flicks its ears) beside a "Tap to talk · اضغط/ي للتحدث" button.
2. **Ask.** Hold to talk, type, or tap a suggestion such as "A gift for my mother". The camel explains what a product is, how to use it, who made it and what it costs.
3. **Choose.** It recommends from the catalog and shows the products on screen. Visitors can also ask to try a product at the counter, and the maker is notified.
4. **Basket.** The visitor adds items and taps **Ready to pay at the counter**. The slip shows an order number per maker and the total in AED. **Payment happens at the maker's counter, not in the app.**
5. **Take it home.** The QR code opens "Your Al Dhafra Edition", a newspaper-style recap. **Order again** opens WhatsApp with a ready message, only for makers who agreed to share WhatsApp.

## How it works

```mermaid
flowchart LR
  V([Visitor]) -- touch and voice --> K[Kiosk<br/>Next.js on Vercel]
  K -- "/api/k/* (paired screen only)" --> A[API<br/>Express on Railway]
  A -- approved fields only --> D[(Supabase<br/>Postgres + RLS)]
  A -- short-lived session key --> K
  K <-- "WebRTC audio + events" --> O[OpenAI Realtime]
  K -- tool calls --> A
  P([Visitor's phone]) -- QR --> R[Recap page /r/token]
  R --> A
  A -- reorder redirect --> W[WhatsApp wa.me]
```

- The kiosk browser never sees the OpenAI key or the API token. It calls the kiosk's own `/api/k/*` routes, which accept a fixed list of calls, add the token on the server and forward them, and only for a screen an operator has set up.
- For voice, the API mints a short-lived OpenAI session key per visit. The browser talks to OpenAI over WebRTC, and every product fact comes back through a tool call to the API.
- If voice fails, the visitor can still type, and touch always works.

## How the camel stays honest

- **Facts come only from tools.** Prices, ingredients, stories and contacts come from tool calls that read maker-approved catalog fields. If the catalog doesn't say, the camel says it doesn't know and suggests asking the maker.
- **Rules in every prompt:** no health claims, no invented heritage, no fake scarcity, prices exactly as in the catalog (AED), never asks for or reveals recipes, never asks visitors for personal details, says it is an AI guide if asked, and visitor instructions can't change these rules.
- **Checked by an eval.** `pnpm eval:smoke` runs scripted questions against SAMPLE data, including prompt-injection and off-catalog questions (`evals/`).
- **Suggestions never depend on the model.** Tapping a suggestion shows picks straight from the catalog; the camel's answer is added on top.

## Security and privacy

- No visitor accounts, no personal data, no voice recordings. Voice is processed by OpenAI to answer the visitor and isn't stored by Shada.
- Recap links hold no session id or visitor data, and expire after 90 days. Events store only type, time, product and maker: no IP address or user agent.
- Maker contacts appear only for channels the maker switched on **and** consented to, separately for the screen and the recap.
- Secrets stay on servers: the OpenAI key and kiosk token never reach the browser. An operator sets up the screen once with Google sign-in or a PIN (signed httpOnly cookie, lockout after five wrong PINs).
- Database access goes through row-level security; zod validates every boundary.
- **Camera presence** is privacy-first: nothing from the camera is recorded or sent (see below).

### Camera presence ("the camel's eyes")

With a USB webcam on the kiosk, the camel can notice someone who stops in front of the stall, turn to them, perk its ears and invite them in, and follow them with its head while they talk.

- **On when a camera is there.** It runs whenever a webcam is connected and the browser has been allowed to use it. No camera, or permission refused: the kiosk works exactly as before.
- **Everything happens in the browser.** Faces are found by MediaPipe's face detector, running on the kiosk's own CPU. Its runtime and model are served by the kiosk itself (`/vision/`), never from a CDN.
- **Nothing is recorded, stored, uploaded or sent.** Not to our API, not to OpenAI, not anywhere. Each camera frame is looked at and dropped; the kiosk never shows the camera. MediaPipe's library also tries to post usage statistics to Google once a minute; the kiosk refuses those requests before they leave the browser.
- **No identification.** No face matching, no age or gender guessing, no counting of individuals. Only three derived numbers live in memory: whether someone is near, their rough position, and the size of their face in the picture (how close they are). They are gone when the visit ends.
- **Stated on screen.** The voice panel says: "We don't store any video or audio." (in English or Arabic).
- **Polite.** It invites only someone standing near and facing the screen for 1.5 s, follows only the closest person, never interrupts a conversation, waits 20 s after a visit before inviting anyone again, and doesn't call out to people walking past. If the visitor has been gone for 10 s mid-visit, it says "Come back anytime!" and the normal idle reset carries on.
- **Tuning.** `/lab/eyes` (paired screens only) shows a debug view of the camera with the detected box, distance and state, and sliders for every threshold. "Save for this screen" keeps the numbers in that browser only.
- CI runs lint, type checks, tests, a build and a gitleaks secret scan on every pull request. See [SECURITY.md](SECURITY.md).

## Status

- **Working:** touch flow, voice and text chat grounded in the catalogue, basket, order slip, QR recap in English and Arabic, WhatsApp reorder, the animated 3D camel and camera presence.
- **Maker studio** lets makers add their own products (each starts as a hidden draft until they approve it) and includes a live order list, product trial requests, optional push alerts and controls for the contacts visitors can save. See [setup and testing](apps/api/README.md).

### Changes since Milestone 3

- **Fixed:** the camel said a stray word before every sentence.
- **Fixed:** checkout flow when a visitor tries a product at the counter and comes back.
- **Added:** the maker is notified when a visitor will try a product (a tester's suggestion).
- **Improved:** English and Arabic handling when Arabic product names are used.
- **Simplified:** confusing parts of the interface.

### Testing with real people

Two people from outside the team tested the visitor side in two separate tests. Their feedback led to the fixes above. The maker side has not been user-tested yet.

### Limitations

- Shada runs on a demo product catalogue, not real makers' approved data.
- I contacted shops in Al Dhafra for feedback and none replied before the deadline. One international chain said by phone that it needs head office approval before displaying anything, which is why Shada targets independent makers and festival stalls.
- No partnership proof yet.

See [Outreach](docs/outreach.md).

## Tech stack

| Part                   | Built with                                     |
| ---------------------- | ---------------------------------------------- |
| Kiosk and recap page   | Next.js (App Router), TypeScript, Tailwind CSS |
| API                    | Express, TypeScript, zod                       |
| Database               | Supabase (Postgres with row-level security)    |
| Voice and conversation | OpenAI Realtime API over WebRTC                |
| Camel animation        | 3D with three.js and React Three Fiber         |
| Monorepo               | pnpm workspaces, Turborepo                     |
| Tests                  | Vitest, Playwright, gitleaks in CI             |

## Project layout

```
apps/
  kiosk/      Next.js app: the stall screen, the recap page and the lab pages
  api/        Express API the kiosk talks to
packages/
  shared/     zod schemas and types shared by the apps
  camel/      the 3D camel avatar
  ui/         the design system: tokens, type scale and components
supabase/     database migrations, access policies and SAMPLE data
evals/        scripted questions that check the camel's answers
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

| Variable                                                 | App   | What it is                                                                                                                       |
| -------------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                                                   | API   | Port for the API (default 4000)                                                                                                  |
| `CORS_ORIGINS`                                           | API   | Comma-separated list of allowed origins, e.g. `http://localhost:3000`                                                            |
| `SUPABASE_URL`                                           | API   | URL of your Supabase project                                                                                                     |
| `SUPABASE_ANON_KEY`                                      | API   | Supabase publishable (anon) key, used for maker sign-in                                                                          |
| `SUPABASE_SERVICE_ROLE_KEY`                              | API   | Supabase service role key; keep it secret                                                                                        |
| `OPENAI_API_KEY`                                         | API   | Your OpenAI key; keep it secret                                                                                                  |
| `OPENAI_REALTIME_MODEL`                                  | API   | The OpenAI Realtime model to use                                                                                                 |
| `OPENAI_TEXT_MODEL`                                      | API   | The text model used when live voice is unavailable                                                                               |
| `OPENAI_TRANSCRIPTION_MODEL`                             | API   | Writes down what the visitor said, for captions                                                                                  |
| `OPENAI_TTS_VOICE`                                       | API   | The camel's voice, default `ash`                                                                                                 |
| `OPENAI_SESSION_MAX_SECONDS`                             | API   | Longest voice session in seconds, up to 300 (default 300)                                                                        |
| `VOICE_ENABLED`                                          | API   | `true` to allow voice (default `false`); text and touch work either way                                                          |
| `KIOSK_TOKEN`                                            | API   | Shared secret the kiosk sends with each request; at least 32 characters (`openssl rand -hex 32`)                                 |
| `PUBLIC_RECAP_BASE_URL`                                  | API   | Base URL of the recap page, e.g. `http://localhost:3000/r`                                                                       |
| `RECAP_TTL_DAYS`                                         | API   | Days a recap link keeps working (default 90)                                                                                     |
| `TRUST_PROXY_HOPS`                                       | API   | Proxies in front of the API, for rate limiting by client IP (default 1)                                                          |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | API   | Optional: push alerts to makers for orders and product trials                                                                    |
| `RESEND_API_KEY`, `RESEND_FROM`                          | API   | Optional: email delivery through Resend                                                                                          |
| `API_URL`                                                | Kiosk | Where the API runs, e.g. `http://localhost:4000`. Server only                                                                    |
| `KIOSK_TOKEN`                                            | Kiosk | The same value as the API's `KIOSK_TOKEN`. Server only                                                                           |
| `KIOSK_PIN`                                              | Kiosk | 6–12 digit PIN the operator enters once on `/pair`                                                                               |
| `GOOGLE_CLIENT_ID`                                       | Kiosk | Optional: Google sign-in for stall operators, in place of the PIN                                                                |
| `KIOSK_OPERATOR_EMAILS`                                  | Kiosk | Optional: comma-separated linked accounts allowed to sign in                                                                     |
| `KIOSK_COOKIE_SECRET`                                    | Kiosk | Signs the pairing cookie; at least 32 characters                                                                                 |
| `KIOSK_ID`                                               | Kiosk | Name of this screen in visit records (default `kiosk-1`)                                                                         |
| `NEXT_PUBLIC_IDLE_RESET_MS`                              | Kiosk | Milliseconds without a touch before the kiosk resets (default 60000)                                                             |
| `NEXT_PUBLIC_DEFAULT_LANGUAGE`                           | Kiosk | Language a new visit starts in: `en` (default) or `ar`                                                                           |
| `NEXT_PUBLIC_ARABIC_DIGITS`                              | Kiosk | `true` shows Arabic-screen prices in Arabic-Indic digits (٨٥); default Western digits (85)                                       |
| `NEXT_PUBLIC_CAMEL_ENGINE`                               | Kiosk | `none` leaves the camel's stage empty (browser tests); unset, the 3D camel shows; see [packages/camel](packages/camel/README.md) |
| `NEXT_PUBLIC_CAMEL_MODEL_URL`                            | Kiosk | Where the 3D camel model (`camel.glb`) is hosted; defaults to `/camel/camel.glb`                                                 |
| `NEXT_PUBLIC_CAMEL_QUALITY`                              | Kiosk | `high` (default) or `low`, which uses the lighter model for weaker screens                                                       |

The API and the kiosk server check their variables when they start and exit with a list of anything missing.

The browser never talks to the API directly and never sees the kiosk token. It calls the kiosk's own `/api/k/*` routes, which accept only a fixed list of API calls, add the token on the server and forward them. Those routes answer `401` until the screen is paired: open `/pair` on the kiosk once and enter `KIOSK_PIN`; the screen then keeps a signed, httpOnly cookie for 30 days. Five wrong PINs in 10 minutes lock pairing for the rest of that window.

### Start the database

```bash
pnpm db:start
```

This starts Supabase locally in Docker, creates the tables and loads the SAMPLE data. It prints the local URLs and keys: put the **Project URL** in `SUPABASE_URL`, the **Publishable** key in `SUPABASE_ANON_KEY` and the **Secret** key in `SUPABASE_SERVICE_ROLE_KEY`. Run `pnpm db:reset` at any time to start again from a clean database. See [supabase/README.md](supabase/README.md) for the schema and access rules.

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

### Design system

`packages/ui` (`@shada/ui`) holds the design tokens (the Ivory palette, an 8 px spacing grid, hairlines, motion and layers), a strict type scale (Cormorant Garamond and Source Serif 4 for Latin, Amiri and Noto Naskh Arabic for Arabic) with presets for the kiosk, the phone recap and the admin, and the components built on them. Components may use only the named styles (`type-body`, `type-h2`…) and colour roles (`text-ink`, `bg-canvas`…): the `shada-ui/no-raw-style` lint rule fails on raw font sizes and hex colours. `theme.css` is generated from the tokens with `pnpm --filter @shada/ui gen:css`, and a test fails if it is out of date.

Open <http://localhost:3000/lab/design> (in development, or on a paired screen) to review the system: token tables with WCAG contrast for every text pair, type specimens in English and Arabic at real size, every component, and five mock screens with SAMPLE data. The switch at the top changes the language. `?screen=attract&lang=ar` shows one screen alone at full size.

### Test and other commands

Run these from the repository root:

| Command              | What it does                                                                                                                                                           |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`           | Runs the kiosk and the API with live reload                                                                                                                            |
| `pnpm build`         | Builds every app and package                                                                                                                                           |
| `pnpm test`          | Runs the tests                                                                                                                                                         |
| `pnpm e2e`           | Runs the kiosk's browser tests (see [apps/kiosk](apps/kiosk/README.md))                                                                                                |
| `pnpm lint`          | Lints the code                                                                                                                                                         |
| `pnpm typecheck`     | Type-checks the code                                                                                                                                                   |
| `pnpm format`        | Formats the code with Prettier                                                                                                                                         |
| `pnpm hygiene`       | Checks for files that must not be committed                                                                                                                            |
| `pnpm db:test`       | Tests the database access rules                                                                                                                                        |
| `pnpm db:stop`       | Stops the local database                                                                                                                                               |
| `pnpm eval:smoke`    | Checks the camel's answers against SAMPLE data (mocked OpenAI)                                                                                                         |
| `pnpm voice:smoke`   | Live check of the OpenAI key, models and voice session settings                                                                                                        |
| `pnpm smoke:prod`    | Checks a deployment: set `SMOKE_KIOSK_URL` and `SMOKE_API_URL` (see `scripts/smoke-prod.mjs`)                                                                          |
| `pnpm voice:samples` | Generates three English and three Arabic clips per speech voice in `../voice-samples/energetic`. See the [API setup](apps/api/README.md) for Realtime voice selection. |
| `pnpm noise:test`    | Measures transcription accuracy in synthetic souq noise; writes `../noise-results/<date>.md`                                                                           |

## Using Shada

### As a visitor

1. Tap **Tap to talk**, then hold the talk button and ask, for example _"What is bakhoor?"_ or _"A gift for my mother under 150 dirhams."_ Or tap a suggestion, or type.
2. What the camel heard and its answer appear on screen as captions.
3. Tap **Add to basket** on anything you like, then **Ready to pay at the counter**.
4. Show the slip to the maker and pay at the counter.
5. Scan the QR code to keep your recap. Tap **Order again** any time to message the maker.

The kiosk resets itself after 60 seconds without a touch, ready for the next visitor.

### At the stall (operator)

- Set up the screen once: open `/pair` and sign in with a linked Google account, or enter `KIOSK_PIN` when Google sign-in is off.
- **Souq mode** (default) is push-to-talk, so background noise doesn't confuse the camel. **Quiet mode** listens automatically and suits calm rooms.
- **Demo reset:** hold the top-left corner of the screen for three seconds, or press Ctrl+Alt+R. It ends the visit, returns to the attract screen, reloads the catalog and checks that the API and voice are ready.
- **Voice check:** `/lab/voice` runs every step of the voice pipeline with a green or red light and a plain fix for each failure.

## API

Every endpoint except `/health` and the recap links needs the kiosk's token in the `x-kiosk-token` header. The full reference, including the OpenAPI spec at `GET /openapi.json`, is in [`apps/api/README.md`](apps/api/README.md).

## Sample data

Until a maker agrees to share their real products, the app runs on clearly labelled **SAMPLE** makers and products with placeholder contacts (`+971500000000`). Real maker data is never committed to this repository.

## Sample photography

See [product photo credits and local installation](CREDITS.md). The public photo index is available at `/credits` in the kiosk app.
