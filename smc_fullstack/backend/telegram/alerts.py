"""Telegram Alerts"""
import requests, logging
log = logging.getLogger("telegram")

def send(token, chat_id, msg):
    if not token or not chat_id: return
    try:
        requests.post(f"https://api.telegram.org/bot{token}/sendMessage",
                      json={"chat_id":chat_id,"text":msg,"parse_mode":"Markdown"},timeout=8)
    except Exception as e:
        log.warning(f"TG failed: {e}")

def trade_alert(token, chat_id, sig, ticket, price, risk_inr, tp_inr):
    d   = sig["direction"]
    sym = sig["symbol"]
    confs = "\n".join(f"  • {c}" for c in sig.get("conf_details",[]))
    send(token, chat_id,
        f"{'🟢' if d=='buy' else '🔴'} *REAL TRADE — {sym}*\n\n"
        f"Direction: `{'LONG ↑' if d=='buy' else 'SHORT ↓'}`\n"
        f"Setup: `{sig['setup']}`\n"
        f"Session: `{sig.get('session','')}`\n\n"
        f"Entry: `${price:.5f}`\n"
        f"SL: `${sig['sl']:.5f}` ({sig['sl_pips']:.0f} pips)\n"
        f"TP: `${sig['tp']:.5f}` (1:{sig['rr']})\n\n"
        f"Risk: `₹{risk_inr:,.0f}`\n"
        f"Target: `+₹{tp_inr:,.0f}`\n\n"
        f"Confluences ({sig['confluences']}):\n{confs}\n\n"
        f"Ticket: `#{ticket}`"
    )

def partial_alert(token, chat_id, symbol, ticket, volume, price):
    send(token, chat_id,
        f"✅ *Partial TP — {symbol}*\n"
        f"Closed `{volume} lots` at 1:1\n"
        f"Price: `${price:.5f}`\nSL moved to breakeven."
    )

def daily_summary(token, chat_id, date_str, trades, wins, losses, pnl_inr):
    wr = round(wins/trades*100) if trades else 0
    sign = "+" if pnl_inr>=0 else ""
    send(token, chat_id,
        f"📊 *Daily Summary — {date_str}*\n\n"
        f"Trades: `{trades}` | W:`{wins}` L:`{losses}`\n"
        f"Win rate: `{wr}%`\nP&L: `{sign}₹{abs(pnl_inr):,.0f}`"
    )

def bot_started(token, chat_id, pairs, risk_pct, balance):
    send(token, chat_id,
        f"🤖 *SMC Pro Bot Started*\n"
        f"Pairs: `{' | '.join(pairs)}`\n"
        f"Risk: `{risk_pct}%` per trade\n"
        f"Balance: `${balance:.2f}`\nMode: `DEMO`"
    )

def bot_stopped(token, chat_id, pnl_inr):
    sign="+" if pnl_inr>=0 else ""
    send(token, chat_id, f"🔴 *Bot Stopped*\nSession P&L: `{sign}₹{abs(pnl_inr):,.0f}`")

def daily_limit_hit(token, chat_id, pct):
    send(token, chat_id, f"🛑 *Daily loss limit hit: -{pct:.1f}%*\nBot paused until tomorrow.")
