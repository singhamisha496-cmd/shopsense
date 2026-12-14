from fastapi import APIRouter, Depends, HTTPException
from app.database.connection import db
from app.dependencies.auth import require_roles
from datetime import datetime, timezone
from bson import ObjectId

router = APIRouter(prefix="/ctr", tags=["CTR Tracking"])



def get_owned_product(product_id, current_user):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Invalid product ID.")

    product = db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    if current_user["role"] == "vendor":
        user_id = str(current_user["id"])
        vendor = db.vendors.find_one({"user_id": user_id})
        if not vendor:
            vendor = db.vendors.find_one({"user_id": ObjectId(user_id)})
        if not vendor:
            raise HTTPException(
                status_code=404,
                detail="No vendor profile is linked to this account."
            )
        if str(product.get("vendor_id")) != str(vendor["_id"]):
            raise HTTPException(
                status_code=403,
                detail="You can only track CTR for your own products."
            )

    return product


@router.post("/impression/{product_id}")
def track_impression(
    product_id: str,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    get_owned_product(product_id, current_user)
    db.ctr_events.insert_one({
        "product_id": product_id,
        "user_id": current_user["id"],
        "event_type": "impression",
        "created_at": datetime.now(timezone.utc)
    })

    return {"message": "Impression tracked successfully"}


@router.post("/click/{product_id}")
def track_click(
    product_id: str,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    get_owned_product(product_id, current_user)
    db.ctr_events.insert_one({
        "product_id": product_id,
        "user_id": current_user["id"],
        "event_type": "click",
        "created_at": datetime.now(timezone.utc)
    })

    return {"message": "Click tracked successfully"}


@router.get("/analytics/{product_id}")
def get_ctr_analytics(
    product_id: str,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    get_owned_product(product_id, current_user)

    impressions = db.ctr_events.count_documents({
        "product_id": product_id,
        "event_type": "impression"
    })

    clicks = db.ctr_events.count_documents({
        "product_id": product_id,
        "event_type": "click"
    })

    ctr = (clicks / impressions * 100) if impressions > 0 else 0

    return {
        "product_id": product_id,
        "total_impressions": impressions,
        "total_clicks": clicks,
        "ctr_percentage": round(ctr, 2)
    }