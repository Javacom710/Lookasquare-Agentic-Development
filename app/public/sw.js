// Service worker for the installable Console.
// Handles the phone's "Share to Swarm" (manifest share_target): it keeps the
// shared link, text and one photo or video in a private cache, then opens the
// Console, which reads it once into the Inbox sheet and clears it.
const SHARE_CACHE = "share-target";
const MAX_SHARE_BYTES = 20 * 1024 * 1024;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.origin === self.location.origin && url.pathname === "/share-target") {
    event.respondWith(saveShare(event.request));
  }
});

async function saveShare(request) {
  try {
    const form = await request.formData();
    const text = (name) => String(form.get(name) ?? "").slice(0, 2000);
    const cache = await caches.open(SHARE_CACHE);
    await cache.delete("/shared/file");
    const media = form.get("media");
    // A file that can't be kept is reported to the sheet, never dropped silently.
    let problem = null;
    if (media && typeof media === "object") {
      if (!/^(image|video)\//.test(media.type)) problem = "not_media";
      else if (media.size > MAX_SHARE_BYTES) problem = "too_large";
      else {
        await cache.put("/shared/file", new Response(media, {
          headers: { "content-type": media.type, "x-file-name": encodeURIComponent(media.name || "shared") },
        }));
      }
    }
    await cache.put("/shared/fields", new Response(JSON.stringify({
      title: text("title"), text: text("text"), url: text("url"), problem,
    }), { headers: { "content-type": "application/json" } }));
  } catch {
    // Nothing usable was shared; the Console still opens.
  }
  return Response.redirect(new URL("/?share-target=1#inbox", self.location.origin).href, 303);
}
