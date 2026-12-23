import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

/**
 * L'espace de gestion n'a qu'une serrure, mais elle doit être sur chaque porte.
 * On lit le code lui-même : un oubli dans une nouvelle page se voit ici, pas chez un curieux.
 */
const racine = path.resolve(import.meta.dirname, "../src");
const fichiers = (dossier: string, nom: RegExp) =>
  fs
    .readdirSync(path.join(racine, dossier), { recursive: true, encoding: "utf8" })
    .filter((f) => nom.test(f))
    .map((f) => ({ f, code: fs.readFileSync(path.join(racine, dossier, f), "utf8") }));

it("chaque page privée vérifie d'abord qui la demande, son titre aussi", () => {
  const pages = fichiers("app/admin/(prive)", /(^|\/)(page|layout)\.tsx$/);
  expect(pages.length).toBeGreaterThan(30);
  for (const { f, code } of pages) {
    const fonctions = [...code.matchAll(/^export (?:default )?async function \w+\([^\n]*\n\s*([^\n]*)/gm)];
    expect(fonctions.length, f).toBeGreaterThan(0);
    expect(code, `${f} exporte une page qui n'attend personne`).not.toMatch(/^export (default )?function|^export const (?!metadata|viewport)/m);
    // Un titre part dans la réponse même quand la page renvoie vers la connexion.
    for (const [, premiere] of fonctions) expect(premiere, f).toMatch(/await exigerAdmin\(\);$/);
  }
});

it("chaque action de gestion passe par la même porte", () => {
  const libres = new Set(["seConnecter", "demanderLien", "choisirAcces", "seDeconnecter"]);
  let gardees = 0;
  for (const { f, code } of fichiers("actions/gestion", /\.ts$/)) {
    if (f === "commun.ts") continue;
    for (const bloc of code.split(/^export (?!type)/m).slice(1)) {
      const nom = /^(?:const|async function) (\w+)/.exec(bloc)?.[1] ?? "";
      if (libres.has(nom)) continue;
      expect(bloc, `${f} : ${nom}`).toMatch(/^const \w+ = async \([^]*?\) =>\s*gerer\(/);
      gardees++;
    }
  }
  expect(gardees).toBeGreaterThan(40);
});

it("chaque fichier réservé demande qu'on soit connecté", () => {
  const routes = fichiers("app/api/gestion", /route\.ts$/);
  expect(routes.length).toBeGreaterThan(5);
  for (const { f, code } of routes)
    for (const [ligne] of code.matchAll(/^export (?!const (dynamic|runtime|maxDuration))[^\n]*/gm)) expect(ligne, f).toMatch(/^export const (GET|POST|PUT|PATCH|DELETE) = reserve\b/);
});
