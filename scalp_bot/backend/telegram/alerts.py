"""Telegram Alerts"""
import requests, logging
log = logging.getLogger("tg")

STRATEGY_EMOJI = {
    "EMA Scalp": "📈",
    "RSI+EMA": "📊",
    "London Breakout": "🇬🇧",
    "SMC Fast": "🎯",
}

def send(token, chat_id, msg):
    if not token or not chat_id: return
    try:
        requests.post(f"https://api.telegram.org/bot{token}/sendMessage",
                      json={"chat_id":chat_id,"text":msg,"parse_mode":"Markdown"},timeout=8)
    except Exception as e: log.warning(f"TG: {e}")

def trade_alert(token, chat_id, sig, ticket, price, risk_inr, tp_inr):
    e = STRATEGY_EMOJI.get(sig["strategy"],"🔔")
    d = sig["direction"]
    details = "\n".join(f"  • {c}" for c in sig.get("details",[]))
    send(token, chat_id,
        f"{e} *{sig['strategy'].upper()} — {sig['symbol']}*\n\n"
        f"Direction: `{'LONG ↑' if d=='buy' else 'SHORT ↓'}`\n"
        f"Entry: `${price:.5f}`\n"
        f"SL: `${sig['sl']:.5f}` ({sig['sl_pips']:.0f} pips)\n"
        f"TP: `${sig['tp']:.5f}` (1:{sig['rr']})\n\n"
        f"Risk: `₹{risk_inr:,.0f}`\n"
        f"Target: `+₹{tp_inr:,.0f}`\n\n"
        f"Signals:\n{details}\n\n"
        f"Ticket: `#{ticket}`"
    )

def partial_alert(token, chat_id, sym, ticket, vol, price):
    send(token, chat_id, f"✅ *Partial TP — {sym}*\nClosed `{vol}` lots @ `${price:.5f}`\nSL → Breakeven")

def started(token, chat_id, pairs, strategies, balance):
    strats = " | ".join(s for s,en in strategies.items() if en)
    send(token, chat_id,
        f"🚀 *Scalp Pro Bot Started*\n"
        f"Pairs: `{' | '.join(pairs)}`\n"
        f"Strategies: `{strats}`\n"
        f"Balance: `${balance:.2f}`\n"
        f"Scans: every 15 seconds"
    )

def stopped(token, chat_id, pnl):
    sign="+" if pnl>=0 else ""
    send(token, chat_id, f"🔴 *Bot Stopped*\nSession P&L: `{sign}₹{abs(pnl):,.0f}`")
