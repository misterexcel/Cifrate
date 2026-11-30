import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/PwaRegister";
import { QuickExitListener } from "@/components/QuickExitBar";
import { I18nProvider } from "@/lib/i18n";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0f172a"
};

export const metadata: Metadata = {
  metadataBase: new URL("https://cifrate-nu.vercel.app"),
  title: "Cifrate — Seguridad Personal en Enclaves TEE",
  description:
    "Seguridad personal soberana, trayectos Acompáñame, círculo de guardianas did:t3n y bóveda forense E2EE en Terminal 3.",
  manifest: "/manifest.json",
  openGraph: {
    title: "Cifrate — Seguridad Personal Soberana",
    description:
      "Alertas silenciosas bajo coacción, trayectos vigilados y bóveda forense cifrada E2EE en Terminal 3 TEE.",
    images: [{ url: "/brand/cifrate-banner-og.png", width: 1376, height: 768 }]
  },
  twitter: {
    card: "summary_large_image",
    title: "Cifrate — Seguridad Personal Soberana",
    description:
      "Seguridad personal con identidad did:t3n, Acompáñame y bóveda forense E2EE.",
    images: ["/brand/cifrate-banner-og.png"]
  },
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
    <html lang="es" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;0,9..144,700;1,9..144,500&family=JetBrains+Mono:wght@400;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <I18nProvider>
          <PwaRegister />
          <QuickExitListener />
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
