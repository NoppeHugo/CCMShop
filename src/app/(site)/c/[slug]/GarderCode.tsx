"use client";

import { useEffect } from "react";
import { changerPanier } from "@/ui/panier";

/** Range le code de la carte dans le panier : il s'appliquera tout seul. */
export function GarderCode({ code, offre }: { code: string; offre: string }) {
  useEffect(() => changerPanier({ code, offre }), [code, offre]);
  return null;
}
