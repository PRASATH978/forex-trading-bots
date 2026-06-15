"""MT5 Connector"""
import logging
log = logging.getLogger("mt5")

try:
    import MetaTrader5 as mt5
    MT5_OK = True
except ImportError:
    MT5_OK = False

TF_MAP = None

def _norm(s):
    return s.replace("/","").replace(" ","")

def init():
    global TF_MAP
    if not MT5_OK: return False,"MetaTrader5 not installed"
    if not mt5.initialize(): return False,f"MT5 not running: {mt5.last_error()}"
    TF_MAP = {"M1":mt5.TIMEFRAME_M1,"M5":mt5.TIMEFRAME_M5,"M15":mt5.TIMEFRAME_M15,
               "M30":mt5.TIMEFRAME_M30,"H1":mt5.TIMEFRAME_H1,"H4":mt5.TIMEFRAME_H4,
               "D1":mt5.TIMEFRAME_D1,"W1":mt5.TIMEFRAME_W1}
    return True,"OK"

def login(lid, pw, server):
    ok,msg = init()
    if not ok: return False,msg
    if not mt5.login(int(lid),password=pw,server=server):
        return False,str(mt5.last_error())
    i = mt5.account_info()
    return True,{"login":i.login,"balance":i.balance,"equity":i.equity,
                 "profit":i.profit,"server":i.server,"currency":i.currency,
                 "mode":"Demo" if i.trade_mode==0 else "LIVE"}

def get_account():
    if not MT5_OK: return None
    i = mt5.account_info()
    return {"balance":i.balance,"equity":i.equity,"profit":i.profit,"currency":i.currency} if i else None

def get_ohlcv(symbol, tf, count=200):
    symbol = _norm(symbol)
    if not MT5_OK or not TF_MAP: return None
    t = TF_MAP.get(tf)
    if not t: return None
    import pandas as pd
    rates = mt5.copy_rates_from_pos(symbol, t, 0, count)
    if rates is None or len(rates)==0: return None
    df = pd.DataFrame(rates)
    df["time"] = pd.to_datetime(df["time"], unit="s")
    df.rename(columns={"open":"Open","high":"High","low":"Low","close":"Close","tick_volume":"Volume"},inplace=True)
    df.set_index("time",inplace=True)
    return df

def get_tick(symbol):
    symbol = _norm(symbol)
    if not MT5_OK: return None
    t = mt5.symbol_info_tick(symbol)
    if not t: return None
    from config.settings import Config
    pc = Config.PAIR_CONFIG.get(symbol,{})
    pip = pc.get("pip",0.0001)
    return {"bid":t.bid,"ask":t.ask,"mid":(t.bid+t.ask)/2,
            "spread":round((t.ask-t.bid)/pip,1),"time":str(t.time)}

def get_positions(magic=None):
    if not MT5_OK: return []
    pos = mt5.positions_get() or []
    out = []
    for p in pos:
        if magic and p.magic!=magic: continue
        out.append({"ticket":p.ticket,"symbol":p.symbol,"type":"BUY" if p.type==0 else "SELL",
                    "volume":p.volume,"open":p.price_open,"current":p.price_current,
                    "sl":p.sl,"tp":p.tp,"profit":round(p.profit,2),"magic":p.magic,"comment":p.comment})
    return out

def place_order(symbol,direction,volume,sl,tp,magic,comment="BOT"):
    symbol=_n(symbol) if callable(_n) else symbol.replace("/","")
    if not MT5_OK: return {"ok":False,"error":"MT5 not available"}
    side=mt5.ORDER_TYPE_BUY if direction=="buy" else mt5.ORDER_TYPE_SELL
    tick=mt5.symbol_info_tick(symbol)
    if not tick: return {"ok":False,"error":f"No tick: {symbol}"}
    price=tick.ask if direction=="buy" else tick.bid
    
    # Try all filling modes — different brokers use different modes
    filling_modes = [
        mt5.ORDER_FILLING_RETURN,  # MetaQuotes demo — most common
        mt5.ORDER_FILLING_IOC,
        mt5.ORDER_FILLING_FOK,
    ]
    
    for filling in filling_modes:
        req={
            "action":mt5.TRADE_ACTION_DEAL,"symbol":symbol,
            "volume":round(volume,2),"type":side,"price":price,
            "sl":round(sl,5),"tp":round(tp,5),"deviation":30,
            "magic":magic,"comment":comment,
            "type_time":mt5.ORDER_TIME_GTC,
            "type_filling":filling,
        }
        res=mt5.order_send(req)
        if res.retcode==mt5.TRADE_RETCODE_DONE:
            import logging
            logging.getLogger("mt5").info(f"ORDER #{res.order} {direction.upper()} {volume} {symbol} @ {price:.5f}")
            return {"ok":True,"ticket":res.order,"price":price}
        if res.retcode != 10030:  # 10030 = unsupported filling
            break
    
    import logging
    logging.getLogger("mt5").error(f"Order failed [{res.retcode}]: {res.comment}")
    return {"ok":False,"error":res.comment,"code":res.retcode}

def modify_sl(ticket, new_sl):
    if not MT5_OK: return False
    pos = mt5.positions_get(ticket=ticket)
    if not pos: return False
    res = mt5.order_send({"action":mt5.TRADE_ACTION_SLTP,"position":ticket,"sl":round(new_sl,5),"tp":pos[0].tp})
    return res.retcode == mt5.TRADE_RETCODE_DONE

def close_partial(ticket, volume):
    if not MT5_OK: return False
    pos = mt5.positions_get(ticket=ticket)
    if not pos: return False
    p = pos[0]
    side = mt5.ORDER_TYPE_SELL if p.type==0 else mt5.ORDER_TYPE_BUY
    tick = mt5.symbol_info_tick(p.symbol)
    price = tick.bid if p.type==0 else tick.ask
    res = mt5.order_send({"action":mt5.TRADE_ACTION_DEAL,"symbol":p.symbol,
                          "volume":round(volume,2),"type":side,"position":ticket,
                          "price":price,"deviation":30,"magic":p.magic,"comment":"Partial",
                          "type_time":mt5.ORDER_TIME_GTC,"type_filling":mt5.ORDER_FILLING_RETURN})
    return res.retcode == mt5.TRADE_RETCODE_DONE

def enable_symbol(symbol):
    if MT5_OK: mt5.symbol_select(_norm(symbol), True)
