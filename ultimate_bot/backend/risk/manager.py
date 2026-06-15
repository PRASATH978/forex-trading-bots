import math
USD_INR=83.5
def calc_lot(sym,bal,risk_pct,sl_pips,pc):
    p=pc.get(sym,{"pip_val":10.0,"min_lot":0.01,"max_lot":5.0})
    risk=bal*(risk_pct/100)
    if sl_pips<=0: return p["min_lot"]
    lot=math.floor(risk/(sl_pips*p["pip_val"])/p["min_lot"])*p["min_lot"]
    return max(p["min_lot"],min(lot,p.get("max_lot",5.0)))
def at_rr1(pos):
    e=pos["open"]; sl=pos["sl"]; cur=pos["current"]
    return cur>=e+(e-sl) if pos["type"]=="BUY" else cur<=e-(sl-e)
def partial_vol(vol,pct,pc,sym):
    p=pc.get(sym,{"min_lot":0.01})
    v=math.floor(vol*(pct/100)/p["min_lot"])*p["min_lot"]
    return max(p["min_lot"],v)
def trail_sl(pos,cur,pips,pc):
    p=pc.get(pos["symbol"],{"pip":0.0001})
    step=pips*p["pip"]; e=pos["open"]; sl=pos["sl"]; sd=abs(e-sl)
    if pos["type"]=="BUY":
        nsl=cur-sd; return round(nsl,5) if nsl>sl+step else None
    nsl=cur+sd; return round(nsl,5) if nsl<sl-step else None
