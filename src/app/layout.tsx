import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import "./landing/landing.css";
import { OrganizationProvider } from "../context/OrganizationContext";
import { SessionProvider } from "../context/SessionContext";
import DashboardShell from "../components/DashboardShell";

export const metadata: Metadata = {
  title: "FieldOps — Operations & Dispatch Console",
  description:
    "Enterprise field operations, dispatch management, and service execution",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <OrganizationProvider>
          <SessionProvider>
            <Suspense fallback={null}>
              <DashboardShell>{children}</DashboardShell>
            </Suspense>
          </SessionProvider>
        </OrganizationProvider>
      </body>
    </html>
  );
}
