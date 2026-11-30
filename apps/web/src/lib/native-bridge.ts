import { Capacitor } from "@capacitor/core";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Geolocation } from "@capacitor/geolocation";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function isNativePlatform(): boolean {
  if (typeof window === "undefined") return false;
  return Capacitor.isNativePlatform();
}

export function getRuntimePlatform(): string {
  if (typeof window === "undefined") return "ssr";
  return Capacitor.getPlatform();
}

export function vibrateSilently(durationMs = 45): void {
  if (typeof window === "undefined") return;
  if (isNativePlatform()) {
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    return;
  }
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
  if (typeof window === "undefined") return null;

  if (isNativePlatform()) {
    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: 5000
      });
      return {
        lat: Number(pos.coords.latitude.toFixed(4)),
        lng: Number(pos.coords.longitude.toFixed(4))
      };
    } catch {
      return null;
    }
  }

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

/**
 * Captura una foto directamente en RAM sin guardar copia en la galería pública del teléfono.
 */
export async function captureSecurePhotoBytes(): Promise<Uint8Array | null> {
  if (!isNativePlatform()) return null;
  try {
    const photo = await Camera.getPhoto({
      quality: 82,
      allowEditing: false,
      resultType: CameraResultType.Base64,
      source: CameraSource.Camera,
      saveToGallery: false
    });
    if (!photo.base64String) return null;
    return base64ToUint8Array(photo.base64String);
  } catch {
    return null;
  }
}
