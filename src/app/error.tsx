"use client";

import { FilCasse } from "@/ui/FilCasse";

/** Le dernier filet, quand même l'en-tête ne s'affiche pas : la base ne répond plus, par exemple. */
export default function Erreur({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <main>
      <FilCasse error={error} retry={retry}>
        <img src="/marque/pot.svg" alt="" width={972} height={1032} style={{ width: "150px", transform: "rotate(-14deg)" }} />
      </FilCasse>
    </main>
  );
}
