"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, Compass, Home, Layers, Settings } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function VaultNav() {
  const pathname = usePathname() || "/vault";
  const { t } = useI18n();

  const tabs = [
    { href: "/vault", label: t("Inicio", "Home"), icon: Home, exact: true },
    {
      href: "/vault/spaces",
      label: t("Espacios", "Spaces"),
      icon: Layers,
      exact: false
    },
    {
      href: "/vault/journey",
      label: t("Trayecto", "Journey"),
      icon: Compass,
      exact: false
    },
    {
      href: "/vault/evidence",
      label: t("Bóveda", "Vault"),
      icon: Camera,
      exact: false
    },
    {
      href: "/vault/settings",
      label: t("Ajustes", "Settings"),
      icon: Settings,
      exact: false
    }
  ];

  return (
    <nav
      aria-label={t("Navegación Cifrate", "Cifrate Navigation")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/90 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <div className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.exact
            ? pathname === tab.href || pathname === `${tab.href}/`
            : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold transition ${
                active
                  ? "text-teal-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon
                className={`h-4 w-4 ${active ? "text-teal-300" : "text-slate-400"}`}
              />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
