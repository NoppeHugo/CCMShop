/** Icônes tracées au même feutre que le logo : trait épais, bouts ronds. Toujours accompagnées d'un mot. */
const TRACES = {
  panier: <path d="M3 9.5h18l-2 10.2a1.8 1.8 0 0 1-1.8 1.5H6.8A1.8 1.8 0 0 1 5 19.7Zm4.5 0L11 3m5.5 6.500L13 3" />,
  menu: <path d="M4 7h16M4 12.500h16M4 18h16" />,
  croix: <path d="M5.500 5.500l13 13m0-13-13 13" />,
  plus: <path d="M12 4.500v15M4.500 12h15" />,
  moins: <path d="M4.500 12h15" />,
  droite: <path d="M4 12h15m-6-6.500L19.500 12 13 18.500" />,
  gauche: <path d="M20 12H5m6-6.500L4.500 12 11 18.500" />,
  bas: <path d="M5.500 9l6.500 6.500L18.500 9" />,
  coche: <path d="M4.500 12.800 9.600 18 19.500 6.500" />,
  partage: <path d="M12 15.500V3.500m0 0L7.500 8M12 3.500 16.500 8M6 12H4.500v8.500h15V12H18" />,
  cadeau: <path d="M4 12v8.500h16V12M3 7.800h18V12H3Zm9 0v12.700M12 7.800S11 3 8.200 3C5.400 3 5.500 7.800 12 7.800Zm0 0S13 3 15.800 3c2.800 0 2.700 4.800-3.800 4.800Z" />,
  camion: <path d="M2.500 6h11.500v11H9.500M14 9.500h4l3.500 3.800V17H19M4.500 17h-2V6m5 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm9.500 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />,
  poubelle: <path d="M4 6.500h16M9 6.500V4h6v2.500M6 6.500l1 14h10l1-14M10 10.500v6M14 10.500v6" />,
  photo: <path d="M3.500 7.500h4L9 5h6l1.500 2.500h4v12h-17Zm8.500 9a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7Z" />,
  crayon: <path d="M4 20l1-4.500L16.500 4 20 7.500 8.500 19Zm10-13.500L17.500 10" />,
  cloche: <path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10Zm4 9.500a2 2 0 0 0 4 0" />,
  message: <path d="M3.500 5h17v12H11l-4.500 3.500V17h-3Z" />,
  maison: <path d="M4 11 12 4l8 7v9.500h-5.500V14h-5v6.500H4Z" />,
  colis: <path d="M3.500 7.500 12 3l8.500 4.500v9L12 21l-8.500-4.500Zm0 0L12 12m0 0 8.500-4.500M12 12v9M7.700 5.200l8.500 4.600" />,
  collier: <path d="M4 4c0 8 3.500 12 8 12s8-4 8-12M12 16v.500m0 4.500a2.300 2.300 0 1 0 0-4.600A2.300 2.300 0 0 0 12 21Z" />,
  caisse: <path d="M4 10.500h16v10H4Zm3 0V6h10v4.500M7.500 14.500h.01M12 14.500h.01M16.500 14.500h.01M9 17.800h6M9.500 6V3.500h5V6" />,
  points: <path d="M5 12h.01M12 12h.01M19 12h.01" />,
  oeil: <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Zm9.500 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />,
  retour: <path d="M8 5 4 9l4 4M4.500 9H15a5 5 0 0 1 0 10H9" />,
  avant: <path d="m16 5 4 4-4 4M19.500 9H9a5 5 0 0 0 0 10h6" />,
  miroir: <path d="M12 3v3m0 4v4m0 4v3M8.500 7.500 3 17.500h5.500Zm7 0 5.500 10h-5.500Z" />,
  repeter: <path d="M4 11.500V10a3.500 3.500 0 0 1 3.500-3.500H19M16 3.500l3 3-3 3M20 12.500V14a3.500 3.500 0 0 1-3.500 3.500H5m3 3-3-3 3-3" />,
  melanger: <path d="M3.500 7H7c5 0 5 10 10 10h3M17.500 14l3 3-3 3M3.500 17H7c1.500 0 2.500-.900 3.300-2.200M13.700 9.200C14.500 7.900 15.500 7 17 7h3M17.500 4l3 3-3 3" />,
  cadre: <path d="M4 8.500V4h4.500M15.500 4H20v4.500M20 15.500V20h-4.500M8.500 20H4v-4.500M12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z" />,
  des: <path d="M4 7.500 12 4l8 3.500v9L12 20l-8-3.500ZM4 7.500 12 11l8-3.500M12 11v9M8 12.800h.01M16 12.800h.01M12 7.500h.01" />,
  cle: <path d="M8 16.5a4.500 4.500 0 1 1 4-6.500h9v3.500h-2.500v3h-3v-3H12a4.500 4.500 0 0 1-4 3Zm-.500-4.500h.01" />,
  liste: <path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01" />,
  reglage: <path d="M4 7h9m5 0h2M4 17h2m5 0h9M15.500 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Zm-7 10a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z" />,
  qr: <path d="M4 4h6v6H4Zm10 0h6v6h-6ZM4 14h6v6H4Zm10 0h2.500v2.500M20 14v2.500M14 20h2.500M20 20h-1.500" />,
  graphique: <path d="M4 20h16M6.500 16.500v-5M12 16.500v-11M17.500 16.500v-8" />,
  drapeau: <path d="M5.500 21V4c4-2 7 2.500 13 .500v9c-6 2-9-2.500-13-.500" />,
  aide: <path d="M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500h.01M12 21.500a9.500 9.500 0 1 0 0-19 9.500 9.500 0 0 0 0 19Z" />,
  bocal: <path d="M7.500 3.500h9v3.500h-9ZM8 7c0 1.800-3 1.800-3 5v6.500a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V12c0-3.200-3-3.200-3-5M9.500 16.500h.01M14 17h.01M12 13.500h.01" />,
  enveloppe: <path d="M3.500 5.500h17v13h-17Zm0 .800L12 13l8.500-6.700" />,
  calendrier: <path d="M4 5.500h16v15H4Zm0 5h16M8.500 3v4.500M15.500 3v4.500M8.500 15h.01M12 15h.01" />,
  telephone: <path d="M7 2.500h10a1.500 1.500 0 0 1 1.500 1.500v16a1.500 1.500 0 0 1-1.500 1.500H7A1.500 1.500 0 0 1 5.500 20V4A1.500 1.500 0 0 1 7 2.500ZM10.500 18.500h3" />,
  imprimante: <path d="M7 8.500v-5h10v5M7 17H3.500V8.500h17V17H17M7 14h10v6.500H7Z" />,
  loupe: <path d="M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13Zm5-1.500 5 5" />,
  porte: <path d="M10 3.500H4.500v17H10M9.500 12h10.500m-4.500-4.500L20 12l-4.500 4.500" />,
  haut: <path d="M5.500 15l6.500-6.500 6.500 6.500" />,
  tourner: <path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3v4.500H15" />,
  copie: <path d="M8.500 8.500h11v11h-11Zm-4 7V4.500h11" />,
} as const;

export type NomIcone = keyof typeof TRACES;

export function Icone({ nom, taille = 24 }: { nom: NomIcone; taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={nom === "points" || nom === "liste" ? 2.6 : 2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={{ flex: "none" }}>
      {TRACES[nom]}
    </svg>
  );
}
