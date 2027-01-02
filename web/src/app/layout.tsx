import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const inter = localFont({
  src: "../../public/fonts/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const spaceGrotesk = localFont({
  src: "../../public/fonts/space-grotesk-latin-wght-normal.woff2",
  variable: "--font-display",
  weight: "300 700",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "../../public/fonts/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-mono",
  weight: "100 800",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://ai-business-detective.tahseinrifath.workers.dev"
  ),
  title: "AI Business Detective — find what moved your numbers",
  description:
    "Upload sales data and find out which products and regions drove a change, with evidence-based explanations and a live WebGL2 3D analytics stage.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
  },
  openGraph: {
    title: "AI Business Detective — Evidence-First Analytics & 3D Dashboard",
    description:
      "Live dynamic business dashboard, 8+ Plotly charts, row-level CRUD sync, root-cause investigation, and a Three.js WebGL2 3D stage.",
    images: [{ url: "/og-image.jpg", width: 1600, height: 900, alt: "AI Business Detective Dashboard Showcase" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Business Detective — Evidence-First Analytics & 3D Dashboard",
    description:
      "Live dynamic business dashboard, 8+ Plotly charts, row-level CRUD sync, root-cause investigation, and a Three.js WebGL2 3D stage.",
    images: ["/og-image.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#050507",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
