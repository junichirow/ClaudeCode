"""サーバーから Supabase を呼ぶ処理。

- ログイン中のユーザーの確認：ブラウザから届いたトークンを Supabase の /auth/v1/user で確かめる
- サービスロール（管理用の鍵）で呼ぶ処理：ユーザーの作成、サーバー専用の関数（RPC）

サービスロールの鍵は RLS を通り抜けるので、このファイルの外（ブラウザ）には絶対に出さない。
"""

import httpx


class SupabaseError(Exception):
    """Supabase が思わぬ返事をした・つながらない"""


def _key_headers(key):
    """鍵を送るヘッダー。旧形式の鍵（JWT、eyJ で始まる）は Authorization にも入れる。
    新形式の鍵（sb_secret_… / sb_publishable_…）は JWT ではないので apikey だけで送る"""
    headers = {"apikey": key}
    if key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {key}"
    return headers


class SupabaseService:
    def __init__(self, url, anon_key, service_key, timeout=8.0):
        self.url = url.rstrip("/")
        self.anon_key = anon_key
        self.service_key = service_key
        self.http = httpx.Client(timeout=timeout)

    def _request(self, method, path, **kwargs):
        try:
            return self.http.request(method, self.url + path, **kwargs)
        except httpx.HTTPError as e:
            raise SupabaseError(f"Supabase につながりません: {e.__class__.__name__}") from e

    # --- ログイン中のユーザー -------------------------------------------------

    def get_user(self, token):
        """トークンが有効ならユーザー（dict。id・email など）、無効なら None"""
        res = self._request(
            "GET",
            "/auth/v1/user",
            headers={"apikey": self.anon_key, "Authorization": f"Bearer {token}"},
        )
        if res.status_code == 200:
            return res.json()
        if res.status_code in (401, 403):
            return None
        raise SupabaseError(f"ユーザーの確認に失敗しました（{res.status_code}）")

    # --- サービスロールで呼ぶ処理 -----------------------------------------------

    def create_user(self, email, password, display_name):
        """ユーザーを作る（メールは確認済みにする）。

        返り値："ok" / "exists"（そのメールはもう登録済み）/ "weak_password" / "invalid"
        表示名は user_metadata に入れ、データベースのトリガーが profiles に写す。
        """
        res = self._request(
            "POST",
            "/auth/v1/admin/users",
            headers=_key_headers(self.service_key),
            json={
                "email": email,
                "password": password,
                "email_confirm": True,
                "user_metadata": {"display_name": display_name},
            },
        )
        if res.status_code in (200, 201):
            return "ok"
        try:
            body = res.json()
        except ValueError:
            body = {}
        code = str(body.get("error_code") or body.get("code") or "")
        if code in ("email_exists", "user_already_exists") or res.status_code == 409:
            return "exists"
        if code == "weak_password":
            return "weak_password"
        if code in ("validation_failed", "email_address_invalid"):
            return "invalid"
        raise SupabaseError(f"ユーザーを作れませんでした（{res.status_code} {code}）")

    def rpc(self, name, params):
        """サーバー専用の関数（supabase/schema.sql の use_ai_quota など）を呼ぶ"""
        res = self._request(
            "POST",
            f"/rest/v1/rpc/{name}",
            headers=_key_headers(self.service_key),
            json=params,
        )
        if res.status_code >= 300:
            raise SupabaseError(f"{name} に失敗しました（{res.status_code}）")
        if res.status_code == 204 or not res.content:
            return None
        return res.json()

    def display_name_taken(self, name):
        return bool(self.rpc("display_name_taken", {"p_name": name}))

    def signup_blocked(self, ip, max_failures, minutes):
        return bool(
            self.rpc("signup_blocked", {"p_ip": ip, "p_max": max_failures, "p_minutes": minutes})
        )

    def record_signup_failure(self, ip):
        self.rpc("record_signup_failure", {"p_ip": ip})

    # --- AI の回数と判定の保存 ---------------------------------------------------

    def use_ai_quota(self, user_id, kind, limit):
        """AI を 1 回使う。上限なら None、使えたら {"week": "YYYY-MM-DD", "used": 回数}"""
        return self.rpc("use_ai_quota", {"p_user": user_id, "p_kind": kind, "p_limit": limit})

    def refund_ai_quota(self, user_id, kind, week):
        self.rpc("refund_ai_quota", {"p_user": user_id, "p_kind": kind, "p_week": week})

    def ai_goal_title(self, user_id, week):
        """その人のその週の目標の文（無ければ None）"""
        return self.rpc("ai_goal_title", {"p_user": user_id, "p_week": week})

    def save_ai_judgement(self, user_id, week, percent, comment, done_text):
        """返り値：'ok' / 'no_goal' / 'closed'"""
        return self.rpc(
            "save_ai_judgement",
            {
                "p_user": user_id,
                "p_week": week,
                "p_percent": percent,
                "p_comment": comment,
                "p_done_text": done_text,
            },
        )
