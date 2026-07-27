from datetime import datetime

from flask import Blueprint, request, g, current_app
from google.oauth2 import id_token as google_id_token
from google.auth.transport import requests as google_requests

from ..extensions import db
from ..models import User
from ..auth import authenticate, authorize, issue_token
from ..utils.errors import ApiError
from ..utils.responses import api_response
from ..utils.logger import logger

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@bp.post("/google")
def google_login():
    data = request.get_json(force=True, silent=True) or {}
    token = data.get("idToken")
    if not token:
        raise ApiError(400, '"idToken" is required')

    try:
        info = google_id_token.verify_oauth2_token(
            token, google_requests.Request(), current_app.config["GOOGLE_CLIENT_ID"]
        )
    except Exception as e:
        raise ApiError(401, f"Invalid Google token: {e}")

    user = User.query.filter_by(email=info["email"]).first()
    if not user:
        user = User(
            email=info["email"],
            name=info.get("name", info["email"]),
            role="agent",
            auth_provider="google",
            google_id=info.get("sub"),
        )
        db.session.add(user)
        db.session.commit()

    if not user.is_active:
        raise ApiError(403, "Account deactivated")

    jwt_token = issue_token(user)
    body, status = api_response(
        200,
        {
            "token": jwt_token,
            "user": {"id": user.id, "email": user.email, "name": user.name, "role": user.role},
        },
    )
    return body, status


@bp.post("/login")
def email_login():
    data = request.get_json(force=True, silent=True) or {}
    email = data.get("email")
    password = data.get("password")

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password or ""):
        raise ApiError(401, "Invalid email or password")

    if not user.is_active:
        raise ApiError(403, "Account deactivated")

    user.last_login = datetime.utcnow()
    db.session.commit()

    logger.info(f"Login successful: {user.email} ({user.role})")

    jwt_token = issue_token(user)
    body, status = api_response(
        200,
        {
            "token": jwt_token,
            "user": {"id": user.id, "email": user.email, "name": user.name, "role": user.role},
        },
    )
    return body, status


@bp.get("/me")
@authenticate
def get_me():
    user = User.query.get(g.current_user.id)
    return api_response(200, {"user": user.to_dict()})


@bp.post("/register")
@authenticate
@authorize("admin")
def register():
    data = request.get_json(force=True, silent=True) or {}
    if User.query.filter_by(email=data.get("email")).first():
        raise ApiError(400, "Email already in use")

    user = User(
        email=data.get("email"),
        name=data.get("name"),
        role=data.get("role") or "agent",
        auth_provider="email",
    )
    user.set_password(data.get("password"))
    db.session.add(user)
    db.session.commit()
    return api_response(201, {"user": user.to_dict()})


@bp.get("/agents")
@authenticate
@authorize("admin")
def get_agents():
    agents = User.query.filter(User.role.in_(["agent", "warehouse"])).all()
    return api_response(200, {"agents": [a.to_dict() for a in agents]})


@bp.put("/agents/<id>/toggle")
@authenticate
@authorize("admin")
def toggle_agent(id):
    user = User.query.get(id)
    if not user:
        raise ApiError(404, "User not found")
    user.is_active = not user.is_active
    db.session.commit()
    return api_response(200, {"user": user.to_dict()})
