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
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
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
