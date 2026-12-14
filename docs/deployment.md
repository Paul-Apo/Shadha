# Deploy Shada

Use one repository and two deployments from the same release. Replace the example domains below with your own HTTPS addresses. Provider-issued URLs work for the app and API. For real email delivery, use a sending domain you control. Rehearse with a separate staging database and test recipients first.

| Component                                                            | Deploy to                                      | What runs there                                                                         |
| -------------------------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| `apps/kiosk` with `packages/ui`, `packages/camel`, `packages/shared` | Vercel at `https://kiosk.example.com`          | Next.js kiosk, pairing, server proxy, Maker Studio, public recaps and service workers   |
| `apps/api` with `packages/shared`                                    | Railway at `https://api.example.com`           | Express, catalog, voice session creation, checkout, recap data, maker access and alerts |
| `supabase/migrations`                                                | Hosted Supabase                                | Postgres, permissions, subscription records and product image bucket                    |
| Camel models and approved photos                                     | Supabase Storage                               | Public assets with separate buckets and restricted writes                               |
| Sign-in links and order mail                                         | Supabase Auth via Resend SMTP, plus Resend API | Two independent delivery paths                                                          |

The screen pairs at `/pair`, then uses `/`. Maker phones open `/admin` without a pairing PIN. Visitors open `/r/<token>` without an account. The app needs a Next.js server for cookies, proxy routes and recaps. Keep the workspace together. No separate Blender service, notification server or static export is needed.

## 1. Prepare the release

1. Reserve both HTTPS addresses. Connect custom domains using the exact DNS records each host supplies. Keep the production project separate from previews. Never give pull request builds production credentials.
2. From the repository root use Node 24, Corepack and the pnpm version pinned in package.json. Run `corepack enable` and `pnpm install --frozen-lockfile`.
3. Run `openssl rand -hex 32` twice in a private terminal. Save one result as the shared KIOSK_TOKEN and the other as KIOSK_COOKIE_SECRET. Choose a separate random 6–12 digit operator PIN. Keep production secrets in provider settings and a password manager. Never paste them into Git, screenshots or public build variables.
4. Confirm the voice project has billing, access to the configured models, usage alerts and an appropriate spending limit. Use a dedicated production key.

## 2. Create the hosted database

Create a Supabase project. Save its project reference, URL, database password, publishable or anon key, and server-only service role key. Back up an existing project before applying changes. With the repository's pinned CLI, explicitly select the remote project.

```sh
pnpm exec supabase login
export PROJECT_REF='replace-with-project-ref'
pnpm exec supabase db push --remote="$PROJECT_REF" --dry-run
```

Verify the target and pending migrations against `supabase/migrations`. Stop if the history diverges. Then run these commands.

```sh
pnpm exec supabase db push --remote="$PROJECT_REF"
pnpm exec supabase db push --remote="$PROJECT_REF" --dry-run
```

Expect no pending migrations on the second dry run. Leave row-level security enabled. Omit the sample seed. A new project starts without makers or products. Local data, files and user accounts stay local.

## 3. Upload both camel models

The runtime needs two prepared binary glTF files. Git ignores them. Use the release machine's files below or regenerate them following the [camel build instructions](../packages/camel/README.md).

| Local file                               | Destination in a new public bucket named `camel-models` |
| ---------------------------------------- | ------------------------------------------------------- |
| `apps/kiosk/public/camel/camel.glb`      | `v1/camel.glb`                                          |
| `apps/kiosk/public/camel/camel-lite.glb` | `v1/camel-lite.glb`                                     |

In [Supabase Storage](https://supabase.com/docs/guides/storage/buckets/fundamentals), create the bucket, upload both files from the dashboard and copy the public URL of the full model. Allow public reads only. Keep writes restricted to operators. Leave the bucket MIME allowlist unset or allow the actual uploaded GLB type. Check both URLs in a signed-out browser. Anyone can download these assets. Keep the [model credit and modification notice](../packages/camel/ATTRIBUTION.md) accessible with the release.

The renderer derives the lite filename automatically. The service worker caches models after first use. Upload future pairs under `v2/`, change the build URL and redeploy. Keep the old pair available for rollback. The migration-created `product-images` bucket accepts JPEG, PNG and WebP up to 2 MB. Use Maker Studio for product photos and keep approved credits. Never upload private originals to a public bucket.

## 4. Configure email and sign-in

1. Add a sending subdomain such as `mail.example.com` to [Resend](https://resend.com/docs/dashboard/domains/introduction). Apply the DNS records shown there and wait for verification. Create separate sending keys for login mail and order mail.
2. In Supabase Authentication enable email login, disable public signups for this invite-only studio and set the Site URL to `https://kiosk.example.com`. Add the exact [redirect URL](https://supabase.com/docs/guides/auth/redirect-urls) `https://kiosk.example.com/admin`. Keep the default magic link confirmation URL in the email template.
3. Enable [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) in Supabase Auth. Use [Resend SMTP settings](https://resend.com/docs/send-with-smtp) with host `smtp.resend.com`, port `587`, STARTTLS, username `resend`, the login sending key as password and sender `Shada <login@mail.example.com>`. Disable email link tracking for authentication messages. Check the Auth email rate limit before inviting the team.
4. Configure the second key in Railway below for optional order emails. Order alerts go to confirmed accounts linked to the ordering maker. Public recap contacts are independent. Local Mailpit handles development mail only.

## 5. Deploy the API

Generate a new production Web Push key pair once. Keep it stable between releases. Replacing the key pair requires devices to subscribe again.

```sh
pnpm --filter @shada/api exec web-push generate-vapid-keys --json
```

In Railway create a service from the GitHub repository. Select main after review, keep the service root at the repository root and use `/railway.json`. It selects [Docker](https://docs.railway.com/builds/dockerfiles) with `apps/api/Dockerfile` and health path `/health`. Let Railway supply PORT. Use the production service variables below, replacing every placeholder. The model names match the local setup and require access in your own project.

```dotenv
NODE_ENV=production
CORS_ORIGINS=https://kiosk.example.com
PUBLIC_RECAP_BASE_URL=https://kiosk.example.com/r
RECAP_TTL_DAYS=90
TRUST_PROXY_HOPS=1
SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=<publishable-or-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
KIOSK_TOKEN=<shared-token>
OPENAI_API_KEY=<project-key>
OPENAI_REALTIME_MODEL=gpt-realtime-mini
OPENAI_TEXT_MODEL=gpt-4o-mini
OPENAI_TRANSCRIPTION_MODEL=gpt-4o-mini-transcribe
OPENAI_TTS_VOICE=ash
VOICE_ENABLED=true
OPENAI_SESSION_MAX_SECONDS=300
CAMEL_PERSONA_GENDER=neutral
VAPID_PUBLIC_KEY=<publicKey>
VAPID_PRIVATE_KEY=<privateKey>
VAPID_SUBJECT=mailto:ops@example.com
RESEND_API_KEY=<order-sending-key>
RESEND_FROM=Shada <orders@mail.example.com>
```

Use a monitored VAPID contact and a verified sender. Omit both RESEND variables to skip order emails. The API still requires the model names and key if voice is disabled. Set CORS_ORIGINS to the exact browser origin, without a trailing slash or path. Verify the proxy count if adding another proxy. Enable public networking and confirm `https://api.example.com/health` returns status ok. This checks startup only.

## 6. Deploy the site

Import the same repository in [Vercel](https://vercel.com/docs/monorepos). Select Next.js, Node 24 and root directory `apps/kiosk`. Include source files outside the root directory so the workspace packages build. Keep the install and build commands from `apps/kiosk/vercel.json`. Confirm the build log uses the pinned pnpm version.

Set these production variables. The first six are server settings. Only NEXT_PUBLIC values belong in client bundles. The two API URLs point at Railway because maker browsers and visitor phones also access it.

```dotenv
API_URL=https://api.example.com
PUBLIC_API_URL=https://api.example.com
KIOSK_TOKEN=<same-shared-token-as-Railway>
KIOSK_COOKIE_SECRET=<independent-cookie-secret>
KIOSK_PIN=<operator-pin>
KIOSK_ID=festival-01
NEXT_PUBLIC_CAMEL_MODEL_URL=https://PROJECT_REF.supabase.co/storage/v1/object/public/camel-models/v1/camel.glb
NEXT_PUBLIC_CAMEL_QUALITY=high
NEXT_PUBLIC_DEFAULT_LANGUAGE=en
NEXT_PUBLIC_IDLE_RESET_MS=60000
```

Leave LOCAL_MAKER_DEMO and NEXT_PUBLIC_CAMEL_ENGINE unset. Rebuild after changing public variables. Check the deployed browser's Network panel for the actual model URL and a rendered, moving camel. Try quality `low` on weaker screens. If the final domain changes, update Railway CORS and recap settings plus Supabase redirect settings before testing. Keep production recaps reachable without a deployment password.

## 7. Set up a maker and catalog

1. In the hosted Supabase Table Editor create a row in `makers` with a unique lowercase slug, display_name_en, display_name_ar and stall_label. Copy its generated UUID. Create draft rows in `products` with that maker_id, bilingual names, category and price_aed. Leave approved_at empty for review. Use only approved business data.
2. Verify the maker's email and stall assignment before linking them. On a trusted operator machine with the workspace installed, ensure `apps/api/.env` exists (an empty local file works). The invitation script reads it. Supply the hosted values explicitly for this command to avoid reusing local credentials. In Bash, run the following with the real address and maker UUID.

```bash
(
  read -rsp 'Hosted service role key: ' SUPABASE_SERVICE_ROLE_KEY
  echo
  : "${PROJECT_REF:?Set PROJECT_REF first}" "${SUPABASE_SERVICE_ROLE_KEY:?Enter a key}"
  export SUPABASE_SERVICE_ROLE_KEY
  export SUPABASE_URL="https://${PROJECT_REF}.supabase.co"
  pnpm admin:invite 'maker@example.com' 'replace-with-maker-uuid'
)
```

3. This creates and links a confirmed account. It sends no invitation email. Existing accounts require checking the existing Auth user and maker_users mapping before adding a link. Never link an unverified address to a stall.
4. Have the maker open `https://kiosk.example.com/admin`, enter their invited address and choose **Send sign-in link**. Open the newest email and choose **Log In**. Unknown addresses receive the same on-screen response but no email. Check Supabase Auth logs and Resend delivery logs if mail is missing.
5. Verify only the intended stall appears. Review Profile, Products, FAQ and Contacts. Upload photos, save and publish reviewed products and answers. Confirm consent before enabling any recap contact. Check prices and availability on the kiosk before accepting orders.

## 8. Enable alerts and test on real devices

1. Open Studio on the maker's phone over HTTPS. On [iPhone or iPad with 16.4 or later](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), use Safari → Share → Add to Home Screen. Open the installed app. Confirm the signed-in Orders screen is available there. If email links open only in Safari, verify the installed app's session separately before relying on push.
2. Select the stall, tap **Orders** → **Turn on order alerts** and allow notifications. Repeat on each device. Open Orders with a tap for sound. It refreshes every five seconds and displays today's UAE orders. Vibration depends on device support.
3. On the kiosk open `/pair`, enter the PIN, grant microphone access and test voice, interruption, English and Arabic. Check both model sizes before going offline. Keep the maker app in the background and place a coordinated test order.
4. Verify the correct maker receives the order number, quantity and AED amount by push and, if configured, email. Check a second maker receives nothing for that order. Verify **Ready** and **Fulfilled**. Push and email are best effort. Use Orders as the source of truth.
5. Collect payment at the counter. Confirm collection on screen or return with the single-use code within ten minutes in the same tab. Scan the QR using mobile data. Verify the public recap, consented contact card and reorder link. Confirmation does not process or verify payment.

## 9. Check the release and recover from failures

Run the read-only smoke checks from the repository root. Use the same model URL that Vercel built with.

```sh
SMOKE_KIOSK_URL=https://kiosk.example.com \
SMOKE_API_URL=https://api.example.com \
NEXT_PUBLIC_CAMEL_MODEL_URL=https://PROJECT_REF.supabase.co/storage/v1/object/public/camel-models/v1/camel.glb \
pnpm smoke:prod
```

Optionally supply SMOKE_KIOSK_TOKEN via a private environment for voice health and SMOKE_RECAP_URL for an existing test recap. Keep tokens and recap links out of public logs. A skipped check still needs manual verification.

| Symptom                           | First check                                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Camel missing                     | Check both public GLB URLs, CORS, build variables and the versioned path. An HTML response can have status 200. |
| Login returns to the wrong site   | Check the exact origin and Supabase redirect ending in /admin.                                                  |
| Login works but order email fails | Check the separate Railway Resend key, verified From address and confirmed maker account.                       |
| Push button disabled              | Verify all three VAPID settings and restart the API. Check HTTPS, installation and browser permission.          |
| QR fails on another phone         | Check PUBLIC_RECAP_BASE_URL ends in /r, PUBLIC_API_URL is reachable and neither uses loopback.                  |

Record the working release commit, deployment IDs and model version. Monitor Railway errors, Resend delivery failures, Supabase backups and voice usage. For an application regression restore the last compatible Vercel and Railway releases together. Keep previous model paths and credentials available. Review database compatibility before rollback and use a reviewed forward migration for schema corrections.
