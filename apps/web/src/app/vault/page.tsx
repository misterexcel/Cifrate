"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  ChevronRight,
  Compass,
  ShieldCheck,
  Users
} from "lucide-react";
import type { UserProfileResponse } from "@cifrate/shared";
import { ChileHelplinesCard } from "@/components/ChileHelplinesCard";
import { QuickExitBar } from "@/components/QuickExitBar";
import { apiClient } from "@/lib/api-client";
import { clearEphemeralSession } from "@/lib/session";

export default function VaultHomePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .getProfile()
      .then(setProfile)
      .catch((err) => {
        clearEphemeralSession();
        setError(err instanceof Error ? err.message : "Sesión expirada");
        router.replace("/");
      });
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <QuickExitBar />

      <main className="mx-auto max-w-md space-y-4 px-4 py-5">
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-400">
                Identidad Soberana Activa
              </span>
              <h1 className="mt-0.5 text-lg font-bold text-white">
                Hola, {profile?.aliasPublic ?? "..."}
              </h1>
            </div>
            <ShieldCheck className="h-6 w-6 text-teal-400" />
          </div>

          <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
            <span className="text-[10px] uppercase tracking-wider text-slate-400">
              Tu DID (T3 Identity)
            </span>
            <p className="break-all font-mono text-xs text-sky-300">
              {profile?.didT3n ?? "Cargando..."}
            </p>
          </div>
        </section>

        <section className="space-y-2.5">
          <Link
            href="/vault/circle"
            className="flex items-center justify-between rounded-2xl border border-teal-500/30 bg-slate-900 p-4 transition hover:border-teal-400/60"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-teal-500/15 p-2.5 text-teal-300">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Círculo de Confianza
                </h2>
                <p className="text-xs text-slate-400">
                  {profile
                    ? `${profile.verifiedContactsCount} de 5 guardianas verificadas (T3 Verify)`
                    : "Gestiona tus contactos autorizados"}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/50 p-4 opacity-70">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-amber-500/15 p-2.5 text-amber-300">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Acompáñame & Agente TEE
                </h2>
                <p className="text-xs text-slate-400">
                  Disponible en Bloque 3 (SIMULATION / REAL / DURESS)
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/50 p-4 opacity-70">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-500/15 p-2.5 text-indigo-300">
                <Camera className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Bóveda Forense E2EE
                </h2>
                <p className="text-xs text-slate-400">
                  Disponible en Bloque 4 (Sello Merkle T3 Network)
                </p>
              </div>
            </div>
          </div>
        </section>

        <ChileHelplinesCard />
      </main>
    </div>
  );
}
