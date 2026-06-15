"""Risk Manager"""
import math
USD_INR = 83.5

def calc_lot(symbol, balance_usd, risk_pct, sl_pips, pair_config):
    pc = pair_config.get(symbol,{"pip_val":10.0,"min_lot":0.01,"max_lot":5.0})
    risk_usd = balance_usd*(risk_pct/100)
    if sl_pips <= 0: return pc["min_lot"]
    lot = math.floor(risk_usd/(sl_pips*pc["pip_val"])/pc["min_lot"])*pc["min_lot"]
    return max(pc["min_lot"], min(lot, pc.get("max_lot",5.0)))

def at_rr1(pos):
    e=pos["open"]; sl=pos["sl"]; cur=pos["current"]
    if pos["type"]=="BUY":  return cur >= e+(e-sl)
    return cur <= e-(sl-e)

def partial_vol(volume, pct, pair_config, symbol):
    pc=pair_config.get(symbol,{"min_lot":0.01})
    vol=math.floor(volume*(pct/100)/pc["min_lot"])*pc["min_lot"]
    return max(pc["min_lot"],vol)

def trail_sl(pos, cur, trail_pips, pair_config):
    pc=pair_config.get(pos["symbol"],{"pip":0.0001})
    step=trail_pips*pc["pip"]; e=pos["open"]; sl=pos["sl"]; sd=abs(e-sl)
    if pos["type"]=="BUY":
        nsl=cur-sd; return round(nsl,5) if nsl>sl+step else None
    else:
        nsl=cur+sd; return round(nsl,5) if nsl<sl-step else None
