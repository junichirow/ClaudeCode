import type { NextConfig } from "next";

// 開発モード（next dev）だけ、React が eval を使う
const isDev = process.env.NODE_ENV === "development";

// 読み込み元を自分のサイトだけに制限する。
// Next.js が HTML にインラインの <script> を入れるので、script-src に 'unsafe-inline' が要る
// （無しにするには、リクエストごとに画面を作る方式へ変える必要がある）。
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // X-Powered-By: Next.js を出さない
  poweredByHeader: false,
  // すべてのページに付けるセキュリティ用のヘッダー
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
