"""
SMC PRO BOT — Flask Server
Run: python server.py
Frontend: http://localhost:3000
API:      http://localhost:5000/api
"""
import sys, os, threading, time, math, logging
from datetime import datetime, date
from flask import Flask, jsonify, request, Response
from flask_cors import CORS
from flask_socketio import SocketIO

sys.path.insert(0, os.path.dirname(__file__))
from utils.logger import setup as setup_log
setup_log()
log = logging.getLogger("server")

import core.mt5_connector as mt5c
from strategies.signals import full_scan
from risk import manager as risk_mgr
import telegram.alerts as tg
import requests as _req

USD_INR = 83.5

app = Flask(__name__)
CORS(app, origins="*")
sio  = SocketIO(app, cors_allowed_origins="*", async_mode="threading", logger=False, engineio_logger=False)

# ════════════════════════════════════════════════════════════
# GLOBAL STATE
# ════════════════════════════════════════════════════════════
STATE = {
    "running":        False,
    "connected_mt5":  False,
    "connected_tg":   False,
    "scan_count":     0,
    "signals_total":  0,
    "signals_taken":  0,
    "signals_skipped":0,
    "last_scan":      None,
    "last_price":     {"XAUUSD":4210.0,"GBPUSD":1.273,"EURUSD":1.082,"USDJPY":149.5},
    "last_checks":    {},
    "last_skip":      "",
    "open_positions": [],
    "daily_pnl":      0.0,
    "account":        {"balance":0,"equity":0,"profit":0,"currency":"USD"},
    "trades":         [],
    "alerts":         [],
    "scan_logs":      [],
    "daily_trades":   0,
    "partial_done":   set(),
    "config": {
        "mt5_login":"","mt5_password":"","mt5_server":"MetaQuotes-Demo",
        "mt5_symbol":"XAUUSD","tg_token":"","tg_chat_id":"",
        "risk_pct":1.0,"max_trades":3,"daily_limit":3.0,"weekly_limit":5.0,
        "min_rr":2.0,"high_conf_rr":3.0,"partial_close":50,"trail_pips":15,
        "sl_buffer_pips":5,"scan_interval":30,"session_filter":"both",
        "account_balance_inr":100000,"demo_mode":True,
        "pairs":{"XAUUSD":True,"GBPUSD":True,"EURUSD":True,"USDJPY":True},
    },
    "strategy": {
        "USE_DAILY_BIAS":True,"USE_H4_BIAS":True,"SKIP_RANGING":True,
        "USE_ZONE_FILTER":True,"ZONE_MIDPOINT":50,
        "USE_SWEEP":True,"WICK_RATIO":0.6,"SWEEP_LOOKBACK":5,
        "USE_OB":True,"OB_LOOKBACK":50,"OB_MIN_MOVE":15,"OB_BUFFER":3,
        "USE_FVG":True,"FVG_MIN_GAP":5,"REQUIRE_BOTH":False,
        "USE_CHOCH":True,"USE_BOS":True,"LTF_TF":"M15","CONFIRM_LOOKBACK":10,
        "USE_FIBONACCI":True,"USE_ROUND_NUMBERS":True,
        "MIN_CONFLUENCES":3,"HIGH_CONF_COUNT":4,
        "HTF_LOOKBACK":20,"EQUAL_HIGHS_LOWS":True,
    },
    "pair_config": {
        "XAUUSD": {"pip":0.1,"pip_val":10.0,"min_lot":0.01,"max_lot":5.0,"spread_max":50,"magic":10001,"digits":2},
        "XAUUSD":  {"pip":0.1,"pip_val":10.0,"min_lot":0.01,"max_lot":5.0,"spread_max":50,"magic":10001,"digits":2},
        "GBPUSD":  {"pip":0.0001,"pip_val":10.0,"min_lot":0.01,"max_lot":10.0,"spread_max":20,"magic":10002,"digits":5},
        "EURUSD":  {"pip":0.0001,"pip_val":10.0,"min_lot":0.01,"max_lot":10.0,"spread_max":15,"magic":10003,"digits":5},
        "USDJPY":  {"pip":0.01,"pip_val":9.5,"min_lot":0.01,"max_lot":10.0,"spread_max":20,"magic":10004,"digits":3},
    },
}

bot_thread = None

# ════════════════════════════════════════════════════════════
# HELPERS
# ════════════════════════════════════════════════════════════
def add_alert(atype, msg):
    STATE["alerts"].append({"type":atype,"msg":msg,"time":datetime.now().strftime("%H:%M:%S")})
    if len(STATE["alerts"])>300: STATE["alerts"]=STATE["alerts"][-300:]

def add_scan_log(symbol, passed, skip, checks):
    STATE["scan_logs"].append({"time":datetime.now().strftime("%H:%M:%S"),
        "symbol":symbol,"passed":passed,"skip":skip,"checks":checks})
    if len(STATE["scan_logs"])>200: STATE["scan_logs"]=STATE["scan_logs"][-200:]

def push():
    sio.emit("update", {
        "running":STATE["running"],"connected_mt5":STATE["connected_mt5"],
        "connected_tg":STATE["connected_tg"],"scan_count":STATE["scan_count"],
        "signals_total":STATE["signals_total"],"signals_taken":STATE["signals_taken"],
        "signals_skipped":STATE["signals_skipped"],"last_scan":STATE["last_scan"],
        "last_price":STATE["last_price"],"last_checks":STATE["last_checks"],
        "last_skip":STATE["last_skip"],"open_positions":STATE["open_positions"],
        "daily_pnl":STATE["daily_pnl"],"account":STATE["account"],
        "trades":STATE["trades"][-30:],"alerts":STATE["alerts"][-20:],
        "daily_trades":STATE["daily_trades"],
    })

def _send_tg(msg):
    cfg = STATE["config"]
    tg.send(cfg.get("tg_token",""), cfg.get("tg_chat_id",""), msg)

# ════════════════════════════════════════════════════════════
# BOT ENGINE
# ════════════════════════════════════════════════════════════
def manage_positions():
    positions = mt5c.get_positions()
    STATE["open_positions"] = positions
    cfg = STATE["config"]
    pc  = STATE["pair_config"]
    for pos in positions:
        sym    = pos["symbol"]
        ticket = pos["ticket"]
        tick   = mt5c.get_tick(sym)
        if not tick: continue
        cur = tick["mid"]
        # Partial close at 1:1
        if ticket not in STATE["partial_done"] and risk_mgr.at_rr1(pos, cur):
            vol = risk_mgr.partial_close_volume(pos["volume"], cfg.get("partial_close",50), pc, sym)
            if mt5c.close_partial(ticket, vol):
                STATE["partial_done"].add(ticket)
                mt5c.modify_sl(ticket, pos["open"])
                msg = f"Partial close #{ticket} {sym} {vol}lots @ ${cur:.5f} | SL→BE"
                add_alert("trade", msg)
                tg.partial_alert(cfg.get("tg_token",""), cfg.get("tg_chat_id",""), sym, ticket, vol, cur)
                log.info(msg)
        # Trail stop
        if ticket in STATE["partial_done"]:
            new_sl = risk_mgr.trail_sl(pos, cur, cfg.get("trail_pips",15), pc)
            if new_sl:
                mt5c.modify_sl(ticket, new_sl)
                add_alert("info", f"Trail #{ticket} → ${new_sl:.5f}")
                log.info(f"Trail #{ticket} {sym} SL→{new_sl:.5f}")

def execute_signal(signal):
    cfg    = STATE["config"]
    pc     = STATE["pair_config"]
    symbol = signal["symbol"]
    # Check daily limit
    if STATE["daily_trades"] >= cfg.get("max_trades",3):
        add_alert("warn","Max daily trades reached"); return False
    # Check position already exists
    existing = [p for p in STATE["open_positions"] if p["symbol"]==symbol]
    if existing:
        add_alert("info",f"Already have position on {symbol}"); return False
    # Check daily loss
    acct = mt5c.get_account()
    if acct and acct["profit"]<0:
        loss_pct = abs(acct["profit"]/acct["balance"])*100 if acct["balance"]>0 else 0
        if loss_pct >= cfg.get("daily_limit",3.0):
            add_alert("error",f"Daily loss limit {loss_pct:.1f}% — stopping")
            tg.daily_limit_hit(cfg.get("tg_token",""), cfg.get("tg_chat_id",""), loss_pct)
            STATE["running"]=False; return False
    # Lot size
    bal_usd = acct["balance"] if acct else cfg.get("account_balance_inr",100000)/USD_INR
    lot     = risk_mgr.calc_lot(symbol, bal_usd, cfg.get("risk_pct",1.0), signal["sl_pips"], pc)
    magic   = pc.get(symbol,{}).get("magic",99999)
    res     = mt5c.place_order(symbol, signal["direction"], lot, signal["sl"], signal["tp"], magic, f"SMC_{signal['confluences']}c")
    if not res["ok"]:
        add_alert("error",f"Order failed [{symbol}]: {res.get('error','?')}"); return False
    # Record trade
    rs = risk_mgr.risk_summary(symbol, lot, signal["sl_pips"], signal["rr"], bal_usd, pc)
    now = datetime.now()
    trade = {
        "id":res["ticket"],"ticket":res["ticket"],
        "date":now.date().isoformat(),"time":now.strftime("%H:%M:%S"),
        "symbol":symbol,"setup":signal["setup"],
        "direction":signal["direction"].upper(),
        "entry":round(res["price"],5),"sl":signal["sl"],"tp":signal["tp"],
        "lot":lot,"rr":signal["rr"],"sl_pips":signal["sl_pips"],
        "confluences":signal["confluences"],"conf_details":signal.get("conf_details",[]),
        "session":signal.get("session",""),"result":"open","pnl_inr":0,
        "notes":" | ".join(signal.get("conf_details",[])),
        "source":"bot","risk_inr":rs["risk_inr"],"tp_inr":rs["tp_inr"],
    }
    STATE["trades"].append(trade)
    STATE["daily_trades"] += 1
    msg = f"{'LONG↑' if signal['direction']=='buy' else 'SHORT↓'} {symbol} @ ${res['price']:.5f} | Risk ₹{rs['risk_inr']:,.0f} | TP +₹{rs['tp_inr']:,.0f}"
    add_alert("trade", msg)
    tg.trade_alert(cfg.get("tg_token",""), cfg.get("tg_chat_id",""), signal, res["ticket"], res["price"], rs["risk_inr"], rs["tp_inr"])
    log.info(f"TRADE #{res['ticket']} | {symbol} {signal['direction'].upper()} {lot}lots @ {res['price']:.5f}")
    return True

def bot_loop():
    cfg = STATE["config"]
    log.info("Bot loop started")
    add_alert("info","Bot started — scanning real MT5 data")
    # Notify Telegram
    acct = mt5c.get_account()
    if acct:
        active = [p for p,en in cfg.get("pairs",{}).items() if en]
        tg.bot_started(cfg.get("tg_token",""), cfg.get("tg_chat_id",""), active, cfg.get("risk_pct",1.0), acct["balance"])
    push()
    while STATE["running"]:
        try:
            # Update account
            acct = mt5c.get_account()
            if acct:
                STATE["account"].update(acct)
                STATE["daily_pnl"] = acct["profit"] * USD_INR
            # Manage open positions
            manage_positions()
            # Scan pairs
            active = [p for p,en in cfg.get("pairs",{}).items() if en]
            for symbol in active:
                if not STATE["running"]: break
                STATE["scan_count"] += 1
                STATE["last_scan"]   = datetime.now().strftime("%H:%M:%S")
                log.info(f"Scanning {symbol}")
                try:
                    signal, checks, skip = full_scan(symbol, STATE, mt5c.get_ohlcv, mt5c.get_tick)
                    STATE["last_checks"] = checks
                    passed = sum(checks.values())
                    # Update live price
                    tick = mt5c.get_tick(symbol)
                    if tick:
                        STATE["last_price"][symbol] = round(tick["mid"], STATE["pair_config"].get(symbol,{}).get("digits",5))
                    if signal:
                        STATE["signals_total"]  += 1
                        STATE["signals_taken"]  += 1
                        STATE["last_skip"]       = ""
                        add_scan_log(symbol, 6, "", checks)
                        execute_signal(signal)
                    else:
                        STATE["signals_total"]   += 1
                        STATE["signals_skipped"] += 1
                        STATE["last_skip"]        = skip
                        add_scan_log(symbol, passed, skip, checks)
                        log.info(f"{symbol}: {passed}/6 — {skip}")
                except Exception as e:
                    log.error(f"Scan error [{symbol}]: {e}")
                    STATE["last_checks"] = {}
                    STATE["last_skip"]   = str(e)[:50]
            push()
            iv = cfg.get("scan_interval",30)
            for _ in range(iv):
                if not STATE["running"]: break
                time.sleep(1)
        except Exception as e:
            log.error(f"Bot loop error: {e}")
            add_alert("error", str(e)[:200])
            time.sleep(30)
    STATE["running"] = False
    add_alert("info","Bot stopped")
    acct = mt5c.get_account()
    pnl  = (acct["profit"]*USD_INR) if acct else 0
    tg.bot_stopped(cfg.get("tg_token",""), cfg.get("tg_chat_id",""), pnl)
    push()

# ════════════════════════════════════════════════════════════
# REST API
# ════════════════════════════════════════════════════════════

@app.route("/api/config", methods=["GET"])
def get_config(): return jsonify(STATE["config"])

@app.route("/api/config", methods=["POST"])
def save_config():
    STATE["config"].update(request.json or {})
    return jsonify({"ok":True})

@app.route("/api/strategy", methods=["GET"])
def get_strategy(): return jsonify(STATE["strategy"])

@app.route("/api/strategy", methods=["POST"])
def save_strategy():
    STATE["strategy"].update(request.json or {})
    return jsonify({"ok":True})

@app.route("/api/bot/start", methods=["POST"])
def start_bot():
    global bot_thread
    if STATE["running"]: return jsonify({"ok":False,"msg":"Already running"})
    if not STATE["connected_mt5"]: return jsonify({"ok":False,"msg":"Connect MT5 first"})
    STATE["running"]=True; STATE["daily_trades"]=0
    bot_thread = threading.Thread(target=bot_loop, daemon=True)
    bot_thread.start()
    return jsonify({"ok":True})

@app.route("/api/bot/stop", methods=["POST"])
def stop_bot():
    STATE["running"]=False
    return jsonify({"ok":True})

@app.route("/api/bot/status", methods=["GET"])
def bot_status():
    return jsonify({k:STATE[k] for k in ["running","connected_mt5","connected_tg",
        "scan_count","signals_total","signals_taken","signals_skipped",
        "last_scan","last_price","last_checks","last_skip",
        "open_positions","daily_pnl","account","daily_trades"]})

@app.route("/api/dashboard", methods=["GET"])
def dashboard():
    trades = STATE["trades"]
    closed = [t for t in trades if t["result"] in ("win","loss","be")]
    wins   = [t for t in closed if t["result"]=="win"]
    losses = [t for t in closed if t["result"]=="loss"]
    total_pnl = sum(t.get("pnl_inr",0) for t in trades)
    bal_inr   = STATE["config"].get("account_balance_inr",100000)
    acct      = STATE["account"]
    if acct.get("balance",0)>0: bal_inr = acct["balance"]*USD_INR
    wr  = round(len(wins)/len(closed)*100,1) if closed else None
    ws  = sum(t["pnl_inr"] for t in wins)
    ls  = abs(sum(t["pnl_inr"] for t in losses))
    pf  = round(ws/ls,2) if ls>0 else None
    eq  = [bal_inr]+[bal_inr+sum(t.get("pnl_inr",0) for t in trades[:i+1]) for i in range(len(trades))]
    return jsonify({
        "balance":bal_inr,"equity":bal_inr+total_pnl,
        "total_pnl":total_pnl,"total_pnl_pct":round(total_pnl/bal_inr*100,2) if bal_inr else 0,
        "win_rate":wr,"profit_factor":pf,
        "total_trades":len(trades),"wins":len(wins),"losses":len(losses),
        "equity_curve":eq,"scan_count":STATE["scan_count"],
        "bot_running":STATE["running"],"last_price":STATE["last_price"],
        "account":acct,"open_pnl_inr":round(acct.get("profit",0)*USD_INR,0),
        "open_positions":STATE["open_positions"],
    })

@app.route("/api/trades", methods=["GET"])
def get_trades(): return jsonify(STATE["trades"])

@app.route("/api/trades", methods=["POST"])
def add_trade():
    t = request.json or {}
    t["id"] = int(time.time()*1000); t["source"]="manual"
    STATE["trades"].append(t); push()
    return jsonify(t), 201

@app.route("/api/trades/<int:tid>", methods=["DELETE"])
def del_trade(tid):
    STATE["trades"]=[t for t in STATE["trades"] if t.get("id")!=tid]
    return jsonify({"ok":True})

@app.route("/api/trades/export")
def export_csv():
    import csv,io
    buf=io.StringIO(); w=csv.writer(buf)
    w.writerow(["Date","Time","Symbol","Setup","Dir","Entry","SL","TP","Lot","RR","SL_Pips","Confluences","Session","Result","PnL_INR","Risk_INR","TP_INR","Ticket","Source","Notes"])
    for t in STATE["trades"]:
        w.writerow([t.get(k,"") for k in ["date","time","symbol","setup","direction","entry","sl","tp","lot","rr","sl_pips","confluences","session","result","pnl_inr","risk_inr","tp_inr","ticket","source","notes"]])
    return Response(buf.getvalue(),mimetype="text/csv",headers={"Content-Disposition":"attachment;filename=smc_trades.csv"})

@app.route("/api/alerts")
def get_alerts(): return jsonify(STATE["alerts"][-50:])

@app.route("/api/scanlogs")
def get_scanlogs(): return jsonify(STATE["scan_logs"][-100:])

@app.route("/api/positions")
def get_positions(): return jsonify(mt5c.get_positions() if STATE["connected_mt5"] else [])

@app.route("/api/positions/<int:ticket>/close", methods=["POST"])
def close_pos(ticket):
    positions = mt5c.get_positions()
    pos = next((p for p in positions if p["ticket"]==ticket),None)
    if not pos: return jsonify({"ok":False,"error":"Not found"})
    ok = mt5c.close_partial(ticket, pos["volume"])
    if ok: add_alert("info",f"Manually closed #{ticket}")
    return jsonify({"ok":ok})

@app.route("/api/mt5/test", methods=["POST"])
def test_mt5():
    data = request.json or {}
    login_id = data.get("login","")
    password = data.get("password","")
    server   = data.get("server","MetaQuotes-Demo")
    if not login_id or not password:
        return jsonify({"ok":False,"error":"Enter account number and password"})
    ok, result = mt5c.login(login_id, password, server)
    if ok:
        STATE["connected_mt5"] = True
        STATE["account"].update(result)
        STATE["config"].update({"mt5_login":str(login_id),"mt5_password":password,"mt5_server":server})
        # Enable symbols
        for sym,en in STATE["config"].get("pairs",{}).items():
            if en: mt5c.enable_symbol(sym)
        return jsonify({"ok":True,**result})
    return jsonify({"ok":False,"error":str(result)})

@app.route("/api/telegram/test", methods=["POST"])
def test_tg():
    data = request.json or {}
    token   = data.get("token","")
    chat_id = data.get("chat_id","")
    if not token or not chat_id:
        return jsonify({"ok":False,"error":"Enter token and chat ID"})
    try:
        r = _req.post(f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id":chat_id,"text":"✅ *SMC Pro Bot* — Telegram connected!\nReal trading mode active.","parse_mode":"Markdown"},timeout=10)
        d = r.json()
        if d.get("ok"):
            STATE["connected_tg"]=True
            STATE["config"].update({"tg_token":token,"tg_chat_id":chat_id})
        return jsonify({"ok":d.get("ok",False),"error":d.get("description","")})
    except Exception as e:
        return jsonify({"ok":False,"error":str(e)})

@app.route("/api/candles/<symbol>/<tf>")
def get_candles(symbol,tf):
    count = int(request.args.get("count",100))
    df    = mt5c.get_ohlcv(symbol,tf,count)
    if df is None: return jsonify({"ok":False,"data":[]})
    data  = [{"t":str(i),"o":r["Open"],"h":r["High"],"l":r["Low"],"c":r["Close"],"v":r.get("Volume",0)}
             for i,r in df.iterrows()]
    return jsonify({"ok":True,"symbol":symbol,"tf":tf,"data":data})

@sio.on("connect")
def on_connect(): push()

if __name__=="__main__":
    print("\n" + "="*50)
    print("  SMC PRO BOT — Server starting")
    print("  API:    http://localhost:5000/api")
    print("  Open:   http://localhost:3000")
    print("="*50 + "\n")
    sio.run(app, host="0.0.0.0", port=5000, debug=False, use_reloader=False)
