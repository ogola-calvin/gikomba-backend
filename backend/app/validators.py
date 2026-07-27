import re

from .utils.errors import ApiError

PHONE_RE = re.compile(r"^\+?[\d\s-]{10,15}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _errors_or_raise(errors):
    if errors:
        raise ApiError(400, ", ".join(errors))


def validate_restock(body):
    errors = []
    quantity = body.get("quantity")
    unit_cost = body.get("unitCost")

    if not isinstance(quantity, int) or quantity < 1:
        errors.append('"quantity" must be a positive integer')
    if not isinstance(unit_cost, (int, float)) or unit_cost < 0:
        errors.append('"unitCost" must be a number >= 0')
    if "supplier" in body and body["supplier"] and len(str(body["supplier"])) > 100:
        errors.append('"supplier" length must be <= 100')
    if "notes" in body and body["notes"] and len(str(body["notes"])) > 500:
        errors.append('"notes" length must be <= 500')

    _errors_or_raise(errors)


def validate_reservation_create(body):
    errors = []
    customer = body.get("customer")

    if not customer or not isinstance(customer, dict):
        errors.append('"customer" is required')
    else:
        name = customer.get("name")
        if not name or not (2 <= len(name) <= 100):
            errors.append('"customer.name" must be 2-100 characters')
        phone = customer.get("phone")
        if phone and not PHONE_RE.match(phone):
            errors.append('"customer.phone" is not a valid phone number')
        email = customer.get("email")
        if email and not EMAIL_RE.match(email):
            errors.append('"customer.email" must be a valid email')
        location = customer.get("location")
        if location and len(location) > 200:
            errors.append('"customer.location" length must be <= 200')

    items = body.get("items")
    if not items or not isinstance(items, list) or len(items) < 1:
        errors.append('"items" must be a non-empty array')
    else:
        for item in items:
            if not item.get("inventoryId"):
                errors.append('"items[].inventoryId" is required')
            qty = item.get("quantity")
            if not isinstance(qty, int) or qty < 1:
                errors.append('"items[].quantity" must be a positive integer')
            price = item.get("unitPrice")
            if not isinstance(price, (int, float)) or price < 0:
                errors.append('"items[].unitPrice" must be a number >= 0')

    notes = body.get("notes")
    if notes and len(notes) > 500:
        errors.append('"notes" length must be <= 500')

    _errors_or_raise(errors)
