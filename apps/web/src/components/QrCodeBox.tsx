"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download } from "lucide-react";

interface QrCodeBoxProps {
  value: string;
  label?: string;
  downloadName?: string;
}

export function QrCodeBox({
  value,
  label,
  downloadName = "cifrate-invitacion-qr.png"
}: QrCodeBoxProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(value, {
      width: 220,
      margin: 2,
      color: {
        dark: "#0B1220",
        light: "#FFFFFF"
      }
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [value]);

  if (!dataUrl) {
    return (
      <div className="flex h-44 w-44 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-[11px] text-slate-400">
        Generando QR...
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-700 bg-white p-3">
      <img
        src={dataUrl}
        alt={label ?? "Código QR de invitación Cifrate"}
        className="h-44 w-44 rounded-lg"
      />
      <a
        href={dataUrl}
        download={downloadName}
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
      >
        <Download className="h-3 w-3" /> Descargar QR
      </a>
    </div>
  );
}
