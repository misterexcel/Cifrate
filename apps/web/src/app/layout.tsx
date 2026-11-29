import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/PwaRegister";
import { QuickExitListener } from "@/components/QuickExitBar";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0f172a"
};

export const metadata: Metadata = {
  title: "Clima Santiago — Pronóstico RM",
  description: "Estado del tiempo, índice UV y estaciones meteorológicas en Santiago de Chile",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Clima Santiago",
    statusBarStyle: "black-translucent"
  },
  formatDetection: {
    telephone: false
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icons/clima-icon.svg", type: "image/svg+xml" }
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }
    ]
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
