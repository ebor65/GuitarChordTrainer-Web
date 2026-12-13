const cacheName = "guitar-chord-trainer-shell-v22";
const guitarDirectory = "./assets/guitar/";
const fretsByString = { e2: "013", a2: "023", d3: "01234", g3: "01234", b3: "0123", e4: "01234" };
const guitarFiles = Object.entries(fretsByString).flatMap(([string, frets]) =>
  [...frets].flatMap((fret) => ["d", "u"].map((stroke) => `meta-steel/${string}-${fret}-${stroke}.wav`)));
guitarFiles.push("muted-1.wav", "muted-2.wav");
const files = [
  "./index.html", "./styles.css?v=22", "./app.mjs?v=22", "./music.mjs",
  ...guitarFiles.map((name) => guitarDirectory + name),
  "./voicings.mjs", "./backup.mjs", "./exercises.mjs", "./pattern-library.mjs", "./music-time.mjs", "./music-document.mjs", "./transport.mjs", "./tab-format.mjs", "./tab-library.mjs", "./tab-trainer.mjs", "./performance.mjs",
  "./capture.mjs", "./tuner.mjs", "./songs.mjs", "./song-format.mjs", "./assets/songs/dream-a-little-dream.txt", "./assets/songs/dream-a-little-dream-triplet.txt", "./assets/songs/let-it-be.txt", "./assets/songs/blowin-in-the-wind.txt", "./assets/songs/stand-by-me.txt", "./rhythm.mjs", "./rhythm-ui.mjs", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png",
];

self.addEventListener("install", (event) => {
  const requests = files.map((file) => new Request(new URL(file, self.registration.scope), { cache: "reload" }));
  event.waitUntil(caches.open(cacheName)
    .then((cache) => cache.addAll(requests)));
});

self.addEventListener("message", event => {
  if (event.data === "activate-update") event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith("guitar-chord-trainer-shell-") && key !== cacheName)
      .map((key) => caches.delete(key)),
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.cache === "no-store" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(cacheName).then(async cache => {
    const target = request.mode === "navigate" ? "./index.html" : request;
    return (await cache.match(target)) ?? fetch(request);
  }));
});
