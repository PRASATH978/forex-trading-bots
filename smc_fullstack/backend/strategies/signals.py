"""SMC Signal Detection — HTF bias, Zone, Sweep, OB/FVG, CHoCH"""
import math, logging
log = logging.getLogger("signals")

# ── Swing detection ──────────────────────────────────────────
def swing_highs(df, window=5):
    vals = []
    for i in range(window, len(df)-window):
        sl = df["High"].iloc[i-window:i+window+1]
        if df["High"].iloc[i] == sl.max():
            vals.append(float(df["High"].iloc[i]))
    return vals

def swing_lows(df, window=5):
    vals = []
    for i in range(window, len(df)-window):
        sl = df["Low"].iloc[i-window:i+window+1]
        if df["Low"].iloc[i] == sl.min():
            vals.append(float(df["Low"].iloc[i]))
    return vals

# ── HTF Bias ─────────────────────────────────────────────────
def get_bias(df, lookback=20):
    if df is None or len(df) < lookback*2: return "ranging"
    data  = df.tail(lookback*2)
    highs = swing_highs(data)
    lows  = swing_lows(data)
    if len(highs)<2 or len(lows)<2: return "ranging"
    hh = highs[-1] > highs[-2]
    hl = lows[-1]  > lows[-2]
    lh = highs[-1] < highs[-2]
    ll = lows[-1]  < lows[-2]
    if hh and hl: return "bullish"
    if lh and ll: return "bearish"
    return "ranging"

def get_dual_bias(df_d, df_h4):
    bd = get_bias(df_d)
    bh = get_bias(df_h4)
    if bd == bh and bd != "ranging":
        return bd, bd, bh
    return None, bd, bh

# ── Premium / Discount ───────────────────────────────────────
def in_zone(df, price, bias, mid_pct=50):
    if df is None or len(df)<10: return True
    data = df.tail(50)
    hi   = float(data["High"].max())
    lo   = float(data["Low"].min())
    pct  = mid_pct / 100
    if bias=="bullish": return price <= lo + (hi-lo)*pct
    return price >= hi - (hi-lo)*(1-pct)

def get_fib_levels(df, lookback=100):
    if df is None or len(df)<lookback: return {}
    data = df.tail(lookback)
    hi   = float(data["High"].max())
    lo   = float(data["Low"].min())
    diff = hi - lo
    return {k: round(lo+diff*k, 5) for k in [0,0.236,0.382,0.5,0.618,0.705,0.786,1.0]}

# ── Liquidity Sweep ──────────────────────────────────────────
def detect_sweep(df, bias, lookback=5, wick_ratio=0.6):
    if df is None or len(df)<15: return {"detected":False}
    data = df.tail(lookback+10).reset_index(drop=True)
    for i in range(len(data)-3, len(data)):
        candle = data.iloc[i]
        prior  = data.iloc[max(0,i-8):i]
        if len(prior)<3: continue
        cr = candle["High"] - candle["Low"]
        if cr == 0: continue
        if bias=="bearish":
            sh = float(prior["High"].max())
            if candle["High"]>sh and candle["Close"]<sh:
                uw = candle["High"]-candle["Close"]
                if uw/cr >= wick_ratio:
                    return {"detected":True,"level":sh,"type":"bearish","strength":round(uw/cr,2)}
        else:
            sl = float(prior["Low"].min())
            if candle["Low"]<sl and candle["Close"]>sl:
                lw = candle["Close"]-candle["Low"]
                if lw/cr >= wick_ratio:
                    return {"detected":True,"level":sl,"type":"bullish","strength":round(lw/cr,2)}
    return {"detected":False}

# ── Order Block ──────────────────────────────────────────────
def find_ob(df, bias, price, min_move=15, lookback=50, buf_pip=0.0001):
    if df is None or len(df)<10: return None
    data = df.tail(lookback).reset_index(drop=True)
    best, bd = None, float("inf")
    for i in range(1, len(data)-4):
        c = data.iloc[i]
        if bias=="bullish":
            if c["Close"]>=c["Open"]: continue
            move = sum(data.iloc[j]["Close"]-data.iloc[j]["Open"]
                       for j in range(i+1,min(i+4,len(data)))
                       if data.iloc[j]["Close"]>data.iloc[j]["Open"])
            if move < min_move*0.1: continue
            oh = max(c["Open"],c["Close"]); ol = min(c["Open"],c["Close"])
            if price>ol:
                d = price-oh
                if 0<d<50 and d<bd:
                    bd=d; best={"type":"bullish_ob","high":oh,"low":ol,"level":ol,"sl":ol-3*buf_pip}
        else:
            if c["Close"]<=c["Open"]: continue
            move = sum(data.iloc[j]["Open"]-data.iloc[j]["Close"]
                       for j in range(i+1,min(i+4,len(data)))
                       if data.iloc[j]["Close"]<data.iloc[j]["Open"])
            if move < min_move*0.1: continue
            oh = max(c["Open"],c["Close"]); ol = min(c["Open"],c["Close"])
            if price<oh:
                d = ol-price
                if 0<d<50 and d<bd:
                    bd=d; best={"type":"bearish_ob","high":oh,"low":ol,"level":oh,"sl":oh+3*buf_pip}
    return best

# ── FVG ──────────────────────────────────────────────────────
def find_fvg(df, bias, price, min_gap=5):
    if df is None or len(df)<5: return None
    data   = df.tail(50).reset_index(drop=True)
    min_g  = min_gap * 0.0001
    best, bd = None, float("inf")
    for i in range(1, len(data)-1):
        c1,c2,c3 = data.iloc[i-1],data.iloc[i],data.iloc[i+1]
        if bias=="bullish":
            gl,gh = float(c1["High"]),float(c3["Low"])
            if gh>gl and (gh-gl)>=min_g and price>gl:
                d=price-gh
                if 0<d<50 and d<bd:
                    bd=d; best={"type":"bullish_fvg","high":gh,"low":gl,"mid":(gh+gl)/2,"level":(gh+gl)/2,"sl":gl-0.001}
        else:
            gh,gl = float(c1["Low"]),float(c3["High"])
            if gh>gl and (gh-gl)>=min_g and price<gh:
                d=gl-price
                if 0<d<50 and d<bd:
                    bd=d; best={"type":"bearish_fvg","high":gh,"low":gl,"mid":(gh+gl)/2,"level":(gh+gl)/2,"sl":gh+0.001}
    return best

# ── LTF Confirmation ─────────────────────────────────────────
def check_ltf(df, bias, lookback=10):
    if df is None or len(df)<20: return False, None
    data  = df.tail(lookback+5).copy()
    highs = swing_highs(data, window=3)
    lows  = swing_lows(data, window=3)
    cur   = float(data["Close"].iloc[-1])
    prev  = float(data["Close"].iloc[-2])
    if bias=="bullish" and highs:
        sh = highs[-1]
        if cur>sh>=prev: return True, f"BOS_up@{sh:.5f}"
    if bias=="bearish" and lows:
        sl = lows[-1]
        if cur<sl<=prev: return True, f"CHoCH_dn@{sl:.5f}"
    return False, None

# ── Session check ─────────────────────────────────────────────
def is_active_session(symbol, session_filter="both"):
    from datetime import datetime, timezone
    utc  = datetime.now(timezone.utc)
    m    = utc.hour*60 + utc.minute
    lon  = 480<=m<720
    ny   = 780<=m<960
    asian= 0<=m<330
    if symbol in ("USDJPY",) and asian: return True, "Asian"
    if session_filter=="both"   and (lon or ny): return True, "London" if lon else "NY"
    if session_filter=="london" and lon:          return True, "London"
    if session_filter=="ny"     and ny:           return True, "NY"
    if session_filter=="all":                     return True, "Open"
    return False, None

# ── Full scan ─────────────────────────────────────────────────
def full_scan(symbol, cfg_state, get_ohlcv_fn, get_tick_fn):
    """Run all 6 SMC steps. Returns signal dict or None."""
    # Normalize symbol name — handles XAU/USD, XAUUSD, XAUUSDm etc.
    symbol = symbol.replace("/","").replace(" ","")
    s     = cfg_state["strategy"]
    pcfg  = cfg_state.get("config",{})
    checks = {k:False for k in ["bias","zone","sweep","ob","ltf","sess"]}

    df_d  = get_ohlcv_fn(symbol,"D1",150)
    df_h4 = get_ohlcv_fn(symbol,"H4",200)
    df_h1 = get_ohlcv_fn(symbol,"H1",200)
    df_m15= get_ohlcv_fn(symbol,"M15",200)
    tick  = get_tick_fn(symbol)

    if any(x is None for x in [df_d,df_h4,df_h1,df_m15,tick]):
        return None, checks, "No MT5 data"

    price = tick["mid"]

    # 1. HTF Bias
    bias, bd, bh4 = get_dual_bias(df_d, df_h4)
    if not bias:
        return None, checks, f"No HTF bias (D1={bd},H4={bh4})"
    checks["bias"] = True

    # 2. Zone
    if not in_zone(df_h4, price, bias, s.get("ZONE_MIDPOINT",50)):
        return None, checks, "Not in zone"
    checks["zone"] = True

    # 3. Sweep
    sweep = detect_sweep(df_h1, bias, s.get("SWEEP_LOOKBACK",5), s.get("WICK_RATIO",0.6))
    if not sweep["detected"]:
        return None, checks, "No liquidity sweep"
    checks["sweep"] = True

    # 4. OB / FVG
    pc   = cfg_state.get("pair_config",{}).get(symbol,{"pip":0.0001})
    ob   = find_ob(df_h1,bias,price,s.get("OB_MIN_MOVE",15),s.get("OB_LOOKBACK",50),pc.get("pip",0.0001)) if s.get("USE_OB") else None
    fvg  = find_fvg(df_h1,bias,price,s.get("FVG_MIN_GAP",5)) if s.get("USE_FVG") else None
    if s.get("REQUIRE_BOTH") and not (ob and fvg):
        return None, checks, "Need both OB+FVG"
    if not ob and not fvg:
        return None, checks, "No OB/FVG near price"
    checks["ob"] = True
    zone_entry = ob if ob else fvg
    zone_type  = ("OB+FVG" if ob and fvg else ("OB" if ob else "FVG"))

    # 5. LTF
    ok, ltf_lbl = check_ltf(df_m15, bias, s.get("CONFIRM_LOOKBACK",10))
    if not ok:
        return None, checks, "No LTF CHoCH/BOS"
    checks["ltf"] = True

    # 6. Session
    sf = pcfg.get("session_filter","both")
    in_sess, sess_name = is_active_session(symbol, sf)
    if not in_sess:
        return None, checks, "Session closed"
    checks["sess"] = True

    # Confluence count
    fib   = get_fib_levels(df_h4)
    confs = 2  # HTF + LTF always count
    conf_details = [f"HTF {bias} (D1+H4)", f"LTF {ltf_lbl}"]
    if ob:    confs+=1; conf_details.append(f"OB@{ob['level']:.5f}")
    if fvg:   confs+=1; conf_details.append(f"FVG@{fvg['mid']:.5f}")
    if sweep: confs+=1; conf_details.append(f"Sweep@{sweep['level']:.5f}({sweep.get('strength',0):.0%})")
    for fk,fv in fib.items():
        if fk in (0.382,0.5,0.618,0.705) and abs(price-fv)<pc.get("pip",0.0001)*20:
            confs+=1; conf_details.append(f"Fib{int(fk*100)}%@{fv:.5f}"); break

    direction = "buy" if bias=="bullish" else "sell"
    rr        = pcfg.get("high_conf_rr",3.0) if confs >= s.get("HIGH_CONF_COUNT",4) else pcfg.get("min_rr",2.0)
    buf       = pcfg.get("sl_buffer_pips",5) * pc.get("pip",0.0001)
    if direction=="buy":
        sl = zone_entry["sl"] - buf
        sl_pips = (price-sl)/pc.get("pip",0.0001)
        tp = price + sl_pips*rr*pc.get("pip",0.0001)
    else:
        sl = zone_entry["sl"] + buf
        sl_pips = (sl-price)/pc.get("pip",0.0001)
        tp = price - sl_pips*rr*pc.get("pip",0.0001)

    sl_pips = abs(sl_pips)
    if sl_pips < 5: return None, checks, "SL too tight"

    return {
        "symbol":symbol,"direction":direction,"bias":bias,
        "entry":round(price,5),"sl":round(sl,5),"tp":round(tp,5),
        "sl_pips":round(sl_pips,1),"rr":rr,
        "setup":f"SMC {zone_type}+Sweep",
        "confluences":confs,"conf_details":conf_details,
        "session":sess_name,"zone_type":zone_type,
        "price":price,"tick":tick,
    }, checks, ""
