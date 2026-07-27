from datetime import datetime, timedelta
from functools import wraps

import jwt
from flask import request, g, current_app

from .models import User
from .utils.errors import ApiError
from .utils.logger import logger


def issue_token(user):
    payload = {
        "sub": user.id,
        "email": user.email,
        "role": user.role,
        "exp": datetime.utcnow() + timedelta(hours=current_app.config["JWT_EXPIRES_IN_HOURS"]),
        "iat": datetime.utcnow(),
    }
    return jwt.encode(payload, current_app.config["JWT_SECRET"], algorithm="HS256")


def _extract_bearer_token():
    header = request.headers.get("Authorization", "")
    if header.startswith("Bearer "):
        return header.split(" ", 1)[1]
    return None


def authenticate(fn):
    """Equivalent of the Express `authenticate` middleware: verifies the
    JWT, loads the user, and rejects deactivated accounts."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _extract_bearer_token()
        if not token:
            logger.warning("Authentication failed: No user found")
            raise ApiError(401, "Authentication required")

        try:
            payload = jwt.decode(token, current_app.config["JWT_SECRET"], algorithms=["HS256"])
        except jwt.ExpiredSignatureError:
            raise ApiError(401, "Authentication required")
        except jwt.InvalidTokenError as e:
            logger.error(f"JWT verification error: {e}")
            raise ApiError(401, "Authentication required")

        user = User.query.get(payload.get("sub"))
        if not user:
            logger.warning("User not found for token")
            raise ApiError(401, "Authentication required")
        if not user.is_active:
            logger.warning("User is deactivated")
            raise ApiError(401, "Authentication required")

        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def authorize(*roles):
    """Equivalent of the Express `authorize(...roles)` middleware factory."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = getattr(g, "current_user", None)
            if not user or user.role not in roles:
                raise ApiError(403, "Insufficient permissions")
            return fn(*args, **kwargs)

        return wrapper

    return decorator
