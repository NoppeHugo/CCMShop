import { NextResponse, type NextRequest } from "next/server";

/**
 * Politique de sécurité du contenu : seuls nos propres scripts s'exécutent, marqués d'un nombre
 * tiré au hasard à chaque page. Un texte malveillant glissé dans une commande ne peut rien lancer.
 */
export function proxy(requete: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const chiffre = (process.env.SITE_URL ?? "").startsWith("https:");
  const politique = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(chiffre ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const enTetes = new Headers(requete.headers);
  enTetes.set("x-nonce", nonce);
  enTetes.set("Content-Security-Policy", politique);
  const reponse = NextResponse.next({ request: { headers: enTetes } });
  reponse.headers.set("Content-Security-Policy", politique);
  // Après une première visite, le navigateur n'essaie même plus l'adresse non chiffrée.
  if (chiffre) reponse.headers.set("Strict-Transport-Security", "max-age=31536000");
  return reponse;
}

export const config = {
  matcher: [
    {
      source: "/((?!api/|media/|marque/|_next/static|_next/image|sw.js|icon.svg|apple-icon.png|robots.txt|sitemap.xml|manifest.webmanifest).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
