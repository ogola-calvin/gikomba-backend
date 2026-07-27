from collections import defaultdict
from datetime import datetime

from flask import Blueprint, request

from ..models import Order, Reservation, StockMovement, Product, User
from ..auth import authenticate, authorize
from ..utils.responses import api_response

bp = Blueprint("reports", __name__, url_prefix="/api/reports")


def _parse_date_range():
    start_date = request.args.get("startDate")
    end_date = request.args.get("endDate")
    start = datetime.fromisoformat(start_date) if start_date else None
    end = datetime.fromisoformat(end_date) if end_date else None
    return start, end


@bp.get("/sales-summary")
@authenticate
@authorize("admin", "warehouse")
def sales_summary():
    start, end = _parse_date_range()
    orders = [o for o in Order.query.all() if o.status not in ("cancelled", "returned")]
    if start and end:
        orders = [o for o in orders if start <= o.created_at <= end]

    by_day = defaultdict(lambda: {"orders": 0, "revenue": 0})
    for o in orders:
        key = o.created_at.strftime("%Y-%m-%d")
        by_day[key]["orders"] += 1
        by_day[key]["revenue"] += o.total_amount
    sales_data = [{"date": d, "orders": v["orders"], "revenue": v["revenue"]} for d, v in sorted(by_day.items())]

    summary = {
        "totalRevenue": sum(o.total_amount for o in orders),
        "totalOrders": len(orders),
    }

    return api_response(200, {"salesData": sales_data, "summary": summary})


@bp.get("/stock-movement")
@authenticate
@authorize("admin", "warehouse")
def stock_movement():
    product_id = request.args.get("productId")
    type_ = request.args.get("type")
    start, end = _parse_date_range()
    page = int(request.args.get("page", 1))
    limit = int(request.args.get("limit", 50))

    query = StockMovement.query
    if product_id:
        query = query.filter_by(product_id=product_id)
    if type_:
        query = query.filter_by(type=type_)

    all_matches = query.order_by(StockMovement.created_at.desc()).all()
    if start and end:
        all_matches = [m for m in all_matches if start <= m.created_at <= end]

    total = len(all_matches)
    page_items = all_matches[(page - 1) * limit : (page - 1) * limit + limit]

    by_type = defaultdict(lambda: {"count": 0, "totalQuantity": 0})
    for m in all_matches:
        by_type[m.type]["count"] += 1
        by_type[m.type]["totalQuantity"] += abs(m.quantity)
    summary_by_type = [{"_id": t, "count": v["count"], "totalQuantity": v["totalQuantity"]} for t, v in by_type.items()]

    return api_response(
        200,
        {
            "movements": [m.to_dict(populate=True) for m in page_items],
            "summaryByType": summary_by_type,
            "pagination": {"page": page, "limit": limit, "total": total, "pages": max(1, -(-total // limit))},
        },
    )


@bp.get("/reservations")
@authenticate
@authorize("admin", "warehouse")
def reservation_report():
    start, end = _parse_date_range()
    reservations = Reservation.query.all()
    if start and end:
        reservations = [r for r in reservations if start <= r.created_at <= end]

    by_status = defaultdict(lambda: {"count": 0, "totalValue": 0})
    for r in reservations:
        by_status[r.status]["count"] += 1
        by_status[r.status]["totalValue"] += r.total_amount
    stats = [{"_id": s, "count": v["count"], "totalValue": v["totalValue"]} for s, v in by_status.items()]

    total = len(reservations)
    converted = sum(1 for r in reservations if r.status == "converted")
    conversion_rate = (converted / total * 100) if total else 0

    return api_response(200, {"reservationStats": stats, "conversionRate": conversion_rate})
