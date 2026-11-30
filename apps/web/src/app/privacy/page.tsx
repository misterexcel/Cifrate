"use client";

import Link from "next/link";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useI18n } from "@/lib/i18n";

export default function PrivacyPage() {
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0B1220]">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#0B1220]"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("Volver a Cifrate", "Back to Cifrate")}
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle variant="light" />
            <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Zero-Plaintext
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-800">
            {t("Política de Privacidad", "Privacy Policy")}
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {t(
              "Privacidad Zero-Plaintext y Enclaves Confidenciales",
              "Zero-Plaintext Privacy & Confidential Enclaves"
            )}
          </h1>
          <p className="text-xs text-slate-500">
            {t(
              "Última actualización: 30 de noviembre de 2026 · Jurisdicción base: Chile (Ley 19.628 / Ley 21.719) y principios globales GDPR.",
              "Last updated: November 30, 2026 · Base jurisdiction: Chile (Law 19.628 / Law 21.719) & global GDPR principles."
            )}
          </p>
        </div>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-xs">
          <div className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-xs text-teal-950">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>
              {t(
                "Cifrate está diseñado bajo el principio Zero-Plaintext: nunca almacenamos contraseñas, PINs en claro, archivos multimedia sin cifrar, correos personales en texto plano ni llaves privadas de Terminal 3 en nuestra base de datos.",
                "Cifrate is engineered under a Zero-Plaintext architecture: we never store plaintext passwords, PINs, unencrypted media files, plaintext email addresses, or Terminal 3 private keys in our database."
              )}
            </span>
          </div>

          <h2 className="text-base font-bold text-[#0B1220]">
            {t("1. Identidad Soberana (did:t3n) y Google OIDC opcional", "1. Sovereign Identity (did:t3n) & Optional Google OIDC")}
          </h2>
          <p>
            {t(
              "Al crear tu cuenta, se provisiona un identificador did:t3n con llave efímera en memoria RAM destruida inmediatamente tras el registro. Tus PINs (Normal y Coacción) se almacenan únicamente como hashes scrypt con sal única. Si eliges vincular una cuenta de Google, guardamos exclusivamente el hash SHA-256 del identificador OIDC y una versión enmascarada del correo para mostrarte tu estado en Ajustes.",
              "When creating an account, a did:t3n identifier is provisioned using an ephemeral in-RAM key destroyed immediately after registration. Your PINs (Normal and Duress) are stored exclusively as salted scrypt hashes. If you opt to link a Google account, we store only SHA-256 hashes of the OIDC subject and a masked email preview."
            )}
          </p>

          <h2 className="text-base font-bold text-[#0B1220]">
            {t("2. Bóveda Forense y Espacios Soberanos", "2. Forensic Vault & Sovereign Spaces")}
          </h2>
          <p>
            {t(
              "Las fotos, audios y bitácoras de incidentes se cifran en la memoria RAM de tu navegador o dispositivo mediante AES-256-GCM antes de enviarse por red. El servidor recibe únicamente paquetes cifrados opacos y su huella SHA-256 para sellarla en el enclave Terminal 3 (TEE). Ni el servidor ni terceros pueden leer el contenido de tu evidencia sin tu llave local.",
              "Photos, audio recordings, and incident logs are encrypted inside your browser or device RAM using AES-256-GCM before any network transfer. The server only receives opaque encrypted blobs and their SHA-256 hash to seal inside the Terminal 3 (TEE) enclave. Neither the server nor third parties can decrypt your evidence without your local session key."
            )}
          </p>

          <h2 className="text-base font-bold text-[#0B1220]">
            {t("3. Teléfonos de Guardianas y Alertas por WhatsApp", "3. Guardian Phone Numbers & WhatsApp Alerts")}
          </h2>
          <p>
            {t(
              "Cuando una usuaria o guardiana ingresa opcionalmente un número de WhatsApp para recibir alertas de emergencia, el número se cifra en servidor con AES-256-GCM y solo se descifra transitoriamente en memoria durante el despacho de una alerta REAL, DURESS o timeout de trayecto mediante Meta WhatsApp Cloud API. Nunca compartimos, vendemos ni utilizamos estos números para fines comerciales.",
              "When a user or guardian optionally provides a WhatsApp number for emergency alerts, the number is encrypted at rest using AES-256-GCM and only decrypted transiently in memory when dispatching a REAL, DURESS, or journey-timeout alert via Meta WhatsApp Cloud API. We never share, sell, or use phone numbers for marketing."
            )}
          </p>

          <h2 className="text-base font-bold text-[#0B1220]">
            {t("4. Derechos, Revocación y Contacto", "4. Rights, Revocation & Contact")}
          </h2>
          <p>
            {t(
              "Puedes revocar a cualquier contacto o miembro de un Espacio en cualquier momento, desvincular tu cuenta de Google en Ajustes o usar Salida Rápida (Esc) para limpiar tu sesión local al instante. Para consultas de privacidad o eliminación de registros escribe a ",
              "You may revoke any guardian or Space member at any time, unlink Google in Settings, or use Quick Exit (Esc) to wipe local session memory immediately. For privacy inquiries or deletion requests, contact "
            )}
            <a
              href="mailto:fra.albornoz@gmail.com"
              className="font-semibold text-teal-800 underline"
            >
              fra.albornoz@gmail.com
            </a>
            .
          </p>
        </section>

        <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
          <Link href="/terms" className="hover:text-[#0B1220] underline">
            {t("Ver Términos de Uso", "View Terms of Use")}
          </Link>
          <Link href="/verify" className="hover:text-[#0B1220] underline">
            {t("Ir al Verificador /verify", "Go to /verify")}
          </Link>
        </div>
      </main>
    </div>
  );
}
