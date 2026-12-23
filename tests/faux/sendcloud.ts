/** Un faux Sendcloud (API v3) : options, points relais, étiquettes et avis de suivi signés. */
import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";

export const CLES = { publique: "cle-publique", secrete: "cle-secrete" };

/** Le plus petit PDF valable : une page blanche au format A6. */
const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 298 420]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
);

const option = (code: string, nom: string, dernier: string, prix: string) => ({
  code,
  name: nom,
  carrier: { code: code.split(":")[0], name: nom.split(" ")[0] },
  functionalities: { last_mile: dernier },
  quotes: [{ price: { total: { value: prix, currency: "EUR" } } }],
});

type Annonce = Record<string, unknown> & { external_reference_id: string };

export async function fauxSendcloud({ port = 0, webhook = "" }: { port?: number; webhook?: string } = {}) {
  const annonces: Annonce[] = [];
  const annulations: string[] = [];
  /** Une référence sert une seule fois, même si l'envoi est refusé ou annulé ensuite. */
  const references = new Set<string>();
  let refuser = "";
  let suite = 500;
  const parties = new Set<string>();

  async function envoyerAvis(colisId: string, message: string) {
    const corps = JSON.stringify({ action: "parcel_status_changed", timestamp: Date.now(), parcel: { id: Number(colisId), tracking_number: "SUIVI1", tracking_url: "https://suivi.exemple/SUIVI1", status: { message } } });
    const signature = crypto.createHmac("sha256", CLES.secrete).update(corps).digest("hex");
    return fetch(webhook, { method: "POST", body: corps, headers: { "sendcloud-signature": signature, "content-type": "application/json" } });
  }

  const serveur = http.createServer((requete, reponse) => {
    let corps = "";
    requete.on("data", (m) => (corps += m));
    requete.on("end", () => {
      const url = new URL(requete.url!, "http://local");
      const json = (v: unknown, statut = 200) => {
        reponse.writeHead(statut, { "content-type": "application/json" });
        reponse.end(JSON.stringify(v));
      };
      const attendu = `Basic ${Buffer.from(`${CLES.publique}:${CLES.secrete}`).toString("base64")}`;
      if (requete.headers.authorization !== attendu) return json({ errors: [{ detail: "Invalid credentials" }] }, 401);

      if (url.pathname.endsWith("/shipping-options"))
        return json({
          data: [
            option("bpost:home,signature", "bpost Signature", "home_delivery", "7.10"),
            option("bpost:home", "bpost Domicile", "home_delivery", "5.20"),
            option("mondial_relay:point_relais", "Mondial Relay", "service_point", "3.90"),
          ],
        });
      if (url.pathname.endsWith("/service-points"))
        return json({
          data: {
            results: [
              { id: 2, name: "Librairie du Coin", carrier: { code: "mondial_relay" }, distance: 900, address: { street: "Rue Haute", house_number: "8", postal_code: "7700", city: "Mouscron", country_code: "BE" } },
              { id: 1, name: "Night Shop de la Gare", carrier: { code: "mondial_relay" }, distance: 200, address: { street: "Place de la Gare", house_number: "1", postal_code: "7700", city: "Mouscron", country_code: "BE" } },
            ],
          },
        });
      if (url.pathname.endsWith("/shipments/announce")) {
        const annonce = JSON.parse(corps) as Annonce;
        const { phone_number: portable = "" } = annonce.to_address as { phone_number?: string };
        if (annonce.to_service_point && !/^\+(324|33[67])\d{8}$/.test(portable))
          return json({ errors: [{ status: "400", code: "validation_error", detail: "A valid mobile number is required.", source: { pointer: "/to_address/phone_number" } }] }, 400);
        if (references.has(annonce.external_reference_id)) return json({ errors: [{ detail: "Duplicate reference" }] }, 409);
        references.add(annonce.external_reference_id);
        if (refuser) return json({ data: { id: "x", errors: [{ detail: refuser }], parcels: [{ id: 1, status: { code: "ANNOUNCEMENT_FAILED" } }] } }, 201);
        annonces.push(annonce);
        const id = ++suite;
        return json({
          data: {
            id: `envoi-${id}`,
            carrier: { code: "bpost" },
            errors: [],
            parcels: [{ id, tracking_number: `SUIVI${id}`, tracking_url: `https://suivi.exemple/SUIVI${id}`, status: { code: "READY_TO_SEND" }, documents: [] }],
          },
        }, 201);
      }
      if (/\/parcels\/\d+\/documents\/label$/.test(url.pathname)) {
        reponse.writeHead(200, { "content-type": "application/pdf" });
        return reponse.end(PDF);
      }
      const annulation = /\/shipments\/([\w-]+)\/cancel$/.exec(url.pathname);
      if (annulation && parties.has(annulation[1]!)) return json({ errors: [{ detail: "The shipment can no longer be cancelled." }] }, 409);
      if (annulation) {
        annulations.push(annulation[1]!);
        return json({ data: { status: "queued" } }, 202);
      }
      return json({ errors: [{ detail: `Adresse inconnue : ${url.pathname}` }] }, 404);
    });
  });

  await new Promise<void>((ok) => serveur.listen(port, "127.0.0.1", ok));
  return {
    adresse: `http://127.0.0.1:${(serveur.address() as AddressInfo).port}/api/v3`,
    annonces,
    annulations,
    refuserAvec: (raison: string) => (refuser = raison),
    /** Le transporteur a pris le colis : son étiquette ne s'annule plus. */
    emporter: (envoiId: string) => parties.add(envoiId),
    envoyerAvis,
    fermer: () => new Promise((ok) => serveur.close(ok)),
  };
}
