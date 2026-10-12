import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/pwa-register";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Crewdesk", template: "%s · Crewdesk" },
  description: "Hiring and people management for your company.",
  applicationName: "Crewdesk",
  appleWebApp: { capable: true, title: "Crewdesk", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};

// Colours the browser bar / status bar to match the chosen light or dark mode.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Every page is rendered per request, which is what lets the Content-Security-Policy carry a fresh nonce
  // (set in proxy.ts). A prerendered page could not have one, and its scripts would be blocked.
  const nonce = (await headers()).get("x-nonce") ?? undefined; // reading headers makes the render per-request
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <Providers nonce={nonce}>{children}</Providers>
        <PwaRegister />
      </body>
    </html>
  );
}
