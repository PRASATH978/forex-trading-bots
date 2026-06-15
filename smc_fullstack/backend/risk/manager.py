"""Risk Manager — lot sizing, SL/TP, limits"""
import math, logging
log = logging.getLogger("risk")
USD_INR = 83.5

def calc_lot(symbol, balance_usd, risk_pct, sl_pips, pair_config):
    pc       = pair_config.get(symbol, {"pip_val":10.0,"min_lot":0.01,"max_lot":5.0})
    risk_usd = balance_usd * (risk_pct/100)
    lot      = math.floor(risk_usd/(sl_pips*pc["pip_val"])/pc["min_lot"])*pc["min_lot"]
    lot      = max(pc["min_lot"], min(lot, pc.get("max_lot",5.0)))
    log.info(f"Lot [{symbol}]: bal=${balance_usd:.0f} risk={risk_pct}%(${risk_usd:.2f}) SL={sl_pips:.1f}pips → {lot}")
    return lot

def calc_sl_tp(symbol, direction, entry, zone_sl, sl_pips, rr, pair_config):
    pc  = pair_config.get(symbol, {"pip":0.0001})
    buf = 5 * pc["pip"]
    if direction=="buy":
        sl = zone_sl - buf
        tp = entry + sl_pips * rr * pc["pip"]
    else:
        sl = zone_sl + buf
        tp = entry - sl_pips * rr * pc["pip"]
    return round(sl,5), round(tp,5)

def risk_summary(symbol, lot, sl_pips, rr, balance_usd, pair_config):
    pc       = pair_config.get(symbol,{"pip_val":10.0})
    risk_usd = sl_pips * lot * pc["pip_val"]
    tp_usd   = risk_usd * rr
    return {
        "risk_usd": round(risk_usd,2),
        "tp_usd":   round(tp_usd,2),
        "risk_inr": round(risk_usd*USD_INR,0),
        "tp_inr":   round(tp_usd*USD_INR,0),
    }

def partial_close_volume(volume, pct, pair_config, symbol):
    pc  = pair_config.get(symbol,{"min_lot":0.01})
    vol = math.floor(volume*(pct/100)/pc["min_lot"])*pc["min_lot"]
    return max(pc["min_lot"], vol)

def trail_sl(pos, current_price, trail_pips, pair_config):
    pc    = pair_config.get(pos["symbol"],{"pip":0.0001})
    step  = trail_pips * pc["pip"]
    entry = pos["open"]; sl = pos["sl"]
    sl_d  = abs(entry-sl)
    if pos["type"]=="BUY":
        new_sl = current_price - sl_d
        return round(new_sl,5) if new_sl > sl+step else None
    else:
        new_sl = current_price + sl_d
        return round(new_sl,5) if new_sl < sl-step else None

def at_rr1(pos, current_price):
    entry=pos["open"]; sl=pos["sl"]
    if pos["type"]=="BUY":
        return current_price >= entry + (entry-sl)
    return current_price <= entry - (sl-entry)
