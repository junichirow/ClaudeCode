"""週の計算（すべて日本時間）。

週は月曜はじまり・日曜締め。週は「その週の月曜の日付」で表す。
データベースの jst_week_start()・deadline()・publish_at()（supabase/schema.sql）と、
画面の public/js/week.js も同じ決まりにそろえる。
"""

from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

JST = ZoneInfo("Asia/Tokyo")

# みんなの結果を公開する時刻（翌週月曜の何時か）
PUBLISH_HOUR = 10


def now_jst():
    return datetime.now(JST)


def week_start(at=None):
    """at（なければ今）を含む週の月曜の日付"""
    at = (at or now_jst()).astimezone(JST)
    return at.date() - timedelta(days=at.weekday())


def deadline(week):
    """入力の締め切り：翌週月曜 0:00（日曜 23:59 まで入力できる）"""
    return datetime.combine(week + timedelta(days=7), time(0, 0), JST)


def publish_at(week):
    """みんなの結果の公開時刻：翌週月曜 10:00"""
    return datetime.combine(week + timedelta(days=7), time(PUBLISH_HOUR, 0), JST)
