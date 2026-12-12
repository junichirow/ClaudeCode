// 画面から API を呼ぶための小さな関数。ログインが切れていたらログイン画面へ移る。
export async function api<T>(url: string, options: { method?: string; json?: unknown } = {}): Promise<T> {
  const response = await fetch(url, {
    method: options.method ?? "GET",
    headers: options.json !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: options.json !== undefined ? JSON.stringify(options.json) : undefined,
    cache: "no-store",
  });
  if (response.status === 401) {
    window.location.href = "/login";
    throw new Error("ログインしてください");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "うまくいきませんでした。もう一度ためしてください");
  return data as T;
}
