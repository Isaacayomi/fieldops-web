import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import "./landing/landing.css";
import { OrganizationProvider } from "../context/OrganizationContext";
import { SessionProvider } from "../context/SessionContext";
import DashboardShell from "../components/DashboardShell";
import { ToastProvider } from "../components/ToastProvider";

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
    <html lang="en">
      <body>
        <ToastProvider>
          <OrganizationProvider>
            <SessionProvider>
              <Suspense fallback={null}>
                <DashboardShell>{children}</DashboardShell>
              </Suspense>
            </SessionProvider>
          </OrganizationProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
