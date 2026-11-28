import { QUICK_EXIT_URL } from "@cifrate/shared";

export function triggerQuickExit(): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.clear();
  } catch {
    // Ignorar errores de almacenamiento en navegación privada estricta
  }

  const target =
    process.env.NEXT_PUBLIC_QUICK_EXIT_URL?.trim() || QUICK_EXIT_URL;
  window.location.replace(target);
}
