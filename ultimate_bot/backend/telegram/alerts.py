import requests,logging
log=logging.getLogger("tg")
EMOJI={"EMA Scalp":"📈","RSI+EMA":"📊","London Breakout":"🇬🇧","SMC Fast":"🎯",
       "MACD+EMA":"〽️","BB Squeeze":"🎸","Stoch+RSI":"🔄","VWAP Bounce":"🏦","CCI Momentum":"⚡"}
def send(tok,cid,msg):
    if not tok or not cid: return
    try: requests.post(f"https://api.telegram.org/bot{tok}/sendMessage",
                       json={"chat_id":cid,"text":msg,"parse_mode":"Markdown"},timeout=8)
    except: pass
def trade(tok,cid,sig,ticket,price,risk_inr,tp_inr):
    d=sig["direction"]; e=EMOJI.get(sig["strategy"],"🔔")
    details="\n".join(f"  • {c}" for c in sig.get("details",[]))
    send(tok,cid,f"{e} *{sig['strategy']} — {sig['symbol']}*\n\n"
        f"Direction: `{'LONG↑' if d=='buy' else 'SHORT↓'}`\n"
        f"Entry: `${price:.5f}` | SL: `${sig['sl']:.5f}` ({sig['sl_pips']:.0f}p)\n"
        f"TP: `${sig['tp']:.5f}` (1:{sig['rr']})\n\n"
        f"Risk: `₹{risk_inr:,.0f}` → Target: `+₹{tp_inr:,.0f}`\n\n"
        f"Signals:\n{details}\n\nTicket: `#{ticket}`")
def partial(tok,cid,sym,ticket,vol,price):
    send(tok,cid,f"✅ *Partial — {sym}*\nClosed `{vol}` lots @ `${price:.5f}` → SL to BE")
def started(tok,cid,pairs,n_strats,bal):
    send(tok,cid,f"🚀 *Ultimate Bot Started*\nPairs: `{' | '.join(pairs)}`\nStrategies: `{n_strats} active`\nBalance: `${bal:.2f}`\nScan: every 10 seconds")
def stopped(tok,cid,pnl):
    send(tok,cid,f"🔴 *Bot Stopped*\nP&L: `{'+'if pnl>=0 else ''}₹{abs(pnl):,.0f}`")
