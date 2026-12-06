
const CACHE_NAME = "DailySystem-v1.2";

const FILES = [
    "./",
    "./index.html",
    "./style.css",
    "./script.js",
    "./manifest.json",
    "./icon.svg"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache =>
            cache.addAll(
                FILES.map(file =>
                    new Request(file, { cache: "reload" })
                )
            )
        ).then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys.filter(key =>
                    key.startsWith("DailySystem-") &&
                    key !== CACHE_NAME
                ).map(key => caches.delete(key))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {
    const request = event.request;

    if (
        request.method !== "GET" ||
        new URL(request.url).origin !== self.location.origin
    ) return;

    event.respondWith(
        fetch(request, { cache: "no-store" })
            .then(async response => {
                if (response.ok) {
                    const cache = await caches.open(CACHE_NAME);
                    await cache.put(request, response.clone());
                }

                return response;
            })
            .catch(async () => {
                const cache = await caches.open(CACHE_NAME);
                const cached = await cache.match(request);

                if (cached) return cached;

                if (request.mode === "navigate") {
                    const page = await cache.match("./index.html");
                    if (page) return page;
                }

                return new Response("오프라인 상태입니다.", {
                    status: 503
                });
            })
    );
});
