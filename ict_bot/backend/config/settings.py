"""
ICT SILVER BULLET BOT — Configuration
Strategies: Silver Bullet + Killzone + PDH/PDL + CBDR + OTE + AMD + News Filter
"""

class Config:
    # ── MT5 ─────────────────────────────────────────────────
    MT5_LOGIN    = 0
    MT5_PASSWORD = ""
    MT5_SERVER   = "MetaQuotes-Demo"

    # ── Pairs ────────────────────────────────────────────────
    PAIRS = {
        "XAUUSD": True,
        "GBPUSD": True,
        "EURUSD": True,
        "USDJPY": True,
    }

    # ── Telegram ─────────────────────────────────────────────
    TG_TOKEN   = ""
    TG_CHAT_ID = ""

    # ── Risk ─────────────────────────────────────────────────
    RISK_PCT           = 1.0
    MIN_RR             = 2.0
    HIGH_CONF_RR       = 3.0
    OTE_RR             = 5.0    # OTE gives 1:5 RR
    MAX_TRADES_DAY     = 3
    DAILY_LOSS_LIMIT   = 3.0
    WEEKLY_LOSS_LIMIT  = 5.0
    PARTIAL_CLOSE_PCT  = 50
    TRAIL_PIPS         = 15
    SL_BUFFER_PIPS     = 3
    SCAN_INTERVAL      = 30

    # ── ICT Strategy settings ────────────────────────────────
    STRATEGY = {
        # Silver Bullet windows (UTC hours)
        "SILVER_BULLET_1_START": (2, 0),    # 2:00 AM UTC = 7:30 AM IST
        "SILVER_BULLET_1_END":   (3, 0),    # 3:00 AM UTC = 8:30 AM IST
        "SILVER_BULLET_2_START": (7, 0),    # 7:00 AM UTC = 12:30 PM IST (London)
        "SILVER_BULLET_2_END":   (8, 0),    # 8:00 AM UTC = 1:30 PM IST
        "SILVER_BULLET_3_START": (13, 0),   # 1:00 PM UTC = 6:30 PM IST (NY)
        "SILVER_BULLET_3_END":   (14, 0),   # 2:00 PM UTC = 7:30 PM IST

        # Killzones (UTC)
        "LONDON_KILLZONE_START": (7, 0),    # 7:00 AM UTC = 12:30 PM IST
        "LONDON_KILLZONE_END":   (9, 30),   # 9:30 AM UTC = 3:00 PM IST
        "NY_KILLZONE_START":     (12, 0),   # 12:00 PM UTC = 5:30 PM IST
        "NY_KILLZONE_END":       (14, 0),   # 2:00 PM UTC = 7:30 PM IST
        "GOLD_KILLZONE_START":   (7, 0),    # Same as London for gold
        "GOLD_KILLZONE_END":     (8, 30),   # 8:30 AM UTC = 2:00 PM IST

        # AMD (Power of 3)
        "USE_AMD":              True,
        "ASIAN_START":          (0, 0),
        "ASIAN_END":            (5, 0),

        # CBDR
        "USE_CBDR":             True,

        # PDH/PDL
        "USE_PDH_PDL":          True,
        "PDH_PDL_BUFFER_PIPS":  5,

        # OTE (Optimal Trade Entry)
        "USE_OTE":              True,
        "OTE_FIB_LOW":          0.62,
        "OTE_FIB_HIGH":         0.79,
        "OTE_ENTRY_FIB":        0.705,

        # Silver Bullet
        "USE_SILVER_BULLET":    True,
        "SB_FVG_MIN_PIPS":      3,

        # News filter
        "USE_NEWS_FILTER":      True,
        "NEWS_BLOCK_MINS":      30,

        # Breaker Block
        "USE_BREAKER":          True,

        # Displacement
        "USE_DISPLACEMENT":     True,
        "DISPLACEMENT_MULT":    2.5,

        # HTF Bias
        "USE_HTF_BIAS":         True,
        "HTF_LOOKBACK":         20,

        # Weekly open
        "USE_WEEKLY_OPEN":      True,

        # Confluence minimum
        "MIN_CONFLUENCES":      3,
        "HIGH_CONF_COUNT":      5,
    }

    # ── Pair config ──────────────────────────────────────────
    PAIR_CONFIG = {
        "XAUUSD": {"pip":0.1,   "pip_val":10.0, "min_lot":0.01,"max_lot":5.0, "spread_max":50,"magic":20001,"digits":2},
        "GBPUSD": {"pip":0.0001,"pip_val":10.0, "min_lot":0.01,"max_lot":10.0,"spread_max":20,"magic":20002,"digits":5},
        "EURUSD": {"pip":0.0001,"pip_val":10.0, "min_lot":0.01,"max_lot":10.0,"spread_max":15,"magic":20003,"digits":5},
        "USDJPY": {"pip":0.01,  "pip_val":9.5,  "min_lot":0.01,"max_lot":10.0,"spread_max":20,"magic":20004,"digits":3},
    }

    USD_INR = 83.5
