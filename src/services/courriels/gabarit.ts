import "server-only";
import { PARFUMS as P } from "@/outils/couleur";
import { echapper as e } from "@/outils/format";
import { lienAbsolu, nomDomaine } from "@/outils/site";
import type { Phrase } from "@/outils/types";

/**
 * Un mail se décrit en blocs. La version illustrée et la version texte sortent des mêmes blocs :
 * elles disent toujours la même chose.
 */
export type Bloc =
  | { p: Phrase }
  | { sousTitre: string }
  | { bouton: string; lien: string }
  | { articles: Article[] }
  | { totaux: { libelle: string; montant: string; fort?: boolean }[] }
  | { encadre: string; lignes: string[] }
  | { code: string; offre: string; note?: string }
  | { citation: string }
  | { petit: Phrase };

/** `detail` tient à côté de la photo ; `recette`, plus longue, passe dessous et prend toute la largeur. */
type Article = { nom: string; detail?: string; recette?: string; montant?: string; photo?: string | null; lien?: string };

export type Courriel = { sujet: string; html: string; texte: string };

const POLICE = "Andika,'Trebuchet MS',Verdana,sans-serif";
const TITRE = "'Londrina Solid','Arial Black',Arial,sans-serif";
const PARAGRAPHE = `margin:0 0 16px;font:400 16px/1.6 ${POLICE};color:${P.mure}`;

const enLignes = (s: string) => e(s).replace(/\n/g, "<br>");
const phraseHtml = (p: Phrase) => (typeof p === "string" ? [p] : p).map((m) => (typeof m === "string" ? enLignes(m) : `<a href="${e(m.lien)}" style="color:${P.fraiseFonce}">${e(m.mot)}</a>`)).join("");
const phraseTexte = (p: Phrase) => (typeof p === "string" ? p : p.map((m) => (typeof m === "string" ? m : `${m.mot} (${m.lien})`)).join(""));

function ligneArticle(a: Article) {
  const relier = (html: string) => (a.lien ? `<a href="${e(a.lien)}" style="color:${P.mure}">${html}</a>` : html);
  const police = `font:400 16px/1.45 ${POLICE};color:${P.mure}`;
  const photo = a.photo && `<img src="${e(a.photo)}" width="62" height="62" alt="" style="display:block;width:62px;height:62px;border:2px solid ${P.mure};border-radius:8px;object-fit:cover">`;
  return [
    `<tr valign="top">`,
    photo ? `<td width="76" style="padding:8px 14px 8px 0">${relier(photo)}</td>` : "",
    `<td ${photo ? "" : 'colspan="2" '}style="padding:9px 12px 9px 0;${police}"><strong>${relier(e(a.nom))}</strong>${a.detail ? `<br><span style="font-size:14px;color:#6b4f5c">${enLignes(a.detail)}</span>` : ""}</td>`,
    `<td align="right" style="padding:9px 0;${police};font-weight:700;white-space:nowrap">${e(a.montant ?? "")}</td></tr>`,
    a.recette ? `<tr><td colspan="3" style="padding:0 0 14px;${police}">${enLignes(a.recette)}</td></tr>` : "",
  ].join("");
}

function enHtml(b: Bloc): string {
  if ("p" in b) return `<p style="${PARAGRAPHE}">${phraseHtml(b.p)}</p>`;
  if ("petit" in b) return `<p style="margin:0 0 12px;font:400 14px/1.55 ${POLICE};color:#6b4f5c">${phraseHtml(b.petit)}</p>`;
  if ("sousTitre" in b)
    return `<h2 style="margin:26px 0 10px;font:900 20px/1.15 ${TITRE};letter-spacing:.02em;text-transform:uppercase;color:${P.framboise}">${e(b.sousTitre)}</h2>`;
  if ("bouton" in b)
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 24px"><tr><td style="background:${P.framboise};border:3px solid ${P.mure};border-bottom-width:6px;border-radius:9px"><a href="${e(b.lien)}" style="display:inline-block;padding:13px 24px;font:700 17px/1.2 ${POLICE};color:#ffffff;text-decoration:none">${e(b.bouton)}</a></td></tr></table>`;
  if ("articles" in b) return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 4px">${b.articles.map(ligneArticle).join("")}</table>`;
  if ("totaux" in b)
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;border-top:2px dashed ${P.framboise}">${b.totaux
      .map(
        (l) =>
          `<tr><td style="padding:${l.fort ? "10px" : "6px"} 0 0;font:${l.fort ? 700 : 400} ${l.fort ? 18 : 15}px/1.4 ${POLICE};color:${P.mure}">${e(l.libelle)}</td><td align="right" style="padding:${l.fort ? "10px" : "6px"} 0 0;font:700 ${l.fort ? 18 : 15}px/1.4 ${POLICE};color:${P.mure};white-space:nowrap">${e(l.montant)}</td></tr>`,
      )
      .join("")}</table>`;
  if ("encadre" in b)
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="padding:16px 18px;background:#f6f8d0;border-left:5px solid ${P.reineclaudeFonce};font:400 16px/1.55 ${POLICE};color:${P.mure}"><strong>${e(b.encadre)}</strong><br>${b.lignes.map(enLignes).join("<br>")}</td></tr></table>`;
  if ("code" in b)
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 22px"><tr><td align="center" style="padding:20px;background:${P.mirabelle};border:3px dashed ${P.mure};border-radius:12px;color:${P.mure}"><span style="font:900 26px/1.1 ${TITRE};text-transform:uppercase">${e(b.offre)}</span><br><span style="display:inline-block;margin:12px 0 4px;padding:8px 18px;background:#ffffff;border:2px solid ${P.mure};font:700 22px/1.2 'Courier New',monospace;letter-spacing:.08em">${e(b.code)}</span>${b.note ? `<br><span style="font:400 14px/1.5 ${POLICE}">${e(b.note)}</span>` : ""}</td></tr></table>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px"><tr><td style="padding:4px 0 4px 18px;border-left:5px solid ${P.mirabelle};font:400 17px/1.6 ${POLICE};color:${P.mure}">${enLignes(b.citation)}</td></tr></table>`;
}

function enTexte(b: Bloc): string {
  if ("p" in b) return phraseTexte(b.p);
  if ("petit" in b) return phraseTexte(b.petit);
  if ("sousTitre" in b) return `\n${b.sousTitre.toUpperCase()}`;
  if ("bouton" in b) return `${b.bouton}\u00a0: ${b.lien}`;
  if ("articles" in b)
    return b.articles
      .map((a) => [`- ${a.nom}${a.montant ? `\u00a0: ${a.montant}` : ""}`, ...[a.detail, a.recette, a.lien].filter(Boolean).flatMap((x) => x!.split("\n"))].join("\n  "))
      .join("\n");
  if ("totaux" in b) return b.totaux.map((l) => `${l.libelle}\u00a0: ${l.montant}`).join("\n");
  if ("encadre" in b) return `${b.encadre}\n${b.lignes.join("\n")}`;
  if ("code" in b) return `${b.offre} avec le code ${b.code}${b.note ? `\n${b.note}` : ""}`;
  return b.citation
    .split("\n")
    .map((l) => `> ${l}`)
    .join("\n");
}

export type Pied = { lignes: string[]; desinscription?: string };

/** `apercu` est la phrase que la messagerie montre à côté du sujet, avant l'ouverture. */
export function composer({ sujet, titre, apercu, blocs, pied }: { sujet: string; titre: string; apercu: string; blocs: Bloc[]; pied: Pied }): Courriel {
  const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${e(sujet)}</title></head>
<body style="margin:0;padding:0;background:${P.reineclaude}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${e(apercu)}${"&#847;&zwnj;&nbsp;".repeat(30)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${P.reineclaude}"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
<tr><td style="background:${P.reineclaude}"><img src="${lienAbsolu("/marque/mail-nappe.png")}" width="600" height="40" alt="" style="display:block;width:100%;height:auto"></td></tr>
<tr><td align="center" style="padding:10px 0 12px"><a href="${lienAbsolu("/")}"><img src="${lienAbsolu("/marque/mail-pot.png")}" width="112" height="119" alt="Colliers-Colliers Maison" style="display:block;border:0;font:900 22px ${TITRE};color:${P.mure}"></a></td></tr>
<tr><td style="padding:0 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:4px solid ${P.framboise};border-radius:14px"><tr><td style="padding:8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${P.framboise};border-radius:8px"><tr><td style="padding:26px 22px 12px;word-break:break-word">
<h1 style="margin:0 0 18px;font:900 30px/1.08 ${TITRE};letter-spacing:.01em;text-transform:uppercase;color:${P.mure}">${e(titre)}</h1>
${blocs.map(enHtml).join("\n")}
</td></tr></table></td></tr></table>
</td></tr>
<tr><td align="center" style="padding:22px 24px 34px;font:400 14px/1.6 ${POLICE};color:${P.mure}">${pied.lignes.map(e).join("<br>")}<br><a href="${lienAbsolu("/")}" style="color:${P.mure}">${nomDomaine()}</a>${pied.desinscription ? `<br><a href="${e(pied.desinscription)}" style="color:${P.mure}">Ne plus recevoir ces mails</a>` : ""}</td></tr>
</table></td></tr></table></body></html>`;
  const texte = [
    titre.toUpperCase(),
    ...blocs.map(enTexte),
    "--",
    [...pied.lignes, lienAbsolu("/"), ...(pied.desinscription ? [`Ne plus recevoir ces mails\u00a0: ${pied.desinscription}`] : [])].join("\n"),
  ].join("\n\n");
  return { sujet, html, texte };
}
