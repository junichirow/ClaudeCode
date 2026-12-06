"""アプリファクトリ。Vercel の入口は app.py（ここで作った app を公開する）。

画面（public/）はブラウザから Supabase を直接読み書きする（RLS で守る）。
このサーバーがするのは、秘密の値が要る処理だけ：
  - /api/config：Supabase の URL と anon key（公開してよい値）を画面に渡す
  - /api/signup：招待コードを確かめてからユーザーを作る
  - /api/ai/*：AI の 3 機能（言い換え・ごほうびの提案・達成率の判定）。回数はデータベースで数える
"""

import hmac
import os
import re
from functools import wraps
from pathlib import Path

from dotenv import load_dotenv
from flask import Blueprint, Flask, current_app, g, jsonify, request
from werkzeug.middleware.proxy_fix import ProxyFix

from ai import AIUnavailable, ClaudeAI
from supabase_admin import SupabaseError, SupabaseService

BASE_DIR = Path(__file__).resolve().parent

# 招待コードの入力ミス：同じ IP で SIGNUP_WINDOW_MINUTES 分に SIGNUP_MAX_FAILURES 回で止める
SIGNUP_MAX_FAILURES = 10
SIGNUP_WINDOW_MINUTES = 15
PASSWORD_MIN = 8
PASSWORD_MAX = 72  # Supabase（bcrypt）が扱える長さ
NAME_MAX = 20
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# AI を使える回数（1 人 1 週・種類ごと）。API の料金を守るため
AI_LIMITS = {"rewrite": 5, "rewards": 3, "judge": 2}
AI_NAMES = {"rewrite": "AIの言い換え", "rewards": "AIのごほうび提案", "judge": "AI判定"}
AI_UNAVAILABLE = "今は提案できません。自分で入力してください"
GOAL_MAX = 200
REWARD_MAX = 100
PREFERENCE_MAX = 50
BUDGET_MAX = 10_000_000
DONE_MAX = 1000

# 画面で使ってよいもの。Supabase とは https で直接話す。インラインの <script> と style= は使わない
CSP = (
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:;"
    " connect-src 'self' https://*.supabase.co; manifest-src 'self'; worker-src 'self';"
    " base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'"
)

REQUIRED_ENV = ("SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "INVITE_CODE")
# 無くても動く（AI のボタンが「今は提案できません」になるだけ）
OPTIONAL_ENV = ("ANTHROPIC_API_KEY",)

bp = Blueprint("api", __name__)


def error(message, status):
    return jsonify(error=message), status


def supabase():
    return current_app.extensions["supabase"]


class ApiError(Exception):
    """利用者に見せるエラー（文とステータス）"""

    def __init__(self, message, status):
        super().__init__(message)
        self.message = message
        self.status = status


def login_required_api(view):
    """ブラウザが送るログインのトークン（Authorization: Bearer …）を Supabase で確かめる。
    確かめたユーザーの ID は g.user_id に入る（画面から送られた ID は信用しない）"""

    @wraps(view)
    def wrapper(*args, **kwargs):
        scheme, _, token = request.headers.get("Authorization", "").partition(" ")
        token = token.strip()
        if scheme.lower() != "bearer" or not token:
            return error("ログインしてください", 401)
        try:
            user = supabase().get_user(token)
        except SupabaseError:
            current_app.logger.exception("トークンの確認に失敗")
            return error("いまはつながりません。しばらくしてから試してください", 503)
        if not user or not user.get("id"):
            return error("ログインの期限が切れました。もう一度ログインしてください", 401)
        if not request.is_json:
            return error("送り方が正しくありません", 400)
        g.user_id = user["id"]
        return view(*args, **kwargs)

    return wrapper


def json_body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def text_field(data, key, limit, message, required=True):
    """文字の入力を取り出して確かめる。空で required なら・長すぎるなら ApiError"""
    value = data.get(key)
    value = value.strip() if isinstance(value, str) else ""
    if (required and not value) or len(value) > limit:
        raise ApiError(message, 400)
    return value


def with_ai_quota(kind, work):
    """AI を 1 回使う共通の流れ：回数を 1 つ使う → work(ai, user_id, week) → 失敗したら回数を戻す。

    返事には残りの回数（remaining）を足す。AI が使えないときは 503「今は提案できません」
    """
    ai = current_app.extensions["ai"]
    if ai is None:
        return error(AI_UNAVAILABLE, 503)
    sb = supabase()
    limit = AI_LIMITS[kind]
    try:
        quota = sb.use_ai_quota(g.user_id, kind, limit)
    except SupabaseError:
        current_app.logger.exception("AI の回数の確認に失敗")
        return error(AI_UNAVAILABLE, 503)
    if not quota:
        return error(f"今週の{AI_NAMES[kind]}は {limit} 回まで使いました。自分で入力してください", 429)

    try:
        body = work(ai, g.user_id, quota["week"])
    except (ApiError, AIUnavailable, SupabaseError) as e:
        # 失敗した分は数えない
        try:
            sb.refund_ai_quota(g.user_id, kind, quota["week"])
        except SupabaseError:
            current_app.logger.exception("AI の回数を戻せなかった")
        if isinstance(e, ApiError):
            return error(e.message, e.status)
        current_app.logger.warning("AI（%s）が使えなかった: %s", kind, e)
        return error(AI_UNAVAILABLE, 503)

    body["remaining"] = max(limit - int(quota["used"]), 0)
    return jsonify(body)


@bp.get("/")
def index():
    # Vercel では public/index.html を CDN が返す。手元で動かすときのため
    return current_app.send_static_file("index.html")


@bp.get("/api/config")
def config():
    """画面が Supabase につなぐための値。どちらも公開してよい値（守りは RLS）"""
    res = jsonify(
        supabaseUrl=current_app.config["SUPABASE_URL"],
        supabaseAnonKey=current_app.config["SUPABASE_ANON_KEY"],
        aiLimits=AI_LIMITS,
    )
    res.headers["Cache-Control"] = "public, max-age=300"
    return res


@bp.post("/api/signup")
def signup():
    """招待コードを知っている人だけ新規登録できる。

    Supabase 側の「誰でも新規登録」はオフにしてあり、ユーザーはここからしか作れない。
    """
    if not request.is_json:
        return error("送り方が正しくありません", 400)
    data = request.get_json(silent=True) or {}
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")
    name = str(data.get("displayName") or "").strip()
    code = str(data.get("inviteCode") or "").strip()

    if not EMAIL_RE.match(email) or len(email) > 254:
        return error("メールアドレスを正しく入力してください", 400)
    if not PASSWORD_MIN <= len(password) <= PASSWORD_MAX:
        return error(f"パスワードは {PASSWORD_MIN}〜{PASSWORD_MAX} 文字にしてください", 400)
    if not 1 <= len(name) <= NAME_MAX:
        return error(f"表示名は 1〜{NAME_MAX} 文字にしてください", 400)

    sb = supabase()
    ip = request.remote_addr or "unknown"
    try:
        if sb.signup_blocked(ip, SIGNUP_MAX_FAILURES, SIGNUP_WINDOW_MINUTES):
            return error("招待コードの入力ミスが続いたので、しばらくしてから試してください", 429)
        # 一致した文字数で処理時間が変わらないよう compare_digest で比べる
        expected = current_app.config["INVITE_CODE"]
        if not hmac.compare_digest(code.encode(), expected.encode()):
            sb.record_signup_failure(ip)
            return error("招待コードが違います", 403)

        # 表示名は重ならないようにする（データベースにも unique の決まりがある）。
        # 招待コードを確かめたあとに調べるので、コードを知らない人には名前の有無が分からない
        if sb.display_name_taken(name):
            return error("その表示名はもう使われています。ほかの名前にしてください", 409)
        result = sb.create_user(email, password, name)
    except SupabaseError:
        current_app.logger.exception("新規登録で Supabase の呼び出しに失敗")
        return error("いまは登録できません。しばらくしてから試してください", 503)

    if result == "exists":
        return error("このメールアドレスはもう登録されています。ログインしてください", 409)
    if result == "weak_password":
        return error("パスワードが簡単すぎます。もっと長く・複雑にしてください", 400)
    if result == "invalid":
        return error("メールアドレスを正しく入力してください", 400)
    return jsonify(ok=True), 201


@bp.post("/api/ai/rewrite")
@login_required_api
def ai_rewrite():
    """あいまいな目標を、数えられる目標に言い換える案を返す（使うかどうかは本人が決める）"""
    try:
        goal = text_field(json_body(), "goal", GOAL_MAX, f"目標は 1〜{GOAL_MAX} 文字で入れてください")
    except ApiError as e:
        return error(e.message, e.status)
    return with_ai_quota("rewrite", lambda ai, user_id, week: ai.rewrite(goal))


@bp.post("/api/ai/rewards")
@login_required_api
def ai_rewards():
    """100% のごほうび・予算・好みから、80〜0% のごほうびの案を返す"""
    data = json_body()
    try:
        r100 = text_field(data, "r100", REWARD_MAX, f"100%のごほうびを 1〜{REWARD_MAX} 文字で入れてください")
        preference = text_field(
            data, "preference", PREFERENCE_MAX, f"好みは {PREFERENCE_MAX} 文字までにしてください",
            required=False,
        )
        budget = data.get("budget")
        if budget is not None and (
            not isinstance(budget, int) or isinstance(budget, bool) or not 0 <= budget <= BUDGET_MAX
        ):
            raise ApiError(f"予算は 0〜{BUDGET_MAX:,} 円の数字で入れてください", 400)
    except ApiError as e:
        return error(e.message, e.status)
    return with_ai_quota(
        "rewards", lambda ai, user_id, week: ai.rewards(r100, budget, preference or None)
    )


@bp.post("/api/ai/judge")
@login_required_api
def ai_judge():
    """今週の目標（サーバーがデータベースから読む）と「できたこと」から達成率を判定して保存する。
    保存した達成率は「AI判定」になる。本人はあとでボタンで選び直せる（選び直すと「自己申告」）"""
    try:
        done = text_field(json_body(), "done", DONE_MAX, f"できたことを 1〜{DONE_MAX} 文字で書いてください")
    except ApiError as e:
        return error(e.message, e.status)

    def work(ai, user_id, week):
        sb = supabase()
        title = sb.ai_goal_title(user_id, week)
        if not title:
            raise ApiError("今週の目標がまだありません", 400)
        result = ai.judge(title, done)
        status = sb.save_ai_judgement(user_id, week, result["percent"], result["comment"], done)
        if status == "closed":
            raise ApiError("締め切り（日曜 23:59）を過ぎたので保存できません", 400)
        if status != "ok":
            raise ApiError("今週の目標がまだありません", 400)
        return result

    return with_ai_quota("judge", work)


def create_app(test_config=None):
    # .env があれば環境変数として読み込む（すでにある環境変数は上書きしない）
    load_dotenv(BASE_DIR / ".env")

    # public/ は Vercel では CDN からそのまま配信される。手元でも同じ URL で見えるようにする
    app = Flask(__name__, static_folder="public", static_url_path="")

    on_vercel = bool(os.environ.get("VERCEL"))
    if on_vercel:
        # 前段のプロキシの X-Forwarded-For / X-Forwarded-Proto を信用する（IP の判定に使う）
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)

    app.config.update({key: os.environ.get(key) for key in REQUIRED_ENV + OPTIONAL_ENV})
    app.config["MAX_CONTENT_LENGTH"] = 64 * 1024
    if test_config:
        app.config.update(test_config)

    for key in REQUIRED_ENV:
        if not app.config.get(key):
            raise RuntimeError(f"{key} が設定されていません。.env か環境変数で設定してください")
    if on_vercel and len(app.config["INVITE_CODE"]) < 8:
        # 総当たりで当てられないよう、本番では長さを必須にする
        raise RuntimeError("INVITE_CODE は 8 文字以上にしてください")

    app.extensions["supabase"] = app.config.get("SUPABASE_CLIENT") or SupabaseService(
        app.config["SUPABASE_URL"],
        app.config["SUPABASE_ANON_KEY"],
        app.config["SUPABASE_SERVICE_ROLE_KEY"],
    )

    # Claude API の鍵はサーバーの環境変数だけに置く。無ければ AI は「今は提案できません」になる
    if "AI_CLIENT" in app.config:
        app.extensions["ai"] = app.config["AI_CLIENT"]
    elif app.config.get("ANTHROPIC_API_KEY"):
        app.extensions["ai"] = ClaudeAI(app.config["ANTHROPIC_API_KEY"])
    else:
        app.extensions["ai"] = None
        app.logger.warning("ANTHROPIC_API_KEY が無いので、AI の機能は使えません")

    app.register_blueprint(bp)

    @app.after_request
    def set_headers(response):
        # Vercel では vercel.json が全ページに同じヘッダーを付けるので、ここでは付けない（二重にしない）
        if not on_vercel:
            response.headers.setdefault("Content-Security-Policy", CSP)
            response.headers.setdefault("X-Frame-Options", "DENY")
            response.headers.setdefault("X-Content-Type-Options", "nosniff")
            response.headers.setdefault("Referrer-Policy", "same-origin")
            response.headers.setdefault("X-Robots-Tag", "noindex, nofollow")
        if request.path.startswith("/api/"):
            response.headers.setdefault("Cache-Control", "no-store")
        return response

    return app
