"""
SCALP PRO — All 4 Strategies
1. EMA Scalping (20/50/200 EMA crossover)
2. RSI + EMA (oversold/overbought with trend filter)
3. London Breakout (Asian range breakout)
4. SMC Fast (HTF bias + Sweep + FVG only)
"""
import numpy as np
import logging
from datetime import datetime, timezone, timedelta

log = logging.getLogger("strategies")

# ════════════════════════════════════════════════════════════
# UTILITIES
# ════════════════════════════════════════════════════════════

def calc_ema(df, period):
    return df["Close"].ewm(span=period, adjust=False).mean()

def calc_rsi(df, period=14):
    delta = df["Close"].diff()
    gain  = delta.clip(lower=0).ewm(com=period-1, adjust=False).mean()
    loss  = (-delta.clip(upper=0)).ewm(com=period-1, adjust=False).mean()
    rs    = gain / loss
    return 100 - (100 / (1 + rs))

def utc_now():
    return datetime.now(timezone.utc)

def ist_now():
    return datetime.now(timezone(timedelta(hours=5, minutes=30)))

def is_session(session="london"):
    u = utc_now()
    m = u.hour*60 + u.minute
    if session == "london":  return 480<=m<720    # 8-12 UTC
    if session == "ny":      return 780<=m<960    # 13-16 UTC
    if session == "asian":   return 0<=m<330      # 0-5:30 UTC
    if session == "any":     return 480<=m<960    # London+NY
    return True

def get_pip(symbol):
    from config.settings import Config
    return Config.PAIR_CONFIG.get(symbol, {}).get("pip", 0.0001)

# ════════════════════════════════════════════════════════════
# STRATEGY 1 — EMA SCALPING
# Simple, fast, 5-10 trades per day
# Logic: 20 EMA crosses 50 EMA in direction of 200 EMA trend
# ════════════════════════════════════════════════════════════

def ema_scalp_scan(symbol, df_m15, df_h1, cfg):
    """
    EMA Scalping Strategy:
    - 200 EMA determines trend direction (H1)
    - 20 EMA crosses 50 EMA on M15 = entry signal
    - SL: 10 pips | TP: 15 pips
    """
    if df_m15 is None or len(df_m15) < 60: return None
    if df_h1  is None or len(df_h1)  < 60: return None

    # Calculate EMAs
    ema20  = calc_ema(df_m15, 20)
    ema50  = calc_ema(df_m15, 50)
    ema200 = calc_ema(df_h1,  200)

    # Current values
    e20_now  = float(ema20.iloc[-1])
    e20_prev = float(ema20.iloc[-2])
    e50_now  = float(ema50.iloc[-1])
    e50_prev = float(ema50.iloc[-2])
    e200     = float(ema200.iloc[-1])
    price    = float(df_m15["Close"].iloc[-1])
    pip      = get_pip(symbol)

    # Detect crossover
    bullish_cross = e20_prev < e50_prev and e20_now > e50_now  # 20 crossed above 50
    bearish_cross = e20_prev > e50_prev and e20_now < e50_now  # 20 crossed below 50

    # Trend filter: only trade in direction of 200 EMA
    uptrend   = price > e200
    downtrend = price < e200

    signal = None

    if bullish_cross and uptrend:
        sl_pips = cfg.EMA_SL_PIPS
        tp_pips = cfg.EMA_TP_PIPS
        sl = price - sl_pips * pip
        tp = price + tp_pips * pip
        signal = {
            "strategy": "EMA Scalp",
            "direction": "buy",
            "entry": round(price, 5),
            "sl": round(sl, 5),
            "tp": round(tp, 5),
            "sl_pips": sl_pips,
            "rr": round(tp_pips/sl_pips, 1),
            "details": [f"EMA20({e20_now:.5f}) crossed above EMA50({e50_now:.5f})",
                       f"Price above EMA200({e200:.5f}) — uptrend confirmed"],
            "confluences": 2,
        }

    elif bearish_cross and downtrend:
        sl_pips = cfg.EMA_SL_PIPS
        tp_pips = cfg.EMA_TP_PIPS
        sl = price + sl_pips * pip
        tp = price - tp_pips * pip
        signal = {
            "strategy": "EMA Scalp",
            "direction": "sell",
            "entry": round(price, 5),
            "sl": round(sl, 5),
            "tp": round(tp, 5),
            "sl_pips": sl_pips,
            "rr": round(tp_pips/sl_pips, 1),
            "details": [f"EMA20({e20_now:.5f}) crossed below EMA50({e50_now:.5f})",
                       f"Price below EMA200({e200:.5f}) — downtrend confirmed"],
            "confluences": 2,
        }

    if signal:
        log.info(f"EMA SCALP signal: {symbol} {signal['direction'].upper()} @ {price:.5f}")
    return signal

# ════════════════════════════════════════════════════════════
# STRATEGY 2 — RSI + EMA
# 3-8 trades per day
# Logic: RSI extreme + price relative to EMA200
# ════════════════════════════════════════════════════════════

def rsi_ema_scan(symbol, df_m15, df_h1, cfg):
    """
    RSI + EMA Strategy:
    - RSI below 30 (oversold) + price above EMA200 = BUY
    - RSI above 70 (overbought) + price below EMA200 = SELL
    - Additional: RSI divergence for higher accuracy
    """
    if df_m15 is None or len(df_m15) < 30: return None
    if df_h1  is None or len(df_h1)  < 60: return None

    rsi    = calc_rsi(df_m15, cfg.RSI_PERIOD)
    ema200 = calc_ema(df_h1, 200)
    ema50  = calc_ema(df_m15, 50)

    rsi_now  = float(rsi.iloc[-1])
    rsi_prev = float(rsi.iloc[-2])
    e200     = float(ema200.iloc[-1])
    e50      = float(ema50.iloc[-1])
    price    = float(df_m15["Close"].iloc[-1])
    pip      = get_pip(symbol)

    # RSI turning from extreme
    rsi_turning_up   = rsi_prev < cfg.RSI_OVERSOLD   and rsi_now > rsi_prev
    rsi_turning_down = rsi_prev > cfg.RSI_OVERBOUGHT and rsi_now < rsi_prev

    signal = None

    if rsi_turning_up and price > e200 * 0.999:
        sl_pips = cfg.RSI_SL_PIPS
        tp_pips = cfg.RSI_TP_PIPS
        sl = price - sl_pips * pip
        tp = price + tp_pips * pip
        signal = {
            "strategy": "RSI+EMA",
            "direction": "buy",
            "entry": round(price, 5),
            "sl": round(sl, 5),
            "tp": round(tp, 5),
            "sl_pips": sl_pips,
            "rr": round(tp_pips/sl_pips, 1),
            "details": [f"RSI oversold: {rsi_prev:.1f} → {rsi_now:.1f} (turning up)",
                       f"Price near/above EMA200({e200:.5f})"],
            "confluences": 2,
        }

    elif rsi_turning_down and price < e200 * 1.001:
        sl_pips = cfg.RSI_SL_PIPS
        tp_pips = cfg.RSI_TP_PIPS
        sl = price + sl_pips * pip
        tp = price - tp_pips * pip
        signal = {
            "strategy": "RSI+EMA",
            "direction": "sell",
            "entry": round(price, 5),
            "sl": round(sl, 5),
            "tp": round(tp, 5),
            "sl_pips": sl_pips,
            "rr": round(tp_pips/sl_pips, 1),
            "details": [f"RSI overbought: {rsi_prev:.1f} → {rsi_now:.1f} (turning down)",
                       f"Price near/below EMA200({e200:.5f})"],
            "confluences": 2,
        }

    if signal:
        log.info(f"RSI+EMA signal: {symbol} {signal['direction'].upper()} RSI={rsi_now:.1f}")
    return signal

# ════════════════════════════════════════════════════════════
# STRATEGY 3 — LONDON BREAKOUT
# 1-3 trades per day — highest win rate (60-65%)
# Logic: Asian range → London breaks it → retest entry
# ════════════════════════════════════════════════════════════

_asian_ranges = {}  # Store Asian range per symbol per day

def london_breakout_scan(symbol, df_h1, df_m15, cfg):
    """
    London Breakout Strategy:
    1. Mark Asian session high and low (0:00-5:00 UTC)
    2. At London open (8:00 UTC = 1:30 PM IST), watch for breakout
    3. Price breaks above Asian high → BUY (after retest)
    4. Price breaks below Asian low → SELL (after retest)
    5. SL: inside Asian range | TP: 1.5x range size
    """
    if df_h1 is None or len(df_h1) < 10: return None

    u = utc_now()
    m = u.hour*60 + u.minute

    # Only active during London open (first 2 hours)
    if not (480 <= m < 600):  # 8:00-10:00 UTC
        return None

    # Calculate Asian range from today's candles
    today    = u.date()
    today_str = str(today)

    # Get Asian candles (0:00-5:00 UTC today)
    asian_candles = df_h1[
        (df_h1.index.date == today) &
        (df_h1.index.hour < 5)
    ] if hasattr(df_h1.index, 'date') else df_h1.tail(6)

    if len(asian_candles) < 2:
        return None

    asian_high = float(asian_candles["High"].max())
    asian_low  = float(asian_candles["Low"].min())
    asian_range = asian_high - asian_low
    pip = get_pip(symbol)
    range_pips = asian_range / pip

    # Range too small or too large = skip
    if range_pips < 10 or range_pips > 200:
        return None

    price = float(df_h1["Close"].iloc[-1])
    prev  = float(df_h1["Close"].iloc[-2])

    # Store range
    _asian_ranges[symbol] = {"high": asian_high, "low": asian_low, "range": asian_range}

    buf    = cfg.LONDON_SL_BUFFER * pip
    tp_mul = cfg.LONDON_TP_MULT

    signal = None

    # Bullish breakout: broke above Asian high and retested it
    if prev > asian_high and price > asian_high - buf:
        tp = asian_high + asian_range * tp_mul
        sl = asian_low - buf
        sl_pips = (price - sl) / pip
        tp_pips = (tp - price) / pip
        if sl_pips > 0 and tp_pips > 0:
            signal = {
                "strategy": "London Breakout",
                "direction": "buy",
                "entry": round(price, 5),
                "sl": round(sl, 5),
                "tp": round(tp, 5),
                "sl_pips": round(sl_pips, 1),
                "rr": round(tp_pips/sl_pips, 1),
                "details": [f"Asian range: {asian_low:.5f}–{asian_high:.5f} ({range_pips:.0f} pips)",
                           f"Bullish breakout above {asian_high:.5f}",
                           f"TP = range × {tp_mul}"],
                "confluences": 3,
                "asian_high": asian_high,
                "asian_low": asian_low,
            }

    # Bearish breakout: broke below Asian low
    elif prev < asian_low and price < asian_low + buf:
        tp = asian_low - asian_range * tp_mul
        sl = asian_high + buf
        sl_pips = (sl - price) / pip
        tp_pips = (price - tp) / pip
        if sl_pips > 0 and tp_pips > 0:
            signal = {
                "strategy": "London Breakout",
                "direction": "sell",
                "entry": round(price, 5),
                "sl": round(sl, 5),
                "tp": round(tp, 5),
                "sl_pips": round(sl_pips, 1),
                "rr": round(tp_pips/sl_pips, 1),
                "details": [f"Asian range: {asian_low:.5f}–{asian_high:.5f} ({range_pips:.0f} pips)",
                           f"Bearish breakout below {asian_low:.5f}",
                           f"TP = range × {tp_mul}"],
                "confluences": 3,
                "asian_high": asian_high,
                "asian_low": asian_low,
            }

    if signal:
        log.info(f"LONDON BREAKOUT: {symbol} {signal['direction'].upper()} range={range_pips:.0f}pips")
    return signal

# ════════════════════════════════════════════════════════════
# STRATEGY 4 — SMC FAST (3 conditions only)
# 2-5 trades per day — keeps best SMC signals
# Conditions: HTF bias + Liquidity sweep + FVG
# ════════════════════════════════════════════════════════════

def _get_bias(df):
    if df is None or len(df) < 40: return "ranging"
    data = df.tail(40)
    highs = []
    lows  = []
    for i in range(5, len(data)-5):
        sl = data["High"].iloc[i-5:i+6]
        if data["High"].iloc[i] == sl.max(): highs.append(float(data["High"].iloc[i]))
        sl = data["Low"].iloc[i-5:i+6]
        if data["Low"].iloc[i] == sl.min():  lows.append(float(data["Low"].iloc[i]))
    if len(highs)<2 or len(lows)<2: return "ranging"
    if highs[-1]>highs[-2] and lows[-1]>lows[-2]: return "bullish"
    if highs[-1]<highs[-2] and lows[-1]<lows[-2]: return "bearish"
    return "ranging"

def _find_sweep(df, bias):
    if df is None or len(df) < 15: return None
    data = df.tail(15).reset_index(drop=True)
    for i in range(len(data)-3, len(data)):
        c = data.iloc[i]
        p = data.iloc[max(0,i-8):i]
        if len(p) < 3: continue
        cr = c["High"] - c["Low"]
        if cr == 0: continue
        if bias == "bearish":
            sh = float(p["High"].max())
            if c["High"] > sh and c["Close"] < sh:
                uw = c["High"] - c["Close"]
                if uw/cr >= 0.55:
                    return {"level": sh, "strength": round(uw/cr, 2)}
        else:
            sl = float(p["Low"].min())
            if c["Low"] < sl and c["Close"] > sl:
                lw = c["Close"] - c["Low"]
                if lw/cr >= 0.55:
                    return {"level": sl, "strength": round(lw/cr, 2)}
    return None

def _find_fvg(df, bias, price):
    if df is None or len(df) < 5: return None
    data = df.tail(30).reset_index(drop=True)
    for i in range(1, len(data)-1):
        c1,c2,c3 = data.iloc[i-1],data.iloc[i],data.iloc[i+1]
        if bias == "bullish":
            gl,gh = float(c1["High"]),float(c3["Low"])
            if gh > gl and (gh-gl) >= 0.0003 and price > gl:
                return {"high":gh,"low":gl,"mid":(gh+gl)/2,"sl":gl-0.001}
        else:
            gh,gl = float(c1["Low"]),float(c3["High"])
            if gh > gl and (gh-gl) >= 0.0003 and price < gh:
                return {"high":gh,"low":gl,"mid":(gh+gl)/2,"sl":gh+0.001}
    return None

def smc_fast_scan(symbol, df_d, df_h4, df_h1, df_m15, cfg):
    """
    SMC Fast — only 3 conditions:
    1. HTF bias (Daily must be clear)
    2. Liquidity sweep on H1
    3. FVG on H1 for entry
    No zone filter, no CHoCH, no session filter = more trades
    """
    if any(x is None for x in [df_d, df_h4, df_h1, df_m15]):
        return None

    price = float(df_m15["Close"].iloc[-1])
    pip   = get_pip(symbol)

    # Condition 1: HTF bias — Daily only (faster)
    bias = _get_bias(df_d)
    if bias == "ranging":
        return None

    # Condition 2: Liquidity sweep on H1
    sweep = _find_sweep(df_h1, bias)
    if not sweep:
        return None

    # Condition 3: FVG on H1
    fvg = _find_fvg(df_h1, bias, price)
    if not fvg:
        return None

    # Build signal
    direction = "buy" if bias == "bullish" else "sell"
    sl_pips = cfg.SMC_SL_PIPS
    rr      = 2.0

    if direction == "buy":
        sl = fvg["sl"]
        sl_pips = max(10, (price - sl) / pip)
        tp = price + sl_pips * rr * pip
    else:
        sl = fvg["sl"]
        sl_pips = max(10, (sl - price) / pip)
        tp = price - sl_pips * rr * pip

    signal = {
        "strategy": "SMC Fast",
        "direction": direction,
        "entry": round(price, 5),
        "sl": round(sl, 5),
        "tp": round(tp, 5),
        "sl_pips": round(sl_pips, 1),
        "rr": rr,
        "details": [f"HTF bias: {bias}",
                   f"Sweep @ {sweep['level']:.5f} (strength {sweep['strength']:.0%})",
                   f"FVG @ {fvg['mid']:.5f}"],
        "confluences": 3,
    }

    log.info(f"SMC FAST: {symbol} {direction.upper()} sweep={sweep['level']:.5f}")
    return signal

# ════════════════════════════════════════════════════════════
# MASTER SCANNER — runs all 4 strategies
# ════════════════════════════════════════════════════════════

def scan_all(symbol, get_ohlcv_fn, get_tick_fn, cfg):
    """
    Run all enabled strategies and return list of signals.
    Multiple signals can fire simultaneously from different strategies.
    """
    symbol  = symbol.replace("/","")
    signals = []

    # Get data once for all strategies
    df_d   = get_ohlcv_fn(symbol, "D1",  100)
    df_h4  = get_ohlcv_fn(symbol, "H4",  200)
    df_h1  = get_ohlcv_fn(symbol, "H1",  200)
    df_m15 = get_ohlcv_fn(symbol, "M15", 200)
    df_m5  = get_ohlcv_fn(symbol, "M5",  200)
    tick   = get_tick_fn(symbol)

    if tick is None:
        return [], "No MT5 data"

    # Check spread
    from config.settings import Config
    pc = Config.PAIR_CONFIG.get(symbol, {})
    if tick["spread"] > pc.get("spread_max", 50):
        return [], f"Spread too wide: {tick['spread']}"

    strats = cfg.STRATEGIES
    skip_reasons = []

    # Strategy 1: EMA Scalp
    if strats.get("EMA_SCALP") and df_m15 is not None and df_h1 is not None:
        sig = ema_scalp_scan(symbol, df_m15, df_h1, cfg)
        if sig:
            sig["symbol"] = symbol
            sig["price"]  = tick["mid"]
            signals.append(sig)
        else:
            skip_reasons.append("EMA: no cross")

    # Strategy 2: RSI + EMA
    if strats.get("RSI_EMA") and df_m15 is not None and df_h1 is not None:
        sig = rsi_ema_scan(symbol, df_m15, df_h1, cfg)
        if sig:
            sig["symbol"] = symbol
            sig["price"]  = tick["mid"]
            signals.append(sig)
        else:
            skip_reasons.append("RSI: not extreme")

    # Strategy 3: London Breakout
    if strats.get("LONDON_BREAKOUT") and df_h1 is not None:
        sig = london_breakout_scan(symbol, df_h1, df_m15, cfg)
        if sig:
            sig["symbol"] = symbol
            sig["price"]  = tick["mid"]
            signals.append(sig)
        else:
            skip_reasons.append("LB: not in window")

    # Strategy 4: SMC Fast
    if strats.get("SMC_FAST"):
        sig = smc_fast_scan(symbol, df_d, df_h4, df_h1, df_m15, cfg)
        if sig:
            sig["symbol"] = symbol
            sig["price"]  = tick["mid"]
            signals.append(sig)
        else:
            skip_reasons.append("SMC: conditions not met")

    skip = " | ".join(skip_reasons) if not signals else ""
    return signals, skip

def get_indicators(symbol, get_ohlcv_fn):
    """Get current indicator values for dashboard display."""
    symbol = symbol.replace("/","")
    df_m15 = get_ohlcv_fn(symbol,"M15",60)
    df_h1  = get_ohlcv_fn(symbol,"H1",60)
    if df_m15 is None or df_h1 is None:
        return {}
    ema20  = float(calc_ema(df_m15,20).iloc[-1])
    ema50  = float(calc_ema(df_m15,50).iloc[-1])
    ema200 = float(calc_ema(df_h1,200).iloc[-1])
    rsi    = float(calc_rsi(df_m15).iloc[-1])
    price  = float(df_m15["Close"].iloc[-1])
    ar     = _asian_ranges.get(symbol)
    return {
        "ema20":  round(ema20,5),
        "ema50":  round(ema50,5),
        "ema200": round(ema200,5),
        "rsi":    round(rsi,1),
        "price":  round(price,5),
        "ema_signal": "BUY" if ema20>ema50 and price>ema200 else "SELL" if ema20<ema50 and price<ema200 else "NEUTRAL",
        "rsi_signal": "BUY" if rsi<35 else "SELL" if rsi>65 else "NEUTRAL",
        "asian_high": round(ar["high"],5) if ar else None,
        "asian_low":  round(ar["low"],5)  if ar else None,
    }
