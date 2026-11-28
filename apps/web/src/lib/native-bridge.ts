interface CapacitorGlobal {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
}

export function isNativePlatform(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as CapacitorGlobal).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function getRuntimePlatform(): string {
  if (typeof window === "undefined") return "ssr";
  const cap = (window as unknown as CapacitorGlobal).Capacitor;
  return cap?.getPlatform?.() ?? "web-pwa";
}

export function vibrateSilently(durationMs = 45): void {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Ignorar si el dispositivo bloquea vibración
    }
  }
}

export async function getCoarseLocation(): Promise<{
  lat: number;
  lng: number;
} | null> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return null;
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4))
        });
      },
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 4000, maximumAge: 60_000 }
    );
  });
}
