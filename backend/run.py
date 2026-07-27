from app import create_app
from app.extensions import db
from app.cron import start_cron_jobs
from app.utils.logger import logger

app = create_app()

with app.app_context():
    db.create_all()

start_cron_jobs(app)

if __name__ == "__main__":
    port = app.config["PORT"]
    logger.info(f" Server running on port {port}")
    logger.info(f" API: http://localhost:{port}/api")
    logger.info(f" Health: http://localhost:{port}/api/health")
    app.run(host="0.0.0.0", port=port, debug=app.config["NODE_ENV"] != "production")
