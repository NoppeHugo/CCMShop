import s from "./acces.module.css";

/** La porte de la boutique : la nappe partout, une étiquette au milieu. */
export default function MiseEnPageAcces({ children }: { children: React.ReactNode }) {
  return (
    <main className={s.nappe}>
      <div className={`etiquette ${s.porte}`}>
        <img src="/marque/pot-decoupe.svg" alt="Colliers-Colliers Maison" width={972} height={1032} />
        {children}
      </div>
    </main>
  );
}
