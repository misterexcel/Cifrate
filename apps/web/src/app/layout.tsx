import type { Metadata } from "next";
import { PwaRegister } from "@/components/PwaRegister";
import { QuickExitListener } from "@/components/QuickExitBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Clima Santiago — Pronóstico RM",
  description: "Estado del tiempo, índice UV y estaciones meteorológicas en Santiago de Chile",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/clima-icon.svg",
    apple: "/icons/clima-icon.svg"
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">
        <PwaRegister />
        <QuickExitListener />
        {children}
      </body>
    </html>
  );
}
