"""
Seeds the SQLite database with a default admin user, categories, and a
handful of sample products/inventory so the UI has something to show on
first run.

Usage:
    python seed.py
"""
import random

from app import create_app
from app.extensions import db
from app.models import User, Category, Product, Inventory

app = create_app()

CATEGORIES = [
    "Cement & Concrete",
    "Steel & Metals",
    "Paint & Coatings",
    "Plumbing",
    "Electrical",
    "Tools & Hardware",
    "Wood & Timber",
    "Roofing Materials",
    "General Building",
]

SAMPLE_PRODUCTS = [
    {"name": "Portland Cement 50kg", "sku": "CEM-001", "category": "Cement & Concrete", "unit": "bag", "unitPrice": 750, "costPrice": 650},
    {"name": "Steel Rebar 12mm x 6m", "sku": "STL-012", "category": "Steel & Metals", "unit": "piece", "unitPrice": 950, "costPrice": 820},
    {"name": "Emulsion Paint White 20L", "sku": "PNT-020", "category": "Paint & Coatings", "unit": "box", "unitPrice": 4200, "costPrice": 3500},
    {"name": "PVC Pipe 4 inch x 6m", "sku": "PLM-004", "category": "Plumbing", "unit": "piece", "unitPrice": 1300, "costPrice": 1050},
    {"name": "Electrical Cable 2.5mm (100m roll)", "sku": "ELC-025", "category": "Electrical", "unit": "roll", "unitPrice": 6800, "costPrice": 5900},
    {"name": "Claw Hammer 16oz", "sku": "TLS-016", "category": "Tools & Hardware", "unit": "piece", "unitPrice": 850, "costPrice": 600},
    {"name": "Timber 2x4 Cypress", "sku": "WD-024", "category": "Wood & Timber", "unit": "piece", "unitPrice": 450, "costPrice": 350},
    {"name": "Iron Sheet Gauge 30", "sku": "RF-030", "category": "Roofing Materials", "unit": "piece", "unitPrice": 980, "costPrice": 830},
]


def run():
    with app.app_context():
        db.create_all()

        admin_email = app.config["ADMIN_EMAIL"]
        if not User.query.filter_by(email=admin_email).first():
            admin = User(
                email=admin_email,
                name="System Admin",
                role="admin",
                auth_provider="email",
                is_active=True,
            )
            admin.set_password(app.config["ADMIN_PASSWORD"])
            db.session.add(admin)
            print(f"Default admin created ({admin_email} / {app.config['ADMIN_PASSWORD']})")

        cat_objs = {}
        for name in CATEGORIES:
            existing = Category.query.filter_by(name=name).first()
            if not existing:
                existing = Category(name=name)
                db.session.add(existing)
            cat_objs[name] = existing
        db.session.commit()
        print("Categories initialized")

        for p in SAMPLE_PRODUCTS:
            if Product.query.filter_by(sku=p["sku"]).first():
                continue
            product = Product(
                name=p["name"],
                sku=p["sku"],
                category_id=cat_objs[p["category"]].id,
                unit=p["unit"],
                unit_price=p["unitPrice"],
                cost_price=p["costPrice"],
                is_active=True,
            )
            db.session.add(product)
            db.session.flush()

            db.session.add(
                Inventory(
                    product_id=product.id,
                    quantity_available=random.randint(20, 200),
                    reorder_point=15,
                    reorder_quantity=50,
                    status="active",
                )
            )
        db.session.commit()
        print("Sample products & inventory seeded")


if __name__ == "__main__":
    run()
