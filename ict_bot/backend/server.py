"""
ICT SILVER BULLET BOT — Server
Strategies: Silver Bullet, OTE, PDH/PDL, CBDR, AMD, Killzone, Breaker, Displacement, News Filter
Run: python server.py
"""
import sys, os, threading, time, math, logging
from datetime import datetime, date
from flask import Flask, jsonify, request, Response
from flask_cors import CORS
from flask_socketio import SocketIO
import requests as _req

sys.path.insert(0, os.path.dirname(__file__))
from utils.logger import setup as setup_log
setup_log()
log = logging.getLogger("server")

import core.mt5_connector as mt5c
from strategies.ict_signals import (ict_full_scan, get_killzone, is_silver_bullet_window,
                                     get_amd_phase, get_pdh_pdl, get_asian_range,
                                     is_news_blocked, ist_now, utc_now)
from risk import manager as risk_mgr
import telegram.alerts as tg

USD_INR = 83.5

app = Flask(__name__)
CORS(app, origins="*")
sio = SocketIO(app, cors_allowed_origins="*", async_mode="threading", logger=False, engineio_logger=False)

# ── Global state ─────────────────────────────────────────────
S = {
    "running":False,"connected_mt5":False,"connected_tg":False,
    "scan_count":0,"signals_total":0,"signals_taken":0,"signals_skipped":0,
    "last_scan":None,"last_price":{"XAUUSD":4210.0,"GBPUSD":1.273,"EURUSD":1.082,"USDJPY":149.5},
    "last_checks":{},"last_skip":"","open_positions":[],"daily_pnl":0.0,
    "account":{"balance":0,"equity":0,"profit":0,"currency":"USD"},
    "trades":[],"alerts":[],"daily_trades":0,"partial_done":set(),
    "current_killzone":None,"current_amd":"unknown","sb_active":False,"sb_name":None,
    "news_blocked":False,"news_reason":"","asian_range":None,
    "pdh":None,"pdl":None,"weekly_open":None,
    "config":{
        "mt5_login":"","mt5_password":"","mt5_server":"MetaQuotes-Demo",
        "mt5_symbol":"XAUUSD","tg_token":"","tg_chat_id":"",
        "risk_pct":1.0,"max_trades":3,"daily_limit":3.0,"weekly_limit":5.0,
        "min_rr":2.0,"high_conf_rr":3.0,"ote_rr":5.0,"partial_close":50,"trail_pips":15,
        "sl_buffer_pips":3,"scan_interval":30,"session_filter":"killzone",
        "account_balance_inr":83000,"demo_mode":True,
        "pairs":{"XAUUSD":True,"GBPUSD":True,"EURUSD":True,"USDJPY":True},
    },
    "strategy":{
        "SILVER_BULLET_1_START":[2,0],"SILVER_BULLET_1_END":[3,0],
        "SILVER_BULLET_2_START":[7,0],"SILVER_BULLET_2_END":[8,0],
        "SILVER_BULLET_3_START":[13,0],"SILVER_BULLET_3_END":[14,0],
        "LONDON_KILLZONE_START":[7,0],"LONDON_KILLZONE_END":[9,30],
        "NY_KILLZONE_START":[12,0],"NY_KILLZONE_END":[14,0],
        "GOLD_KILLZONE_START":[7,0],"GOLD_KILLZONE_END":[8,30],
        "ASIAN_START":[0,0],"ASIAN_END":[5,0],
        "USE_AMD":True,"USE_CBDR":True,"USE_PDH_PDL":True,"USE_OTE":True,
        "USE_SILVER_BULLET":True,"SB_FVG_MIN_PIPS":3,
        "USE_NEWS_FILTER":True,"NEWS_BLOCK_MINS":30,
        "USE_BREAKER":True,"USE_DISPLACEMENT":True,"DISPLACEMENT_MULT":2.5,
        "USE_HTF_BIAS":True,"HTF_LOOKBACK":20,"USE_WEEKLY_OPEN":True,
        "OTE_FIB_LOW":0.62,"OTE_FIB_HIGH":0.79,"OTE_ENTRY_FIB":0.705,
        "PDH_PDL_BUFFER_PIPS":5,"SL_BUFFER_PIPS":3,
        "MIN_CONFLUENCES":3,"HIGH_CONF_COUNT":5,
    },
    "pair_config":{
        "XAUUSD":{"pip":0.1,"pip_val":10.0,"min_lot":0.01,"max_lot":5.0,"spread_max":50,"magic":20001,"digits":2},
        "GBPUSD":{"pip":0.0001,"pip_val":10.0,"min_lot":0.01,"max_lot":10.0,"spread_max":20,"magic":20002,"digits":5},
        "EURUSD":{"pip":0.0001,"pip_val":10.0,"min_lot":0.01,"max_lot":10.0,"spread_max":15,"magic":20003,"digits":5},
        "USDJPY":{"pip":0.01,"pip_val":9.5,"min_lot":0.01,"max_lot":10.0,"spread_max":20,"magic":20004,"digits":3},
    },
}
bot_thread = None

# ── Helpers ──────────────────────────────────────────────────
def add_alert(t, m):
    S["alerts"].append({"type":t,"msg":m,"time":datetime.now().strftime("%H:%M:%S")})
    if len(S["alerts"])>300: S["alerts"]=S["alerts"][-300:]

def push():
    sio.emit("update",{
        "running":S["running"],"connected_mt5":S["connected_mt5"],"connected_tg":S["connected_tg"],
        "scan_count":S["scan_count"],"signals_total":S["signals_total"],
        "signals_taken":S["signals_taken"],"signals_skipped":S["signals_skipped"],
        "last_scan":S["last_scan"],"last_price":S["last_price"],
        "last_checks":S["last_checks"],"last_skip":S["last_skip"],
        "open_positions":S["open_positions"],"daily_pnl":S["daily_pnl"],
        "account":S["account"],"trades":S["trades"][-30:],
        "alerts":S["alerts"][-20:],"daily_trades":S["daily_trades"],
        "current_killzone":S["current_killzone"],"current_amd":S["current_amd"],
        "sb_active":S["sb_active"],"sb_name":S["sb_name"],
        "news_blocked":S["news_blocked"],"news_reason":S["news_reason"],
        "asian_range":S["asian_range"],"pdh":S["pdh"],"pdl":S["pdl"],
    })

def _send_tg(msg):
    cfg=S["config"]
    tg.send(cfg.get("tg_token",""),cfg.get("tg_chat_id",""),msg)

# ── Position management ───────────────────────────────────────
def manage_positions():
    positions = mt5c.get_positions()
    S["open_positions"] = positions
    cfg=S["config"]; pc=S["pair_config"]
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
                msg=f"Partial close #{ticket} {sym} {vol}lots @ {cur:.2f} | SL→BE"
                add_alert("trade",msg)
                tg.partial_alert(cfg.get("tg_token",""),cfg.get("tg_chat_id",""),sym,ticket,vol,cur)
                log.info(msg)
        if ticket in S["partial_done"]:
            new_sl=risk_mgr.trail_sl(pos,cur,cfg.get("trail_pips",15),pc)
            if new_sl:
                mt5c.modify_sl(ticket,new_sl)
                log.info(f"Trail #{ticket} → {new_sl:.2f}")

def execute_signal(signal):
    cfg=S["config"]; pc=S["pair_config"]; sym=signal["symbol"]
    if S["daily_trades"]>=cfg.get("max_trades",3):
        add_alert("warn","Max daily trades"); return False
    existing=[p for p in S["open_positions"] if p["symbol"]==sym]
    if existing: add_alert("info",f"Already open: {sym}"); return False
    acct=mt5c.get_account()
    if acct and acct["profit"]<0:
        loss_pct=abs(acct["profit"]/acct["balance"])*100 if acct["balance"]>0 else 0
        if loss_pct>=cfg.get("daily_limit",3.0):
            add_alert("error",f"Daily limit hit: -{loss_pct:.1f}%"); S["running"]=False; return False
    bal_usd=acct["balance"] if acct else cfg.get("account_balance_inr",83000)/USD_INR
    lot=risk_mgr.calc_lot(sym,bal_usd,cfg.get("risk_pct",1.0),signal["sl_pips"],pc)
    magic=pc.get(sym,{}).get("magic",99999)
    res=mt5c.place_order(sym,signal["direction"],lot,signal["sl"],signal["tp"],magic,
                         f"ICT_{signal['confluences']}c")
    if not res["ok"]:
        add_alert("error",f"Order failed [{sym}]: {res.get('error','?')}"); return False
    rs=risk_mgr.risk_summary(sym,lot,signal["sl_pips"],signal["rr"],bal_usd,pc)
    now=datetime.now()
    trade={"id":res["ticket"],"ticket":res["ticket"],"date":now.date().isoformat(),
           "time":now.strftime("%H:%M:%S"),"symbol":sym,"setup":signal["setup"],
           "direction":signal["direction"].upper(),"entry":round(res["price"],2),
           "sl":signal["sl"],"tp":signal["tp"],"lot":lot,"rr":signal["rr"],
           "sl_pips":signal["sl_pips"],"confluences":signal["confluences"],
           "conf_details":signal.get("conf_details",[]),"killzone":signal.get("killzone",""),
           "amd":signal.get("amd_phase",""),"sb":signal.get("sb_active",False),
           "result":"open","pnl_inr":0,"risk_inr":rs["risk_inr"],"tp_inr":rs["tp_inr"],
           "notes":" | ".join(signal.get("conf_details",[])),"source":"bot"}
    S["trades"].append(trade); S["daily_trades"]+=1
    msg=f"{'LONG↑' if signal['direction']=='buy' else 'SHORT↓'} {sym} @ ${res['price']:.2f} | Risk ₹{rs['risk_inr']:,.0f} | TP +₹{rs['tp_inr']:,.0f}"
    add_alert("trade",msg)
    tg.trade_alert(cfg.get("tg_token",""),cfg.get("tg_chat_id",""),signal,res["ticket"],res["price"],rs["risk_inr"],rs["tp_inr"])
    log.info(f"TRADE #{res['ticket']} {sym} {signal['direction'].upper()} {lot}lots")
    return True

# ── Bot loop ─────────────────────────────────────────────────
def bot_loop():
    cfg=S["config"]
    log.info("ICT Bot started")
    add_alert("info","ICT Silver Bullet Bot started")
    acct=mt5c.get_account()
    if acct:
        active=[p for p,en in cfg.get("pairs",{}).items() if en]
        tg.started(cfg.get("tg_token",""),cfg.get("tg_chat_id",""),active,acct["balance"])
    push()
    while S["running"]:
        try:
            acct=mt5c.get_account()
            if acct: S["account"].update(acct); S["daily_pnl"]=acct["profit"]*USD_INR
            manage_positions()
            # Update context
            strat=S["strategy"]
            S["current_killzone"]=get_killzone(strat)
            S["current_amd"]=get_amd_phase(strat)
            sb_act,sb_nm=is_silver_bullet_window(strat)
            S["sb_active"]=sb_act; S["sb_name"]=sb_nm
            nb,nr=is_news_blocked(strat.get("NEWS_BLOCK_MINS",30))
            S["news_blocked"]=nb; S["news_reason"]=nr or ""
            active=[p for p,en in cfg.get("pairs",{}).items() if en]
            for sym in active:
                if not S["running"]: break
                S["scan_count"]+=1; S["last_scan"]=datetime.now().strftime("%H:%M:%S")
                try:
                    signal,checks,skip=ict_full_scan(sym,S,mt5c.get_ohlcv,mt5c.get_tick)
                    S["last_checks"]=checks
                    tick=mt5c.get_tick(sym)
                    if tick: S["last_price"][sym]=round(tick["mid"],S["pair_config"].get(sym,{}).get("digits",2))
                    if signal:
                        S["signals_total"]+=1; S["signals_taken"]+=1; S["last_skip"]=""
                        execute_signal(signal)
                    else:
                        S["signals_total"]+=1; S["signals_skipped"]+=1; S["last_skip"]=skip
                        log.info(f"{sym}: {skip}")
                except Exception as e:
                    log.error(f"Scan [{sym}]: {e}"); S["last_skip"]=str(e)[:50]
            push()
            iv=cfg.get("scan_interval",30)
            for _ in range(iv):
                if not S["running"]: break
                time.sleep(1)
        except Exception as e:
            log.error(f"Loop: {e}"); add_alert("error",str(e)[:200]); time.sleep(30)
    S["running"]=False; add_alert("info","Bot stopped")
    pnl=S["account"].get("profit",0)*USD_INR
    tg.stopped(cfg.get("tg_token",""),cfg.get("tg_chat_id",""),pnl)
    push()

# ── API routes ───────────────────────────────────────────────
@app.route("/api/config",methods=["GET"])
def get_config(): return jsonify(S["config"])

@app.route("/api/config",methods=["POST"])
def save_config(): S["config"].update(request.json or {}); return jsonify({"ok":True})

@app.route("/api/strategy",methods=["GET"])
def get_strat(): return jsonify(S["strategy"])

@app.route("/api/strategy",methods=["POST"])
def save_strat(): S["strategy"].update(request.json or {}); return jsonify({"ok":True})

@app.route("/api/bot/start",methods=["POST"])
def start_bot():
    global bot_thread
    if S["running"]: return jsonify({"ok":False,"msg":"Already running"})
    if not S["connected_mt5"]: return jsonify({"ok":False,"msg":"Connect MT5 first"})
    S["running"]=True; S["daily_trades"]=0
    bot_thread=threading.Thread(target=bot_loop,daemon=True); bot_thread.start()
    return jsonify({"ok":True})

@app.route("/api/bot/stop",methods=["POST"])
def stop_bot(): S["running"]=False; return jsonify({"ok":True})

@app.route("/api/bot/status",methods=["GET"])
def bot_status():
    return jsonify({k:S[k] for k in ["running","connected_mt5","connected_tg","scan_count",
        "signals_total","signals_taken","signals_skipped","last_scan","last_price",
        "last_checks","last_skip","open_positions","daily_pnl","account","daily_trades",
        "current_killzone","current_amd","sb_active","sb_name","news_blocked","news_reason",
        "asian_range","pdh","pdl"]})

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
        "last_price":S["last_price"],"account":acct,"open_positions":S["open_positions"]})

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
def export_csv():
    import csv,io
    buf=io.StringIO(); w=csv.writer(buf)
    w.writerow(["Date","Time","Symbol","Setup","Dir","Entry","SL","TP","Lot","RR","SL_Pips","Confluences","Killzone","AMD","SB","Result","PnL_INR","Risk_INR","TP_INR","Ticket","Notes"])
    for t in S["trades"]:
        w.writerow([t.get(k,"") for k in ["date","time","symbol","setup","direction","entry","sl","tp","lot","rr","sl_pips","confluences","killzone","amd","sb","result","pnl_inr","risk_inr","tp_inr","ticket","notes"]])
    return Response(buf.getvalue(),mimetype="text/csv",headers={"Content-Disposition":"attachment;filename=ict_trades.csv"})

@app.route("/api/alerts")
def get_alerts(): return jsonify(S["alerts"][-50:])

@app.route("/api/positions")
def get_positions(): return jsonify(mt5c.get_positions() if S["connected_mt5"] else [])

@app.route("/api/positions/<int:ticket>/close",methods=["POST"])
def close_pos(ticket):
    positions=mt5c.get_positions()
    pos=next((p for p in positions if p["ticket"]==ticket),None)
    if not pos: return jsonify({"ok":False,"error":"Not found"})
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
                    json={"chat_id":chat_id,"text":"✅ *ICT Silver Bullet Bot* — Telegram connected!","parse_mode":"Markdown"},timeout=10)
        d=r.json()
        if d.get("ok"): S["connected_tg"]=True; S["config"].update({"tg_token":token,"tg_chat_id":chat_id})
        return jsonify({"ok":d.get("ok",False),"error":d.get("description","")})
    except Exception as e: return jsonify({"ok":False,"error":str(e)})

@sio.on("connect")
def on_connect(): push()

if __name__=="__main__":
    print("\n"+"="*50)
    print("  ICT SILVER BULLET BOT — Server")
    print("  API:  http://localhost:5001/api")
    print("  Open: http://localhost:3001")
    print("="*50+"\n")
    sio.run(app,host="0.0.0.0",port=5001,debug=False,use_reloader=False)
