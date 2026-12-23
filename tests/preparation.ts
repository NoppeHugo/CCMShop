import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach } from "vitest";
import { fermerBase } from "@/db";

/** Chaque test part d'une boutique neuve, dans un dossier jetable. */
const racine = fs.mkdtempSync(path.join(os.tmpdir(), "ccm-test-"));
let numero = 0;

beforeEach(() => {
  fermerBase();
  process.env.DONNEES = path.join(racine, String(++numero));
  process.env.SITE_URL = "https://boutique.test";
});

afterAll(() => {
  fermerBase();
  fs.rmSync(racine, { recursive: true, force: true });
});
