import Link from "next/link";

export default function Introuvable() {
  return (
    <main className="contenu etroit page" style={{ display: "grid", justifyItems: "start", gap: "22px", alignContent: "center" }}>
      <Link href="/" aria-label="Accueil">
        <img src="/marque/pot.svg" alt="" width={972} height={1032} style={{ width: "150px", transform: "rotate(-14deg)" }} />
      </Link>
      <h1>Le pot est vide</h1>
      <p style={{ fontSize: "1.15rem" }}>Cette page n&apos;existe pas, ou elle a changé de place.</p>
      <Link href="/boutique" className="bouton">
        Voir les colliers
      </Link>
    </main>
  );
}
