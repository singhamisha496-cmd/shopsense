from fastapi import APIRouter, Depends
from app.database.connection import db
from app.dependencies.auth import require_roles
from datetime import datetime, timezone

router = APIRouter(prefix="/ctr", tags=["CTR Tracking"])


@router.post("/impression/{product_id}")
def track_impression(
    product_id: str,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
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