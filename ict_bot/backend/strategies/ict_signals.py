"""
ICT STRATEGIES — Complete Implementation
1. Power of 3 (AMD)
2. CBDR (Central Bank Dealer Range)
3. Silver Bullet
4. Killzones
5. PDH/PDL (Previous Day High/Low)
6. OTE (Optimal Trade Entry 62–79%)
7. Breaker Block
8. Displacement Candle
9. HTF Bias
10. Weekly Open Level
11. News Filter
"""
import math, logging
from datetime import datetime, timezone, timedelta

log = logging.getLogger("ict")

# ════════════════════════════════════════════════════════════
# UTILITY
# ════════════════════════════════════════════════════════════

def utc_now():
    return datetime.now(timezone.utc)

def ist_now():
    return datetime.now(timezone(timedelta(hours=5, minutes=30)))

def swing_highs(df, w=5):
    vals = []
    for i in range(w, len(df)-w):
        sl = df["High"].iloc[i-w:i+w+1]
        if df["High"].iloc[i] == sl.max():
            vals.append(float(df["High"].iloc[i]))
    return vals

def swing_lows(df, w=5):
    vals = []
    for i in range(w, len(df)-w):
        sl = df["Low"].iloc[i-w:i+w+1]
        if df["Low"].iloc[i] == sl.min():
            vals.append(float(df["Low"].iloc[i]))
    return vals

# ════════════════════════════════════════════════════════════
# 1. HTF BIAS
# ════════════════════════════════════════════════════════════

def get_bias(df, lookback=20):
    if df is None or len(df) < lookback*2: return "ranging"
    data  = df.tail(lookback*2)
    highs = swing_highs(data)
    lows  = swing_lows(data)
    if len(highs)<2 or len(lows)<2: return "ranging"
    if highs[-1]>highs[-2] and lows[-1]>lows[-2]: return "bullish"
    if highs[-1]<highs[-2] and lows[-1]<lows[-2]: return "bearish"
    return "ranging"

def get_dual_bias(df_d, df_h4):
    bd = get_bias(df_d)
    bh = get_bias(df_h4)
    if bd==bh and bd!="ranging": return bd, bd, bh
    return None, bd, bh

# ════════════════════════════════════════════════════════════
# 2. POWER OF 3 — AMD
# ════════════════════════════════════════════════════════════

def get_amd_phase(strat):
    """Determine current AMD phase"""
    u = utc_now()
    m = u.hour*60 + u.minute
    as_s = strat["ASIAN_START"][0]*60 + strat["ASIAN_START"][1]
    as_e = strat["ASIAN_END"][0]*60   + strat["ASIAN_END"][1]
    lon_s = strat["LONDON_KILLZONE_START"][0]*60 + strat["LONDON_KILLZONE_START"][1]
    lon_e = strat["LONDON_KILLZONE_END"][0]*60   + strat["LONDON_KILLZONE_END"][1]
    if as_s <= m < as_e:  return "A"  # Accumulation
    if lon_s <= m < lon_e: return "M"  # Manipulation (fake move)
    if lon_e <= m:         return "D"  # Distribution (real move)
    return "unknown"

def get_asian_range(df_h1):
    """Get today's Asian session high/low (CBDR)"""
    if df_h1 is None or len(df_h1) < 10: return None
    u = utc_now()
    asian_start = u.replace(hour=0, minute=0, second=0, microsecond=0)
    asian_end   = u.replace(hour=5, minute=0, second=0, microsecond=0)
    mask = (df_h1.index >= asian_start) & (df_h1.index < asian_end)
    asian = df_h1[mask]
    if len(asian) < 2: return None
    return {
        "high": float(asian["High"].max()),
        "low":  float(asian["Low"].min()),
        "mid":  float((asian["High"].max() + asian["Low"].min()) / 2),
        "range_pips": float(asian["High"].max() - asian["Low"].min()),
    }

# ════════════════════════════════════════════════════════════
# 3. PDH/PDL — Previous Day High/Low
# ════════════════════════════════════════════════════════════

def get_pdh_pdl(df_d):
    """Get previous day high and low"""
    if df_d is None or len(df_d) < 2: return None
    prev = df_d.iloc[-2]
    return {
        "pdh": float(prev["High"]),
        "pdl": float(prev["Low"]),
        "pdo": float(prev["Open"]),
        "pdc": float(prev["Close"]),
    }

def price_swept_pdh(df_h1, pdh, tolerance=0.5):
    """Check if price swept PDH (wicked above then closed back below)"""
    if df_h1 is None or len(df_h1) < 3: return False
    recent = df_h1.tail(5)
    for _, candle in recent.iterrows():
        if candle["High"] > pdh + tolerance and candle["Close"] < pdh:
            return True
    return False

def price_swept_pdl(df_h1, pdl, tolerance=0.5):
    """Check if price swept PDL (wicked below then closed back above)"""
    if df_h1 is None or len(df_h1) < 3: return False
    recent = df_h1.tail(5)
    for _, candle in recent.iterrows():
        if candle["Low"] < pdl - tolerance and candle["Close"] > pdl:
            return True
    return False

# ════════════════════════════════════════════════════════════
# 4. WEEKLY OPEN
# ════════════════════════════════════════════════════════════

def get_weekly_open(df_d):
    """Get this week's Monday opening price"""
    if df_d is None or len(df_d) < 5: return None
    u = utc_now()
    days_since_mon = u.weekday()
    for _, row in df_d.iloc[::-1].iterrows():
        if hasattr(_, 'weekday') and _.weekday() == 0:
            return float(row["Open"])
    return float(df_d.iloc[-5]["Open"]) if len(df_d) >= 5 else None

# ════════════════════════════════════════════════════════════
# 5. OTE — Optimal Trade Entry (62%–79% Fibonacci)
# ════════════════════════════════════════════════════════════

def find_ote(df_h1, bias, price, strat):
    """
    Find OTE zone — 62–79% retracement of last swing.
    Gives very tight SL and 1:5 RR potential.
    """
    if df_h1 is None or len(df_h1) < 20: return None
    highs = swing_highs(df_h1.tail(50), w=3)
    lows  = swing_lows(df_h1.tail(50), w=3)
    if not highs or not lows: return None

    low_fib  = strat.get("OTE_FIB_LOW",  0.62)
    high_fib = strat.get("OTE_FIB_HIGH", 0.79)
    entry_fib= strat.get("OTE_ENTRY_FIB",0.705)

    if bias == "bullish":
        swing_low  = min(lows[-2:])
        swing_high = max(highs[-2:])
        diff = swing_high - swing_low
        ote_top    = swing_high - diff * low_fib
        ote_bottom = swing_high - diff * high_fib
        ote_entry  = swing_high - diff * entry_fib
        if ote_bottom <= price <= ote_top:
            return {"type":"bullish_ote","entry":ote_entry,"high":ote_top,"low":ote_bottom,
                    "sl":swing_low,"target":swing_high}
    else:
        swing_high = max(highs[-2:])
        swing_low  = min(lows[-2:])
        diff = swing_high - swing_low
        ote_bottom = swing_low + diff * low_fib
        ote_top    = swing_low + diff * high_fib
        ote_entry  = swing_low + diff * entry_fib
        if ote_bottom <= price <= ote_top:
            return {"type":"bearish_ote","entry":ote_entry,"high":ote_top,"low":ote_bottom,
                    "sl":swing_high,"target":swing_low}
    return None

# ════════════════════════════════════════════════════════════
# 6. SILVER BULLET — FVG in specific time windows
# ════════════════════════════════════════════════════════════

def is_silver_bullet_window(strat):
    """Check if currently in a Silver Bullet time window"""
    u = utc_now()
    m = u.hour*60 + u.minute
    windows = [
        (strat["SILVER_BULLET_1_START"], strat["SILVER_BULLET_1_END"], "SB1"),
        (strat["SILVER_BULLET_2_START"], strat["SILVER_BULLET_2_END"], "SB2"),
        (strat["SILVER_BULLET_3_START"], strat["SILVER_BULLET_3_END"], "SB3"),
    ]
    for (sh,sm),(eh,em),name in windows:
        if sh*60+sm <= m < eh*60+em:
            return True, name
    return False, None

def find_silver_bullet_fvg(df_m5, bias, strat):
    """
    Find FVG created during Silver Bullet window.
    A 3-candle pattern where gap exists between candle 1 and candle 3.
    """
    if df_m5 is None or len(df_m5) < 5: return None
    min_gap = strat.get("SB_FVG_MIN_PIPS", 3) * 0.0001
    data = df_m5.tail(30).reset_index(drop=True)

    best = None
    best_dist = float("inf")
    for i in range(1, len(data)-1):
        c1,c2,c3 = data.iloc[i-1],data.iloc[i],data.iloc[i+1]
        if bias == "bullish":
            gap_low  = float(c1["High"])
            gap_high = float(c3["Low"])
            if gap_high > gap_low and (gap_high-gap_low) >= min_gap:
                mid = (gap_high+gap_low)/2
                best = {"type":"bullish_fvg","high":gap_high,"low":gap_low,
                        "mid":mid,"entry":mid,"sl":gap_low-0.001}
        else:
            gap_high = float(c1["Low"])
            gap_low  = float(c3["High"])
            if gap_high > gap_low and (gap_high-gap_low) >= min_gap:
                mid = (gap_high+gap_low)/2
                best = {"type":"bearish_fvg","high":gap_high,"low":gap_low,
                        "mid":mid,"entry":mid,"sl":gap_high+0.001}
    return best

# ════════════════════════════════════════════════════════════
# 7. KILLZONE CHECK
# ════════════════════════════════════════════════════════════

def get_killzone(strat):
    """Returns active killzone name or None"""
    u = utc_now()
    m = u.hour*60 + u.minute
    lks = strat["LONDON_KILLZONE_START"][0]*60 + strat["LONDON_KILLZONE_START"][1]
    lke = strat["LONDON_KILLZONE_END"][0]*60   + strat["LONDON_KILLZONE_END"][1]
    nks = strat["NY_KILLZONE_START"][0]*60     + strat["NY_KILLZONE_START"][1]
    nke = strat["NY_KILLZONE_END"][0]*60       + strat["NY_KILLZONE_END"][1]
    gks = strat["GOLD_KILLZONE_START"][0]*60   + strat["GOLD_KILLZONE_START"][1]
    gke = strat["GOLD_KILLZONE_END"][0]*60     + strat["GOLD_KILLZONE_END"][1]
    if lks<=m<lke: return "London Killzone"
    if nks<=m<nke: return "NY Killzone"
    if gks<=m<gke: return "Gold Killzone"
    return None

# ════════════════════════════════════════════════════════════
# 8. DISPLACEMENT CANDLE
# ════════════════════════════════════════════════════════════

def find_displacement(df_m15, bias):
    """
    Displacement = single large candle 2.5x average size.
    Confirms institutional involvement.
    """
    if df_m15 is None or len(df_m15) < 20: return None
    data = df_m15.tail(20)
    avg_range = float((data["High"] - data["Low"]).mean())
    last = data.iloc[-1]
    candle_range = float(last["High"] - last["Low"])
    if candle_range < avg_range * 2.5: return None
    is_bullish_disp = last["Close"] > last["Open"] and bias=="bullish"
    is_bearish_disp = last["Close"] < last["Open"] and bias=="bearish"
    if is_bullish_disp or is_bearish_disp:
        return {"range": candle_range, "avg": avg_range,
                "ratio": round(candle_range/avg_range, 1),
                "type": "bullish" if is_bullish_disp else "bearish"}
    return None

# ════════════════════════════════════════════════════════════
# 9. BREAKER BLOCK
# ════════════════════════════════════════════════════════════

def find_breaker(df_h1, bias, price):
    """
    Breaker = failed OB that becomes opposition zone.
    Very high probability when price returns to it.
    """
    if df_h1 is None or len(df_h1) < 20: return None
    data = df_h1.tail(50).reset_index(drop=True)
    best = None
    bd   = float("inf")
    for i in range(2, len(data)-3):
        c = data.iloc[i]
        body_high = max(c["Open"],c["Close"])
        body_low  = min(c["Open"],c["Close"])
        if bias=="bearish":
            if c["Close"] <= c["Open"]: continue
            after_high = data.iloc[i+1:i+4]["High"].max()
            if after_high > body_high * 1.002:
                if price < body_high:
                    d = body_low - price
                    if 0 < d < 100 and d < bd:
                        bd=d; best={"type":"bearish_breaker","high":body_high,"low":body_low,
                                     "level":body_high,"sl":body_high+0.002}
        else:
            if c["Close"] >= c["Open"]: continue
            after_low = data.iloc[i+1:i+4]["Low"].min()
            if after_low < body_low * 0.998:
                if price > body_low:
                    d = price - body_high
                    if 0 < d < 100 and d < bd:
                        bd=d; best={"type":"bullish_breaker","high":body_high,"low":body_low,
                                     "level":body_low,"sl":body_low-0.002}
    return best

# ════════════════════════════════════════════════════════════
# 10. NEWS FILTER
# ════════════════════════════════════════════════════════════

# High impact news times (UTC) — manually updated weekly
# Format: (weekday 0=Mon, hour, minute, description)
HIGH_IMPACT_NEWS = [
    # These are example times — update weekly from forexfactory.com
    (4, 12, 30, "US NFP"),      # Friday 12:30 UTC
    (4, 18,  0, "Fed Rate"),    # Friday 18:00 UTC
    (1, 12, 30, "US CPI"),      # Tuesday 12:30 UTC
    (2, 14,  0, "Fed Minutes"), # Wednesday 14:00 UTC
    (3, 12, 30, "US GDP"),      # Thursday 12:30 UTC
    (3, 12, 30, "US PPI"),      # Thursday 12:30 UTC
]

def is_news_blocked(block_mins=30):
    """Returns (blocked, reason) — blocks trading near high impact news"""
    u = utc_now()
    m = u.hour*60 + u.minute
    wd = u.weekday()
    for (day, h, mi, desc) in HIGH_IMPACT_NEWS:
        if wd == day:
            news_m = h*60 + mi
            if abs(m - news_m) <= block_mins:
                mins_away = abs(m - news_m)
                return True, f"News block: {desc} ({mins_away}min away)"
    return False, None

# ════════════════════════════════════════════════════════════
# 11. MAIN ICT SCAN
# ════════════════════════════════════════════════════════════

def ict_full_scan(symbol, cfg_state, get_ohlcv_fn, get_tick_fn):
    """
    Complete ICT scan combining all strategies.
    Returns (signal, checks, skip_reason)
    """
    symbol = symbol.replace("/","").replace(" ","")
    strat  = cfg_state["strategy"]
    pcfg   = cfg_state.get("config",{})
    pc     = cfg_state.get("pair_config",{}).get(symbol,{"pip":0.1,"pip_val":10.0,"min_lot":0.01,"magic":99999})

    checks = {
        "bias":False,"killzone":False,"amd":False,
        "pdh_pdl":False,"silver_bullet":False,"ote":False,
        "fvg":False,"displacement":False,"news_ok":False
    }

    # ── Get data ─────────────────────────────────────────────
    df_d   = get_ohlcv_fn(symbol,"D1",100)
    df_h4  = get_ohlcv_fn(symbol,"H4",200)
    df_h1  = get_ohlcv_fn(symbol,"H1",200)
    df_m15 = get_ohlcv_fn(symbol,"M15",200)
    df_m5  = get_ohlcv_fn(symbol,"M5",200)
    tick   = get_tick_fn(symbol)

    if any(x is None for x in [df_d,df_h4,df_h1,df_m15,tick]):
        return None, checks, "No MT5 data"

    price = tick["mid"]

    # ── News filter ──────────────────────────────────────────
    news_blocked, news_reason = is_news_blocked(strat.get("NEWS_BLOCK_MINS",30))
    if news_blocked:
        return None, checks, news_reason
    checks["news_ok"] = True

    # ── HTF Bias ─────────────────────────────────────────────
    bias, bd, bh4 = get_dual_bias(df_d, df_h4)
    if not bias:
        return None, checks, f"No HTF bias (D1={bd},H4={bh4})"
    checks["bias"] = True

    # ── Killzone ─────────────────────────────────────────────
    kz = get_killzone(strat)
    if not kz:
        return None, checks, "Not in killzone"
    checks["killzone"] = True

    # ── AMD Phase check ──────────────────────────────────────
    amd = get_amd_phase(strat)
    if amd == "A":
        return None, checks, "Asian accumulation — wait"
    checks["amd"] = True

    # ── Silver Bullet window ─────────────────────────────────
    sb_active, sb_name = is_silver_bullet_window(strat)

    # ── PDH/PDL sweep ────────────────────────────────────────
    pdhl = get_pdh_pdl(df_d)
    pdh_swept = pdl_swept = False
    sweep_level = None
    if pdhl:
        pdh_swept = price_swept_pdh(df_h1, pdhl["pdh"])
        pdl_swept = price_swept_pdl(df_h1, pdhl["pdl"])
        if bias=="bearish" and pdh_swept:
            checks["pdh_pdl"] = True; sweep_level = pdhl["pdh"]
        elif bias=="bullish" and pdl_swept:
            checks["pdh_pdl"] = True; sweep_level = pdhl["pdl"]

    # ── CBDR / Asian range ───────────────────────────────────
    asian_range = get_asian_range(df_h1)

    # ── OTE zone ─────────────────────────────────────────────
    ote = find_ote(df_h1, bias, price, strat) if strat.get("USE_OTE") else None
    if ote: checks["ote"] = True

    # ── Silver Bullet FVG ────────────────────────────────────
    sb_fvg = None
    if sb_active and df_m5 is not None:
        sb_fvg = find_silver_bullet_fvg(df_m5, bias, strat)
        if sb_fvg: checks["silver_bullet"] = True

    # ── FVG on M15 ───────────────────────────────────────────
    m15_fvg = _find_m15_fvg(df_m15, bias, price)
    if m15_fvg: checks["fvg"] = True

    # ── Displacement ─────────────────────────────────────────
    disp = find_displacement(df_m15, bias) if strat.get("USE_DISPLACEMENT") else None
    if disp: checks["displacement"] = True

    # ── Breaker Block ────────────────────────────────────────
    breaker = find_breaker(df_h1, bias, price) if strat.get("USE_BREAKER") else None

    # ── Confluence scoring ───────────────────────────────────
    confs = 0
    conf_details = []

    conf_details.append(f"HTF {bias} (D1+H4)")
    confs += 1

    if checks["killzone"]:
        conf_details.append(f"Killzone: {kz}"); confs += 1
    if checks["amd"]:
        conf_details.append(f"AMD phase: {amd}"); confs += 1
    if checks["pdh_pdl"]:
        conf_details.append(f"PDH/PDL swept @ {sweep_level:.2f}"); confs += 1
    if sb_fvg and sb_active:
        conf_details.append(f"Silver Bullet {sb_name} FVG"); confs += 2
    if ote:
        conf_details.append(f"OTE zone 62-79%"); confs += 2
    if m15_fvg:
        conf_details.append(f"M15 FVG @ {m15_fvg.get('mid',0):.2f}"); confs += 1
    if disp:
        conf_details.append(f"Displacement {disp['ratio']}x avg"); confs += 1
    if breaker:
        conf_details.append(f"Breaker block @ {breaker['level']:.2f}"); confs += 1
    if asian_range:
        if bias=="bearish" and price > asian_range["high"]:
            conf_details.append(f"Above CBDR high {asian_range['high']:.2f}"); confs += 1
        elif bias=="bullish" and price < asian_range["low"]:
            conf_details.append(f"Below CBDR low {asian_range['low']:.2f}"); confs += 1

    min_conf = strat.get("MIN_CONFLUENCES", 3)
    if confs < min_conf:
        return None, checks, f"Only {confs} confluences (need {min_conf})"

    # ── Determine entry zone ─────────────────────────────────
    entry_zone = None
    rr = pcfg.get("min_rr", 2.0)

    if sb_fvg:
        entry_zone = sb_fvg
        rr = 3.0
    elif ote:
        entry_zone = ote
        rr = pcfg.get("ote_rr", 5.0)
    elif m15_fvg:
        entry_zone = m15_fvg
        rr = 2.0

    if not entry_zone:
        return None, checks, "No entry zone (need FVG or OTE)"

    # ── SL/TP calculation ────────────────────────────────────
    direction = "buy" if bias=="bullish" else "sell"
    buf = strat.get("SL_BUFFER_PIPS", 3) * pc.get("pip", 0.1)

    if direction=="buy":
        sl = entry_zone["sl"] - buf if "sl" in entry_zone else entry_zone["low"] - buf
        sl_pips = (price-sl) / pc.get("pip",0.1)
        tp = price + sl_pips * rr * pc.get("pip",0.1)
    else:
        sl = entry_zone["sl"] + buf if "sl" in entry_zone else entry_zone["high"] + buf
        sl_pips = (sl-price) / pc.get("pip",0.1)
        tp = price - sl_pips * rr * pc.get("pip",0.1)

    sl_pips = abs(sl_pips)
    if sl_pips < 3: return None, checks, "SL too tight"
    if sl_pips > 200: return None, checks, "SL too wide"

    # ── Determine setup name ─────────────────────────────────
    if sb_fvg and sb_active:
        setup = f"ICT Silver Bullet {sb_name}"
    elif ote:
        setup = f"ICT OTE 70.5% — {bias}"
    elif checks["pdh_pdl"]:
        setup = f"ICT PDH/PDL Sweep + FVG"
    else:
        setup = f"ICT {kz} + FVG"

    log.info(f"ICT SIGNAL: {symbol} {direction.upper()} | {setup} | {confs} confluences | SL={sl:.2f} TP={tp:.2f}")

    return {
        "symbol":symbol,"direction":direction,"bias":bias,
        "entry":round(price,2),"sl":round(sl,2),"tp":round(tp,2),
        "sl_pips":round(sl_pips,1),"rr":rr,
        "setup":setup,"confluences":confs,"conf_details":conf_details,
        "killzone":kz,"amd_phase":amd,"sb_active":sb_active,"sb_name":sb_name,
        "pdh":pdhl["pdh"] if pdhl else None,"pdl":pdhl["pdl"] if pdhl else None,
        "asian_range":asian_range,"ote":ote,"displacement":disp,
        "price":price,"tick":tick,
    }, checks, ""


def _find_m15_fvg(df, bias, price):
    if df is None or len(df)<5: return None
    data = df.tail(30).reset_index(drop=True)
    for i in range(1, len(data)-1):
        c1,c2,c3 = data.iloc[i-1],data.iloc[i],data.iloc[i+1]
        if bias=="bullish":
            gl,gh = float(c1["High"]),float(c3["Low"])
            if gh>gl and (gh-gl)>=0.003 and price>gl:
                return {"type":"bullish_fvg","high":gh,"low":gl,"mid":(gh+gl)/2,"sl":gl-0.001}
        else:
            gh,gl = float(c1["Low"]),float(c3["High"])
            if gh>gl and (gh-gl)>=0.003 and price<gh:
                return {"type":"bearish_fvg","high":gh,"low":gl,"mid":(gh+gl)/2,"sl":gh+0.001}
    return None
