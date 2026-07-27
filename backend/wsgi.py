from app import create_app
from app.extensions import db
from app.cron import start_cron_jobs

app = create_app()

with app.app_context():
    db.create_all()

start_cron_jobs(app)

# Run with: gunicorn wsgi:app
