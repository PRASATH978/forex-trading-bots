"""
SMC PRO BOT — Configuration
Edit MT5_LOGIN, MT5_PASSWORD, MT5_SERVER before running
"""

class Config:
    # ── MT5 ────────────────────────────────────────────────
    MT5_LOGIN    = 0            # e.g. 108250997
    MT5_PASSWORD = ""           # your MT5 password
    MT5_SERVER   = "MetaQuotes-Demo"

    # ── Pairs ───────────────────────────────────────────────
    PAIRS = {
        "XAU/USD": True,
        "GBPUSD":  True,
        "EURUSD":  True,
        "USDJPY":  True,
    }

    # ── Telegram ────────────────────────────────────────────
    TG_TOKEN   = ""
    TG_CHAT_ID = ""

    # ── Risk (do not change) ────────────────────────────────
    RISK_PCT           = 1.0
    MIN_RR             = 2.0
    HIGH_CONF_RR       = 3.0
    MAX_TRADES_PER_DAY = 3
    DAILY_LOSS_LIMIT   = 3.0
    WEEKLY_LOSS_LIMIT  = 5.0
    PARTIAL_CLOSE_PCT  = 50
    TRAIL_STEP_PIPS    = 15
    SL_BUFFER_PIPS     = 5
    SCAN_INTERVAL      = 30

    # ── Strategy ────────────────────────────────────────────
    STRATEGY = {
        "USE_DAILY_BIAS":True,"USE_H4_BIAS":True,"SKIP_RANGING":True,
        "USE_ZONE_FILTER":True,"ZONE_MIDPOINT":50,
        "USE_SWEEP":True,"WICK_RATIO":0.6,"SWEEP_LOOKBACK":5,
        "USE_OB":True,"OB_LOOKBACK":50,"OB_MIN_MOVE":15,"OB_BUFFER":3,
        "USE_FVG":True,"FVG_MIN_GAP":5,"REQUIRE_BOTH":False,
        "USE_CHOCH":True,"USE_BOS":True,"LTF_TF":"M15","CONFIRM_LOOKBACK":10,
        "USE_FIBONACCI":True,"USE_ROUND_NUMBERS":True,
        "MIN_CONFLUENCES":3,"HIGH_CONF_COUNT":4,
        "HTF_LOOKBACK":20,"EQUAL_HIGHS_LOWS":True,
    }

    # ── Pair config ─────────────────────────────────────────
    PAIR_CONFIG = {
        "XAU/USD": {"pip":0.1,   "pip_val":10.0, "min_lot":0.01,"max_lot":5.0, "spread_max":50, "magic":10001,"digits":2},
        "XAUUSD":  {"pip":0.1,   "pip_val":10.0, "min_lot":0.01,"max_lot":5.0, "spread_max":50, "magic":10001,"digits":2},
        "GBPUSD":  {"pip":0.0001,"pip_val":10.0, "min_lot":0.01,"max_lot":10.0,"spread_max":20, "magic":10002,"digits":5},
        "EURUSD":  {"pip":0.0001,"pip_val":10.0, "min_lot":0.01,"max_lot":10.0,"spread_max":15, "magic":10003,"digits":5},
        "USDJPY":  {"pip":0.01,  "pip_val":9.5,  "min_lot":0.01,"max_lot":10.0,"spread_max":20, "magic":10004,"digits":3},
    }

    TIMEFRAMES = {"daily":"D1","h4":"H4","h1":"H1","m15":"M15","m5":"M5"}
    SESSION_FILTER = "both"
    DEMO_MODE      = True
    USD_INR        = 83.5
