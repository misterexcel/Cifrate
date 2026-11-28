import type { ChileHelpline } from "./types.js";

export const QUICK_EXIT_URL = "https://www.meteochile.gob.cl/";

export const CHILE_HELPLINES: readonly ChileHelpline[] = [
  {
    code: "1455",
    name: "SernamEG",
    description: "Fono Orientación y Ayuda por Violencia contra la Mujer",
    telHref: "tel:1455"
  },
  {
    code: "133",
    name: "Carabineros de Chile",
    description: "Emergencias policiales en todo Chile",
    telHref: "tel:133"
  },
  {
    code: "134",
    name: "PDI",
    description: "Policía de Investigaciones de Chile",
    telHref: "tel:134"
  },
  {
    code: "149",
    name: "Fono Familia",
    description: "Carabineros — Violencia intrafamiliar",
    telHref: "tel:149"
  }
] as const;
