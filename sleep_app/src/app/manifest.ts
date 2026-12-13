// ホーム画面・デスクトップにアプリとして追加するためのマニフェスト（/manifest.webmanifest で出る）。
// アイコンは public/icons/。icon.svg が元で、PNG は Chrome のヘッドレスで描き出した。
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "睡眠アプリ",
    short_name: "睡眠",
    description: "自分専用の睡眠記録とアラーム",
    lang: "ja",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0b0f1c",
    theme_color: "#0b0f1c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
