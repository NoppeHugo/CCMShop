/** Appelé une fois au démarrage du serveur : lance les tâches de fond. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { demarrerTaches } = await import("./services/taches");
  demarrerTaches();
}
