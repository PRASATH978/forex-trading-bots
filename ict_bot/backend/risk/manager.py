"""Risk Manager"""
import math, logging
log = logging.getLogger("risk")
USD_INR = 83.5

def calc_lot(symbol, balance_usd, risk_pct, sl_pips, pair_config):
    pc      = pair_config.get(symbol,{"pip_val":10.0,"min_lot":0.01,"max_lot":5.0})
    risk_usd= balance_usd*(risk_pct/100)
    lot     = math.floor(risk_usd/(sl_pips*pc["pip_val"])/pc["min_lot"])*pc["min_lot"]
    return max(pc["min_lot"], min(lot, pc.get("max_lot",5.0)))

def at_rr1(pos):
    e=pos["open"]; sl=pos["sl"]
    cur=pos["current"]
    if pos["type"]=="BUY":  return cur >= e+(e-sl)
    return cur <= e-(sl-e)

def partial_vol(volume, pct, pair_config, symbol):
    pc  = pair_config.get(symbol,{"min_lot":0.01})
    vol = math.floor(volume*(pct/100)/pc["min_lot"])*pc["min_lot"]
    return max(pc["min_lot"], vol)

def trail_sl(pos, current_price, trail_pips, pair_config):
    pc   = pair_config.get(pos["symbol"],{"pip":0.1})
    step = trail_pips*pc["pip"]
    e=pos["open"]; sl=pos["sl"]; sl_d=abs(e-sl)
    if pos["type"]=="BUY":
        new_sl=current_price-sl_d
        return round(new_sl,5) if new_sl>sl+step else None
    else:
        new_sl=current_price+sl_d
        return round(new_sl,5) if new_sl<sl-step else None

def risk_summary(symbol, lot, sl_pips, rr, balance_usd, pair_config):
    pc      = pair_config.get(symbol,{"pip_val":10.0})
    risk_usd= sl_pips*lot*pc["pip_val"]
    tp_usd  = risk_usd*rr
    return {"risk_usd":round(risk_usd,2),"tp_usd":round(tp_usd,2),
            "risk_inr":round(risk_usd*USD_INR,0),"tp_inr":round(tp_usd*USD_INR,0)}
