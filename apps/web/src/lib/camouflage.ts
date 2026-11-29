import type { CamouflagePreset } from "@cifrate/shared";

const CAMOUFLAGE_STORAGE_KEY = "cifrate_ui_preset";

export function getCamouflagePreset(): CamouflagePreset {
  if (typeof window === "undefined") return "NONE";
  try {
    const raw = window.localStorage.getItem(CAMOUFLAGE_STORAGE_KEY);
    if (raw === "CLIMA_SANTIAGO" || raw === "CALCULADORA" || raw === "NONE") {
      return raw;
    }
  } catch {
    // Ignorar errores de acceso a localStorage
  }
  return "NONE";
}

export function setCamouflagePreset(preset: CamouflagePreset): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CAMOUFLAGE_STORAGE_KEY, preset);
  } catch {
    // Ignorar errores de escritura
  }
}
