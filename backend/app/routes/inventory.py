from fastapi import APIRouter, HTTPException, Depends
from app.database.connection import db
from app.schemas.inventory import StockAdjustment
from app.dependencies.auth import require_roles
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


def get_vendor_for_user(current_user):
    user_id = str(current_user["id"])
    vendor = db.vendors.find_one({"user_id": user_id})
    if not vendor and ObjectId.is_valid(user_id):
        vendor = db.vendors.find_one({"user_id": ObjectId(user_id)})
    if not vendor:
        raise HTTPException(
            status_code=404,
            detail="No vendor profile is linked to this account."
        )
    return vendor


def get_vendor_product_filter(vendor):
    return {
        "vendor_id": {
            "$in": [str(vendor["_id"]), vendor["_id"]]
        }
    }
@router.get("/")
def get_inventory(
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    product_filter = {}
    if current_user["role"] == "vendor":
        vendor = get_vendor_for_user(current_user)
        product_filter = get_vendor_product_filter(vendor)

    products = list(db.products.find(product_filter))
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
def adjust_stock(
    product_id: str,
    adjustment: StockAdjustment,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):

    if not ObjectId.is_valid(product_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid product ID format."
        )

    product_object_id = ObjectId(product_id)
    existing_product = db.products.find_one({"_id": product_object_id})
    if existing_product is None:
        raise HTTPException(status_code=404, detail="Product not found.")

    if current_user["role"] == "vendor":
        vendor = get_vendor_for_user(current_user)
        if str(existing_product.get("vendor_id")) != str(vendor["_id"]):
            raise HTTPException(
                status_code=403,
                detail="You can only adjust stock for your own products."
            )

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

    try:
        db.inventory_movements.insert_one(movement)
    except Exception:
        # Reverse only this request's stock delta. Using $inc preserves any
        # concurrent stock changes made after this adjustment.
        rollback_delta = -quantity if adjustment.action == "restock" else quantity
        rollback = db.products.update_one(
            {"_id": product_object_id},
            {"$inc": {"stock_quantity": rollback_delta}}
        )
        if rollback.modified_count != 1:
            raise HTTPException(
                status_code=500,
                detail="Movement history could not be saved and stock rollback needs manual reconciliation."
            )
        raise HTTPException(
            status_code=500,
            detail="Movement history could not be saved. The stock adjustment was rolled back."
        )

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
def get_stock_movements(
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    movement_filter = {}
    if current_user["role"] == "vendor":
        vendor = get_vendor_for_user(current_user)
        products = list(db.products.find(get_vendor_product_filter(vendor), {"_id": 1}))
        product_ids = []
        for product in products:
            product_ids.extend([product["_id"], str(product["_id"])])
        movement_filter = {"product_id": {"$in": product_ids}}

    movements = list(
        db.inventory_movements.find(movement_filter).sort("created_at", -1).limit(100)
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
    reorder_level: int = 10,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    if threshold < 0 or reorder_level <= threshold:
        raise HTTPException(
            status_code=400,
            detail="Threshold must be non-negative and reorder level must be greater than threshold."
        )

    product_filter = {"stock_quantity": {"$lte": threshold}}
    if current_user["role"] == "vendor":
        vendor = get_vendor_for_user(current_user)
        product_filter.update(get_vendor_product_filter(vendor))

    products = list(db.products.find(product_filter))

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
    target_days: int = 30,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    if lookback_days <= 0 or lead_time_days < 0 or target_days <= 0:
        raise HTTPException(
            status_code=400,
            detail="Days must be positive (lead time can be zero)."
        )

    now = datetime.now(timezone.utc)
    start_date = now - timedelta(days=lookback_days)

    product_filter = {"status": "active"}
    if current_user["role"] == "vendor":
        vendor = get_vendor_for_user(current_user)
        product_filter.update(get_vendor_product_filter(vendor))

    products = list(db.products.find(product_filter))
    recommendations = []

    for product in products:
        product_id = product["_id"]
        current_stock = product.get("stock_quantity", 0)

        # Match both legacy string IDs and native MongoDB ObjectIds.
        # Keep date parsing consistent with the forecasting endpoint, which
        # also supports ISO date strings stored by older transaction records.
        sales = list(db.transactions.find({
            "product_id": {"$in": [str(product_id), product_id]},
            "payment_status": {"$regex": "^completed$", "$options": "i"}
        }))

        units_sold = 0
        for transaction in sales:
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

            # MongoDB may return naive UTC datetimes; normalize before compare.
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)

            if created_at >= start_date:
                units_sold += int(transaction.get("quantity", 0) or 0)

        average_daily_sales = round(
            units_sold / lookback_days, 2
        )

        if average_daily_sales <= 0:
            # Keep low-stock products actionable even when they have no
            # completed sales in the lookback window. Use the same fallback
            # reorder level as the /low-stock endpoint (10 units).
            if current_stock <= 5:
                fallback_target_stock = 10
                recommendations.append({
                    "product_id": str(product_id),
                    "product_name": product.get("name", "Unknown Product"),
                    "category": product.get("category", "Uncategorized"),
                    "current_stock": current_stock,
                    "units_sold_in_period": 0,
                    "average_daily_sales": 0,
                    "days_remaining": None,
                    "reorder_point": 5,
                    "suggested_reorder_quantity": max(
                        0, fallback_target_stock - current_stock
                    ),
                    "lead_time_days": lead_time_days,
                    "target_stock": fallback_target_stock,
                    "recommendation_note": "Low stock; insufficient recent sales history, so a minimum-stock fallback is used."
                })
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