from fastapi import APIRouter, HTTPException, Depends
from app.database.connection import db
from app.schemas.transaction import TransactionCreate
from app.dependencies.auth import require_roles
from bson import ObjectId
from datetime import datetime, timezone
from pymongo import ReturnDocument

router = APIRouter(
    prefix="/transactions",
    tags=["Transactions"]
)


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
@router.post("/")
def create_transaction(
    transaction: TransactionCreate,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):

    # Validate product ID
    if not ObjectId.is_valid(transaction.product_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid product ID."
        )

    product = db.products.find_one({
        "_id": ObjectId(transaction.product_id)
    })

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found."
        )

    # Validate vendor ID
    if not ObjectId.is_valid(transaction.vendor_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid vendor ID."
        )

    vendor = db.vendors.find_one({
        "_id": ObjectId(transaction.vendor_id)
    })

    if not vendor:
        raise HTTPException(
            status_code=404,
            detail="Vendor not found."
        )

    # Verify the selected vendor owns this product. Normalize IDs because
    # legacy products may store vendor_id as either a string or ObjectId.
    if str(transaction.vendor_id) != str(product.get("vendor_id")):
        raise HTTPException(
            status_code=400,
            detail="This product does not belong to the specified vendor."
        )

    if current_user["role"] == "vendor":
        current_vendor = get_vendor_for_user(current_user)
        if (
            str(current_vendor["_id"]) != str(transaction.vendor_id)
            or str(current_vendor["_id"]) != str(product.get("vendor_id"))
        ):
            raise HTTPException(
                status_code=403,
                detail="You can only record transactions for your own products."
            )

    # Check whether product is active
    if product.get("status") != "active":
        raise HTTPException(
            status_code=400,
            detail="Cannot sell an inactive product."
        )

    # Check whether vendor is active
    if vendor.get("status") != "active":
        raise HTTPException(
            status_code=400,
            detail="Cannot record sales for an inactive vendor."
        )

    # Only completed payments count as sales
    if transaction.payment_status != "completed":
        raise HTTPException(
            status_code=400,
            detail="Only completed payments can be recorded as sales."
        )

    quantity = transaction.quantity

    # Deduct stock only when sufficient stock is available
    # Atomically deduct stock and retrieve the exact resulting quantity.
    updated_product = db.products.find_one_and_update(
        {
            "_id": ObjectId(transaction.product_id),
            "status": "active",
            "stock_quantity": {"$gte": quantity}
        },
        {"$inc": {"stock_quantity": -quantity}},
        return_document=ReturnDocument.AFTER
    )

    if updated_product is None:
        raise HTTPException(
            status_code=400,
            detail="Product is inactive or insufficient stock is available."
        )

    total_amount = round(
        quantity * transaction.unit_price, 2
    )

    transaction_data = transaction.model_dump()
    transaction_data["total_amount"] = total_amount
    transaction_data["created_at"] = datetime.now(timezone.utc)

    saved = None
    try:
        saved = db.transactions.insert_one(transaction_data)

        # Use the stock values returned by the atomic update. A second
        # read could include another request's stock change.
        movement = {
            "product_id": ObjectId(transaction.product_id),
            "product_name": product.get("name", "Unknown Product"),
            "action": "sale",
            "quantity": quantity,
            "previous_stock": updated_product["stock_quantity"] + quantity,
            "new_stock": updated_product["stock_quantity"],
            "created_at": datetime.now(timezone.utc)
        }
        db.inventory_movements.insert_one(movement)

    except Exception:
        # Compensate if either transaction or movement history cannot be
        # saved, so a failed request does not leave a sale without its log.
        if saved is not None:
            db.transactions.delete_one({"_id": saved.inserted_id})

        db.products.update_one(
            {
                "_id": ObjectId(transaction.product_id),
                "stock_quantity": updated_product["stock_quantity"]
            },
            {"$inc": {"stock_quantity": quantity}}
        )
        raise HTTPException(
            status_code=500,
            detail="Could not complete transaction and inventory history; stock restoration was attempted."
        )

    return {
        "message": "Transaction recorded successfully",
        "transaction_id": str(saved.inserted_id),
        "product_name": product["name"],
        "quantity": quantity,
        "total_amount": total_amount,
        "currency": "INR",
        "remaining_stock": updated_product["stock_quantity"]
    }


@router.get("/")
def get_transactions(
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    transaction_filter = {}
    if current_user["role"] == "vendor":
        vendor = get_vendor_for_user(current_user)
        vendor_id_values = [str(vendor["_id"]), vendor["_id"]]
        products = list(
            db.products.find(
                {"vendor_id": {"$in": vendor_id_values}},
                {"_id": 1}
            )
        )
        product_id_values = []
        for product in products:
            product_id_values.extend([str(product["_id"]), product["_id"]])

        transaction_filter = {
            "$or": [
                {"vendor_id": {"$in": vendor_id_values}},
                {"product_id": {"$in": product_id_values}}
            ]
        }

    transactions = list(
        db.transactions.find(transaction_filter).sort("created_at", -1)
    )

    for transaction in transactions:
        transaction["_id"] = str(transaction["_id"])
        transaction["created_at"] = (
            transaction["created_at"].isoformat()
        )

    return transactions
