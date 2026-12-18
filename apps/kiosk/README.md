# Kiosk

The Next.js app that runs on the stall screen. The browser only talks to this app; its server routes (`/api/k/*`) forward a fixed list of calls to the API with the kiosk token added.

## Environment

Server variables are checked when the app starts; it exits with a list of anything missing or invalid. They are read at runtime, so they are not needed at build time.

| Variable              | Required | Description                                                                                                 |
| --------------------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| `API_URL`             | yes      | Base URL of the API, e.g. `https://api.example.com` (no trailing path)                                      |
| `KIOSK_TOKEN`         | yes      | Same value as the API's `KIOSK_TOKEN`; at least 32 characters. Never exposed to the browser                 |
| `KIOSK_PIN`           | yes      | 6–12 digit PIN entered once on `/pair` to pair a screen                                                     |
| `KIOSK_COOKIE_SECRET` | yes      | Signs the pairing cookie; at least 32 characters (`openssl rand -hex 32`). Changing it unpairs every screen |
| `KIOSK_ID`            | no       | Name of this screen in visit records (default `kiosk-1`)                                                    |
| `PUBLIC_API_URL`      | no       | The API's address as visitors' phones reach it, for "Order again" links on the recap (default `API_URL`)    |

Build-time variables (inlined into the browser bundle, so changing them needs a rebuild):

| Variable                       | Default | Description                                        |
| ------------------------------ | ------- | -------------------------------------------------- |
| `NEXT_PUBLIC_IDLE_RESET_MS`    | `60000` | Milliseconds without a touch before a visit resets |
| `NEXT_PUBLIC_DEFAULT_LANGUAGE` | `en`    | Language of the attract screen (`en` or `ar`)      |
| `NEXT_PUBLIC_ARABIC_DIGITS`    | `false` | `true`: Arabic prices in Arabic-Indic digits       |
| `NEXT_PUBLIC_CAMERA_ENABLED`   | `false` | `true`: camera presence on by default              |

For local development, copy `.env.example` to `.env.local`.

Camera presence loads MediaPipe's face detector from `public/vision/`: the model (`models/blaze_face_short_range.tflite`, Apache 2.0) is committed; the WebAssembly runtime is copied from `@mediapipe/tasks-vision` by `scripts/sync-vision.mjs`, which `dev` and `build` run first.

## Recap page

`/r/<token>` is the visitor's "Al Dhafra Edition", opened from the QR shown after pickup confirmation. It's public: it needs no pairing, is server-rendered from the API's `GET /recap/:token`, and is kept out of search engines. The language comes from `?lang=en|ar`, then `Accept-Language`, then English. An unknown link gets a 404 page and an expired one an "expired" notice.

Checkout submits the order once. Shada asks visitors to pay the maker at the counter and collect their items. A visitor can confirm on the slip or choose **Off to pay**, then use **Back from the counter?** on the same kiosk. The six-digit return code works once for ten minutes. The recap link and language stay in that tab's memory through an idle reset. Reloading or closing the tab clears outstanding codes. Confirmation only opens the keepsake. The kiosk never takes payment or updates payment or fulfillment status. Offline slips keep their existing direct maker links.

The keepsake QR code (error correction M) encodes the checkout's `recapUrl`, so the API decides where it points: set the API's `PUBLIC_RECAP_BASE_URL` to this app's `/r`. On Railway that is `PUBLIC_RECAP_BASE_URL=https://<vercel-domain>/r`.

## Meet the maker

`MeetTheMaker` (`src/components/kiosk/MeetTheMaker.tsx`) shows a maker's name, approved story, photo (only if there is one) and the contacts she allowed on screen. It is under the maker line on a product page (the visitor opens it) and under each order on the slip. Pass `open` to open it from code, and `onOpen` to hear when it opens.

## The camel

The camel stands on the dune stage at the inline start of every screen (on the right in Arabic, where its lean also turns to face the content). `useCamelDirector()` (in `src/components/kiosk/use-camel-director.ts`) is the one place that decides what it does:

| Moment                   | Camel                                                                                    |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| Attract screen           | idle, with a playful moment about every 20 s (a peek, a tassel shake, a blink and smile) |
| First tap                | greet, happy                                                                             |
| Product opened           | curious                                                                                  |
| Item added               | hop, excited                                                                             |
| "Ask the maker" fallback | serious (calm and kind)                                                                  |
| Order slip               | happy                                                                                    |
| "Done"                   | bow, then back to attract                                                                |
| Idle reset               | back to attract                                                                          |

The table lives in `src/lib/camel-direction.ts`. Components report moments the store can't see with `useCamelCue`, and the AI can set an emotion directly with the director's `express`.

## Lab pages

`/lab/camel` drives the animated camel: a button per emotion, the greet/hop/bow triggers, listening and talking toggles, a `mouthOpen` slider, "fake speech" (a speech-like loudness pattern) and a microphone lip-sync test. Below it, the static artwork at kiosk and thumbnail sizes on light and dark backgrounds. Lab pages open only in development (`pnpm dev`) or on a paired screen; anywhere else they return 404.

## Tests

- `pnpm test` (here or at the root) runs the unit and component tests with Vitest. Component tests use jsdom and Testing Library.
- `pnpm e2e` runs the Playwright suite in `e2e/` against the real API and local Supabase with the SAMPLE seed:
  - it starts local Supabase if it is not running (Docker required);
  - it builds and starts the API on port 4100 (reading `apps/api/.env`) and the kiosk on port 3100 (into `.next-e2e`, with its own PIN and cookie secret and an 8-second idle reset);
  - it covers pairing, a full touch purchase in English and in Arabic, the idle reset, `401` when unpaired, an axe accessibility check (WCAG 2.1 AA, serious and critical issues fail), the attract screen's first-load weight and the camel lab (every part present, `404` when unpaired; it saves `test-results/camel-lab.png`).

  It uses the installed Google Chrome. Without it, run `pnpm exec playwright install chromium` and set `PW_BUNDLED=1`. Run `pnpm db:reset` first if the local data has drifted from the seed.

- `SCREENSHOTS=1 pnpm e2e e2e/screenshots.spec.ts` refreshes the screenshots in `docs/screenshots/`.
- `e2e/camel.spec.ts` checks the camel's reactions and that 10 s of idle animation causes no long main-thread tasks (the result is written to `test-results/camel-idle-perf.json`).
- `CAMEL_FRAMES=1 pnpm e2e e2e/camel-frames.spec.ts` records frames of every emotion, trigger and state from the camel lab, with contact sheets, in `test-results/camel-frames/`.

## Deploying to Vercel

`vercel.json` holds the build settings for this monorepo. When creating the project:

- **Root Directory:** `apps/kiosk` (keep "Include files outside the root directory" on, so the workspace packages are available).
- **Framework:** Next.js. Install and build commands come from `vercel.json`: they install the whole pnpm workspace from the repository root with the lockfile and build the kiosk and its workspace dependencies with Turborepo.
- **Node.js version:** 24.x.
- **Environment variables:** the four required variables above, plus `ENABLE_EXPERIMENTAL_COREPACK=1` so Vercel uses the pnpm version pinned in the root `package.json`.
- `API_URL` must point at the deployed API, and `KIOSK_TOKEN` must match the API's value. If the API is reached through a different public address, set `PUBLIC_API_URL` to it.
- On the API (Railway), set `PUBLIC_RECAP_BASE_URL=https://<vercel-domain>/r` so the keepsake QR code opens this app's recap page.

After deploying, open `/pair` on the stall screen and enter `KIOSK_PIN`.

## Voice conversation

In **Souq mode**, hold the Talk button or Space to speak, then release to send. Set `NEXT_PUBLIC_PUSH_TO_TALK_KEY` to the `KeyboardEvent.code` of a USB button, such as `F9`. In **Quiet mode**, tap Start once and speak naturally. The mic is muted while the camel speaks. While Shada speaks, tap **Interrupt** or press Space to stop playback. In Souq mode keep holding to add context, then release to send. In Quiet mode the microphone reopens automatically. Space still types a space in the question field.

Souq mode is built for noise. The browser's echo cancellation, noise suppression and gain control are on; a bar on the Talk button shows the mic level while it's held; holds shorter than 400 ms are treated as accidental taps and nothing is sent. If the stall stays very loud while nobody is talking, the kiosk suggests tapping a question instead.

### Language

A visit starts in `NEXT_PUBLIC_DEFAULT_LANGUAGE`. The first clear English or Arabic utterance or typed question sets the visit language unless the visitor has already chosen one. Product names and later mixed-language turns leave it unchanged. Use the language toggle or ask explicitly, for example “Speak Arabic please” or “كلمني بالإنجليزي”. A spoken switch updates the catalog and transcription hints on the same voice connection. Arabic screens use a larger type scale for reading from 2–3 m, show product names in both scripts, and keep prices in Western digits unless `NEXT_PUBLIC_ARABIC_DIGITS=true`.

The kiosk retries temporary session errors and a stalled WebRTC connection once each during startup. After a disconnect, press Talk again without reloading the page. A new connection starts a fresh voice conversation. If voice is disabled or the time limit expires, the guide switches to text. Type in the question field or tap a suggestion. Catalog browsing and the basket remain available when the guide cannot answer. The idle reset clears the conversation and releases the mic.

For a parallel development checkout, start Express with `PORT=4001` and Next with `pnpm --filter @shada/kiosk exec next dev -p 3001`. Set the kiosk's server-side `API_URL` to `http://localhost:4001`. Voice availability and connection time are controlled by `VOICE_ENABLED` and `OPENAI_SESSION_MAX_SECONDS` in the API environment. Configure the spending cap on the OpenAI project as described in the [API setup](../api/README.md#voice-and-text-guide).
