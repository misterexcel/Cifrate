"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, Compass, Home, Settings, Users } from "lucide-react";

const TABS = [
  { href: "/vault", label: "Inicio", icon: Home, exact: true },
  { href: "/vault/circle", label: "Círculo", icon: Users, exact: false },
  { href: "/vault/journey", label: "Trayecto", icon: Compass, exact: false },
  { href: "/vault/evidence", label: "Bóveda", icon: Camera, exact: false },
  { href: "/vault/settings", label: "Ajustes", icon: Settings, exact: false }
];

export function VaultNav() {
  const pathname = usePathname() || "/vault";

  return (
    <nav
      aria-label="Navegación Cifrate"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/90 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <div className="mx-auto grid max-w-md grid-cols-5">
        {TABS.map((tab) => {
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
