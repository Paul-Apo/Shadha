import { Serwist } from "serwist";

// Only the paired kiosk root can be used as an offline shell. Never cache
// the pairing page, API responses, visitor recaps or Next router requests.
const shell = "shada-shell";
async function loadShell(request) {
  const cache = await caches.open(shell);
  try {
    const response = await fetch(request);
    if (response.redirected) await cache.delete("/");
    else if (response.ok && response.headers.get("content-type")?.includes("text/html"))
      await cache.put("/", response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match("/");
    if (saved) return saved;
    throw error;
  }
}
self.addEventListener("install", (event) =>
  event.waitUntil(loadShell(new Request("/", { credentials: "same-origin", cache: "reload" }))),
);
// The 3D camel's model (camel.glb and camel-lite.glb, wherever it is hosted) is kept after its
// first download, so the camel still loads offline. A new model gets a new file name or query.
const models = "shada-camel-model";
async function loadModel(request) {
  const cache = await caches.open(models);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "GET" && /\/camel(-lite)?\.glb$/.test(url.pathname)) {
    event.respondWith(loadModel(event.request));
    return;
  }
  if (
    event.request.mode === "navigate" &&
    url.origin === self.location.origin &&
    url.pathname === "/"
  )
    event.respondWith(loadShell(event.request));
});
new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  clientsClaim: true,
  skipWaiting: true,
}).addEventListeners();
