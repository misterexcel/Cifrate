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
  title: "Cifrate — Seguridad Personal en Enclaves TEE",
  description:
    "Seguridad personal soberana, trayectos Acompáñame, círculo de guardianas did:t3n y bóveda forense E2EE en Terminal 3.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Cifrate",
    statusBarStyle: "black-translucent"
  },
  formatDetection: {
    telephone: false
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icons/cifrate-logo.svg", type: "image/svg+xml" }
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
