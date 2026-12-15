import type { Metadata, Viewport } from "next";
import { BottomNav } from "@/components/BottomNav";
import { Notice } from "@/components/Notice";
import "./globals.css";

export const metadata: Metadata = {
  title: "飲酒量記録",
  description: "自分専用の飲酒量の記録",
  robots: { index: false, follow: false },
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "飲酒量記録", statusBarStyle: "default" },
  // 数字を電話番号のリンクにしない
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f10" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(9rem+env(safe-area-inset-bottom))]">
          <Notice />
          {children}
        </main>
        <BottomNav />
      </body>
    </html>
  );
}
