"""ULTIMATE SCALP BOT — 9 Strategies Configuration"""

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
    MAX_TRADES_DAY   = 20
    DAILY_LOSS_LIMIT = 3.0
    MIN_RR           = 1.5
    PARTIAL_CLOSE    = 50
    TRAIL_PIPS       = 8
    SCAN_INTERVAL    = 10   # 10 seconds — ultra fast
    USD_INR          = 83.5

    PAIR_CONFIG = {
        "XAUUSD": {"pip":0.1,   "pip_val":10.0,"min_lot":0.01,"max_lot":5.0, "spread_max":50,"magic":40001,"digits":2},
        "GBPUSD": {"pip":0.0001,"pip_val":10.0,"min_lot":0.01,"max_lot":10.0,"spread_max":20,"magic":40002,"digits":5},
        "EURUSD": {"pip":0.0001,"pip_val":10.0,"min_lot":0.01,"max_lot":10.0,"spread_max":15,"magic":40003,"digits":5},
        "USDJPY": {"pip":0.01,  "pip_val":9.5, "min_lot":0.01,"max_lot":10.0,"spread_max":20,"magic":40004,"digits":3},
    }

    # All 9 strategies
    STRATEGIES = {
        # Original 4
        "EMA_SCALP":        True,
        "RSI_EMA":          True,
        "LONDON_BREAKOUT":  True,
        "SMC_FAST":         True,
        # New 5
        "MACD_EMA":         True,
        "BOLLINGER_SQUEEZE":True,
        "STOCH_RSI":        True,
        "VWAP_BOUNCE":      True,
        "CCI_MOMENTUM":     True,
    }

    # EMA settings
    EMA_FAST=20; EMA_SLOW=50; EMA_TREND=200
    EMA_SL=10;   EMA_TP=15

    # RSI settings
    RSI_PERIOD=14; RSI_OS=30; RSI_OB=70
    RSI_SL=12;     RSI_TP=18

    # MACD settings
    MACD_FAST=12; MACD_SLOW=26; MACD_SIGNAL=9
    MACD_SL=12;   MACD_TP=20

    # Bollinger settings
    BB_PERIOD=20; BB_STD=2.0
    BB_SQUEEZE_THRESH=0.002  # Band width threshold for squeeze
    BB_SL=15;    BB_TP=25

    # Stochastic settings
    STOCH_K=14; STOCH_D=3; STOCH_SMOOTH=3
    STOCH_OS=20; STOCH_OB=80
    STOCH_SL=12; STOCH_TP=18

    # VWAP settings
    VWAP_SL=10; VWAP_TP=15

    # CCI settings
    CCI_PERIOD=20
    CCI_UPPER=100; CCI_LOWER=-100
    CCI_SL=10; CCI_TP=15

    # London Breakout
    LONDON_BUF=5; LONDON_TP_MULT=1.5

    # SMC Fast
    SMC_SL=20
