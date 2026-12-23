import s from "./Cahier.module.css";

/** Une page de cahier d'écolier, réglure Seyès et marge rose. */
export const Cahier = ({ children, penche = true }: { children: React.ReactNode; penche?: boolean }) => (
  <div className={`${s.cahier} ${penche ? s.penche : ""}`}>{children}</div>
);
