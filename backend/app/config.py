import os
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = os.path.abspath(os.path.dirname(os.path.dirname(__file__)))


class Config:
    NODE_ENV = os.getenv("NODE_ENV", "development")
    PORT = int(os.getenv("PORT", 5000))

    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", f"sqlite:///{os.path.join(BASE_DIR, 'instance', 'kamukunji.db')}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-change-me")
    JWT_EXPIRES_IN_HOURS = int(os.getenv("JWT_EXPIRES_IN_HOURS", 24))

    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
    GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
    GOOGLE_CALLBACK_URL = os.getenv("GOOGLE_CALLBACK_URL")

    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

    RATE_LIMIT_WINDOW_MINUTES = int(os.getenv("RATE_LIMIT_WINDOW_MINUTES", 15))
    RATE_LIMIT_MAX = int(os.getenv("RATE_LIMIT_MAX", 100))

    LOG_LEVEL = os.getenv("LOG_LEVEL", "info")

    # Brand / seed data - this is the "hood" this deployment represents
    BRAND_NAME = os.getenv("BRAND_NAME", "Kamukunji Hardware")
    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@kamukunjihardware.com")
    ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "Admin@123456")
