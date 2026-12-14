
from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId

from app.database.connection import db
from app.dependencies.auth import require_roles

router = APIRouter(prefix="/recommendations", tags=["Product Recommendations"])


@router.get("/{product_id}")
def get_product_recommendations(
    product_id: str,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Invalid product ID")

    product = db.products.find_one({"_id": ObjectId(product_id)})

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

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
                detail="You can only request recommendations for your own products."
            )

    # Find orders containing the selected product
    orders = list(db.orders.find({
        "items.product_id": product_id,
        "status": "placed"
    }))

    product_counts = {}

    for order in orders:
        order_product_ids = set()

        for item in order.get("items", []):
            other_id = item.get("product_id")

            if other_id and other_id != product_id:
                order_product_ids.add(other_id)

        for other_id in order_product_ids:
            product_counts[other_id] = product_counts.get(other_id, 0) + 1

    recommendations = []

    for recommended_id, count in product_counts.items():
        if not ObjectId.is_valid(recommended_id):
            continue

        recommended_product = db.products.find_one({
            "_id": ObjectId(recommended_id),
            "status": "active"
        })

        if recommended_product:
            recommendations.append({
                "product_id": str(recommended_product["_id"]),
                "product_name": recommended_product.get("name", "Unknown"),
                "category": recommended_product.get("category", ""),
                "price": recommended_product.get("price", 0),
                "stock_quantity": recommended_product.get("stock_quantity", 0),
                "times_bought_together": count
            })

    recommendations.sort(
        key=lambda item: item["times_bought_together"],
        reverse=True
    )

    return {
        "product_id": product_id,
        "product_name": product.get("name", "Unknown"),
        "total_orders_analyzed": len(orders),
        "recommendation_count": len(recommendations),
        "recommendations": recommendations
    }
