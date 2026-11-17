# -*- coding: utf-8 -*-
"""
مستشار حجم الصفقة لسهم NOW — نسخة صادقة
=========================================
الفكرة: لا أحد يعرف أين سيذهب السعر. هذا الكود لا يتنبأ بالسعر،
بل يجيب على السؤال الذي تتحكم فيه فعلاً:
    "كم سهم أشتري/أبيع الآن، بحيث لو كنت مخطئاً تكون خسارتي محدودة ومعروفة مسبقاً؟"

طريقة التشغيل:
    pip install yfinance pandas numpy requests
    export TELEGRAM_TOKEN="توكن البوت الجديد"     (اختياري)
    export TELEGRAM_CHAT_ID="رقم المحادثة"         (اختياري)
    python now_advisor.py
"""
import os
import sys
import warnings

import numpy as np
import pandas as pd
import requests

warnings.filterwarnings("ignore")

# ===================== بيانات محفظتك (عدّلها من تطبيق عوائد) =====================
SYMBOL = "NOW"
CURRENT_SHARES = 6.46        # الكمية الحالية
APP_AVG_COST = 104.78        # متوسط التكلفة في التطبيق ($)
REALIZED_GAIN_USD = 11.64    # الربح المحقق من بيع 3 أسهم ($)
FREE_CASH_SAR = 2435.08      # الكاش الحر داخل المحفظة (ريال)
FX_RATE = 3.75

# ===================== قواعد إدارة المخاطر (أهم جزء في الكود) =====================
RISK_PER_TRADE_PCT = 1.5     # أقصى خسارة مسموحة للدفعة الجديدة = 1.5% من إجمالي المحفظة
MAX_POSITION_PCT = 50.0      # أقصى وزن لسهم واحد من إجمالي المحفظة
STOP_ATR_MULT = 2.0          # الوقف = السعر − 2 × ATR أو تحت قاع 10 أيام (أيهما أبعد، بحد أقصى 3 ATR)
MIN_EVENTS_FOR_STATS = 15    # أقل عدد حالات تاريخية مستقلة لنثق بالإحصائية

# التوكن لا يُكتب داخل الكود أبداً — يُقرأ من متغيرات البيئة
TELEGRAM_TOKEN = os.environ.get("TELEGRAM_TOKEN", "").strip()
TELEGRAM_CHAT_ID = os.environ.get("TELEGRAM_CHAT_ID", "").strip()


# ------------------------------------------------------------------------------
# أدوات مساعدة
# ------------------------------------------------------------------------------
def clean_df(df):
    if df is None or df.empty:
        return pd.DataFrame()
    if isinstance(df.columns, pd.MultiIndex):
        df.columns = df.columns.get_level_values(0)
    return df.dropna(subset=["Close"])


def rsi(series, period=14):
    delta = series.diff()
    gain = delta.clip(lower=0).ewm(alpha=1 / period, min_periods=period, adjust=False).mean()
    loss = (-delta.clip(upper=0)).ewm(alpha=1 / period, min_periods=period, adjust=False).mean()
    rs = gain / loss.replace(0, 1e-9)
    return 100.0 - 100.0 / (1.0 + rs)


def atr(df, period=14):
    prev_close = df["Close"].shift(1)
    tr = pd.concat([
        df["High"] - df["Low"],
        (df["High"] - prev_close).abs(),
        (df["Low"] - prev_close).abs(),
    ], axis=1).max(axis=1)
    return tr.ewm(alpha=1 / period, adjust=False).mean()


def send_telegram(text):
    print(text)
    if not (TELEGRAM_TOKEN and TELEGRAM_CHAT_ID):
        return
    url = f"https://api.telegram.org/bot{TELEGRAM_TOKEN}/sendMessage"
    chunk = ""
    for line in text.split("\n"):
        if len(chunk) + len(line) + 1 > 3800:
            requests.post(url, data={"chat_id": TELEGRAM_CHAT_ID, "text": chunk}, timeout=10)
            chunk = ""
        chunk += line + "\n"
    if chunk.strip():
        requests.post(url, data={"chat_id": TELEGRAM_CHAT_ID, "text": chunk}, timeout=10)


# ------------------------------------------------------------------------------
# 1) جلب البيانات
# ------------------------------------------------------------------------------
def fetch_data(symbol):
    import yfinance as yf
    tk = yf.Ticker(symbol)
    daily = clean_df(tk.history(period="5y", interval="1d"))
    intraday = clean_df(tk.history(period="1d", interval="1m", prepost=False))  # الجلسة الرسمية فقط
    return daily, intraday


# ------------------------------------------------------------------------------
# 2) اختبار تاريخي صادق: هل لإشارة "التشبع البيعي" ميزة فعلية فوق العادي؟
# ------------------------------------------------------------------------------
def honest_backtest(daily, horizon=5):
    d = daily.copy()
    d["RSI"] = rsi(d["Close"])
    d["Ret5"] = d["Close"].pct_change(5) * 100
    d["Fwd"] = (d["Close"].shift(-horizon) / d["Close"] - 1) * 100
    d = d.dropna(subset=["RSI", "Ret5", "Fwd"])

    baseline = d["Fwd"]  # كل الأيام: هذا هو "العادي"
    signal = (d["RSI"] <= 35) | (d["Ret5"] <= -7.5)

    # حالات مستقلة فقط: بعد كل إشارة نتجاهل الأيام التالية حتى نهاية الأفق
    # (Gemini كان يعدّ نفس الهبوط 5 مرات فيضخّم الثقة)
    events, skip_until = [], -1
    for i, (idx, is_sig) in enumerate(signal.items()):
        if is_sig and i > skip_until:
            events.append(d.at[idx, "Fwd"])
            skip_until = i + horizon
    ev = np.array(events)

    res = {
        "n": len(ev),
        "base_win": float((baseline > 0).mean() * 100),
        "base_avg": float(baseline.mean()),
        "sig_win": float((ev > 0).mean() * 100) if len(ev) else float("nan"),
        "sig_avg": float(ev.mean()) if len(ev) else float("nan"),
        "ci_low": float("nan"), "ci_high": float("nan"),
    }
    if len(ev) >= 5:
        rng = np.random.default_rng(7)
        boots = rng.choice(ev, size=(5000, len(ev)), replace=True).mean(axis=1)
        res["ci_low"], res["ci_high"] = np.percentile(boots, [5, 95])
    # الميزة حقيقية فقط لو حتى الحد الأدنى للثقة أفضل من المتوسط العادي
    res["edge_real"] = bool(len(ev) >= MIN_EVENTS_FOR_STATS and res["ci_low"] > res["base_avg"])
    return res


# ------------------------------------------------------------------------------
# 3) نطاقات السعر المتوقعة (من التذبذب الفعلي، بدون أي انحياز صعودي مصطنع)
# ------------------------------------------------------------------------------
def price_ranges(daily, price):
    rets = np.log(daily["Close"]).diff().dropna().tail(250).values
    rng = np.random.default_rng(11)
    out = {}
    for h in (1, 5, 10):
        sims = price * np.exp(rng.choice(rets, size=(20000, h), replace=True).sum(axis=1))
        lo, mid, hi = np.percentile(sims, [10, 50, 90])
        out[h] = (lo, mid, hi, float((sims > price).mean() * 100))
    return out


# ------------------------------------------------------------------------------
# 4) قلب الكود: كم سهم؟
# ------------------------------------------------------------------------------
def position_plan(price, atr_v, swing_low, confirmed):
    cash_usd = FREE_CASH_SAR / FX_RATE
    pos_value = CURRENT_SHARES * price
    total = pos_value + cash_usd
    true_be = (APP_AVG_COST * CURRENT_SHARES - REALIZED_GAIN_USD) / CURRENT_SHARES if CURRENT_SHARES else 0

    stop = min(price - STOP_ATR_MULT * atr_v, swing_low * 0.99)
    stop = max(stop, price - 3.0 * atr_v)   # لا يبعد الوقف أكثر من 3 ATR
    risk_per_share = max(price - stop, 0.01)

    risk_budget = total * RISK_PER_TRADE_PCT / 100
    by_risk = risk_budget / risk_per_share
    by_conc = max(total * MAX_POSITION_PCT / 100 - pos_value, 0) / price
    by_cash = cash_usd / price
    max_shares = max(0.0, min(by_risk, by_conc, by_cash))

    limiting = min(
        [("حد المخاطرة لكل صفقة", by_risk), ("حد التركّز في سهم واحد", by_conc), ("الكاش المتاح", by_cash)],
        key=lambda x: x[1],
    )[0]

    buy_now = round(max_shares, 2) if confirmed else 0.0
    new_shares = CURRENT_SHARES + buy_now
    new_be = ((APP_AVG_COST * CURRENT_SHARES + price * buy_now - REALIZED_GAIN_USD) / new_shares
              if new_shares else 0)

    return {
        "cash_usd": cash_usd, "pos_value": pos_value, "total": total, "weight": pos_value / total * 100,
        "true_be": true_be, "stop": stop, "risk_per_share": risk_per_share,
        "max_shares": max_shares, "limiting": limiting, "buy_now": buy_now, "new_be": new_be,
        "loss_existing_at_stop_sar": CURRENT_SHARES * (price - stop) * FX_RATE,
        "loss_new_at_stop_sar": max_shares * risk_per_share * FX_RATE,
        "unreal_sar": ((price - APP_AVG_COST) * CURRENT_SHARES + REALIZED_GAIN_USD) * FX_RATE,
    }


# ------------------------------------------------------------------------------
# 5) التقرير
# ------------------------------------------------------------------------------
def build_report(daily, intraday):
    price = float(intraday["Close"].iloc[-1]) if not intraday.empty else float(daily["Close"].iloc[-1])

    vwap = price
    if not intraday.empty and intraday["Volume"].sum() > 0:
        typ = (intraday["High"] + intraday["Low"] + intraday["Close"]) / 3
        vwap = float((typ * intraday["Volume"]).sum() / intraday["Volume"].sum())

    atr_v = float(atr(daily).iloc[-1])
    r = rsi(daily["Close"])
    rsi_now, rsi_prev = float(r.iloc[-1]), float(r.iloc[-2])
    sma20 = float(daily["Close"].rolling(20).mean().iloc[-1])
    sma50 = float(daily["Close"].rolling(50).mean().iloc[-1])
    sma200 = float(daily["Close"].rolling(200).mean().iloc[-1])
    swing_low = float(daily["Low"].tail(10).min())
    prev_high = float(daily["High"].iloc[-2])
    yr_low, yr_high = float(daily["Low"].tail(252).min()), float(daily["High"].tail(252).max())

    # شروط تأكيد الانعكاس — قواعد واضحة، كلها لازم تتحقق قبل أي شراء
    checks = [
        ("السعر فوق VWAP اليوم", price > vwap),
        ("السعر فوق قمة أمس (كسر للأعلى)", price > prev_high),
        ("RSI اليومي بدأ يرتفع", rsi_now > rsi_prev),
        ("السعر فوق قاع آخر 10 أيام بمسافة آمنة", price > swing_low + 0.5 * atr_v),
    ]
    confirmed = all(ok for _, ok in checks)

    bt = honest_backtest(daily)
    rg = price_ranges(daily, price)
    p = position_plan(price, atr_v, swing_low, confirmed)

    trend = ("صاعد" if price > sma50 > sma200 else
             "هابط" if price < sma50 < sma200 else "متذبذب/انتقالي")

    L = []
    L.append(f"📊 {SYMBOL} — السعر الآن {price:.2f}$")
    L.append(f"نطاق 52 أسبوع: {yr_low:.2f}$ – {yr_high:.2f}$ | الاتجاه: {trend}")
    L.append(f"SMA20 {sma20:.2f} | SMA50 {sma50:.2f} | SMA200 {sma200:.2f}")
    L.append(f"RSI يومي {rsi_now:.1f} (أمس {rsi_prev:.1f}) | ATR {atr_v:.2f}$ ({atr_v / price * 100:.1f}% حركة يومية معتادة)")
    L.append(f"VWAP اليوم {vwap:.2f}$")
    L.append("━━━━━━━━━━━━━━")

    L.append("💼 وضعك الحالي")
    L.append(f"• {CURRENT_SHARES} سهم = {p['pos_value'] * FX_RATE:.0f} ريال | كاش {FREE_CASH_SAR:.0f} ريال")
    L.append(f"• وزن السهم في محفظتك: {p['weight']:.0f}% | تعادلك الفعلي {p['true_be']:.2f}$")
    L.append(f"• ربح/خسارة صافية (مع المحقق): {p['unreal_sar']:+.0f} ريال")
    L.append("━━━━━━━━━━━━━━")

    L.append("✅ شروط الشراء (لازم تكتمل كلها):")
    for name, ok in checks:
        L.append(f"  {'✔️' if ok else '❌'} {name}")
    L.append("━━━━━━━━━━━━━━")

    L.append("🎯 كم سهم؟")
    L.append(f"• وقف الخسارة المقترح: {p['stop']:.2f}$ (مخاطرة {p['risk_per_share']:.2f}$ للسهم)")
    L.append(f"• الحد الأقصى المسموح إضافته: {p['max_shares']:.2f} سهم (المقيّد: {p['limiting']})")
    if p["buy_now"] > 0:
        L.append(f"🟢 القرار: اشترِ {p['buy_now']:.2f} سهم الآن ≈ {p['buy_now'] * price * FX_RATE:.0f} ريال")
        L.append(f"   تعادلك الجديد يصبح {p['new_be']:.2f}$")
        L.append(f"   لو ضرب الوقف: خسارة الدفعة الجديدة ≈ {p['loss_new_at_stop_sar']:.0f} ريال فقط")
    elif p["max_shares"] <= 0.01:
        L.append(f"⛔ القرار: 0 سهم — {p['limiting']} مستنفد. لا تضيف.")
    else:
        L.append(f"🟡 القرار: 0 سهم الآن. الشروط ما اكتملت.")
        L.append(f"   لو اكتملت لاحقاً: الحد {p['max_shares']:.2f} سهم")
    L.append(f"• تنبيه: لو نزل السهم للوقف، كميتك الحالية تخسر ≈ {p['loss_existing_at_stop_sar']:.0f} ريال إضافية")
    L.append("━━━━━━━━━━━━━━")

    L.append("🪜 خطة الخروج")
    L.append(f"• الوصول لتعادلك {p['true_be']:.2f}$ = خروج بلا خسارة، فكّر بتخفيف نصف الكمية")
    L.append(f"• وقف متحرك: إغلاق يومي تحت {p['stop']:.2f}$ = اخرج وأعد التقييم، لا تعدّل للأسفل")
    L.append("━━━━━━━━━━━━━━")

    L.append(f"🧪 اختبار تاريخي ({bt['n']} حالة تشبع بيعي مستقلة، أفق 5 أيام)")
    L.append(f"• بعد الإشارة: ربح في {bt['sig_win']:.0f}% من الحالات، متوسط {bt['sig_avg']:+.2f}%")
    L.append(f"• أي يوم عادي:  ربح في {bt['base_win']:.0f}% من الحالات، متوسط {bt['base_avg']:+.2f}%")
    if bt["n"] >= 5:
        L.append(f"• نطاق الثقة 90% لمتوسط الإشارة: {bt['ci_low']:+.2f}% إلى {bt['ci_high']:+.2f}%")
    L.append("• الخلاصة: " + ("للإشارة ميزة إحصائية فعلية" if bt["edge_real"]
                              else "لا توجد ميزة مثبتة — الشراء عند الهبوط ليس أفضل من أي يوم عشوائي"))
    L.append("━━━━━━━━━━━━━━")

    L.append("🔮 نطاقات محتملة (ليست تنبؤ — هذا تذبذب السهم الطبيعي)")
    for h, (lo, mid, hi, up) in rg.items():
        L.append(f"• {h} يوم: 80% من الاحتمالات بين {lo:.2f}$ و {hi:.2f}$ | فرصة الصعود {up:.0f}%")
    L.append("")
    L.append("⚠️ أداة مساعدة لإدارة المخاطر وليست توصية استثمارية.")
    return "\n".join(L)


def main():
    try:
        daily, intraday = fetch_data(SYMBOL)
    except Exception as e:
        print(f"⚠️ تعذر جلب البيانات: {e}")
        sys.exit(1)
    if len(daily) < 250:
        print("⚠️ بيانات يومية غير كافية.")
        sys.exit(1)
    send_telegram(build_report(daily, intraday))


if __name__ == "__main__":
    main()
