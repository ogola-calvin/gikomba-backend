from datetime import datetime

from flask import Blueprint, request, g

from ..extensions import db
from ..models import Order, Inventory, StockMovement
from ..auth import authenticate, authorize
from ..utils.errors import ApiError
from ..utils.responses import api_response

bp = Blueprint("orders", __name__, url_prefix="/api/orders")


@bp.post("")
@authenticate
@authorize("admin", "warehouse", "agent")
def create():
    body = request.get_json(force=True, silent=True) or {}
    items = body.get("items") or []
    if not items:
        raise ApiError(400, '"items" must be a non-empty array')

    try:
        order_number = Order.generate_order_number()
        order_items = []

        for item in items:
            inv = Inventory.query.filter_by(product_id=item["product"]).filter(
                Inventory.quantity_available >= item["quantity"]
            ).first()
            if not inv:
                raise ApiError(400, f"Insufficient stock for product {item['product']}")

            prev_qty = inv.quantity_available
            inv.quantity_available -= item["quantity"]

            total_price = item.get("totalPrice", item["quantity"] * item["unitPrice"])
            order_items.append(
                {
                    "product": item["product"],
                    "inventory": inv.id,
                    "quantity": item["quantity"],
                    "unitPrice": item["unitPrice"],
                    "totalPrice": total_price,
                }
            )

            db.session.add(
                StockMovement(
                    inventory_id=inv.id,
                    product_id=item["product"],
                    type="deduction",
                    quantity=-item["quantity"],
                    previous_quantity=prev_qty,
                    new_quantity=inv.quantity_available,
                    reference=order_number,
                    reference_type="order",
                    performed_by_id=g.current_user.id,
                )
            )

        order = Order(
            order_number=order_number,
            customer=body.get("customer", {}),
            agent_id=g.current_user.id,
            items=order_items,
            discount=body.get("discount", 0),
            tax=body.get("tax", 0),
            total_amount=0,
            status=body.get("status", "pending"),
            payment_status=body.get("paymentStatus", "pending"),
            payment_method=body.get("paymentMethod", "cash"),
            source="direct",
            notes=body.get("notes"),
        )
        order.recompute_totals()
        db.session.add(order)
        db.session.commit()

        return api_response(201, {"order": order.to_dict()})
    except Exception:
        db.session.rollback()
        raise


@bp.get("")
@authenticate
@authorize("admin", "warehouse", "agent")
def get_all():
    status = request.args.get("status")
    search = request.args.get("search")
    page = int(request.args.get("page", 1))
    limit = int(request.args.get("limit", 20))

    query = Order.query
    if g.current_user.role == "agent":
        query = query.filter_by(agent_id=g.current_user.id)
    if status:
        query = query.filter_by(status=status)

    all_matches = query.order_by(Order.created_at.desc()).all()
    if search:
        s = search.lower()
        all_matches = [
            o for o in all_matches if s in o.order_number.lower() or s in (o.customer.get("name", "").lower())
        ]

    total = len(all_matches)
    start = (page - 1) * limit
    page_items = all_matches[start : start + limit]

    return api_response(
        200,
        {
            "orders": [o.to_dict(populate_agent=True, populate_items_product=True) for o in page_items],
            "pagination": {"page": page, "limit": limit, "total": total, "pages": max(1, -(-total // limit))},
        },
    )


@bp.get("/<id>")
@authenticate
@authorize("admin", "warehouse", "agent")
def get_by_id(id):
    order = Order.query.get(id)
    if not order:
        raise ApiError(404, "Not found")
    return api_response(200, {"order": order.to_dict(populate_agent=True, populate_items_product=True)})


@bp.put("/<id>/status")
@authenticate
@authorize("admin", "warehouse")
def update_status(id):
    body = request.get_json(force=True, silent=True) or {}
    order = Order.query.get(id)
    if not order:
        raise ApiError(404, "Not found")

    order.status = body.get("status")

    if order.status == "cancelled":
        for item in order.items:
            inv = Inventory.query.filter_by(product_id=item["product"]).first()
            if inv:
                inv.quantity_available += item["quantity"]

    db.session.commit()
    return api_response(200, {"order": order.to_dict()})
