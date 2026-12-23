/** Trois perles qui sautent : la page arrive. */
export default function Chargement() {
  return (
    <div className="g-page">
      <p className="g-attente" role="status">
        <span />
        <span />
        <span />
        <span className="lecteur-seul">Un instant</span>
      </p>
    </div>
  );
}
