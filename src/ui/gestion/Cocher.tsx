"use client";

import { useSyncExternalStore } from "react";

const lecteurs = new Set<() => void>();
const ecouter = (f: () => void) => {
  lecteurs.add(f);
  return () => void lecteurs.delete(f);
};

/** Une case à cocher pour soi, gardée dans ce téléphone : « c'est enfilé », « c'est dans la boîte ». */
export function Cocher({ cle, children, className = "" }: { cle: string; children: React.ReactNode; className?: string }) {
  const nom = `fait:${cle}`;
  const fait = useSyncExternalStore(
    ecouter,
    () => localStorage.getItem(nom) === "1",
    () => false,
  );
  return (
    <label className={`case g-coche ${className}`} data-fait={fait || undefined}>
      <input
        type="checkbox"
        checked={fait}
        onChange={(e) => {
          if (e.target.checked) localStorage.setItem(nom, "1");
          else localStorage.removeItem(nom);
          lecteurs.forEach((f) => f());
        }}
      />
      <span>{children}</span>
    </label>
  );
}
