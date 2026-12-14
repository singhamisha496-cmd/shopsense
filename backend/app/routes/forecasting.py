from fastapi import APIRouter, HTTPException, Depends
from app.database.connection import db
from bson import ObjectId
from app.dependencies.auth import require_roles
from datetime import datetime, timedelta, timezone
from collections import defaultdict
import math

router = APIRouter(
    prefix="/forecasting",
    tags=["Demand Forecasting"]
)


@router.get("/{product_id}")
def forecast_product_demand(
    product_id: str,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):

    # Validate product ID
    if not ObjectId.is_valid(product_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid product ID."
        )

    # Find product
    product = db.products.find_one({
        "_id": ObjectId(product_id)
    })

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found."
        )

    if current_user["role"] == "vendor":
        user_id = str(current_user["id"])
        vendor = db.vendors.find_one({"user_id": user_id})
        if not vendor and ObjectId.is_valid(user_id):
            vendor = db.vendors.find_one({"user_id": ObjectId(user_id)})
        if not vendor:
            raise HTTPException(
                status_code=404,
                detail="No vendor profile is linked to this account."
            )
        if str(product.get("vendor_id")) != str(vendor["_id"]):
            raise HTTPException(
                status_code=403,
                detail="You can only forecast demand for your own products."
            )

    # Fetch completed transactions
    transactions = list(
        db.transactions.find({
            "product_id": {"$in": [product_id, ObjectId(product_id)]},
            "payment_status": {"$regex": "^completed$", "$options": "i"}
        }).sort("created_at", 1)
    )

    current_stock = product.get("stock_quantity", 0)

    if not transactions:
        return {
            "product_id": product_id,
            "product_name": product.get("name"),
            "current_stock": current_stock,
            "historical_transactions": 0,
            "forecast_status": "insufficient_data",
            "message": "No completed sales history available.",
            "forecast": [],
            "total_forecast_demand": 0,
            "suggested_replenishment": 0
        }

    # Aggregate units sold per day
    daily_sales = defaultdict(int)

    for transaction in transactions:
        created_at = transaction.get("created_at")

        if created_at is None:
            continue

        # Support both native MongoDB datetimes and ISO date strings.
        if isinstance(created_at, str):
            try:
                created_at = datetime.fromisoformat(
                    created_at.replace("Z", "+00:00")
                )
            except ValueError:
                continue

        if not isinstance(created_at, datetime):
            continue

        sale_date = created_at.date()
        daily_sales[sale_date] += int(transaction.get("quantity", 0) or 0)

    if not daily_sales:
        return {
            "product_id": product_id,
            "product_name": product.get("name"),
            "current_stock": current_stock,
            "historical_transactions": len(transactions),
            "forecast_status": "insufficient_data",
            "message": "Transaction dates are unavailable.",
            "forecast": [],
            "total_forecast_demand": 0,
            "suggested_replenishment": 0
        }

    # Calculate observed date range
    first_sale_date = min(daily_sales.keys())
    last_sale_date = max(daily_sales.keys())

    observed_days = (
        last_sale_date - first_sale_date
    ).days + 1

    total_units_sold = sum(daily_sales.values())

    average_daily_demand = (
        total_units_sold / observed_days
    )

    # Next 7 days baseline forecast
    today = datetime.now(timezone.utc).date()

    forecast = []

    for day in range(1, 8):
        forecast_date = today + timedelta(days=day)

        forecast.append({
            "date": forecast_date.isoformat(),
            "predicted_demand": round(
                average_daily_demand, 2
            )
        })

    total_forecast_demand = math.ceil(
        average_daily_demand * 7
    )

    # Suggested replenishment
    reorder_level = product.get("reorder_level", 5)

    suggested_replenishment = max(
        0,
        total_forecast_demand + reorder_level - current_stock
    )

    return {
        "product_id": product_id,
        "product_name": product.get("name"),
        "current_stock": current_stock,
        "historical_transactions": len(transactions),
        "historical_units_sold": total_units_sold,
        "observed_days": observed_days,
        "average_daily_demand": round(
            average_daily_demand, 2
        ),
        "forecast_status": (
            "experimental"
            if len(transactions) < 30
            else "baseline"
        ),
        "data_warning": (
            "Limited sales history. This is a simple average-based "
            "baseline, not a validated ML prediction."
            if len(transactions) < 30 else None
        ),
        "forecast": forecast,
        "total_forecast_demand": total_forecast_demand,
        "suggested_replenishment": suggested_replenishment
    }