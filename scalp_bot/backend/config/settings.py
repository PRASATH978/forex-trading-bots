"""SCALP PRO BOT — All Strategies Configuration"""

class Config:
    MT5_LOGIN    = 0
    MT5_PASSWORD = ""
    MT5_SERVER   = "MetaQuotes-Demo"

    PAIRS = {
        "XAUUSD": True,
        "GBPUSD": True,
        "EURUSD": True,
        "USDJPY": True,
    }

    TG_TOKEN   = ""
    TG_CHAT_ID = ""

    # Risk
    RISK_PCT         = 1.0
    MAX_TRADES_DAY   = 15
    DAILY_LOSS_LIMIT = 3.0
    MIN_RR           = 1.5
    PARTIAL_CLOSE    = 50
    TRAIL_PIPS       = 10
    SCAN_INTERVAL    = 15   # Every 15 seconds for scalping
    USD_INR          = 83.5

    # Pair config
    PAIR_CONFIG = {
        "XAUUSD": {"pip":0.1,   "pip_val":10.0,"min_lot":0.01,"max_lot":5.0, "spread_max":50,"magic":30001,"digits":2},
        "GBPUSD": {"pip":0.0001,"pip_val":10.0,"min_lot":0.01,"max_lot":10.0,"spread_max":20,"magic":30002,"digits":5},
        "EURUSD": {"pip":0.0001,"pip_val":10.0,"min_lot":0.01,"max_lot":10.0,"spread_max":15,"magic":30003,"digits":5},
        "USDJPY": {"pip":0.01,  "pip_val":9.5, "min_lot":0.01,"max_lot":10.0,"spread_max":20,"magic":30004,"digits":3},
    }

    # Strategy enable/disable
    STRATEGIES = {
        "EMA_SCALP":        True,   # EMA 20/50 crossover scalping
        "RSI_EMA":          True,   # RSI oversold/overbought + EMA filter
        "LONDON_BREAKOUT":  True,   # Asian range breakout at London open
        "SMC_FAST":         True,   # SMC reduced to 3 conditions (fast)
    }

    # EMA Scalp settings
    EMA_FAST     = 20
    EMA_SLOW     = 50
    EMA_TREND    = 200
    EMA_SL_PIPS  = 10    # SL in pips for scalping
    EMA_TP_PIPS  = 15    # TP in pips

    # RSI settings
    RSI_PERIOD   = 14
    RSI_OVERSOLD = 30
    RSI_OVERBOUGHT = 70
    RSI_SL_PIPS  = 12
    RSI_TP_PIPS  = 18

    # London Breakout settings
    LONDON_SL_BUFFER = 5   # pips beyond range
    LONDON_TP_MULT   = 1.5 # TP = range size × 1.5

    # SMC Fast settings (only 3 conditions)
    SMC_FAST_CONDITIONS = ["bias", "sweep", "fvg"]
    SMC_SL_PIPS  = 20
    SMC_MIN_CONF = 2
