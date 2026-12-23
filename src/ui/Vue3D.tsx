"use client";

import { useMemo, useState } from "react";
import { fondPour } from "@/atelier3d/dessin";
import type { Vue } from "@/atelier3d/vitrine";
import type { Fourniture } from "@/metier/composition";
import type { Composition } from "@/outils/types";
import { Scene } from "./atelier/Scene";

export type Collier3D = { composition: Composition; pieces: Fourniture[] };

/** Un collier qu'on prend en main : on le tourne, on s'approche, on le voit porté. */
export function Vue3D({ nom, collier: { composition, pieces }, image }: { nom: string; collier: Collier3D; image?: string | null }) {
  const [vue, setVue] = useState<Vue>("plat");
  const parId = useMemo(() => new Map(pieces.map((p) => [p.id, p])), [pieces]);
  const cles = useMemo(() => composition.perles.map((_, i) => i), [composition]);
  const fond = useMemo(() => fondPour(composition.perles.flatMap((id) => parId.get(id)?.couleur1 ?? [])), [composition, parId]);
  return <Scene nom={nom} image={image} composition={composition} cles={cles} parId={parId} vue={vue} changerVue={setVue} fond={fond} />;
}
