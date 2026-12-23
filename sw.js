// MarVen Navigatore: l'app funziona senza rete; i quadratini della mappa già visti restano in memoria.
const APP = "mvn-app-1", MAPPE = "mvn-mappe-1", MAX_QUADRATI = 4000;
const FILE = ["./", "index.html", "manifest.webmanifest", "icona-192.png", "icona-512.png",
  "leaflet/leaflet.js", "leaflet/leaflet.css"];

self.addEventListener("install", e => { e.waitUntil(caches.open(APP).then(c => c.addAll(FILE))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== APP && n !== MAPPE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

let conta = 0;
async function sfoltisci() {
  const c = await caches.open(MAPPE), k = await c.keys();
  for (let i = 0; i < k.length - MAX_QUADRATI; i++) await c.delete(k[i]);   // via i più vecchi
}

self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (/tile\.openstreetmap\.org|tile\.opentopomap\.org/.test(u.hostname)) {
    // mappa: prima la memoria, poi la rete (e la si ricorda)
    e.respondWith(caches.open(MAPPE).then(async c => {
      const m = await c.match(e.request);
      if (m) return m;
      try {
        const r = await fetch(e.request);
        if (r.ok) { c.put(e.request, r.clone()); if (++conta % 200 === 0) sfoltisci(); }
        return r;
      } catch (er) { return new Response("", { status: 504 }); }
    }));
    return;
  }
  if (u.origin === location.origin) {
    // app: prima la rete (così prendi gli aggiornamenti), senza rete la copia in memoria
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(APP).then(c => c.put(e.request, cp)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })));
  }
});
