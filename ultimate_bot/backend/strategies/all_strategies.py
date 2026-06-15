"""
ULTIMATE BOT — All 9 Strategies
1.  EMA Scalp         (20/50/200 EMA crossover)
2.  RSI + EMA         (RSI extreme + trend filter)
3.  London Breakout   (Asian range break)
4.  SMC Fast          (HTF bias + sweep + FVG)
5.  MACD + EMA        (MACD histogram + trend)
6.  Bollinger Squeeze (Band squeeze breakout)
7.  Stochastic + RSI  (Double oscillator confirmation)
8.  VWAP Bounce       (Institutional price level)
9.  CCI Momentum      (Commodity Channel Index)
"""
import numpy as np
import logging
from datetime import datetime, timezone, timedelta

log = logging.getLogger("strategies")

# ════════════════════════════════════════════════════════════
# INDICATORS
# ════════════════════════════════════════════════════════════

def ema(df, p):
    return df["Close"].ewm(span=p, adjust=False).mean()

def rsi(df, p=14):
    d = df["Close"].diff()
    g = d.clip(lower=0).ewm(com=p-1,adjust=False).mean()
    l = (-d.clip(upper=0)).ewm(com=p-1,adjust=False).mean()
    return 100-(100/(1+g/l))

def macd(df, fast=12, slow=26, signal=9):
    e_fast   = df["Close"].ewm(span=fast, adjust=False).mean()
    e_slow   = df["Close"].ewm(span=slow, adjust=False).mean()
    macd_line= e_fast - e_slow
    sig_line = macd_line.ewm(span=signal, adjust=False).mean()
    hist     = macd_line - sig_line
    return macd_line, sig_line, hist

def bollinger(df, p=20, std=2.0):
    mid  = df["Close"].rolling(p).mean()
    s    = df["Close"].rolling(p).std()
    up   = mid + std*s
    dn   = mid - std*s
    width= (up-dn)/mid
    return up, mid, dn, width

def stochastic(df, k=14, d=3, smooth=3):
    low_k  = df["Low"].rolling(k).min()
    high_k = df["High"].rolling(k).max()
    k_raw  = 100*(df["Close"]-low_k)/(high_k-low_k+1e-10)
    k_line = k_raw.rolling(smooth).mean()
    d_line = k_line.rolling(d).mean()
    return k_line, d_line

def vwap(df):
    tp  = (df["High"]+df["Low"]+df["Close"])/3
    vol = df["Volume"].replace(0,1)
    cum_tp_vol = (tp*vol).cumsum()
    cum_vol    = vol.cumsum()
    return cum_tp_vol/cum_vol

def cci(df, p=20):
    tp  = (df["High"]+df["Low"]+df["Close"])/3
    ma  = tp.rolling(p).mean()
    md  = tp.rolling(p).apply(lambda x: np.abs(x-x.mean()).mean())
    return (tp-ma)/(0.015*md+1e-10)

def pip_size(symbol):
    from config.settings import Config
    return Config.PAIR_CONFIG.get(symbol,{}).get("pip",0.0001)

def utc_now():
    return datetime.now(timezone.utc)

# ════════════════════════════════════════════════════════════
# SHARED HELPERS
# ════════════════════════════════════════════════════════════

def make_signal(name, direction, price, sl_pips, rr, pip, details, confs):
    if direction=="buy":
        sl=price-sl_pips*pip; tp=price+sl_pips*rr*pip
    else:
        sl=price+sl_pips*pip; tp=price-sl_pips*rr*pip
    return {"strategy":name,"direction":direction,
            "entry":round(price,5),"sl":round(sl,5),"tp":round(tp,5),
            "sl_pips":sl_pips,"rr":rr,"details":details,"confluences":confs}

def _bias_fast(df):
    if df is None or len(df)<40: return "ranging"
    data=df.tail(40); hs=[]; ls=[]
    for i in range(5,len(data)-5):
        if data["High"].iloc[i]==data["High"].iloc[i-5:i+6].max(): hs.append(float(data["High"].iloc[i]))
        if data["Low"].iloc[i]==data["Low"].iloc[i-5:i+6].min():  ls.append(float(data["Low"].iloc[i]))
    if len(hs)<2 or len(ls)<2: return "ranging"
    if hs[-1]>hs[-2] and ls[-1]>ls[-2]: return "bullish"
    if hs[-1]<hs[-2] and ls[-1]<ls[-2]: return "bearish"
    return "ranging"

def _sweep(df, bias):
    if df is None or len(df)<15: return None
    data=df.tail(15).reset_index(drop=True)
    for i in range(len(data)-3,len(data)):
        c=data.iloc[i]; p=data.iloc[max(0,i-8):i]
        if len(p)<3: continue
        cr=c["High"]-c["Low"]
        if cr==0: continue
        if bias=="bearish":
            sh=float(p["High"].max())
            if c["High"]>sh and c["Close"]<sh and (c["High"]-c["Close"])/cr>=0.55:
                return {"level":sh}
        else:
            sl=float(p["Low"].min())
            if c["Low"]<sl and c["Close"]>sl and (c["Close"]-c["Low"])/cr>=0.55:
                return {"level":sl}
    return None

def _fvg(df, bias, price):
    if df is None or len(df)<5: return None
    data=df.tail(30).reset_index(drop=True)
    for i in range(1,len(data)-1):
        c1,c2,c3=data.iloc[i-1],data.iloc[i],data.iloc[i+1]
        if bias=="bullish":
            gl,gh=float(c1["High"]),float(c3["Low"])
            if gh>gl and (gh-gl)>=0.0003 and price>gl:
                return {"mid":(gh+gl)/2,"sl":gl-0.001}
        else:
            gh,gl=float(c1["Low"]),float(c3["High"])
            if gh>gl and (gh-gl)>=0.0003 and price<gh:
                return {"mid":(gh+gl)/2,"sl":gh+0.001}
    return None

# ════════════════════════════════════════════════════════════
# STRATEGY 1 — EMA SCALP
# ════════════════════════════════════════════════════════════
def strat_ema(symbol, df_m15, df_h1, cfg):
    if df_m15 is None or len(df_m15)<60 or df_h1 is None or len(df_h1)<60: return None
    e20=ema(df_m15,cfg.EMA_FAST); e50=ema(df_m15,cfg.EMA_SLOW); e200=ema(df_h1,cfg.EMA_TREND)
    cross_up  = float(e20.iloc[-2])<float(e50.iloc[-2]) and float(e20.iloc[-1])>float(e50.iloc[-1])
    cross_dn  = float(e20.iloc[-2])>float(e50.iloc[-2]) and float(e20.iloc[-1])<float(e50.iloc[-1])
    price=float(df_m15["Close"].iloc[-1]); p200=float(e200.iloc[-1]); pip=pip_size(symbol)
    if cross_up and price>p200:
        return make_signal("EMA Scalp","buy",price,cfg.EMA_SL,cfg.EMA_TP/cfg.EMA_SL,pip,
                          [f"EMA20 crossed above EMA50",f"Price above EMA200({p200:.2f})"],2)
    if cross_dn and price<p200:
        return make_signal("EMA Scalp","sell",price,cfg.EMA_SL,cfg.EMA_TP/cfg.EMA_SL,pip,
                          [f"EMA20 crossed below EMA50",f"Price below EMA200({p200:.2f})"],2)
    return None

# ════════════════════════════════════════════════════════════
# STRATEGY 2 — RSI + EMA
# ════════════════════════════════════════════════════════════
def strat_rsi(symbol, df_m15, df_h1, cfg):
    if df_m15 is None or len(df_m15)<30 or df_h1 is None or len(df_h1)<60: return None
    r=rsi(df_m15,cfg.RSI_PERIOD); e200=ema(df_h1,cfg.EMA_TREND)
    rn=float(r.iloc[-1]); rp=float(r.iloc[-2])
    price=float(df_m15["Close"].iloc[-1]); p200=float(e200.iloc[-1]); pip=pip_size(symbol)
    if rp<cfg.RSI_OS and rn>rp and price>p200*0.999:
        return make_signal("RSI+EMA","buy",price,cfg.RSI_SL,cfg.RSI_TP/cfg.RSI_SL,pip,
                          [f"RSI oversold: {rp:.1f}→{rn:.1f}",f"Above EMA200({p200:.2f})"],2)
    if rp>cfg.RSI_OB and rn<rp and price<p200*1.001:
        return make_signal("RSI+EMA","sell",price,cfg.RSI_SL,cfg.RSI_TP/cfg.RSI_SL,pip,
                          [f"RSI overbought: {rp:.1f}→{rn:.1f}",f"Below EMA200({p200:.2f})"],2)
    return None

# ════════════════════════════════════════════════════════════
# STRATEGY 3 — LONDON BREAKOUT
# ════════════════════════════════════════════════════════════
_ar={}
def strat_london(symbol, df_h1, cfg):
    if df_h1 is None or len(df_h1)<10: return None
    u=utc_now(); m=u.hour*60+u.minute
    if not (480<=m<600): return None
    today=u.date()
    ac=df_h1[(df_h1.index.date==today)&(df_h1.index.hour<5)] if hasattr(df_h1.index,'date') else df_h1.tail(6)
    if len(ac)<2: return None
    ah=float(ac["High"].max()); al=float(ac["Low"].min()); ar=ah-al; pip=pip_size(symbol)
    rp=ar/pip
    if rp<10 or rp>200: return None
    _ar[symbol]={"high":ah,"low":al,"range":ar}
    price=float(df_h1["Close"].iloc[-1]); prev=float(df_h1["Close"].iloc[-2]); buf=cfg.LONDON_BUF*pip
    if prev>ah and price>ah-buf:
        tp=ah+ar*cfg.LONDON_TP_MULT; sl=al-buf; slp=(price-sl)/pip; tpp=(tp-price)/pip
        if slp>0 and tpp>0:
            return {"strategy":"London Breakout","direction":"buy","entry":round(price,5),
                    "sl":round(sl,5),"tp":round(tp,5),"sl_pips":round(slp,1),"rr":round(tpp/slp,1),
                    "details":[f"Asian range {al:.5f}–{ah:.5f} ({rp:.0f}pips)","Bullish breakout"],"confluences":3}
    if prev<al and price<al+buf:
        tp=al-ar*cfg.LONDON_TP_MULT; sl=ah+buf; slp=(sl-price)/pip; tpp=(price-tp)/pip
        if slp>0 and tpp>0:
            return {"strategy":"London Breakout","direction":"sell","entry":round(price,5),
                    "sl":round(sl,5),"tp":round(tp,5),"sl_pips":round(slp,1),"rr":round(tpp/slp,1),
                    "details":[f"Asian range {al:.5f}–{ah:.5f} ({rp:.0f}pips)","Bearish breakout"],"confluences":3}
    return None

# ════════════════════════════════════════════════════════════
# STRATEGY 4 — SMC FAST
# ════════════════════════════════════════════════════════════
def strat_smc(symbol, df_d, df_h1, df_m15, cfg):
    if any(x is None for x in [df_d,df_h1,df_m15]): return None
    bias=_bias_fast(df_d)
    if bias=="ranging": return None
    sweep=_sweep(df_h1,bias)
    if not sweep: return None
    price=float(df_m15["Close"].iloc[-1]); pip=pip_size(symbol)
    fvg=_fvg(df_h1,bias,price)
    if not fvg: return None
    direction="buy" if bias=="bullish" else "sell"
    slp=max(15,(abs(price-fvg["sl"])/pip))
    rr=2.0
    if direction=="buy":
        sl=fvg["sl"]; tp=price+slp*rr*pip
    else:
        sl=fvg["sl"]; tp=price-slp*rr*pip
    return {"strategy":"SMC Fast","direction":direction,"entry":round(price,5),
            "sl":round(sl,5),"tp":round(tp,5),"sl_pips":round(slp,1),"rr":rr,
            "details":[f"HTF bias:{bias}",f"Sweep@{sweep['level']:.2f}",f"FVG@{fvg['mid']:.2f}"],"confluences":3}

# ════════════════════════════════════════════════════════════
# STRATEGY 5 — MACD + EMA
# ════════════════════════════════════════════════════════════
def strat_macd(symbol, df_m15, df_h1, cfg):
    if df_m15 is None or len(df_m15)<50 or df_h1 is None or len(df_h1)<60: return None
    _,_,hist=macd(df_m15,cfg.MACD_FAST,cfg.MACD_SLOW,cfg.MACD_SIGNAL)
    e200=ema(df_h1,cfg.EMA_TREND)
    hn=float(hist.iloc[-1]); hp=float(hist.iloc[-2])
    price=float(df_m15["Close"].iloc[-1]); p200=float(e200.iloc[-1]); pip=pip_size(symbol)
    # MACD histogram crosses zero line
    cross_up = hp<0 and hn>0 and price>p200
    cross_dn = hp>0 and hn<0 and price<p200
    if cross_up:
        return make_signal("MACD+EMA","buy",price,cfg.MACD_SL,cfg.MACD_TP/cfg.MACD_SL,pip,
                          [f"MACD histogram: {hp:.4f}→{hn:.4f} (crossed above 0)",
                           f"Price above EMA200({p200:.2f})"],2)
    if cross_dn:
        return make_signal("MACD+EMA","sell",price,cfg.MACD_SL,cfg.MACD_TP/cfg.MACD_SL,pip,
                          [f"MACD histogram: {hp:.4f}→{hn:.4f} (crossed below 0)",
                           f"Price below EMA200({p200:.2f})"],2)
    return None

# ════════════════════════════════════════════════════════════
# STRATEGY 6 — BOLLINGER BAND SQUEEZE
# ════════════════════════════════════════════════════════════
def strat_bollinger(symbol, df_m15, df_h1, cfg):
    if df_m15 is None or len(df_m15)<30: return None
    up,mid,dn,width=bollinger(df_m15,cfg.BB_PERIOD,cfg.BB_STD)
    e200=ema(df_h1,cfg.EMA_TREND) if df_h1 is not None and len(df_h1)>=60 else None
    wn=float(width.iloc[-1]); wp=float(width.iloc[-2])
    price=float(df_m15["Close"].iloc[-1])
    up_n=float(up.iloc[-1]); dn_n=float(dn.iloc[-1]); mid_n=float(mid.iloc[-1])
    pip=pip_size(symbol)
    # Squeeze: bands were tight, now expanding
    was_squeezed = wp < cfg.BB_SQUEEZE_THRESH
    expanding    = wn > wp * 1.1
    if not (was_squeezed and expanding): return None
    p200=float(e200.iloc[-1]) if e200 is not None else price
    # Breakout direction
    if price>up_n and price>p200:
        return make_signal("BB Squeeze","buy",price,cfg.BB_SL,cfg.BB_TP/cfg.BB_SL,pip,
                          [f"Band squeeze expanding (width:{wp:.4f}→{wn:.4f})",
                           f"Price broke above upper band ({up_n:.2f})"],3)
    if price<dn_n and price<p200:
        return make_signal("BB Squeeze","sell",price,cfg.BB_SL,cfg.BB_TP/cfg.BB_SL,pip,
                          [f"Band squeeze expanding (width:{wp:.4f}→{wn:.4f})",
                           f"Price broke below lower band ({dn_n:.2f})"],3)
    return None

# ════════════════════════════════════════════════════════════
# STRATEGY 7 — STOCHASTIC + RSI (Double confirmation)
# ════════════════════════════════════════════════════════════
def strat_stoch_rsi(symbol, df_m15, df_h1, cfg):
    if df_m15 is None or len(df_m15)<30 or df_h1 is None or len(df_h1)<60: return None
    k,d=stochastic(df_m15,cfg.STOCH_K,cfg.STOCH_D,cfg.STOCH_SMOOTH)
    r=rsi(df_m15,cfg.RSI_PERIOD)
    e200=ema(df_h1,cfg.EMA_TREND)
    kn=float(k.iloc[-1]); kp=float(k.iloc[-2])
    dn_v=float(d.iloc[-1])
    rn=float(r.iloc[-1]); rp=float(r.iloc[-2])
    price=float(df_m15["Close"].iloc[-1]); p200=float(e200.iloc[-1]); pip=pip_size(symbol)
    # Both oversold turning up
    stoch_up = kp<cfg.STOCH_OS and kn>kp and kn>dn_v
    rsi_up   = rn<(cfg.RSI_OS+10) and rn>rp
    # Both overbought turning down
    stoch_dn = kp>cfg.STOCH_OB and kn<kp and kn<dn_v
    rsi_dn   = rn>(cfg.RSI_OB-10) and rn<rp
    if stoch_up and rsi_up and price>p200*0.998:
        return make_signal("Stoch+RSI","buy",price,cfg.STOCH_SL,cfg.STOCH_TP/cfg.STOCH_SL,pip,
                          [f"Stoch oversold: K={kn:.1f} crossed above D={dn_v:.1f}",
                           f"RSI turning up: {rp:.1f}→{rn:.1f}","Double confirmation"],3)
    if stoch_dn and rsi_dn and price<p200*1.002:
        return make_signal("Stoch+RSI","sell",price,cfg.STOCH_SL,cfg.STOCH_TP/cfg.STOCH_SL,pip,
                          [f"Stoch overbought: K={kn:.1f} crossed below D={dn_v:.1f}",
                           f"RSI turning down: {rp:.1f}→{rn:.1f}","Double confirmation"],3)
    return None

# ════════════════════════════════════════════════════════════
# STRATEGY 8 — VWAP BOUNCE
# ════════════════════════════════════════════════════════════
def strat_vwap(symbol, df_m15, df_h1, cfg):
    if df_m15 is None or len(df_m15)<30 or df_h1 is None or len(df_h1)<60: return None
    v=vwap(df_m15); e200=ema(df_h1,cfg.EMA_TREND)
    vn=float(v.iloc[-1]); vp=float(v.iloc[-2])
    price=float(df_m15["Close"].iloc[-1]); prev=float(df_m15["Close"].iloc[-2])
    p200=float(e200.iloc[-1]); pip=pip_size(symbol)
    # Bounce: price touched VWAP and reversed
    touched_vwap_from_above = prev<vp and price>vn and price>p200
    touched_vwap_from_below = prev>vp and price<vn and price<p200
    if touched_vwap_from_above:
        return make_signal("VWAP Bounce","buy",price,cfg.VWAP_SL,cfg.VWAP_TP/cfg.VWAP_SL,pip,
                          [f"Price bounced off VWAP ({vn:.2f}) from below",
                           f"Uptrend: price above EMA200({p200:.2f})"],2)
    if touched_vwap_from_below:
        return make_signal("VWAP Bounce","sell",price,cfg.VWAP_SL,cfg.VWAP_TP/cfg.VWAP_SL,pip,
                          [f"Price rejected at VWAP ({vn:.2f}) from above",
                           f"Downtrend: price below EMA200({p200:.2f})"],2)
    return None

# ════════════════════════════════════════════════════════════
# STRATEGY 9 — CCI MOMENTUM
# ════════════════════════════════════════════════════════════
def strat_cci(symbol, df_m15, df_h1, cfg):
    if df_m15 is None or len(df_m15)<30 or df_h1 is None or len(df_h1)<60: return None
    c=cci(df_m15,cfg.CCI_PERIOD); e200=ema(df_h1,cfg.EMA_TREND)
    cn=float(c.iloc[-1]); cp=float(c.iloc[-2])
    price=float(df_m15["Close"].iloc[-1]); p200=float(e200.iloc[-1]); pip=pip_size(symbol)
    # CCI crosses +100 (momentum) or -100 (momentum down)
    cross_up = cp<cfg.CCI_UPPER and cn>cfg.CCI_UPPER and price>p200
    cross_dn = cp>cfg.CCI_LOWER and cn<cfg.CCI_LOWER and price<p200
    if cross_up:
        return make_signal("CCI Momentum","buy",price,cfg.CCI_SL,cfg.CCI_TP/cfg.CCI_SL,pip,
                          [f"CCI crossed above +100: {cp:.0f}→{cn:.0f}",
                           f"Bullish momentum confirmed","Above EMA200({p200:.2f})"],2)
    if cross_dn:
        return make_signal("CCI Momentum","sell",price,cfg.CCI_SL,cfg.CCI_TP/cfg.CCI_SL,pip,
                          [f"CCI crossed below -100: {cp:.0f}→{cn:.0f}",
                           f"Bearish momentum confirmed","Below EMA200({p200:.2f})"],2)
    return None

# ════════════════════════════════════════════════════════════
# MASTER SCANNER
# ════════════════════════════════════════════════════════════
def scan_all(symbol, get_ohlcv_fn, get_tick_fn, cfg):
    symbol=symbol.replace("/","")
    signals=[]
    df_d  =get_ohlcv_fn(symbol,"D1",100)
    df_h4 =get_ohlcv_fn(symbol,"H4",200)
    df_h1 =get_ohlcv_fn(symbol,"H1",300)
    df_m15=get_ohlcv_fn(symbol,"M15",300)
    tick  =get_tick_fn(symbol)
    if tick is None: return [],"No MT5 data"
    from config.settings import Config
    pc=Config.PAIR_CONFIG.get(symbol,{})
    if tick["spread"]>pc.get("spread_max",50): return [],f"Spread too wide ({tick['spread']})"
    strats=cfg.STRATEGIES
    skips=[]
    runner=[
        ("EMA_SCALP",        lambda: strat_ema(symbol,df_m15,df_h1,cfg)),
        ("RSI_EMA",          lambda: strat_rsi(symbol,df_m15,df_h1,cfg)),
        ("LONDON_BREAKOUT",  lambda: strat_london(symbol,df_h1,cfg)),
        ("SMC_FAST",         lambda: strat_smc(symbol,df_d,df_h1,df_m15,cfg)),
        ("MACD_EMA",         lambda: strat_macd(symbol,df_m15,df_h1,cfg)),
        ("BOLLINGER_SQUEEZE",lambda: strat_bollinger(symbol,df_m15,df_h1,cfg)),
        ("STOCH_RSI",        lambda: strat_stoch_rsi(symbol,df_m15,df_h1,cfg)),
        ("VWAP_BOUNCE",      lambda: strat_vwap(symbol,df_m15,df_h1,cfg)),
        ("CCI_MOMENTUM",     lambda: strat_cci(symbol,df_m15,df_h1,cfg)),
    ]
    for key,fn in runner:
        if not strats.get(key): continue
        try:
            sig=fn()
            if sig:
                sig["symbol"]=symbol; sig["price"]=tick["mid"]
                signals.append(sig)
            else:
                skips.append(key[:4])
        except Exception as e:
            log.warning(f"{key}[{symbol}]: {e}")
    skip="|".join(skips) if not signals else ""
    return signals,skip

def get_indicators(symbol, get_ohlcv_fn):
    symbol=symbol.replace("/","")
    df_m15=get_ohlcv_fn(symbol,"M15",100)
    df_h1 =get_ohlcv_fn(symbol,"H1",100)
    if df_m15 is None: return {}
    try:
        e20=float(ema(df_m15,20).iloc[-1])
        e50=float(ema(df_m15,50).iloc[-1])
        e200=float(ema(df_h1,200).iloc[-1]) if df_h1 is not None else 0
        r=float(rsi(df_m15).iloc[-1])
        _,_,hist=macd(df_m15); mn=float(hist.iloc[-1])
        up,mid,dn,w=bollinger(df_m15); wn=float(w.iloc[-1])
        k,d=stochastic(df_m15); kn=float(k.iloc[-1])
        vn=float(vwap(df_m15).iloc[-1])
        cn=float(cci(df_m15).iloc[-1])
        price=float(df_m15["Close"].iloc[-1])
        ar=_ar.get(symbol)
        return {
            "price":round(price,5),
            "ema20":round(e20,5),"ema50":round(e50,5),"ema200":round(e200,5),
            "rsi":round(r,1),"macd_hist":round(mn,5),
            "bb_width":round(wn,4),"stoch_k":round(kn,1),
            "vwap":round(vn,5),"cci":round(cn,0),
            "asian_high":round(ar["high"],5) if ar else None,
            "asian_low":round(ar["low"],5) if ar else None,
            "ema_sig":"BUY" if e20>e50 and price>e200 else "SELL" if e20<e50 and price<e200 else "NEU",
            "rsi_sig":"BUY" if r<35 else "SELL" if r>65 else "NEU",
            "macd_sig":"BUY" if mn>0 else "SELL" if mn<0 else "NEU",
            "bb_sig":"SQUEEZE" if wn<0.002 else "WIDE",
            "stoch_sig":"BUY" if kn<30 else "SELL" if kn>70 else "NEU",
            "cci_sig":"BUY" if cn>100 else "SELL" if cn<-100 else "NEU",
        }
    except Exception as e:
        log.warning(f"Indicators [{symbol}]: {e}"); return {}
