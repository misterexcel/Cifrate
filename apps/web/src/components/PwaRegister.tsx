"use client";

import { useEffect } from "react";

export function PwaRegister(): null {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const isLocalhost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    const isDev = process.env.NODE_ENV !== "production";

    if (isDev || isLocalhost || window.location.protocol === "file:") {
      // En desarrollo local desregistramos cualquier SW previo para evitar CSS/JS desincronizados
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});

      if ("caches" in window) {
        caches
          .keys()
          .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
          .catch(() => {});
      }
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignorar fallo si se ejecuta en WebView sin soporte SW
    });
  }, []);

  return null;
}
