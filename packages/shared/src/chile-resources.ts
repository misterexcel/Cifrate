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

export const GLOBAL_HELPLINES: readonly ChileHelpline[] = [
  {
    code: "911",
    name: "Emergency Services",
    description: "Police, fire & medical emergency",
    telHref: "tel:911"
  },
  {
    code: "112",
    name: "International Emergency",
    description: "EU / GSM global emergency number",
    telHref: "tel:112"
  },
  {
    code: "988",
    name: "Crisis Lifeline",
    description: "24/7 confidential crisis & support",
    telHref: "tel:988"
  },
  {
    code: "116006",
    name: "Victim Support",
    description: "Free victim assistance helpline",
    telHref: "tel:116006"
  }
] as const;
