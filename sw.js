const CACHE_NAME = "grelot-dunieres-v1";
const PRECACHE_URLS = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./audio/01_allo_dunieres.mp3", "./audio/02_marcel_hibou_buvette.mp3", "./audio/03_eternuement_pulls_grattent.mp3", "./audio/04_ccas_microbes_moufles.mp3", "./audio/05_consigne_telephones.mp3", "./audio/06_ocean_etoiles_voie_lactee.mp3", "./audio/07A_final_synchro_decompte.mp3", "./audio/07B_final_meche_lente.mp3", "./audio/08_bonus_attente_marcel_envole.mp3"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "PRECACHE_ALL") {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
    );
  }
});

async function handleRangeRequest(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  const response = cached || await fetch(request);
  const rangeHeader = request.headers.get("range");
  if (!rangeHeader) return response;

  const buf = await response.arrayBuffer();
  const total = buf.byteLength;
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  if (!match) return response;

  const start = Math.min(Number(match[1]), Math.max(0, total - 1));
  const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  const sliced = buf.slice(start, end + 1);

  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Accept-Ranges": "bytes",
      "Content-Length": String(sliced.byteLength),
      "Content-Type": response.headers.get("Content-Type") || "audio/mpeg"
    }
  });
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (event.request.headers.has("range")) {
    event.respondWith(handleRangeRequest(event.request));
    return;
  }
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((netResp) => {
        if (netResp && netResp.status === 200 && event.request.url.startsWith(self.location.origin)) {
          const copy = netResp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return netResp;
      });
    })
  );
});
