"""Telegram Alerts — ICT Bot"""
import requests, logging
log = logging.getLogger("telegram")

def send(token, chat_id, msg):
    if not token or not chat_id: return
    try:
        requests.post(f"https://api.telegram.org/bot{token}/sendMessage",
                      json={"chat_id":chat_id,"text":msg,"parse_mode":"Markdown"},timeout=8)
    except Exception as e: log.warning(f"TG: {e}")

def trade_alert(token, chat_id, sig, ticket, price, risk_inr, tp_inr):
    d=sig["direction"]; sym=sig["symbol"]
    confs="\n".join(f"  • {c}" for c in sig.get("conf_details",[]))
    sb = f"\n🎯 *Silver Bullet {sig.get('sb_name','')} active!*" if sig.get("sb_active") else ""
    ote= f"\n📐 *OTE 62-79% zone entry*" if sig.get("ote") else ""
    send(token, chat_id,
        f"{'🟢' if d=='buy' else '🔴'} *ICT TRADE — {sym}*{sb}{ote}\n\n"
        f"Setup: `{sig['setup']}`\n"
        f"Direction: `{'LONG ↑' if d=='buy' else 'SHORT ↓'}`\n"
        f"Killzone: `{sig.get('killzone','—')}`\n"
        f"AMD Phase: `{sig.get('amd_phase','—')}`\n\n"
        f"Entry: `${price:.2f}`\n"
        f"SL: `${sig['sl']:.2f}` ({sig['sl_pips']:.0f} pips)\n"
        f"TP: `${sig['tp']:.2f}` (1:{sig['rr']})\n\n"
        f"Risk: `₹{risk_inr:,.0f}`\n"
        f"Target: `+₹{tp_inr:,.0f}`\n\n"
        f"Confluences ({sig['confluences']}):\n{confs}\n\n"
        f"PDH: `${sig.get('pdh',0) or 0:.2f}` | PDL: `${sig.get('pdl',0) or 0:.2f}`\n"
        f"Ticket: `#{ticket}`"
    )

def partial_alert(token, chat_id, sym, ticket, vol, price):
    send(token, chat_id, f"✅ *Partial TP — {sym}*\nClosed `{vol}` lots at 1:1\n`${price:.2f}` → SL to BE")

def started(token, chat_id, pairs, balance):
    send(token, chat_id,
        f"🤖 *ICT Silver Bullet Bot Started*\n"
        f"Pairs: `{' | '.join(pairs)}`\n"
        f"Balance: `${balance:.2f}`\n"
        f"Strategies: Silver Bullet, OTE, PDH/PDL, CBDR, AMD, Breaker, Displacement"
    )

def stopped(token, chat_id, pnl):
    send(token, chat_id, f"🔴 *Bot Stopped*\nSession P&L: `{'+'if pnl>=0 else ''}₹{abs(pnl):,.0f}`")

def news_block(token, chat_id, reason):
    send(token, chat_id, f"📰 *News Block Active*\n`{reason}`\nSkipping trades during this window.")
