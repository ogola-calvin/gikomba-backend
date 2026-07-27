from collections import defaultdict
from datetime import datetime, timedelta

from flask import Blueprint

from ..models import Order, Reservation, Inventory, Product
from ..auth import authenticate, authorize
from ..utils.responses import api_response

bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


def _not_cancelled_or_returned(order):
    return order.status not in ("cancelled", "returned")


@bp.get("/stats")
@authenticate
@authorize("admin", "warehouse", "agent")
def get_stats():
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today - timedelta(days=7)

    week_orders = [
        o for o in Order.query.filter(Order.created_at >= week_start).all() if _not_cancelled_or_returned(o)
    ]
    today_orders_all = [o for o in Order.query.filter(Order.created_at >= today).all() if o.status != "cancelled"]
    today_revenue_orders = [o for o in today_orders_all if _not_cancelled_or_returned(o)]

    total_revenue = sum(o.total_amount for o in week_orders)
    today_revenue = sum(o.total_amount for o in today_revenue_orders)

    active_reservations = Reservation.query.filter_by(status="active").count()
    low_stock_items = sum(
        1 for i in Inventory.query.all() if (i.quantity_available - i.quantity_reserved) <= i.reorder_point
    )
    total_products = Product.query.filter_by(is_active=True).count()
    today_order_count = len(today_orders_all)

    # revenueData: sum per day over the last week
    by_day = defaultdict(float)
    for o in week_orders:
        key = o.created_at.strftime("%Y-%m-%d")
        by_day[key] += o.total_amount
    revenue_data = [{"date": d, "amount": amt} for d, amt in sorted(by_day.items())]

    # topProducts: top 5 by revenue over the last week, from order line items
    product_stats = defaultdict(lambda: {"quantity": 0, "revenue": 0})
    for o in week_orders:
        for item in o.items:
            product_stats[item["product"]]["quantity"] += item["quantity"]
            product_stats[item["product"]]["revenue"] += item["totalPrice"]
    top_ids = sorted(product_stats.items(), key=lambda kv: kv[1]["revenue"], reverse=True)[:5]
    products_by_id = {p.id: p for p in Product.query.filter(Product.id.in_([pid for pid, _ in top_ids])).all()}
    top_products = [
        {
            "name": products_by_id[pid].name if pid in products_by_id else pid,
            "quantity": stats["quantity"],
            "revenue": stats["revenue"],
        }
        for pid, stats in top_ids
    ]

    # recentActivity: last 10 orders
    recent = Order.query.order_by(Order.created_at.desc()).limit(10).all()
    recent_activity = [
        {
            "description": f"Order {o.order_number} - {o.customer.get('name', '')}",
            "user": o.agent.name if o.agent else None,
            "amount": o.total_amount,
            "time": o.created_at.isoformat(),
            "status": o.status,
        }
        for o in recent
    ]

    return api_response(
        200,
        {
            "totalRevenue": total_revenue,
            "todayRevenue": today_revenue,
            "activeReservations": active_reservations,
            "lowStockItems": low_stock_items,
            "totalProducts": total_products,
            "todayOrders": today_order_count,
            "revenueData": revenue_data,
            "topProducts": top_products,
            "recentActivity": recent_activity,
        },
    )
