import type { Metadata } from "next";
import { listerComptes } from "@/securite/comptes";
import { exigerAdmin } from "@/securite/session";
import { qrVers } from "@/services/documents/cartes";
import { appareilsAbonnes, clePublique } from "@/services/notifications";
import { Telephone } from "@/ui/gestion/Telephone";
import { Tete } from "@/ui/gestion/Tete";

export const metadata: Metadata = { title: "Sur le téléphone" };

export default async function PageTelephone({ searchParams }: PageProps<"/admin/telephone">) {
  const u = await exigerAdmin();
  const bienvenue = (await searchParams).bienvenue === "1";
  const noms = new Map(listerComptes().map((c) => [c.id, c.nom]));
  const appareils = appareilsAbonnes();
  return (
    <div className="g-page">
      <Tete
        titre={bienvenue ? `Bienvenue ${u.nom}` : "Sur le téléphone"}
        sous={bienvenue ? "Votre mot de passe est enregistré. Une dernière chose\u00a0: mettons la boutique sur votre téléphone." : "Pour ouvrir la boutique d'un doigt, et savoir tout de suite qu'une commande est arrivée."}
      />
      <Telephone clePublique={clePublique()} qr={await qrVers("/admin/telephone")} />
      {appareils.length > 0 && (
        <p className="discret" style={{ marginTop: 26 }}>
          Sonnent à chaque commande&nbsp;: {appareils.map((a) => `${a.appareil} de ${noms.get(a.utilisateurId) ?? "?"}`).join(", ")}.
        </p>
      )}
    </div>
  );
}
