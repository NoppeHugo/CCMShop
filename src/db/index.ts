import "server-only";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { dossierDonnees } from "@/outils/chemins";
import * as schema from "./schema";

export type Base = BetterSQLite3Database<typeof schema>;
export type Transaction = Parameters<Parameters<Base["transaction"]>[0]>[0];
/** Une fonction métier accepte la base ou une transaction en cours. */
export type Lien = Base | Transaction;

const memoire = globalThis as unknown as { __ccm?: { brut: Database.Database; base: Base } };

function ouvrir() {
  const dossier = dossierDonnees();
  fs.mkdirSync(dossier, { recursive: true });
  const brut = new Database(path.join(dossier, "boutique.db"));
  brut.pragma("journal_mode = WAL");
  brut.pragma("foreign_keys = ON");
  brut.pragma("busy_timeout = 5000");
  brut.pragma("synchronous = NORMAL");
  const base = drizzle(brut, { schema });
  migrate(base, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return { brut, base };
}

/** La base s'ouvre au premier appel, jamais pendant la construction du site. */
export function bd(): Base {
  memoire.__ccm ??= ouvrir();
  return memoire.__ccm.base;
}

/** Copie cohérente de la base, même pendant que la boutique tourne. */
export function copierBase(destination: string) {
  bd();
  memoire.__ccm!.brut.prepare("VACUUM INTO ?").run(destination);
}

/** Pour les tests : referme et oublie la base ouverte. */
export function fermerBase() {
  memoire.__ccm?.brut.close();
  memoire.__ccm = undefined;
}

export * as t from "./schema";
