// Słownik – praca offline (tak samo jak w Notatniku).
// Najpierw sieć (żeby aktualizacje z GitHuba docierały od razu),
// a gdy brak internetu – ostatnia zapisana wersja aplikacji. Hasła są w bazie przeglądarki, nie tutaj.
const CACHE = "slownik-app-v2";
const FONTS = "slownik-czcionki-v1";
const FILES = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Czcionki Google: z pamięci, a gdy ich tam nie ma – z sieci i zapamiętaj.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(
      caches.open(FONTS).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
        if (res && (res.ok || res.type === "opaque")) c.put(req, res.clone());
        return res;
      }).catch(() => new Response("", { status: 503 }))))
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // Pliki aplikacji: najpierw sieć, bez sieci – zapisana kopia (zawsze coś się otworzy).
  e.respondWith(
    fetch(req, { cache: "no-store" }).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() =>
      caches.match(req, { ignoreSearch: true })
        .then(r => r || caches.match("./index.html"))
        .then(r => r || caches.match("./"))
        .then(r => r || new Response("Brak internetu i brak zapisanej kopii słownika.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
        }))
    )
  );
});
