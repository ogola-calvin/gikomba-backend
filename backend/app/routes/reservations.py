from flask import Blueprint, request, g

from ..models import Reservation
from ..auth import authenticate, authorize
from ..utils.errors import ApiError
from ..utils.responses import api_response
from ..validators import validate_reservation_create
from ..services.reservation_service import ReservationService

bp = Blueprint("reservations", __name__, url_prefix="/api/reservations")
service = ReservationService()


@bp.post("")
@authenticate
@authorize("agent", "warehouse", "admin")
def create():
    body = request.get_json(force=True, silent=True) or {}
    validate_reservation_create(body)
    reservation = service.create_reservation(g.current_user.id, body)
    return api_response(201, {"reservation": reservation.to_dict()})


@bp.get("")
@authenticate
@authorize("admin", "warehouse", "agent")
def get_all():
    status = request.args.get("status")
    search = request.args.get("search")
    page = int(request.args.get("page", 1))
    limit = int(request.args.get("limit", 20))

    query = Reservation.query
    if g.current_user.role == "agent":
        query = query.filter_by(agent_id=g.current_user.id)
    if status:
        query = query.filter_by(status=status)

    all_matches = query.order_by(Reservation.created_at.desc()).all()
    if search:
        s = search.lower()
        all_matches = [
            r
            for r in all_matches
            if s in r.reservation_number.lower() or s in (r.customer.get("name", "").lower())
        ]

    total = len(all_matches)
    start = (page - 1) * limit
    page_items = all_matches[start : start + limit]

    return api_response(
        200,
        {
            "reservations": [r.to_dict(populate_agent=True) for r in page_items],
            "pagination": {"page": page, "limit": limit, "total": total, "pages": max(1, -(-total // limit))},
        },
    )


@bp.get("/active")
@authenticate
@authorize("admin", "warehouse", "agent")
def get_active():
    query = Reservation.query.filter_by(status="active")
    if g.current_user.role == "agent":
        query = query.filter_by(agent_id=g.current_user.id)
    active = query.all()
    return api_response(200, {"activeReservations": [r.to_dict(populate_agent=True) for r in active]})


@bp.get("/<id>")
@authenticate
@authorize("admin", "warehouse", "agent")
def get_by_id(id):
    reservation = Reservation.query.get(id)
    if not reservation:
        raise ApiError(404, "Not found")
    return api_response(200, {"reservation": reservation.to_dict(populate_agent=True, populate_items_product=True)})


@bp.put("/<id>/cancel")
@authenticate
@authorize("admin", "warehouse", "agent")
def cancel(id):
    reservation = service.cancel_reservation(id, g.current_user.id)
    return api_response(200, {"reservation": reservation.to_dict()})


@bp.put("/<id>/convert")
@authenticate
@authorize("admin", "warehouse")
def convert(id):
    reservation, order = service.convert_to_order(id)
    return api_response(200, {"reservation": reservation.to_dict(), "order": order.to_dict()})
