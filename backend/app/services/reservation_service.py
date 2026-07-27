import time
from datetime import datetime

from ..extensions import db
from ..models import Reservation, Inventory, Order
from ..utils.errors import ApiError
from ..utils.logger import logger


class ReservationService:
    def create_reservation(self, agent_id, data):
        reserved_items = []
        total_amount = 0

        try:
            for item in data["items"]:
                result = self._reserve_item(item["inventoryId"], item["quantity"], item["unitPrice"])
                reserved_items.append(result["item"])
                total_amount += result["totalPrice"]

            reservation = Reservation(
                reservation_number=Reservation.generate_reservation_number(),
                agent_id=agent_id,
                customer=data["customer"],
                items=reserved_items,
                total_amount=total_amount,
                status="active",
                expires_at=Reservation.default_expiry(),
                notes=data.get("notes"),
            )
            db.session.add(reservation)
            db.session.commit()
            logger.info(f"Reservation created: {reservation.reservation_number}")
            return reservation
        except Exception:
            db.session.rollback()
            raise

    def _reserve_item(self, inventory_id, quantity, unit_price):
        for attempt in range(3):
            inv = Inventory.query.get(inventory_id)
            if not inv:
                raise ApiError(404, "Inventory not found")

            available = inv.quantity_available - inv.quantity_reserved
            if available < quantity:
                raise ApiError(400, f"Insufficient stock. Available: {available}")

            expected_version = inv.version
            updated = (
                Inventory.query.filter_by(id=inventory_id, version=expected_version)
                .update(
                    {
                        Inventory.quantity_reserved: Inventory.quantity_reserved + quantity,
                        Inventory.version: Inventory.version + 1,
                    },
                    synchronize_session=False,
                )
            )
            db.session.commit()

            if updated:
                return {
                    "item": {
                        "inventory": inventory_id,
                        "product": inv.product_id,
                        "quantityReserved": quantity,
                        "unitPrice": unit_price,
                        "totalPrice": quantity * unit_price,
                    },
                    "totalPrice": quantity * unit_price,
                }

            if attempt < 2:
                time.sleep((2 ** attempt) * 0.1)

        raise ApiError(409, "Concurrent modification detected. Please retry.")

    def cancel_reservation(self, reservation_id, user_id):
        try:
            reservation = Reservation.query.get(reservation_id)
            if not reservation:
                raise ApiError(404, "Reservation not found")
            if reservation.status != "active":
                raise ApiError(400, "Only active reservations can be cancelled")

            for item in reservation.items:
                inv = Inventory.query.get(item["inventory"])
                if inv:
                    inv.quantity_reserved -= item["quantityReserved"]

            reservation.status = "cancelled"
            db.session.commit()
            return reservation
        except Exception:
            db.session.rollback()
            raise

    def convert_to_order(self, reservation_id):
        try:
            reservation = Reservation.query.get(reservation_id)
            if not reservation:
                raise ApiError(404, "Reservation not found")
            if reservation.status != "active":
                raise ApiError(400, "Only active reservations can be converted")
            if reservation.expires_at < datetime.utcnow():
                raise ApiError(400, "Reservation expired")

            order = Order(
                order_number=Order.generate_order_number(),
                customer=reservation.customer,
                agent_id=reservation.agent_id,
                items=[
                    {
                        "product": i["product"],
                        "inventory": i["inventory"],
                        "quantity": i["quantityReserved"],
                        "unitPrice": i["unitPrice"],
                        "totalPrice": i["totalPrice"],
                    }
                    for i in reservation.items
                ],
                total_amount=reservation.total_amount,
                source="reservation",
                source_reservation_id=reservation.id,
                status="confirmed",
            )
            order.recompute_totals()
            order.total_amount = reservation.total_amount
            db.session.add(order)

            for item in reservation.items:
                inv = Inventory.query.get(item["inventory"])
                if inv:
                    inv.quantity_available -= item["quantityReserved"]
                    inv.quantity_reserved -= item["quantityReserved"]

            reservation.status = "converted"
            reservation.converted_to_order_id = order.id
            db.session.commit()
            return reservation, order
        except Exception:
            db.session.rollback()
            raise
