import logging, os
def setup(f="logs/ict_bot.log"):
    os.makedirs("logs",exist_ok=True)
    fmt=logging.Formatter("%(asctime)s [%(levelname)s] %(name)s: %(message)s","%Y-%m-%d %H:%M:%S")
    root=logging.getLogger(); root.setLevel(logging.INFO)
    if not root.handlers:
        fh=logging.FileHandler(f,encoding="utf-8"); fh.setFormatter(fmt)
        ch=logging.StreamHandler(); ch.setFormatter(fmt)
        root.addHandler(fh); root.addHandler(ch)
