import type { Metadata } from "next";
import { QuickExitListener } from "@/components/QuickExitBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Clima Santiago — Pronóstico RM",
  description: "Estado del tiempo, índice UV y estaciones meteorológicas en Santiago de Chile"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">
        <QuickExitListener />
        {children}
      </body>
    </html>
  );
}
