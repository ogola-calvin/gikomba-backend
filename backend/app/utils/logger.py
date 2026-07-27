import logging
import os
from logging.handlers import RotatingFileHandler

logger = logging.getLogger("kamukunji")
logger.setLevel(os.getenv("LOG_LEVEL", "INFO").upper())

_fmt = logging.Formatter("%(asctime)s %(levelname)s %(message)s")

if not logger.handlers:
    error_handler = RotatingFileHandler("error.log", maxBytes=5_000_000, backupCount=2)
    error_handler.setLevel(logging.ERROR)
    error_handler.setFormatter(_fmt)
    logger.addHandler(error_handler)

    combined_handler = RotatingFileHandler("combined.log", maxBytes=5_000_000, backupCount=2)
    combined_handler.setLevel(logging.INFO)
    combined_handler.setFormatter(_fmt)
    logger.addHandler(combined_handler)

    if os.getenv("NODE_ENV", "development") != "production":
        console = logging.StreamHandler()
        console.setFormatter(_fmt)
        logger.addHandler(console)
