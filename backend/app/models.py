from datetime import datetime, timedelta
import bcrypt

from .extensions import db
from .utils.ids import gen_id


def now():
    return datetime.utcnow()


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.String(24), primary_key=True, default=gen_id)
    email = db.Column(db.String(255), unique=True, nullable=False)
    name = db.Column(db.String(255), nullable=False)
    avatar = db.Column(db.String(500))
    role = db.Column(db.String(20), default="agent")  # admin | warehouse | agent
    auth_provider = db.Column(db.String(20), nullable=False)  # google | email
    google_id = db.Column(db.String(255), unique=True, nullable=True)
    password_hash = db.Column(db.String(255), nullable=True)
    phone = db.Column(db.String(50))
    is_active = db.Column(db.Boolean, default=True)
    last_login = db.Column(db.DateTime, nullable=True)
    permissions = db.Column(db.JSON, default=list)
    created_at = db.Column(db.DateTime, default=now)
    updated_at = db.Column(db.DateTime, default=now, onupdate=now)

    def set_password(self, raw_password):
        self.password_hash = bcrypt.hashpw(raw_password.encode(), bcrypt.gensalt(12)).decode()

    def check_password(self, candidate):
        if not self.password_hash:
            return False
        return bcrypt.checkpw(candidate.encode(), self.password_hash.encode())

    def to_dict(self, include_private=False):
        d = {
            "_id": self.id,
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "avatar": self.avatar,
            "role": self.role,
            "authProvider": self.auth_provider,
            "phone": self.phone,
            "isActive": self.is_active,
            "lastLogin": self.last_login.isoformat() if self.last_login else None,
            "permissions": self.permissions or [],
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_private:
            d["googleId"] = self.google_id
        return d


class Category(db.Model):
    __tablename__ = "categories"

    id = db.Column(db.String(24), primary_key=True, default=gen_id)
    name = db.Column(db.String(255), unique=True, nullable=False)
    description = db.Column(db.Text)
    parent_id = db.Column(db.String(24), db.ForeignKey("categories.id"), nullable=True)
    is_active = db.Column(db.Boolean, default=True)
    sort_order = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=now)
    updated_at = db.Column(db.DateTime, default=now, onupdate=now)

    def to_dict(self):
        return {
            "_id": self.id,
            "name": self.name,
            "description": self.description,
            "parent": self.parent_id,
            "isActive": self.is_active,
            "sortOrder": self.sort_order,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }


class Product(db.Model):
    __tablename__ = "products"

    id = db.Column(db.String(24), primary_key=True, default=gen_id)
    name = db.Column(db.String(255), nullable=False)
    sku = db.Column(db.String(100), unique=True, nullable=False)
    description = db.Column(db.Text)
    category_id = db.Column(db.String(24), db.ForeignKey("categories.id"), nullable=False)
    unit = db.Column(db.String(20), nullable=False)
    unit_price = db.Column(db.Float, nullable=False)
    cost_price = db.Column(db.Float)
    brand = db.Column(db.String(255))
    supplier = db.Column(db.JSON, default=dict)  # { name, contact, leadTime }
    barcode = db.Column(db.String(100))
    images = db.Column(db.JSON, default=list)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=now)
    updated_at = db.Column(db.DateTime, default=now, onupdate=now)

    category = db.relationship("Category")

    def to_dict(self, populate_category=False):
        d = {
            "_id": self.id,
            "name": self.name,
            "sku": self.sku,
            "description": self.description,
            "category": self.category.to_dict() if populate_category and self.category else self.category_id,
            "unit": self.unit,
            "unitPrice": self.unit_price,
            "costPrice": self.cost_price,
            "brand": self.brand,
            "supplier": self.supplier or {},
            "barcode": self.barcode,
            "images": self.images or [],
            "isActive": self.is_active,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }
        return d


class Inventory(db.Model):
    __tablename__ = "inventory"

    id = db.Column(db.String(24), primary_key=True, default=gen_id)
    product_id = db.Column(db.String(24), db.ForeignKey("products.id"), nullable=False)
    warehouse_id = db.Column(db.String(24), nullable=True)
    quantity_available = db.Column(db.Integer, nullable=False, default=0)
    quantity_reserved = db.Column(db.Integer, default=0)
    quantity_on_order = db.Column(db.Integer, default=0)
    reorder_point = db.Column(db.Integer, nullable=False, default=0)
    reorder_quantity = db.Column(db.Integer, nullable=False, default=0)
    version = db.Column(db.Integer, default=0)
    last_restock_date = db.Column(db.DateTime, nullable=True)
    status = db.Column(db.String(20), default="active")  # active | discontinued | seasonal
    item_metadata = db.Column(db.JSON, default=dict)  # { sku, bin, location }
    created_at = db.Column(db.DateTime, default=now)
    updated_at = db.Column(db.DateTime, default=now, onupdate=now)

    product = db.relationship("Product")

    __table_args__ = (db.UniqueConstraint("product_id", "warehouse_id", name="uix_product_warehouse"),)

    def to_dict(self, populate_product=False, populate_category=False):
        d = {
            "_id": self.id,
            "product": self.product.to_dict(populate_category=populate_category) if populate_product and self.product else self.product_id,
            "warehouse": self.warehouse_id,
            "quantityAvailable": self.quantity_available,
            "quantityReserved": self.quantity_reserved,
            "quantityOnOrder": self.quantity_on_order,
            "reorderPoint": self.reorder_point,
            "reorderQuantity": self.reorder_quantity,
            "version": self.version,
            "lastRestockDate": self.last_restock_date.isoformat() if self.last_restock_date else None,
            "status": self.status,
            "metadata": self.item_metadata or {},
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }
        return d


class Order(db.Model):
    __tablename__ = "orders"

    id = db.Column(db.String(24), primary_key=True, default=gen_id)
    order_number = db.Column(db.String(50), unique=True, nullable=False)
    customer = db.Column(db.JSON, nullable=False)  # { name, phone, email, location }
    agent_id = db.Column(db.String(24), db.ForeignKey("users.id"), nullable=False)
    items = db.Column(db.JSON, nullable=False)  # [{ product, inventory, quantity, unitPrice, totalPrice }]
    subtotal = db.Column(db.Float, default=0)
    discount = db.Column(db.Float, default=0)
    tax = db.Column(db.Float, default=0)
    total_amount = db.Column(db.Float, nullable=False)
    status = db.Column(db.String(20), default="pending")
    payment_status = db.Column(db.String(20), default="pending")
    payment_method = db.Column(db.String(20), default="cash")
    source = db.Column(db.String(20), nullable=False)  # direct | reservation
    source_reservation_id = db.Column(db.String(24), nullable=True)
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=now)
    updated_at = db.Column(db.DateTime, default=now, onupdate=now)

    agent = db.relationship("User")

    def recompute_totals(self):
        self.subtotal = sum(i["totalPrice"] for i in self.items)
        self.total_amount = self.subtotal - (self.discount or 0) + (self.tax or 0)

    def to_dict(self, populate_agent=False, populate_items_product=False):
        items = self.items
        if populate_items_product:
            product_ids = {i["product"] for i in items}
            products = {p.id: p for p in Product.query.filter(Product.id.in_(product_ids)).all()}
            items = []
            for i in self.items:
                item = dict(i)
                p = products.get(i["product"])
                item["product"] = (
                    {"_id": p.id, "name": p.name, "sku": p.sku, "unitPrice": p.unit_price} if p else i["product"]
                )
                items.append(item)

        return {
            "_id": self.id,
            "orderNumber": self.order_number,
            "customer": self.customer,
            "agent": self.agent.to_dict() if populate_agent and self.agent else self.agent_id,
            "items": items,
            "subtotal": self.subtotal,
            "discount": self.discount,
            "tax": self.tax,
            "totalAmount": self.total_amount,
            "status": self.status,
            "paymentStatus": self.payment_status,
            "paymentMethod": self.payment_method,
            "source": self.source,
            "sourceReservation": self.source_reservation_id,
            "notes": self.notes,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }

    @staticmethod
    def generate_order_number():
        date_str = datetime.utcnow().strftime("%Y%m%d")
        today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        count = Order.query.filter(Order.created_at >= today_start).count()
        return f"ORD-{date_str}-{str(count + 1).zfill(5)}"


class Reservation(db.Model):
    __tablename__ = "reservations"

    id = db.Column(db.String(24), primary_key=True, default=gen_id)
    reservation_number = db.Column(db.String(50), unique=True, nullable=False)
    agent_id = db.Column(db.String(24), db.ForeignKey("users.id"), nullable=False)
    customer = db.Column(db.JSON, nullable=False)
    items = db.Column(db.JSON, nullable=False)  # [{ inventory, product, quantityReserved, unitPrice, totalPrice }]
    total_amount = db.Column(db.Float, nullable=False)
    status = db.Column(db.String(20), default="active")  # active | expired | converted | cancelled
    expires_at = db.Column(db.DateTime, nullable=False)
    converted_to_order_id = db.Column(db.String(24), nullable=True)
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=now)
    updated_at = db.Column(db.DateTime, default=now, onupdate=now)

    agent = db.relationship("User")

    def to_dict(self, populate_agent=False, populate_items_product=False):
        items = self.items
        if populate_items_product:
            product_ids = {i["product"] for i in items}
            products = {p.id: p for p in Product.query.filter(Product.id.in_(product_ids)).all()}
            items = []
            for i in self.items:
                item = dict(i)
                p = products.get(i["product"])
                item["product"] = {"_id": p.id, "name": p.name, "sku": p.sku} if p else i["product"]
                items.append(item)

        return {
            "_id": self.id,
            "reservationNumber": self.reservation_number,
            "agent": self.agent.to_dict() if populate_agent and self.agent else self.agent_id,
            "customer": self.customer,
            "items": items,
            "totalAmount": self.total_amount,
            "status": self.status,
            "expiresAt": self.expires_at.isoformat() if self.expires_at else None,
            "convertedToOrder": self.converted_to_order_id,
            "notes": self.notes,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }

    @staticmethod
    def generate_reservation_number():
        date_str = datetime.utcnow().strftime("%Y%m%d")
        today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        count = Reservation.query.filter(Reservation.created_at >= today_start).count()
        return f"RES-{date_str}-{str(count + 1).zfill(4)}"

    @staticmethod
    def default_expiry():
        return datetime.utcnow() + timedelta(hours=24)


class StockMovement(db.Model):
    __tablename__ = "stock_movements"

    id = db.Column(db.String(24), primary_key=True, default=gen_id)
    inventory_id = db.Column(db.String(24), db.ForeignKey("inventory.id"), nullable=False)
    product_id = db.Column(db.String(24), db.ForeignKey("products.id"), nullable=False)
    type = db.Column(db.String(20), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    previous_quantity = db.Column(db.Integer, nullable=False)
    new_quantity = db.Column(db.Integer, nullable=False)
    unit_cost = db.Column(db.Float, nullable=True)
    reference = db.Column(db.String(100), nullable=False)
    reference_type = db.Column(db.String(20))  # order | reservation | restock | manual
    performed_by_id = db.Column(db.String(24), db.ForeignKey("users.id"), nullable=False)
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=now)

    product = db.relationship("Product")
    performed_by = db.relationship("User")

    def to_dict(self, populate=False):
        return {
            "_id": self.id,
            "inventory": self.inventory_id,
            "product": {"_id": self.product.id, "name": self.product.name, "sku": self.product.sku}
            if populate and self.product
            else self.product_id,
            "type": self.type,
            "quantity": self.quantity,
            "previousQuantity": self.previous_quantity,
            "newQuantity": self.new_quantity,
            "unitCost": self.unit_cost,
            "reference": self.reference,
            "referenceType": self.reference_type,
            "performedBy": {"_id": self.performed_by.id, "name": self.performed_by.name}
            if populate and self.performed_by
            else self.performed_by_id,
            "notes": self.notes,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }


class AuditLog(db.Model):
    __tablename__ = "audit_logs"

    id = db.Column(db.String(24), primary_key=True, default=gen_id)
    user_id = db.Column(db.String(24), nullable=True)
    user_email = db.Column(db.String(255), nullable=True)
    action = db.Column(db.String(100), nullable=False)
    entity_type = db.Column(db.String(50))
    entity_id = db.Column(db.String(24), nullable=True)
    method = db.Column(db.String(10))
    endpoint = db.Column(db.String(255))
    status_code = db.Column(db.Integer)
    ip_address = db.Column(db.String(64))
    user_agent = db.Column(db.String(500))
    request_body = db.Column(db.JSON)
    response_status = db.Column(db.String(20))  # success | error
    duration = db.Column(db.Integer)
    error_message = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=now)
