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

    # Use the same rolling lookback window as Smart Reorder Recommendations.
    # This avoids treating a single sale day as the daily demand rate.
    lookback_days = 30
    now = datetime.now(timezone.utc)
    start_date = now - timedelta(days=lookback_days)

    transactions = list(
        db.transactions.find({
            "product_id": {"$in": [product_id, ObjectId(product_id)]},
            "payment_status": {"$regex": "^completed$", "$options": "i"}
        })
    )

    current_stock = product.get("stock_quantity", 0)
    total_units_sold = 0
    valid_sales = 0

    for transaction in transactions:
        created_at = transaction.get("created_at")

        if isinstance(created_at, str):
            try:
                created_at = datetime.fromisoformat(
                    created_at.replace("Z", "+00:00")
                )
            except ValueError:
                continue

        if not isinstance(created_at, datetime):
            continue

        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)

        if created_at >= start_date:
            total_units_sold += int(transaction.get("quantity", 0) or 0)
            valid_sales += 1

    if valid_sales == 0:
        return {
            "product_id": product_id,
            "product_name": product.get("name"),
            "current_stock": current_stock,
            "historical_transactions": 0,
            "forecast_status": "insufficient_data",
            "message": "No completed sales history available in the last 30 days.",
            "forecast": [],
            "total_forecast_demand": 0,
            "suggested_replenishment": 0
        }

    average_daily_demand = total_units_sold / lookback_days

    # Next 7 days baseline forecast
    forecast = []

    for day in range(1, 8):
        forecast_date = now.date() + timedelta(days=day)

        forecast.append({
            "date": forecast_date.isoformat(),
            "predicted_demand": round(average_daily_demand, 2)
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
        "historical_transactions": valid_sales,
        "historical_units_sold": total_units_sold,
        "lookback_days": lookback_days,
        "average_daily_demand": round(average_daily_demand, 2),
        "forecast_status": (
            "experimental"
            if valid_sales < 30
            else "baseline"
        ),
        "data_warning": (
            "Limited sales history. This is a simple average-based "
            "baseline, not a validated ML prediction."
            if valid_sales < 30 else None
        ),
        "forecast": forecast,
        "total_forecast_demand": total_forecast_demand,
        "suggested_replenishment": suggested_replenishment
    }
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