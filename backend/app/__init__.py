import os

from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS

from .config import Config
from .extensions import db, limiter
from .utils.errors import ApiError
from .utils.logger import logger
from .audit import start_timer, record_audit


def create_app():
    static_folder = os.path.join(os.path.dirname(os.path.dirname(__file__)), "static")
    app = Flask(__name__, static_folder=static_folder, static_url_path="")
    app.config.from_object(Config)

    os.makedirs(os.path.join(os.path.dirname(os.path.dirname(__file__)), "instance"), exist_ok=True)

    db.init_app(app)

    # CORS - equivalent of the `cors({ origin: FRONTEND_URL, credentials: true })` config
    CORS(app, origins=[app.config["FRONTEND_URL"]], supports_credentials=True)

    # Rate limiting - equivalent of express-rate-limit (100 req / 15 min per IP)
    app.config["RATELIMIT_DEFAULT"] = (
        f"{app.config['RATE_LIMIT_MAX']} per {app.config['RATE_LIMIT_WINDOW_MINUTES']} minutes"
    )
    limiter.init_app(app)

    # No-cache headers for API responses, and audit log recording
    @app.before_request
    def _before():
        start_timer()

    @app.after_request
    def _after(response):
        if _is_api_path():
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, proxy-revalidate"
            response.headers["Pragma"] = "no-cache"
            response.headers["Expires"] = "0"
            response.headers["Surrogate-Control"] = "no-store"
        return record_audit(response)

    def _is_api_path():
        from flask import request
        return request.path.startswith("/api")

    # Blueprints
    from .routes.auth import bp as auth_bp
    from .routes.inventory import bp as inventory_bp
    from .routes.reservations import bp as reservations_bp
    from .routes.orders import bp as orders_bp
    from .routes.dashboard import bp as dashboard_bp
    from .routes.reports import bp as reports_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(inventory_bp)
    app.register_blueprint(reservations_bp)
    app.register_blueprint(orders_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(reports_bp)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "timestamp": __import__("datetime").datetime.utcnow().isoformat()})

    # Serve React frontend (catch-all for non-API routes)
    @app.route("/<path:filename>")
    def serve_static(filename):
        file_path = os.path.join(static_folder, filename)
        if os.path.exists(file_path) and os.path.isfile(file_path):
            return send_from_directory(static_folder, filename)
        return send_from_directory(static_folder, "index.html")

    @app.route("/")
    def index():
        return send_from_directory(static_folder, "index.html")

    # 404 handler - equivalent of the Express catch-all
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Route not found"}), 404

    # Error handler - equivalent of middleware/errorHandler.js
    @app.errorhandler(ApiError)
    def handle_api_error(err):
        logger.error(f"{err.message} | path={__import__('flask').request.path}")
        return jsonify({"success": False, "message": err.message}), err.status_code

    @app.errorhandler(Exception)
    def handle_unexpected_error(err):
        if isinstance(err, ApiError):
            return handle_api_error(err)
        logger.error(f"Unhandled error: {err}")
        status = getattr(err, "code", 500) if hasattr(err, "code") and isinstance(getattr(err, "code"), int) else 500
        return jsonify({"success": False, "message": str(err) or "Internal server error"}), status

    return app
