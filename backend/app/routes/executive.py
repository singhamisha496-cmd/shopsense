from collections import defaultdict
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends

from app.database.connection import db
from app.dependencies.auth import require_roles
from app.services.executive_service import executive_metrics

router = APIRouter(tags=["Executive Analytics"])


@router.get("/executive")
def executive_dashboard(
    current_user: dict = Depends(require_roles("admin"))
):
    """Synthetic 100K test-dataset metrics (kept for benchmark reporting)."""
    return executive_metrics()


def _find_document(collection, raw_id):
    if raw_id is None:
        return None
    value = str(raw_id)
    document = None
    if ObjectId.is_valid(value):
        document = collection.find_one({"_id": ObjectId(value)})
    if document is None:
        document = collection.find_one({"_id": value})
    return document


@router.get("/executive/live")
def live_executive_dashboard(
    current_user: dict = Depends(require_roles("admin"))
):
    """Aggregate customer orders and completed recorded sales from MongoDB."""
    orders = list(db.orders.find(
        {"status": {"$nin": ["cancelled", "canceled", "refunded"]}},
        {"items": 1, "total_amount": 1, "status": 1, "created_at": 1}
    ))
    transactions = list(db.transactions.find(
        {"payment_status": {"$regex": "^completed$", "$options": "i"}},
        {"product_id": 1, "vendor_id": 1, "quantity": 1,
         "unit_price": 1, "total_amount": 1, "created_at": 1}
    ))

    vendor_sales = defaultdict(float)
    product_sales = defaultdict(float)
    sales_values = []
    total_revenue = 0.0
    total_order_value = 0.0

    for order in orders:
        order_total = float(order.get("total_amount", 0) or 0)
        total_order_value += order_total
        total_revenue += order_total
        sales_values.append(order_total)

        for item in order.get("items", []):
            product_id = str(item.get("product_id", "Unknown"))
            subtotal = item.get("subtotal")
            if subtotal is None:
                subtotal = float(item.get("price", 0) or 0) * int(item.get("quantity", 0) or 0)
            product_sales[product_id] += float(subtotal or 0)

    for transaction in transactions:
        amount = transaction.get("total_amount")
        if amount is None:
            amount = float(transaction.get("unit_price", 0) or 0) * int(transaction.get("quantity", 0) or 0)
        amount = float(amount or 0)
        total_revenue += amount
        sales_values.append(amount)

        product_id = str(transaction.get("product_id", "Unknown"))
        product_sales[product_id] += amount

        vendor_id = transaction.get("vendor_id")
        if vendor_id:
            vendor_sales[str(vendor_id)] += amount
        else:
            product = _find_document(db.products, transaction.get("product_id"))
            if product and product.get("vendor_id") is not None:
                vendor_sales[str(product["vendor_id"])] += amount

    # Customer checkout orders store product IDs but not vendor IDs.
    # Attribute their revenue to the current product owner.
    for order in orders:
        for item in order.get("items", []):
            product = _find_document(db.products, item.get("product_id"))
            if not product or product.get("vendor_id") is None:
                continue
            subtotal = item.get("subtotal")
            if subtotal is None:
                subtotal = float(item.get("price", 0) or 0) * int(item.get("quantity", 0) or 0)
            vendor_sales[str(product["vendor_id"])] += float(subtotal or 0)

    top_vendors = []
    for vendor_id, amount in sorted(vendor_sales.items(), key=lambda entry: entry[1], reverse=True)[:10]:
        vendor = _find_document(db.vendors, vendor_id)
        top_vendors.append({
            "vendor_id": vendor_id,
            "vendor_name": (vendor or {}).get("business_name") or (vendor or {}).get("name") or f"Vendor {vendor_id}",
            "total_sales": round(amount, 2)
        })

    top_products = []
    for product_id, amount in sorted(product_sales.items(), key=lambda entry: entry[1], reverse=True)[:10]:
        product = _find_document(db.products, product_id)
        top_products.append({
            "product_id": product_id,
            "product_name": (product or {}).get("name") or f"Product {product_id}",
            "total_sales": round(amount, 2)
        })

    ranges = [
        ("0-500", 0, 500),
        ("501-1000", 500, 1000),
        ("1001-2000", 1000, 2000),
        ("2001-3000", 2000, 3000),
        ("3001-5000", 3000, 5000),
        ("5000+", 5000, float("inf")),
    ]
    distribution = []
    for label, lower, upper in ranges:
        count = sum(1 for value in sales_values if lower < value <= upper) if lower else sum(1 for value in sales_values if 0 <= value <= upper)
        distribution.append({
            "sales_range": label,
            "transaction_count": count
        })

    record_count = len(orders) + len(transactions)
    average_sales = total_revenue / record_count if record_count else 0
    leading_vendor = top_vendors[0] if top_vendors else None

    return {
        "source": "MongoDB",
        "dataset_type": "live_marketplace",
        "last_updated": datetime.now(timezone.utc).isoformat(),
        "total_transactions": record_count,
        "total_orders": len(orders),
        "recorded_sales_transactions": len(transactions),
        "revenue": round(total_revenue, 2),
        "order_revenue": round(total_order_value, 2),
        "average_sales": round(average_sales, 2),
        "top_vendor": leading_vendor["vendor_name"] if leading_vendor else "N/A",
        "top_vendor_id": leading_vendor["vendor_id"] if leading_vendor else None,
        "top_10_vendors": top_vendors,
        "top_10_products": top_products,
        "sales_distribution": distribution
    }
