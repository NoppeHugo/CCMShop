/*
 * Le veilleur de l'arrière-boutique. Il fait trois choses, et seulement pour /admin :
 *  - montrer les notifications, même quand la boutique est fermée sur le téléphone ;
 *  - garder la caisse du marché, pour qu'elle s'ouvre sans réseau ;
 *  - dire gentiment qu'il n'y a pas de réseau, au lieu d'un dinosaure.
 */

const PAGES = "caisse-pages-1";
const FICHIERS = "caisse-fichiers-1";
const CAISSE = "/admin/marche";
const POT = "/marque/pot-icone.svg";
/** Pendant le développement, les fichiers changent sans changer de nom : on ne garde rien. */
const EN_DEVELOPPEMENT = new URL(self.location.href).searchParams.has("dev");

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      const connus = [PAGES, FICHIERS];
      for (const nom of await caches.keys()) if (nom.startsWith("caisse-") && !connus.includes(nom)) await caches.delete(nom);
      await self.clients.claim();
    })(),
  );
});

/* ---------- Notifications ---------- */

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = {};
  }
  const montrer = self.registration.showNotification(d.titre || "Ma boutique", {
    body: d.corps || "",
    icon: "/marque/icone-192.png",
    badge: "/marque/badge-96.png",
    tag: d.etiquette || undefined,
    renotify: Boolean(d.etiquette),
    data: { lien: d.lien || "/admin" },
  });
  const pastille = typeof d.pastille === "number" && self.navigator.setAppBadge ? self.navigator.setAppBadge(d.pastille).catch(() => {}) : null;
  e.waitUntil(Promise.all([montrer, pastille]));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const lien = new URL((e.notification.data && e.notification.data.lien) || "/admin", self.location.origin);
  if (lien.origin !== self.location.origin) return;
  e.waitUntil(
    (async () => {
      const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const ouverte = fenetres.find((f) => new URL(f.url).pathname.startsWith("/admin"));
      if (!ouverte) return self.clients.openWindow(lien.href);
      await ouverte.focus();
      // Une page que ce veilleur ne contrôle pas encore refuse d'être déplacée d'ici.
      return ouverte.navigate(lien.href).catch(() => self.clients.openWindow(lien.href));
    })(),
  );
});

/* ---------- Sans réseau ---------- */

self.addEventListener("message", (e) => {
  const m = e.data || {};
  if (m.type === "garder") e.waitUntil(garder(m).then((pret) => e.ports[0] && e.ports[0].postMessage({ pret })));
  if (m.type === "oublier") e.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(FICHIERS)]));
});

/** Garde une page et ses fichiers. Répond vrai seulement si tout y est. */
async function garder({ page, fichiers }) {
  if (EN_DEVELOPPEMENT || page !== CAISSE || !Array.isArray(fichiers)) return false;
  try {
    const reponse = await fetch(page, { credentials: "same-origin", cache: "no-store" });
    if (!reponse.ok || reponse.redirected) return false;
    const coffre = await caches.open(FICHIERS);
    const voulus = new Set([...fichiers.slice(0, 600), new URL(POT, self.location.origin).href]);
    const presents = await coffre.keys();
    const dejaLa = new Set(presents.map((r) => r.url));
    let complet = true;
    await Promise.all(
      [...voulus].map(async (adresse) => {
        if (dejaLa.has(adresse)) return;
        const r = await fetch(adresse).catch(() => null);
        if (r && r.ok) await coffre.put(adresse, r);
        else complet = false;
      }),
    );
    // Les fichiers d'une ancienne version ne servent plus à rien.
    await Promise.all(presents.filter((r) => !voulus.has(r.url)).map((r) => coffre.delete(r)));
    await (await caches.open(PAGES)).put(CAISSE, reponse);
    return complet;
  } catch {
    // Pas de réseau en ce moment : la copie d'avant reste bonne.
    return Boolean(await caches.match(CAISSE, { cacheName: PAGES }));
  }
}

self.addEventListener("fetch", (e) => {
  if (EN_DEVELOPPEMENT || e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (e.request.mode === "navigate") e.respondWith(naviguer(e.request, url));
  else if (/^\/(_next\/static|media|marque)\//.test(url.pathname)) e.respondWith(caches.match(e.request, { cacheName: FICHIERS }).then((r) => r || fetch(e.request)));
});

/** Le réseau d'abord. À la caisse, on n'attend pas : au bout de quatre secondes, la copie s'ouvre. */
async function naviguer(requete, url) {
  const copie = url.pathname === CAISSE ? await caches.match(CAISSE, { cacheName: PAGES }) : undefined;
  const reseau = fetch(requete);
  if (!copie) return reseau.catch(() => sansReseau(url));
  const patience = new Promise((fini) => setTimeout(() => fini(copie), 4000));
  return Promise.race([reseau.catch(() => copie), patience]);
}

async function sansReseau(url) {
  // Une seule chose marche sans réseau : la caisse. On y va, plutôt que de montrer une page blanche.
  const caisse = await caches.match(CAISSE, { cacheName: PAGES });
  if (url.pathname === "/admin" && caisse) return Response.redirect(CAISSE, 302);
  // Les lettres de la boutique sont peut-être déjà dans le téléphone, avec la caisse.
  const coffre = await caches.open(FICHIERS);
  const gardes = (await coffre.keys()).map((r) => r.url);
  const police = (nom, dans) => {
    const adresse = gardes.find((a) => a.includes(dans));
    return adresse ? `@font-face{font-family:${nom};src:url("${adresse}")}` : "";
  };
  const page = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pas de réseau</title>
<style>${police("Titre", "londrina_solid")}${police("Texte", "andika_latin_400")}
body{margin:0;min-height:100vh;min-height:100dvh;box-sizing:border-box;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;text-align:center;font:18px/1.5 Texte,system-ui,sans-serif;color:#2B0F1E;background:#D3DC2B}
img{width:132px}h1{margin:0;font:900 46px/1 Titre,"Arial Black",sans-serif;text-transform:uppercase}p{margin:0;max-width:19em}
a{color:inherit;font-weight:700}.b{display:inline-block;margin-top:8px;padding:13px 26px;color:#fff;background:#C8175A;border:3px solid #2B0F1E;border-bottom-width:7px;border-radius:11px;corner-shape:bevel;text-decoration:none}</style>
${gardes.some((a) => a.endsWith(POT)) ? `<img src="${POT}" alt="">` : ""}<h1>Pas de réseau</h1><p>Cette page revient dès que le téléphone capte.${caisse ? " La caisse du marché, elle, marche sans." : ""}</p>
${caisse ? `<a class="b" href="${CAISSE}">Ouvrir la caisse</a>` : ""}<a href="">Réessayer</a></html>`;
  return new Response(page, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
