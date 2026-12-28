// YKS Çalışma Takip - internetsiz açılış. Öğrenci kayıtlarına hiç dokunmaz (onlar localStorage'da durur).
// Programı güncellemek için bu dosyayı değiştirmek gerekmez: index.html her açılışta önce internetten alınır.
const DEPO = "yks-takip-pwa-1";
const SAYFA = new URL("./", self.registration.scope).href;
const DIGER = ["manifest.webmanifest", "simge-192.png", "simge-512.png", "simge-maskable-192.png", "simge-maskable-512.png", "apple-touch-icon.png"];
const BEKLE = 5000; // internet çok yavaşsa bu kadar bekler, sonra telefondaki kopyayı açar

self.addEventListener("install", e => e.waitUntil((async () => {
  const d = await caches.open(DEPO);
  await d.addAll([SAYFA, ...DIGER].map(u => new Request(u, { cache: "reload" })));
  await self.skipWaiting();
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const ad of await caches.keys()) if (ad.startsWith("yks-takip-") && ad !== DEPO) await caches.delete(ad);
  await self.clients.claim();
})()));

// index.html: önce internet, olmazsa telefondaki kopya
async function sayfa(e) {
  const d = await caches.open(DEPO);
  const ag = fetch(SAYFA, { cache: "no-cache" }).then(async y => {
    if (!y.ok) throw new Error("sunucu " + y.status);
    // yalnızca gerçekten bu programsa sakla (hata ya da Wi-Fi giriş sayfası sağlam kopyayı ezmesin)
    if (!(await y.clone().text()).includes("yks-calisma-takip")) throw new Error("program değil");
    await d.put(SAYFA, y.clone());
    return y;
  });
  e.waitUntil(ag.catch(() => {}));
  try { return await Promise.race([ag, new Promise((_, x) => setTimeout(() => x(new Error("yavaş")), BEKLE))]); }
  catch (_) { return (await d.match(SAYFA)) || ag; }
}

// simgeler ve manifest: önce telefondaki kopya
async function diger(istek) {
  const d = await caches.open(DEPO), k = await d.match(istek, { ignoreSearch: true });
  if (k) return k;
  const y = await fetch(istek);
  if (y.ok) await d.put(istek, y.clone());
  return y;
}

self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || !u.href.startsWith(SAYFA)) return;
  const yol = u.pathname.slice(new URL(SAYFA).pathname.length);
  if (yol === "" || yol === "index.html") e.respondWith(sayfa(e));
  else if (DIGER.includes(yol)) e.respondWith(diger(e.request));
});
