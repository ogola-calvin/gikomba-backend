from datetime import datetime

from flask import Blueprint, request, g

from ..extensions import db
from ..models import Inventory, Product, StockMovement
from ..auth import authenticate, authorize
from ..utils.errors import ApiError
from ..utils.responses import api_response
from ..validators import validate_restock

bp = Blueprint("inventory", __name__, url_prefix="/api/inventory")


@bp.get("")
@authenticate
@authorize("admin", "warehouse", "agent")
def get_all():
    search = request.args.get("search")
    status = request.args.get("status")
    page = int(request.args.get("page", 1))
    limit = int(request.args.get("limit", 50))

    query = Inventory.query

    if status == "low_stock":
        items = [i for i in query.all() if (i.quantity_available - i.quantity_reserved) <= i.reorder_point]
    elif status == "out_of_stock":
        items = [i for i in query.all() if (i.quantity_available - i.quantity_reserved) == 0]
    else:
        items = query.all()

    if search:
        s = search.lower()
        items = [i for i in items if i.product and s in i.product.name.lower()]
    else:
        items = [i for i in items if i.product]

    total = len(items)
    start = (page - 1) * limit
    page_items = items[start : start + limit]

    return api_response(
        200,
        {
            "inventories": [i.to_dict(populate_product=True, populate_category=True) for i in page_items],
            "pagination": {"page": page, "limit": limit, "total": total, "pages": max(1, -(-total // limit))},
        },
    )


@bp.get("/low-stock")
@authenticate
@authorize("admin", "warehouse")
def get_low_stock():
    items = [
        i for i in Inventory.query.all() if (i.quantity_available - i.quantity_reserved) <= i.reorder_point
    ]
    return api_response(200, {"lowStockItems": [i.to_dict(populate_product=True) for i in items]})


@bp.get("/<id>")
@authenticate
@authorize("admin", "warehouse", "agent")
def get_by_id(id):
    inventory = Inventory.query.get(id)
    if not inventory:
        raise ApiError(404, "Not found")
    return api_response(200, {"inventory": inventory.to_dict(populate_product=True)})


@bp.post("/<id>/restock")
@authenticate
@authorize("admin", "warehouse")
def restock(id):
    body = request.get_json(force=True, silent=True) or {}
    validate_restock(body)

    inventory = Inventory.query.get(id)
    if not inventory:
        raise ApiError(404, "Not found")

    quantity = body["quantity"]
    unit_cost = body["unitCost"]
    supplier = body.get("supplier")
    notes = body.get("notes")

    prev = inventory.quantity_available
    inventory.quantity_available += quantity
    inventory.last_restock_date = datetime.utcnow()

    movement = StockMovement(
        inventory_id=inventory.id,
        product_id=inventory.product_id,
        type="restock",
        quantity=quantity,
        previous_quantity=prev,
        new_quantity=inventory.quantity_available,
        unit_cost=unit_cost,
        reference=f"RESTOCK-{int(datetime.utcnow().timestamp() * 1000)}",
        reference_type="restock",
        performed_by_id=g.current_user.id,
        notes=(f"supplier: {supplier}. {notes or ''}".strip() if supplier else notes),
    )
    db.session.add(movement)
    db.session.commit()

    return api_response(200, {"inventory": inventory.to_dict()})
