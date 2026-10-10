import type { Metadata } from "next";
import localFont from "next/font/local";
import { SessionProvider } from "@/features/session/SessionProvider";
import "./globals.css";
const sans = localFont({
  src: [
    { path: "../../public/fonts/regular.ttf", weight: "400" },
    { path: "../../public/fonts/medium.ttf", weight: "500" },
    { path: "../../public/fonts/semibold.ttf", weight: "600" },
  ],
  variable: "--font-plex",
  display: "swap",
});
const condensed = localFont({
  src: "../../public/fonts/condensed.ttf",
  weight: "600",
  variable: "--font-condensed",
  display: "swap",
});
export const metadata: Metadata = {
  title: "FieldOps · Operations desk",
  description: "FieldOps dispatcher and manager frontend prototype.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sans.variable} ${condensed.variable}`}>
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
