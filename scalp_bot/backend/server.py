"""
SCALP PRO BOT — Server
4 Strategies: EMA Scalp + RSI+EMA + London Breakout + SMC Fast
Port: 5002
Dashboard: http://localhost:3002
"""
import sys,os,threading,time,math,logging
from datetime import datetime,date
from flask import Flask,jsonify,request,Response
from flask_cors import CORS
from flask_socketio import SocketIO
import requests as _req

sys.path.insert(0,os.path.dirname(__file__))
from utils.logger import setup as setup_log
setup_log()
log=logging.getLogger("server")

import core.mt5_connector as mt5c
from strategies.all_strategies import scan_all, get_indicators
from risk import manager as risk_mgr
import telegram.alerts as tg
from config.settings import Config

USD_INR=83.5
app=Flask(__name__)
CORS(app,origins="*")
sio=SocketIO(app,cors_allowed_origins="*",async_mode="threading",logger=False,engineio_logger=False)

# ── State ────────────────────────────────────────────────────
S={
    "running":False,"connected_mt5":False,"connected_tg":False,
    "scan_count":0,"signals_total":0,"signals_taken":0,"signals_skipped":0,
    "last_scan":None,"last_price":{"XAUUSD":4300.0,"GBPUSD":1.274,"EURUSD":1.082,"USDJPY":149.5},
    "last_skip":"","open_positions":[],"daily_pnl":0.0,
    "account":{"balance":0,"equity":0,"profit":0},
    "trades":[],"alerts":[],"daily_trades":0,"partial_done":set(),
    "indicators":{},  # Per pair indicator values
    "strategy_stats":{  # Win/loss per strategy
        "EMA Scalp":    {"taken":0,"wins":0,"losses":0},
        "RSI+EMA":      {"taken":0,"wins":0,"losses":0},
        "London Breakout":{"taken":0,"wins":0,"losses":0},
        "SMC Fast":     {"taken":0,"wins":0,"losses":0},
    },
    "config":{
        "mt5_login":"","mt5_password":"","mt5_server":"MetaQuotes-Demo",
        "tg_token":"","tg_chat_id":"",
        "risk_pct":1.0,"max_trades":15,"daily_limit":3.0,
        "min_rr":1.5,"partial_close":50,"trail_pips":10,
        "scan_interval":15,"account_balance_inr":83000,
        "pairs":{"XAUUSD":True,"GBPUSD":True,"EURUSD":True,"USDJPY":True},
        "strategies":{"EMA_SCALP":True,"RSI_EMA":True,"LONDON_BREAKOUT":True,"SMC_FAST":True},
    },
}
bot_thread=None

def add_alert(t,m):
    S["alerts"].append({"type":t,"msg":m,"time":datetime.now().strftime("%H:%M:%S")})
    if len(S["alerts"])>300: S["alerts"]=S["alerts"][-300:]

def push():
    sio.emit("update",{
        "running":S["running"],"connected_mt5":S["connected_mt5"],"connected_tg":S["connected_tg"],
        "scan_count":S["scan_count"],"signals_total":S["signals_total"],
        "signals_taken":S["signals_taken"],"signals_skipped":S["signals_skipped"],
        "last_scan":S["last_scan"],"last_price":S["last_price"],"last_skip":S["last_skip"],
        "open_positions":S["open_positions"],"daily_pnl":S["daily_pnl"],
        "account":S["account"],"trades":S["trades"][-30:],"alerts":S["alerts"][-20:],
        "daily_trades":S["daily_trades"],"indicators":S["indicators"],
        "strategy_stats":S["strategy_stats"],
    })

def _tg(msg):
    cfg=S["config"]
    tg.send(cfg.get("tg_token",""),cfg.get("tg_chat_id",""),msg)

# ── Position management ───────────────────────────────────────
def manage_positions():
    positions=mt5c.get_positions()
    S["open_positions"]=positions
    cfg=S["config"]; pc=Config.PAIR_CONFIG
    for pos in positions:
        sym=pos["symbol"]; ticket=pos["ticket"]
        tick=mt5c.get_tick(sym)
        if not tick: continue
        cur=tick["mid"]
        if ticket not in S["partial_done"] and risk_mgr.at_rr1(pos):
            vol=risk_mgr.partial_vol(pos["volume"],cfg.get("partial_close",50),pc,sym)
            if mt5c.close_partial(ticket,vol):
                S["partial_done"].add(ticket)
                mt5c.modify_sl(ticket,pos["open"])
                msg=f"Partial close #{ticket} {sym} {vol}lots @ {cur:.5f}"
                add_alert("trade",msg)
                tg.partial_alert(cfg.get("tg_token",""),cfg.get("tg_chat_id",""),sym,ticket,vol,cur)
        if ticket in S["partial_done"]:
            new_sl=risk_mgr.trail_sl(pos,cur,cfg.get("trail_pips",10),pc)
            if new_sl:
                mt5c.modify_sl(ticket,new_sl)

def execute_signal(signal):
    cfg=S["config"]; pc=Config.PAIR_CONFIG; sym=signal["symbol"]
    if S["daily_trades"]>=cfg.get("max_trades",15):
        return False,"Max daily trades"
    # Check same strategy already open on this pair
    strat_comment=signal["strategy"][:6]
    existing=[p for p in S["open_positions"] if p["symbol"]==sym and strat_comment in p.get("comment","")]
    if existing: return False,"Already open same strategy"
    acct=mt5c.get_account()
    if acct and acct["profit"]<0:
        lp=abs(acct["profit"]/acct["balance"])*100 if acct["balance"]>0 else 0
        if lp>=cfg.get("daily_limit",3.0):
            S["running"]=False; return False,"Daily limit"
    bal_usd=acct["balance"] if acct else cfg.get("account_balance_inr",83000)/USD_INR
    lot=risk_mgr.calc_lot(sym,bal_usd,cfg.get("risk_pct",1.0),signal["sl_pips"],pc)
    magic=pc.get(sym,{}).get("magic",99999)
    res=mt5c.place_order(sym,signal["direction"],lot,signal["sl"],signal["tp"],
                         magic,f"{signal['strategy'][:6]}_{signal['confluences']}c")
    if not res["ok"]: return False,res.get("error","?")
    risk_usd=(signal["sl_pips"]*lot*pc.get(sym,{}).get("pip_val",10.0))
    risk_inr=round(risk_usd*USD_INR,0); tp_inr=round(risk_usd*signal["rr"]*USD_INR,0)
    now=datetime.now()
    trade={
        "id":res["ticket"],"ticket":res["ticket"],
        "date":now.date().isoformat(),"time":now.strftime("%H:%M:%S"),
        "symbol":sym,"strategy":signal["strategy"],
        "direction":signal["direction"].upper(),
        "entry":round(res["price"],5),"sl":signal["sl"],"tp":signal["tp"],
        "lot":lot,"rr":signal["rr"],"sl_pips":signal["sl_pips"],
        "confluences":signal["confluences"],"result":"open",
        "pnl_inr":0,"risk_inr":risk_inr,"tp_inr":tp_inr,
        "notes":" | ".join(signal.get("details",[])),"source":"bot",
    }
    S["trades"].append(trade)
    S["daily_trades"]+=1
    S["strategy_stats"][signal["strategy"]]["taken"]+=1
    add_alert("trade",f"{signal['strategy']} {'LONG↑' if signal['direction']=='buy' else 'SHORT↓'} {sym} @ ${res['price']:.5f} | ₹{risk_inr:,.0f} risk")
    tg.trade_alert(cfg.get("tg_token",""),cfg.get("tg_chat_id",""),signal,res["ticket"],res["price"],risk_inr,tp_inr)
    log.info(f"TRADE #{res['ticket']} {signal['strategy']} {sym} {signal['direction'].upper()} {lot}lots")
    return True,""

# ── Bot loop ─────────────────────────────────────────────────
def bot_loop():
    cfg=S["config"]
    log.info("Scalp Pro Bot started")
    add_alert("info","Scalp Pro Bot started — 4 strategies active")
    acct=mt5c.get_account()
    if acct:
        active=[p for p,en in cfg.get("pairs",{}).items() if en]
        strats=cfg.get("strategies",{})
        tg.started(cfg.get("tg_token",""),cfg.get("tg_chat_id",""),active,strats,acct["balance"])
    push()

    while S["running"]:
        try:
            acct=mt5c.get_account()
            if acct: S["account"].update(acct); S["daily_pnl"]=acct["profit"]*USD_INR
            manage_positions()

            # Update Config with current settings
            cfg=S["config"]
            Config.RISK_PCT=cfg.get("risk_pct",1.0)
            Config.MAX_TRADES_DAY=cfg.get("max_trades",15)
            Config.STRATEGIES=cfg.get("strategies",Config.STRATEGIES)

            active=[p for p,en in cfg.get("pairs",{}).items() if en]
            for sym in active:
                if not S["running"]: break
                S["scan_count"]+=1
                S["last_scan"]=datetime.now().strftime("%H:%M:%S")

                try:
                    # Get indicators for display
                    inds=get_indicators(sym,mt5c.get_ohlcv)
                    if inds: S["indicators"][sym]=inds

                    # Update price
                    tick=mt5c.get_tick(sym)
                    if tick: S["last_price"][sym]=round(tick["mid"],Config.PAIR_CONFIG.get(sym,{}).get("digits",5))

                    # Run all strategies
                    signals,skip=scan_all(sym,mt5c.get_ohlcv,mt5c.get_tick,Config)
                    S["signals_total"]+=1
                    S["last_skip"]=skip

                    if signals:
                        S["signals_taken"]+=len(signals)
                        for sig in signals:
                            ok,reason=execute_signal(sig)
                            if not ok: log.info(f"Signal skipped [{sym}]: {reason}")
                    else:
                        S["signals_skipped"]+=1

                except Exception as e:
                    log.error(f"Scan [{sym}]: {e}")

            push()
            iv=cfg.get("scan_interval",15)
            for _ in range(iv):
                if not S["running"]: break
                time.sleep(1)

        except Exception as e:
            log.error(f"Loop: {e}"); add_alert("error",str(e)[:200]); time.sleep(15)

    S["running"]=False
    add_alert("info","Bot stopped")
    pnl=S["account"].get("profit",0)*USD_INR
    tg.stopped(cfg.get("tg_token",""),cfg.get("tg_chat_id",""),pnl)
    push()

# ── API routes ───────────────────────────────────────────────
@app.route("/api/config",methods=["GET"])
def get_cfg(): return jsonify(S["config"])

@app.route("/api/config",methods=["POST"])
def save_cfg(): S["config"].update(request.json or {}); return jsonify({"ok":True})

@app.route("/api/bot/start",methods=["POST"])
def start():
    global bot_thread
    if S["running"]: return jsonify({"ok":False,"msg":"Already running"})
    if not S["connected_mt5"]: return jsonify({"ok":False,"msg":"Connect MT5 first"})
    S["running"]=True; S["daily_trades"]=0
    bot_thread=threading.Thread(target=bot_loop,daemon=True); bot_thread.start()
    return jsonify({"ok":True})

@app.route("/api/bot/stop",methods=["POST"])
def stop(): S["running"]=False; return jsonify({"ok":True})

@app.route("/api/bot/status",methods=["GET"])
def status():
    return jsonify({k:S[k] for k in ["running","connected_mt5","connected_tg","scan_count",
        "signals_total","signals_taken","signals_skipped","last_scan","last_price","last_skip",
        "open_positions","daily_pnl","account","daily_trades","indicators","strategy_stats"]})

@app.route("/api/dashboard",methods=["GET"])
def dashboard():
    trades=S["trades"]
    closed=[t for t in trades if t["result"] in ("win","loss","be")]
    wins=[t for t in closed if t["result"]=="win"]
    losses=[t for t in closed if t["result"]=="loss"]
    total_pnl=sum(t.get("pnl_inr",0) for t in trades)
    bal_inr=S["config"].get("account_balance_inr",83000)
    acct=S["account"]
    if acct.get("balance",0)>0: bal_inr=acct["balance"]*USD_INR
    wr=round(len(wins)/len(closed)*100,1) if closed else None
    ws=sum(t["pnl_inr"] for t in wins); ls=abs(sum(t["pnl_inr"] for t in losses))
    pf=round(ws/ls,2) if ls>0 else None
    eq=[bal_inr]+[bal_inr+sum(t.get("pnl_inr",0) for t in trades[:i+1]) for i in range(len(trades))]
    return jsonify({"balance":bal_inr,"equity":bal_inr+total_pnl,"total_pnl":total_pnl,
        "total_pnl_pct":round(total_pnl/bal_inr*100,2) if bal_inr else 0,
        "win_rate":wr,"profit_factor":pf,"total_trades":len(trades),
        "wins":len(wins),"losses":len(losses),"equity_curve":eq,
        "scan_count":S["scan_count"],"bot_running":S["running"],
        "last_price":S["last_price"],"account":acct,"open_positions":S["open_positions"],
        "strategy_stats":S["strategy_stats"]})

@app.route("/api/trades",methods=["GET"])
def get_trades(): return jsonify(S["trades"])

@app.route("/api/trades",methods=["POST"])
def add_trade():
    t=request.json or {}; t["id"]=int(time.time()*1000); t["source"]="manual"
    S["trades"].append(t); push(); return jsonify(t),201

@app.route("/api/trades/<int:tid>",methods=["DELETE"])
def del_trade(tid):
    S["trades"]=[t for t in S["trades"] if t.get("id")!=tid]; return jsonify({"ok":True})

@app.route("/api/trades/export")
def export():
    import csv,io
    buf=io.StringIO(); w=csv.writer(buf)
    w.writerow(["Date","Time","Symbol","Strategy","Dir","Entry","SL","TP","Lot","RR","SL_Pips","Result","PnL_INR","Risk_INR","Ticket","Notes"])
    for t in S["trades"]:
        w.writerow([t.get(k,"") for k in ["date","time","symbol","strategy","direction","entry","sl","tp","lot","rr","sl_pips","result","pnl_inr","risk_inr","ticket","notes"]])
    return Response(buf.getvalue(),mimetype="text/csv",headers={"Content-Disposition":"attachment;filename=scalp_trades.csv"})

@app.route("/api/alerts")
def get_alerts(): return jsonify(S["alerts"][-50:])

@app.route("/api/positions")
def get_pos(): return jsonify(mt5c.get_positions() if S["connected_mt5"] else [])

@app.route("/api/positions/<int:ticket>/close",methods=["POST"])
def close_pos(ticket):
    positions=mt5c.get_positions()
    pos=next((p for p in positions if p["ticket"]==ticket),None)
    if not pos: return jsonify({"ok":False})
    ok=mt5c.close_partial(ticket,pos["volume"])
    if ok: add_alert("info",f"Closed #{ticket}")
    return jsonify({"ok":ok})

@app.route("/api/mt5/test",methods=["POST"])
def test_mt5():
    data=request.json or {}
    if not data.get("login") or not data.get("password"):
        return jsonify({"ok":False,"error":"Enter account number and password"})
    ok,result=mt5c.login(data["login"],data["password"],data.get("server","MetaQuotes-Demo"))
    if ok:
        S["connected_mt5"]=True; S["account"].update(result)
        S["config"].update({"mt5_login":str(data["login"]),"mt5_password":data["password"],"mt5_server":data.get("server","")})
        for sym,en in S["config"].get("pairs",{}).items():
            if en: mt5c.enable_symbol(sym)
        return jsonify({"ok":True,**result})
    return jsonify({"ok":False,"error":str(result)})

@app.route("/api/telegram/test",methods=["POST"])
def test_tg():
    data=request.json or {}
    token=data.get("token",""); chat_id=data.get("chat_id","")
    if not token or not chat_id: return jsonify({"ok":False,"error":"Enter token and chat ID"})
    try:
        r=_req.post(f"https://api.telegram.org/bot{token}/sendMessage",
                    json={"chat_id":chat_id,"text":"✅ *Scalp Pro Bot* — Connected! 4 strategies ready.","parse_mode":"Markdown"},timeout=10)
        d=r.json()
        if d.get("ok"): S["connected_tg"]=True; S["config"].update({"tg_token":token,"tg_chat_id":chat_id})
        return jsonify({"ok":d.get("ok",False),"error":d.get("description","")})
    except Exception as e: return jsonify({"ok":False,"error":str(e)})

@sio.on("connect")
def on_connect(): push()

if __name__=="__main__":
    print("\n"+"="*50)
    print("  SCALP PRO BOT — 4 Strategies")
    print("  API:  http://localhost:5002/api")
    print("  Open: http://localhost:3002")
    print("="*50+"\n")
    sio.run(app,host="0.0.0.0",port=5002,debug=False,use_reloader=False)
