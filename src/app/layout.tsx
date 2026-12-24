import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "./landing/landing.css";
import { OrganizationProvider } from "../context/OrganizationContext";
import { SessionProvider } from "../context/SessionContext";
import DashboardShell from "../components/DashboardShell";
import { ToastProvider } from "../components/ToastProvider";

// Self-hosted via next/font (display: swap) instead of a render-blocking
// Google Fonts @import. Only the landing font is preloaded; the dashboard
// fonts load on demand where they are actually used.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-jakarta",
});
const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-plex",
  preload: false,
});
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-jetbrains",
  preload: false,
});

export const metadata: Metadata = {
  title: "FieldOps — Operations & Dispatch Console",
  description:
    "Enterprise field operations, dispatch management, and service execution",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${plex.variable} ${jetbrains.variable}`}
    >
      <body>
        <ToastProvider>
          <OrganizationProvider>
            <SessionProvider>
              <DashboardShell>{children}</DashboardShell>
            </SessionProvider>
          </OrganizationProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
