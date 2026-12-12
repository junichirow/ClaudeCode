// Neon（Postgres）への接続。@neondatabase/serverless は HTTP で 1 回ずつ問い合わせるので、
// Vercel のようなサーバーレスでも接続を持ち続けなくてよい。
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | null = null;

/** sql`SELECT ...` の形で使う。${} に入れた値は自動でエスケープされる */
export function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("環境変数 DATABASE_URL がありません");
    client = neon(url);
  }
  return client(strings, ...values) as Promise<Record<string, unknown>[]>;
}

/** DB から返った時刻（Date か文字列）を ISO 文字列にそろえる */
export function toIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return new Date(value as string | Date).toISOString();
}
