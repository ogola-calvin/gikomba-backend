from datetime import datetime

from apscheduler.schedulers.background import BackgroundScheduler

from .extensions import db
from .models import Reservation, Inventory
from .utils.logger import logger

scheduler = BackgroundScheduler()


def expire_reservations(app):
    with app.app_context():
        try:
            expired = Reservation.query.filter(
                Reservation.status == "active", Reservation.expires_at <= datetime.utcnow()
            ).all()

            for reservation in expired:
                for item in reservation.items:
                    inv = Inventory.query.get(item["inventory"])
                    if inv:
                        inv.quantity_reserved -= item["quantityReserved"]
                reservation.status = "expired"

            if expired:
                db.session.commit()
                logger.info(f"Expired {len(expired)} reservations")
        except Exception as e:
            db.session.rollback()
            logger.error(f"Expiry job failed: {e}")


def start_cron_jobs(app):
    scheduler.add_job(expire_reservations, "interval", minutes=5, args=[app], id="expire_reservations")
    scheduler.start()
    logger.info("Cron jobs started")
