import s from "./Ephemeride.module.css";

const mois = (jour: string) => new Intl.DateTimeFormat("fr-BE", { timeZone: "UTC", month: "short" }).format(new Date(`${jour}T12:00:00Z`)).replace(".", "");

/** Un feuillet de calendrier : le jour en grand, le mois en dessous. */
export const Ephemeride = ({ debut, fin, passe }: { debut: string; fin: string; passe?: boolean }) => {
  const [a, b] = [Number(debut.slice(8)), Number(fin.slice(8))];
  return (
    <span className={s.feuillet} data-passe={passe || undefined} aria-hidden="true">
      <span className={s.jour} data-long={debut !== fin || undefined}>
        {debut === fin ? a : `${a}–${b}`}
      </span>
      <span className={s.mois}>{debut.slice(0, 7) === fin.slice(0, 7) ? mois(debut) : `${mois(debut)}–${mois(fin)}`}</span>
    </span>
  );
};
