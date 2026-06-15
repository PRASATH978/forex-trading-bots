"""
FIX: Unsupported filling mode error in MT5
Run this in any bot's backend folder:
  python fix_filling_mode.py

It fixes mt5_connector.py to use the correct filling mode.
"""
import os, re

files = [
    "core/mt5_connector.py",
    "mt5_connector.py",
]

fix = '''def place_order(symbol,direction,volume,sl,tp,magic,comment="BOT"):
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
'''

found = False
for fname in files:
    if not os.path.exists(fname):
        continue
    with open(fname, "r", encoding="utf-8") as f:
        content = f.read()
    
    # Replace the place_order function
    pattern = r'def place_order\(.*?\n(?=def |\Z)'
    new_content = re.sub(pattern, fix + '\n', content, flags=re.DOTALL)
    
    if new_content != content:
        with open(fname, "w", encoding="utf-8") as f:
            f.write(new_content)
        print(f"FIXED: {fname}")
        found = True
    else:
        # Simple find and replace of filling mode line
        if "ORDER_FILLING_IOC" in content or "ORDER_FILLING_FOK" in content:
            content = content.replace(
                '"type_filling":mt5.ORDER_FILLING_IOC',
                '"type_filling":mt5.ORDER_FILLING_RETURN'
            )
            content = content.replace(
                '"type_filling":mt5.ORDER_FILLING_FOK',
                '"type_filling":mt5.ORDER_FILLING_RETURN'
            )
            with open(fname, "w", encoding="utf-8") as f:
                f.write(content)
            print(f"FIXED filling mode in: {fname}")
            found = True

if not found:
    print("File not found in current folder.")
    print("Run this script inside the bot's backend folder.")
    print("Example: cd ultimate_bot\\backend && python fix_filling_mode.py")
else:
    print("\nDone! Restart server.py now.")
    print("Ctrl+C → python server.py")
