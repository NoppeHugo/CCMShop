/**
 * Un faux Stripe, juste assez vrai pour tester la boutique sans compte ni réseau :
 * pages de paiement, coupons, remboursements, et les avis signés envoyés à la boutique.
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import Stripe from "stripe";

export const SECRET_WEBHOOK = "whsec_test_local";

type Session = {
  id: string;
  object: "checkout.session";
  status: "open" | "complete" | "expired";
  payment_status: "unpaid" | "paid" | "no_payment_required";
  payment_intent: string | null;
  amount_total: number;
  url: string | null;
  success_url: string;
  cancel_url: string;
  metadata: Record<string, string>;
  params: Record<string, string>;
};

const lireCorps = (requete: http.IncomingMessage) =>
  new Promise<string>((ok) => {
    let corps = "";
    requete.on("data", (m) => (corps += m));
    requete.on("end", () => ok(corps));
  });

export async function fauxStripe({ port = 0, webhook = "" }: { port?: number; webhook?: string } = {}) {
  const sessions = new Map<string, Session>();
  const remboursements: Record<string, string>[] = [];
  const reponses = new Map<string, unknown>();
  let suite = 0;
  let enPanne = false;
  let adresse = "";

  async function envoyerAvis(type: string, objet: unknown, id = `evt_${++suite}`) {
    const corps = JSON.stringify({ id, object: "event", type, data: { object: objet } });
    const signature = Stripe.webhooks.generateTestHeaderString({ payload: corps, secret: SECRET_WEBHOOK });
    return fetch(webhook, { method: "POST", body: corps, headers: { "stripe-signature": signature, "content-type": "application/json" } });
  }

  function payer(id: string, etat: "paid" | "unpaid" = "paid") {
    const s = sessions.get(id)!;
    s.status = "complete";
    s.payment_status = etat;
    s.payment_intent = `pi_${id}`;
    s.url = null;
    return s;
  }

  const serveur = http.createServer(async (requete, reponse) => {
    const url = new URL(requete.url!, adresse);
    const corps = await lireCorps(requete);
    const json = (v: unknown, statut = 200) => {
      reponse.writeHead(statut, { "content-type": "application/json" });
      reponse.end(JSON.stringify(v));
    };

    // La page de paiement elle-même, pour les parcours dans un vrai navigateur.
    const page = /^\/payer\/(\w+)$/.exec(url.pathname);
    if (page) {
      const s = sessions.get(page[1]!);
      if (!s) return json({}, 404);
      if (requete.method === "POST") {
        payer(s.id);
        if (webhook) await envoyerAvis("checkout.session.completed", s).catch(() => {});
        reponse.writeHead(303, { location: s.success_url });
        return reponse.end();
      }
      reponse.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return reponse.end(
        `<title>Faux Stripe</title><h1>À payer : ${(s.amount_total / 100).toFixed(2)} €</h1><form method="post"><button>Payer</button></form><a href="${s.cancel_url}">Retour</a>`,
      );
    }

    if (enPanne) return json({ error: { message: "en panne" } }, 500);
    const p = Object.fromEntries(new URLSearchParams(corps));
    const cle = requete.headers["idempotency-key"] as string | undefined;
    if (cle && reponses.has(cle)) return json(reponses.get(cle));
    const garder = (v: unknown) => {
      if (cle) reponses.set(cle, v);
      return json(v);
    };

    if (url.pathname === "/v1/coupons") return garder({ id: `remise_${++suite}`, object: "coupon", amount_off: Number(p.amount_off) });
    if (url.pathname === "/v1/refunds") {
      remboursements.push(p);
      return garder({ id: `re_${++suite}`, object: "refund", amount: Number(p.amount), status: "succeeded" });
    }
    if (url.pathname === "/v1/checkout/sessions" && requete.method === "POST") {
      const id = `cs_test_${++suite}`;
      let total = 0;
      for (let i = 0; p[`line_items[${i}][quantity]`]; i++)
        total += Number(p[`line_items[${i}][quantity]`]) * Number(p[`line_items[${i}][price_data][unit_amount]`]);
      const coupon = [...reponses.values()].find((r) => (r as { id: string }).id === p["discounts[0][coupon]"]) as { amount_off: number } | undefined;
      const s: Session = {
        id,
        object: "checkout.session",
        status: "open",
        payment_status: "unpaid",
        payment_intent: null,
        amount_total: total - (coupon?.amount_off ?? 0),
        url: `${adresse}/payer/${id}`,
        success_url: p.success_url!,
        cancel_url: p.cancel_url!,
        metadata: { commande: p["metadata[commande]"]! },
        params: p,
      };
      sessions.set(id, s);
      return garder(s);
    }
    const une = /^\/v1\/checkout\/sessions\/(\w+)(\/expire)?$/.exec(url.pathname);
    const s = une && sessions.get(une[1]!);
    if (!s) return json({ error: { type: "invalid_request_error", message: "Introuvable" } }, 404);
    if (une[2]) {
      if (s.status !== "open") return json({ error: { type: "invalid_request_error", message: "Only open sessions can be expired" } }, 400);
      s.status = "expired";
      s.url = null;
    }
    return json(s);
  });

  await new Promise<void>((ok) => serveur.listen(port, "127.0.0.1", ok));
  adresse = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
  return {
    adresse,
    sessions,
    remboursements,
    payer,
    envoyerAvis,
    panne: (v: boolean) => (enPanne = v),
    fermer: () => new Promise((ok) => serveur.close(ok)),
  };
}
