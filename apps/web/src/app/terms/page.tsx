"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, FileText } from "lucide-react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useI18n } from "@/lib/i18n";

export default function TermsPage() {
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
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700">
              <FileText className="h-3.5 w-3.5" />
              {t("Términos", "Terms")}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-800">
            {t("Condiciones de Servicio", "Terms of Service")}
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {t("Términos de Uso del Ecosistema Cifrate", "Cifrate Ecosystem Terms of Use")}
          </h1>
          <p className="text-xs text-slate-500">
            {t(
              "Vigencia: desde el 30 de noviembre de 2026",
              "Effective: November 30, 2026"
            )}
          </p>
        </div>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-xs">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              {t(
                "Importante: Cifrate es una herramienta complementaria de seguridad digital, coordinación comunitaria y resguardo probatorio. No sustituye a los servicios oficiales de emergencia médica o policial (133, 134, 1455, 149 en Chile o 911/112 a nivel internacional). Ante riesgo vital inmediato, contacta directamente a las autoridades locales.",
                "Important: Cifrate is a complementary digital safety, community coordination, and forensic preservation tool. It does not replace official police or emergency services (911, 112, or local authorities). In an immediate life-threatening emergency, contact official responders directly."
              )}
            </span>
          </div>

          <h2 className="text-base font-bold text-[#0B1220]">
            {t("1. Alcance del Ecosistema", "1. Ecosystem Scope")}
          </h2>
          <p>
            {t(
              "Cifrate ofrece herramientas de identidad soberana (did:t3n), credenciales verificables y sellado criptográfico en enclaves Terminal 3 para cuatro tipos de Espacios: Protección Personal, Familia y Amigos, Comunidades/Vecinos y Clubes/DAOs.",
              "Cifrate provides sovereign identity (did:t3n), verifiable credentials, and cryptographic sealing inside Terminal 3 enclaves across four Space templates: Personal Protection, Family & Friends, Neighbors/Community, and Clubs/DAOs."
            )}
          </p>

          <h2 className="text-base font-bold text-[#0B1220]">
            {t("2. Modos SIMULATION y REAL", "2. SIMULATION vs REAL Modes")}
          </h2>
          <p>
            {t(
              "Para entrenamientos, demostraciones y simulacros guiados debes usar exclusivamente el modo SIMULATION, que ejecuta trazabilidad criptográfica sin despachar alertas externas. El modo REAL está destinado a emergencias verídicas o pruebas controladas con tu propio círculo autorizado.",
              "For training, demos, and guided drills, you must use SIMULATION mode, which runs cryptographic traceability without dispatching external alerts. REAL mode is intended solely for genuine emergencies or controlled tests with your consenting circle."
            )}
          </p>

          <h2 className="text-base font-bold text-[#0B1220]">
            {t("3. Responsabilidad sobre Llaves Locales y Testnet", "3. Local Keys & Testnet Disclaimer")}
          </h2>
          <p>
            {t(
              "Las llaves efímeras AES-256-GCM generadas en tu dispositivo para descifrar evidencias son responsabilidad de quien las resguarda junto con su certificado JSON. Cifrate opera actualmente sobre infraestructura Terminal 3 Testnet de código abierto y se entrega tal cual ('as is'). Contacto: ",
              "Ephemeral AES-256-GCM keys generated on your device to decrypt sealed evidence are solely your responsibility alongside your JSON certificate. Cifrate currently operates on open-source Terminal 3 Testnet infrastructure on an 'as is' basis. Contact: "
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
          <Link href="/privacy" className="hover:text-[#0B1220] underline">
            {t("Ver Política de Privacidad", "View Privacy Policy")}
          </Link>
          <Link href="/verify" className="hover:text-[#0B1220] underline">
            {t("Ir al Verificador /verify", "Go to /verify")}
          </Link>
        </div>
      </main>
    </div>
  );
}
