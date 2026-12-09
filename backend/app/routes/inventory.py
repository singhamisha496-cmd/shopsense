
from fastapi import APIRouter, HTTPException
from app.database.connection import db
from app.schemas.inventory import StockAdjustment
from bson import ObjectId
from pymongo import ReturnDocument
from datetime import datetime, timezone, timedelta
import math

router = APIRouter(prefix="/inventory", tags=["Inventory"])


def get_stock_status(stock):
    if stock == 0:
        return "Out of Stock"
    elif stock <= 5:
        return "Low Stock"
    return "In Stock"


@router.get("/")
def get_inventory():
    products = list(db.products.find())
    inventory = []

    for product in products:
        stock = product.get("stock_quantity", 0)

        inventory.append({
            "product_id": str(product["_id"]),
            "product_name": product.get("name", "Unknown Product"),
            "category": product.get("category", "Uncategorized"),
            "stock_quantity": stock,
            "stock_status": get_stock_status(stock)
        })

    return inventory


@router.patch("/{product_id}/adjust")
def adjust_stock(product_id: str, adjustment: StockAdjustment):

    if not ObjectId.is_valid(product_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid product ID format."
        )

    product_object_id = ObjectId(product_id)
    quantity = adjustment.quantity

    if adjustment.action == "restock":
        updated_product = db.products.find_one_and_update(
            {"_id": product_object_id},
            {"$inc": {"stock_quantity": quantity}},
            return_document=ReturnDocument.AFTER
        )

    else:
        updated_product = db.products.find_one_and_update(
            {
                "_id": product_object_id,
                "stock_quantity": {"$gte": quantity}
            },
            {"$inc": {"stock_quantity": -quantity}},
            return_document=ReturnDocument.AFTER
        )

    if updated_product is None:
        product = db.products.find_one({"_id": product_object_id})

        if product is None:
            raise HTTPException(
                status_code=404,
                detail="Product not found."
            )

        raise HTTPException(
            status_code=400,
            detail="Insufficient stock for this sale."
        )

    new_stock = updated_product["stock_quantity"]

    # Save stock movement history
    movement = {
        "product_id": product_object_id,
        "product_name": updated_product.get("name", "Unknown Product"),
        "action": adjustment.action,
        "quantity": quantity,
        "previous_stock": (
            new_stock - quantity
            if adjustment.action == "restock"
            else new_stock + quantity
        ),
        "new_stock": new_stock,
        "created_at": datetime.now(timezone.utc)
    }

    db.inventory_movements.insert_one(movement)

    return {
        "message": "Inventory updated successfully",
        "product_id": product_id,
        "product_name": updated_product.get("name"),
        "quantity_changed": quantity,
        "action": adjustment.action,
        "new_stock": new_stock,
        "stock_status": get_stock_status(new_stock)
    }


@router.get("/movements")
def get_stock_movements():
    movements = list(
        db.inventory_movements.find().sort("created_at", -1).limit(100)
    )

    for movement in movements:
        movement["_id"] = str(movement["_id"])
        movement["product_id"] = str(movement["product_id"])
        movement["created_at"] = movement["created_at"].isoformat()

    return {
        "total_movements": len(movements),
        "movements": movements
    }

@router.get("/low-stock")
def get_low_stock_alerts(
    threshold: int = 5,
    reorder_level: int = 10
):
    if threshold < 0 or reorder_level <= threshold:
        raise HTTPException(
            status_code=400,
            detail="Threshold must be non-negative and reorder level must be greater than threshold."
        )

    products = list(
        db.products.find({
            "stock_quantity": {"$lte": threshold}
        })
    )

    alerts = []

    for product in products:
        current_stock = product.get("stock_quantity", 0)

        alerts.append({
            "product_id": str(product["_id"]),
            "product_name": product.get("name", "Unknown Product"),
            "category": product.get("category", "Uncategorized"),
            "current_stock": current_stock,
            "stock_status": (
                "Out of Stock" if current_stock == 0
                else "Low Stock"
            ),
            "reorder_level": reorder_level,
            "suggested_reorder_quantity": max(
                0, reorder_level - current_stock
            )
        })

    return {
        "total_alerts": len(alerts),
        "low_stock_threshold": threshold,
        "recommended_reorder_level": reorder_level,
        "alerts": alerts
    }
@router.get("/reorder-recommendations")
def get_reorder_recommendations(
    lookback_days: int = 30,
    lead_time_days: int = 7,
    target_days: int = 30
):
    if lookback_days <= 0 or lead_time_days < 0 or target_days <= 0:
        raise HTTPException(
            status_code=400,
            detail="Days must be positive (lead time can be zero)."
        )

    now = datetime.now(timezone.utc)
    start_date = now - timedelta(days=lookback_days)

    products = list(db.products.find({"status": "active"}))
    recommendations = []

    for product in products:
        product_id = product["_id"]
        current_stock = product.get("stock_quantity", 0)

        sales = list(db.transactions.find({
            "product_id": str(product_id),
            "payment_status": "completed",
            "created_at": {"$gte": start_date}
        }))

        units_sold = sum(
            transaction.get("quantity", 0)
            for transaction in sales
        )

        average_daily_sales = round(
            units_sold / lookback_days, 2
        )

        if average_daily_sales <= 0:
            continue

        days_remaining = round(
            current_stock / average_daily_sales, 2
        )

        reorder_point = math.ceil(
            average_daily_sales * lead_time_days
        )

        target_stock = math.ceil(
            average_daily_sales * target_days
        )

        target_stock = max(target_stock, reorder_point + 1)

        if current_stock <= reorder_point:
            suggested_quantity = max(
                0, target_stock - current_stock
            )

            recommendations.append({
                "product_id": str(product_id),
                "product_name": product.get("name", "Unknown Product"),
                "category": product.get("category", "Uncategorized"),
                "current_stock": current_stock,
                "units_sold_in_period": units_sold,
                "average_daily_sales": average_daily_sales,
                "days_remaining": days_remaining,
                "reorder_point": reorder_point,
                "suggested_reorder_quantity": suggested_quantity,
                "lead_time_days": lead_time_days,
                "target_stock": target_stock
            })

    return {
        "analysis_period_days": lookback_days,
        "lead_time_days": lead_time_days,
        "target_stock_days": target_days,
        "total_recommendations": len(recommendations),
        "recommendations": recommendations
    }