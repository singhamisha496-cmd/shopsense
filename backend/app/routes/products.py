from fastapi import APIRouter, Depends, HTTPException
from app.database.connection import db
from app.schemas.product import ProductCreate
from app.dependencies.auth import require_roles
from bson import ObjectId
from datetime import datetime, timezone

router = APIRouter(prefix="/products", tags=["Products"])


# Validate category and return its database document.
def validate_category(category_id):
    if not category_id:
        raise HTTPException(
            status_code=400,
            detail="Category ID is required."
        )

    if not ObjectId.is_valid(category_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid category ID format."
        )

    category = db.categories.find_one({
        "_id": ObjectId(category_id),
        "status": "active"
    })

    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found or inactive."
        )

    return category


@router.post("/")
def create_product(
    product: ProductCreate,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    product_data = product.model_dump()

    # Validate vendor ID.
    if not ObjectId.is_valid(product_data["vendor_id"]):
        raise HTTPException(
            status_code=400,
            detail="Invalid vendor ID format."
        )

    vendor_id = ObjectId(product_data["vendor_id"])
    vendor = db.vendors.find_one({"_id": vendor_id})

    if not vendor:
        raise HTTPException(
            status_code=404,
            detail="Vendor not found. Register the vendor first."
        )

    # Vendors can add products only to their own vendor account.
    if current_user["role"] == "vendor":
        if str(vendor.get("user_id")) != str(current_user["id"]):
            raise HTTPException(
                status_code=403,
                detail="You can only create products for your own vendor account."
            )

    # Validate and link category.
    category = validate_category(product_data.get("category_id"))

    product_data["category"] = category["name"]
    product_data["category_id"] = category["_id"]
    product_data["vendor_id"] = vendor_id
    product_data["status"] = "active"

    result = db.products.insert_one(product_data)

    return {
        "message": "Product created successfully",
        "product_id": str(result.inserted_id),
        "category": category["name"],
        "category_id": str(category["_id"]),
        "status": "active"
    }


@router.get("/")
def get_products(
    current_user: dict = Depends(
        require_roles("admin", "vendor", "customer")
    )
):
    # Admins and customers can browse the full catalog. Vendors must
    # only receive products linked to their own vendor profile.
    if current_user["role"] == "vendor":
        user_id = str(current_user["id"])
        vendor = db.vendors.find_one({"user_id": user_id})

        # Support older vendor profiles that stored user_id as ObjectId.
        if not vendor and ObjectId.is_valid(user_id):
            vendor = db.vendors.find_one({
                "user_id": ObjectId(user_id)
            })

        if not vendor:
            raise HTTPException(
                status_code=404,
                detail="No vendor profile is linked to this account."
            )

        vendor_object_id = vendor["_id"]
        vendor_id_values = [str(vendor_object_id), vendor_object_id]

        products = list(db.products.find({
            "vendor_id": {"$in": vendor_id_values}
        }))
    else:
        products = list(db.products.find())

    for product in products:
        product["_id"] = str(product["_id"])

        if isinstance(product.get("vendor_id"), ObjectId):
            product["vendor_id"] = str(product["vendor_id"])

        if isinstance(product.get("category_id"), ObjectId):
            product["category_id"] = str(product["category_id"])

    return products


@router.patch("/{product_id}")
def update_product(
    product_id: str,
    product: ProductCreate,
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid product ID format."
        )

    product_object_id = ObjectId(product_id)

    existing_product = db.products.find_one(
        {"_id": product_object_id}
    )

    if not existing_product:
        raise HTTPException(
            status_code=404,
            detail="Product not found."
        )

    # Vendors can update only their own products.
    if current_user["role"] == "vendor":
        existing_vendor_id = existing_product.get("vendor_id")

        if existing_vendor_id is None:
            raise HTTPException(
                status_code=403,
                detail="This product is not linked to a vendor account."
            )

        if isinstance(existing_vendor_id, str):
            if not ObjectId.is_valid(existing_vendor_id):
                raise HTTPException(
                    status_code=403,
                    detail="Invalid vendor association for this product."
                )
            existing_vendor_id = ObjectId(existing_vendor_id)

        vendor = db.vendors.find_one({"_id": existing_vendor_id})

        if (
            not vendor
            or str(vendor.get("user_id")) != str(current_user["id"])
        ):
            raise HTTPException(
                status_code=403,
                detail="You can only update your own products."
            )

    product_data = product.model_dump()

    # Validate new vendor.
    if not ObjectId.is_valid(product_data["vendor_id"]):
        raise HTTPException(
            status_code=400,
            detail="Invalid vendor ID format."
        )

    new_vendor_id = ObjectId(product_data["vendor_id"])
    vendor = db.vendors.find_one({"_id": new_vendor_id})

    if not vendor:
        raise HTTPException(
            status_code=404,
            detail="Vendor not found."
        )

    if current_user["role"] == "vendor":
        if str(vendor.get("user_id")) != str(current_user["id"]):
            raise HTTPException(
                status_code=403,
                detail="You can only assign products to your own vendor account."
            )

    # Validate category.
    category = validate_category(product_data.get("category_id"))

    product_data["category"] = category["name"]
    product_data["category_id"] = category["_id"]
    product_data["vendor_id"] = new_vendor_id

    # Preserve existing product status.
    product_data["status"] = existing_product.get("status", "active")

    previous_stock = existing_product.get("stock_quantity", 0)
    new_stock = product_data.get("stock_quantity", 0)

    update_result = db.products.update_one(
        {"_id": product_object_id},
        {"$set": product_data}
    )

    if update_result.matched_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Product not found."
        )

    # Record stock edits in the same movement history used by inventory
    # adjustments and sales. Do not create noise for an unchanged quantity.
    if new_stock != previous_stock:
        movement = {
            "product_id": product_object_id,
            "product_name": product_data.get("name", existing_product.get("name", "Unknown Product")),
            "action": "adjustment",
            "quantity": abs(new_stock - previous_stock),
            "previous_stock": previous_stock,
            "new_stock": new_stock,
            "created_at": datetime.now(timezone.utc)
        }

        try:
            db.inventory_movements.insert_one(movement)
        except Exception:
            # Compensate only if the stock still has the value written by
            # this request, avoiding overwriting a later concurrent change.
            db.products.update_one(
                {
                    "_id": product_object_id,
                    "stock_quantity": new_stock
                },
                {"$set": {"stock_quantity": previous_stock}}
            )
            raise HTTPException(
                status_code=500,
                detail="Product details were saved, but stock history could not be recorded. Stock restoration was attempted."
            )

    return {
        "message": "Product updated successfully",
        "product_id": product_id,
        "category": category["name"],
        "category_id": str(category["_id"]),
        "stock_changed": new_stock != previous_stock,
        "stock_quantity": new_stock
    }


@router.delete("/{product_id}")
def delete_product(
    product_id: str,
    current_user: dict = Depends(
        require_roles("admin", "vendor")
    )
):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid product ID format."
        )

    product_object_id = ObjectId(product_id)

    # Verify that the product exists.
    existing_product = db.products.find_one(
        {"_id": product_object_id}
    )

    if not existing_product:
        raise HTTPException(
            status_code=404,
            detail="Product not found."
        )

    # Vendors can delete only products linked to their own profile.
    if current_user["role"] == "vendor":
        existing_vendor_id = existing_product.get("vendor_id")

        if existing_vendor_id is None:
            raise HTTPException(
                status_code=403,
                detail="This product is not linked to a vendor account."
            )

        if isinstance(existing_vendor_id, str):
            if not ObjectId.is_valid(existing_vendor_id):
                raise HTTPException(
                    status_code=403,
                    detail="Invalid vendor association for this product."
                )
            existing_vendor_id = ObjectId(existing_vendor_id)

        vendor = db.vendors.find_one(
            {"_id": existing_vendor_id}
        )

        if (
            not vendor
            or str(vendor.get("user_id")) != str(current_user["id"])
        ):
            raise HTTPException(
                status_code=403,
                detail="You can only delete your own products."
            )

    result = db.products.delete_one(
        {"_id": product_object_id}
    )

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Product not found."
        )

    return {
        "message": "Product deleted successfully",
        "product_id": product_id
    }