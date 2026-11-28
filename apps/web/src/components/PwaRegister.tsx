"use client";

import { useEffect } from "react";

export function PwaRegister(): null {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      window.location.protocol !== "file:"
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignorar fallo si se ejecuta dentro de WebView nativo Capacitor
      });
    }
  }, []);

  return null;
}
