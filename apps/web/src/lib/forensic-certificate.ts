import type { EvidenceRecordDto } from "@cifrate/shared";

export interface CertificateBuildOptions {
  localKeyBase64?: string;
  localIvBase64?: string;
  origin?: string;
}

export interface ForensicCertificatePayload {
  protocol: string;
  jurisdiction: string;
  evidenceId: string;
  evidenceType: EvidenceRecordDto["evidenceType"];
  mode: EvidenceRecordDto["mode"];
  cipherAlgorithm: string;
  ciphertextHashSha256: string;
  merkleRoot: string | null;
  t3MapKey: string;
  t3Timestamp: string | null;
  createdAt: string;
  verifyUrl: string;
  custodyStatement: string;
  localAes256KeyBase64: string;
  localIvBase64: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatChileDate(iso: string | null): string {
  if (!iso) return "No registrado";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return `${d.toLocaleString("es-CL", {
      timeZone: "America/Santiago",
      dateStyle: "medium",
      timeStyle: "medium"
    })} (Chile) · ${d.toISOString()}`;
  } catch {
    return d.toISOString();
  }
}

export function buildForensicCertificate(
  item: EvidenceRecordDto,
  options: CertificateBuildOptions = {}
): ForensicCertificatePayload {
  const origin =
    options.origin ??
    (typeof window !== "undefined" ? window.location.origin : "https://cifrate-nu.vercel.app");

  return {
    protocol: "Cifrate Forensic Seal v1 (Terminal 3 Network TEE)",
    jurisdiction: "Chile — Cadena de Custodia Digital (Ref. Ley 21.675)",
    evidenceId: item.id,
    evidenceType: item.evidenceType,
    mode: item.mode,
    cipherAlgorithm: item.cipherAlgorithm,
    ciphertextHashSha256: item.ciphertextHashSha256,
    merkleRoot: item.merkleRoot,
    t3MapKey: item.t3MapKey,
    t3Timestamp: item.t3Timestamp,
    createdAt: item.createdAt,
    verifyUrl: `${origin.replace(/\/+$/, "")}/verify?hash=${encodeURIComponent(item.ciphertextHashSha256)}`,
    custodyStatement:
      "El archivo o registro probatorio fue cifrado íntegramente en memoria RAM del dispositivo de origen mediante AES-256-GCM antes de transmitirse. El servidor recibió únicamente el paquete cifrado opaco y su huella SHA-256, sellando el hash y la marca temporal dentro del enclave confiable Terminal 3 (TEE).",
    localAes256KeyBase64:
      options.localKeyBase64 ?? "GUARDADA_SOLO_EN_SESION_ORIGEN",
    localIvBase64: options.localIvBase64 ?? "GUARDADO_SOLO_EN_SESION_ORIGEN"
  };
}

export function downloadForensicCertificateJson(
  item: EvidenceRecordDto,
  options: CertificateBuildOptions = {}
): void {
  const cert = buildForensicCertificate(item, options);
  const blob = new Blob([JSON.stringify(cert, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cifrate-certificado-${item.id.slice(0, 8)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function openPrintableForensicPdf(
  item: EvidenceRecordDto,
  options: CertificateBuildOptions = {}
): boolean {
  const cert = buildForensicCertificate(item, options);
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) {
    return false;
  }

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Certificado Pericial Cifrate — ${escapeHtml(cert.evidenceId.slice(0, 12))}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #f8fafc;
      margin: 0;
      padding: 24px;
      line-height: 1.45;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 28px 32px;
    }
    .topbar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .kicker {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #0f766e;
    }
    h1 {
      font-size: 20px;
      margin: 4px 0 2px;
    }
    .sub {
      font-size: 12px;
      color: #475569;
      margin: 0;
    }
    .badge {
      font-size: 11px;
      font-weight: 700;
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid #0f766e;
      color: #0f766e;
      white-space: nowrap;
    }
    .print-btn {
      background: #0f172a;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 9px 14px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px 16px;
      margin-bottom: 16px;
    }
    .field {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px 12px;
      background: #f8fafc;
    }
    .field.full {
      grid-column: 1 / -1;
    }
    .label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #64748b;
      margin-bottom: 4px;
    }
    .val {
      font-size: 12px;
      font-weight: 600;
      color: #0f172a;
      word-break: break-all;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
    }
    .statement {
      border-left: 4px solid #0f766e;
      background: #f0fdfa;
      padding: 12px 14px;
      border-radius: 0 8px 8px 0;
      font-size: 12px;
      color: #134e4a;
      margin-bottom: 16px;
    }
    .footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 12px;
      font-size: 11px;
      color: #475569;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { border: none; padding: 0; max-width: 100%; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="topbar">
      <div>
        <div class="kicker">Cifrate · Bóveda Forense E2EE</div>
        <h1>Certificado Pericial de Integridad y Cadena de Custodia</h1>
        <p class="sub">${escapeHtml(cert.jurisdiction)} · ${escapeHtml(cert.protocol)}</p>
      </div>
      <div style="display:flex; flex-direction:column; align-items:flex-end; gap:8px;">
        <span class="badge">MODO ${escapeHtml(cert.mode)}</span>
        <button class="print-btn no-print" onclick="window.print()">Imprimir / Guardar PDF</button>
      </div>
    </div>

    <div class="statement">${escapeHtml(cert.custodyStatement)}</div>

    <div class="grid">
      <div class="field">
        <div class="label">ID Evidencia</div>
        <div class="val mono">${escapeHtml(cert.evidenceId)}</div>
      </div>
      <div class="field">
        <div class="label">Tipo y Cifrado</div>
        <div class="val">${escapeHtml(cert.evidenceType)} · ${escapeHtml(cert.cipherAlgorithm)}</div>
      </div>
      <div class="field full">
        <div class="label">Fecha de Sellado en Enclave TEE</div>
        <div class="val">${escapeHtml(formatChileDate(cert.t3Timestamp ?? cert.createdAt))}</div>
      </div>
      <div class="field full">
        <div class="label">Huella Criptográfica SHA-256 del Paquete Cifrado</div>
        <div class="val mono">${escapeHtml(cert.ciphertextHashSha256)}</div>
      </div>
      <div class="field full">
        <div class="label">Raíz Merkle Verificable (Terminal 3 TEE)</div>
        <div class="val mono">${escapeHtml(cert.merkleRoot ?? "No registrada")}</div>
      </div>
      <div class="field full">
        <div class="label">Clave de Registro en Mapa Privado T3</div>
        <div class="val mono">${escapeHtml(cert.t3MapKey)}</div>
      </div>
      <div class="field full">
        <div class="label">Verificación Pública Independiente (sin exponer contenido)</div>
        <div class="val mono">${escapeHtml(cert.verifyUrl)}</div>
      </div>
      <div class="field full">
        <div class="label">Material de Descifrado de Sesión Origen (Zero-Knowledge en Servidor)</div>
        <div class="val mono">AES-256 Key: ${escapeHtml(cert.localAes256KeyBase64)} | IV: ${escapeHtml(cert.localIvBase64)}</div>
      </div>
    </div>

    <div class="footer">
      <strong>Canales oficiales de orientación y denuncia en Chile:</strong>
      1455 SernamEG · 133 Carabineros de Chile · 134 PDI · 149 Fono Familia · Ministerio Público (Fiscalía de Chile).<br/>
      Cualquier autoridad, perito o parte puede validar la integridad temporal de este sello ingresando el SHA-256 o Merkle Root en <code>${escapeHtml(cert.verifyUrl)}</code>.
    </div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
