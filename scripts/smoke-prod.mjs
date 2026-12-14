// Production smoke checks for a deployed kiosk (Vercel) and API (Railway).
//
//   SMOKE_KIOSK_URL=https://kiosk.example.app SMOKE_API_URL=https://api.example.app pnpm smoke:prod
//
// Set NEXT_PUBLIC_CAMEL_MODEL_URL to the same full model URL used for the kiosk build.
// Optional:
//   SMOKE_KIOSK_TOKEN  the API's kiosk token: adds the voice health check and, with
//                      --create-visit, buys one SAMPLE item to get a fresh recap link.
//   SMOKE_RECAP_URL    an existing recap link to check instead of creating a visit.
//
// Read-only by default. --create-visit records one SAMPLE order (kiosk id "smoke-prod").

const kioskUrl = process.env.SMOKE_KIOSK_URL?.replace(/\/$/, "");
const apiUrl = process.env.SMOKE_API_URL?.replace(/\/$/, "");
const token = process.env.SMOKE_KIOSK_TOKEN;
const createVisit = process.argv.includes("--create-visit");
let recapUrl = process.env.SMOKE_RECAP_URL;

if (!kioskUrl || !apiUrl) {
  console.error("Set SMOKE_KIOSK_URL and SMOKE_API_URL.");
  process.exit(2);
}

const results = [];
function record(ok, name, detail = "") {
  results.push({ ok, name });
  console.log(
    `${ok === null ? "SKIP" : ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`,
  );
}

async function check(name, run) {
  try {
    const detail = await run();
    record(true, name, detail);
  } catch (error) {
    record(false, name, error instanceof Error ? error.message : String(error));
  }
}

async function get(url, init = {}) {
  return fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000), ...init });
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

const auth = token ? { "x-kiosk-token": token } : {};

await check("Kiosk site loads", async () => {
  const started = performance.now();
  const response = await get(`${kioskUrl}/pair`);
  expect(response.status === 200, `HTTP ${response.status}`);
  const html = await response.text();
  expect(html.includes("Shada"), "the page does not mention Shada");
  return `${Math.round(performance.now() - started)} ms`;
});

await check("Kiosk proxy refuses an unpaired browser", async () => {
  const response = await get(`${kioskUrl}/api/k/catalog/index?lang=en`);
  expect(response.status === 401, `expected 401, got ${response.status}`);
});

const origin = new URL(kioskUrl).origin;
await check("Maker sign-in and cross-origin API access", async () => {
  const page = await get(kioskUrl + "/admin");
  expect(page.ok, "studio HTTP " + page.status);
  const response = await get(apiUrl + "/admin/auth", { headers: { Origin: origin } });
  expect(response.ok, "auth HTTP " + response.status);
  expect(response.headers.get("access-control-allow-origin") === origin, "check CORS_ORIGINS");
  const config = await response.json();
  expect(config.url && config.anonKey, "missing public sign-in configuration");
  if (origin.startsWith("https:"))
    expect(new URL(config.url).protocol === "https:", "insecure auth URL");
});

await check("Maker installation and push worker", async () => {
  const manifest = await get(kioskUrl + "/admin/manifest.webmanifest");
  expect(manifest.ok && (await manifest.json()).scope === "/admin", "invalid maker manifest");
  const worker = await get(kioskUrl + "/maker-alerts.js");
  expect(
    worker.ok && worker.headers.get("content-type")?.includes("javascript"),
    "missing maker worker",
  );
});

const model = new URL(process.env.NEXT_PUBLIC_CAMEL_MODEL_URL || "/camel/camel.glb", kioskUrl);
for (const file of ["camel.glb", "camel-lite.glb"]) {
  await check("Camel model " + file, async () => {
    expect(model.pathname.endsWith("/camel.glb"), "use a full model URL ending in /camel.glb");
    if (origin.startsWith("https:")) expect(model.protocol === "https:", "insecure model URL");
    const url = new URL(model);
    url.pathname = url.pathname.replace(/camel\.glb$/, file);
    const response = await get(url, { headers: { Origin: origin } });
    expect(response.ok, "model HTTP " + response.status);
    if (url.origin !== origin) {
      const allowed = response.headers.get("access-control-allow-origin");
      expect(allowed === "*" || allowed === origin, "model storage must allow the kiosk origin");
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(
      bytes.length >= 12 &&
        bytes.toString("ascii", 0, 4) === "glTF" &&
        bytes.readUInt32LE(4) === 2 &&
        bytes.readUInt32LE(8) === bytes.length,
      "invalid or incomplete GLB",
    );
    return bytes.length + " bytes";
  });
}

await check("API /health is ok", async () => {
  const response = await get(`${apiUrl}/health`);
  expect(response.ok, `HTTP ${response.status}`);
  const body = await response.json();
  expect(body.status === "ok", `status ${body.status}`);
  return `version ${body.version}`;
});

await check("API refuses requests without the kiosk token", async () => {
  const response = await get(`${apiUrl}/products?lang=en`);
  expect(response.status === 401, `expected 401, got ${response.status}`);
});

if (token) {
  await check("API /realtime/health is ok", async () => {
    const response = await get(`${apiUrl}/realtime/health`, { headers: auth });
    expect(response.ok, `HTTP ${response.status}`);
    const body = await response.json();
    const failed = body.checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.fix ?? ""}`);
    expect(body.ok, failed.join("; "));
    return `${body.models.realtime}, ${body.models.text}, voice ${body.models.voice}`;
  });
} else {
  record(null, "API /realtime/health", "set SMOKE_KIOSK_TOKEN");
}

let makerIds = [];
if (!recapUrl && createVisit && token) {
  await check("A SAMPLE visit checks out", async () => {
    const json = { ...auth, "content-type": "application/json" };
    const products = await (await get(`${apiUrl}/products?lang=en`, { headers: auth })).json();
    const items = products.filter((p) => p.in_stock).slice(0, 2);
    expect(items.length > 0, "no products in stock");
    const visit = await (
      await get(`${apiUrl}/sessions`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ kioskId: "smoke-prod", language: "en" }),
      })
    ).json();
    const response = await get(`${apiUrl}/sessions/${visit.sessionId}/checkout`, {
      method: "POST",
      headers: json,
      body: JSON.stringify({ items: items.map((p) => ({ productId: p.id, quantity: 1 })) }),
    });
    expect(response.status === 201 || response.ok, `checkout HTTP ${response.status}`);
    const order = await response.json();
    recapUrl = order.recapUrl;
    makerIds = order.orders.map((o) => o.maker.id);
    return `${order.orders.length} order(s), ${order.totalAed} AED`;
  });
}

if (recapUrl) {
  const recapToken = new URL(recapUrl).pathname.split("/").filter(Boolean).at(-1);

  await check("Recap page renders", async () => {
    const response = await get(recapUrl);
    expect(response.status === 200, `HTTP ${response.status}`);
    const html = await response.text();
    expect(html.includes("Al Dhafra"), "the recap page has no edition heading");
  });

  await check("Reorder link redirects to WhatsApp", async () => {
    if (!makerIds.length) {
      const recap = await (await get(`${apiUrl}/recap/${recapToken}`)).json();
      makerIds = (recap.makers ?? recap.orders?.map((o) => o.maker) ?? []).map((m) => m.id);
    }
    for (const makerId of makerIds) {
      const response = await get(`${apiUrl}/r/${recapToken}/reorder/${makerId}`);
      const location = response.headers.get("location") ?? "";
      if (response.status === 302 && /^https:\/\/wa\.me\//.test(location)) return "302 to wa.me";
    }
    throw new Error("no maker in this visit has a consented WhatsApp reorder link");
  });
} else {
  record(
    null,
    "Recap page and reorder link",
    "set SMOKE_RECAP_URL, or SMOKE_KIOSK_TOKEN with --create-visit",
  );
}

const failed = results.filter((r) => r.ok === false).length;
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
