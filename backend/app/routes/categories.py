from fastapi import APIRouter, Depends, HTTPException
from app.database.connection import db
from app.schemas.category import CategoryCreate
from app.dependencies.auth import require_roles
from bson import ObjectId

router = APIRouter(prefix="/categories", tags=["Categories"])


def serialize_category(category):
    return {
        "id": str(category["_id"]),
        "name": category["name"],
        "description": category.get("description"),
        "parent_id": (
            str(category["parent_id"])
            if category.get("parent_id")
            else None
        ),
        "status": category.get("status", "active")
    }


@router.post("/")
def create_category(
    category: CategoryCreate,
    current_user: dict = Depends(require_roles("admin"))
):
    category_data = category.model_dump()

    name = category_data["name"].strip()

    if not name:
        raise HTTPException(
            status_code=400,
            detail="Category name cannot be empty."
        )

    parent_id = category_data.get("parent_id")

    if parent_id:
        if not ObjectId.is_valid(parent_id):
            raise HTTPException(
                status_code=400,
                detail="Invalid parent category ID."
            )

        parent = db.categories.find_one(
            {"_id": ObjectId(parent_id), "status": "active"}
        )

        if not parent:
            raise HTTPException(
                status_code=404,
                detail="Parent category not found or inactive."
            )

    # Prevent duplicate categories under the same parent.
    duplicate_query = {
        "name": name,
        "parent_id": (
            ObjectId(parent_id) if parent_id else None
        )
    }

    if db.categories.find_one(duplicate_query):
        raise HTTPException(
            status_code=409,
            detail="Category already exists under this parent."
        )

    category_data["name"] = name
    category_data["parent_id"] = (
        ObjectId(parent_id) if parent_id else None
    )
    category_data["status"] = "active"

    result = db.categories.insert_one(category_data)

    return {
        "message": "Category created successfully",
        "category_id": str(result.inserted_id)
    }


@router.get("/")
def get_categories(
    current_user: dict = Depends(
        require_roles("admin", "vendor", "customer")
    )
):
    categories = list(
        db.categories.find({"status": "active"})
    )

    return [serialize_category(c) for c in categories]


@router.patch("/{category_id}")
def update_category(
    category_id: str,
    category: CategoryCreate,
    current_user: dict = Depends(require_roles("admin"))
):
    if not ObjectId.is_valid(category_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid category ID."
        )

    category_object_id = ObjectId(category_id)

    existing = db.categories.find_one(
        {"_id": category_object_id}
    )

    if not existing:
        raise HTTPException(
            status_code=404,
            detail="Category not found."
        )

    category_data = category.model_dump()
    name = category_data["name"].strip()

    if not name:
        raise HTTPException(
            status_code=400,
            detail="Category name cannot be empty."
        )

    parent_id = category_data.get("parent_id")

    if parent_id:
        if not ObjectId.is_valid(parent_id):
            raise HTTPException(
                status_code=400,
                detail="Invalid parent category ID."
            )

        new_parent_id = ObjectId(parent_id)

        if new_parent_id == category_object_id:
            raise HTTPException(
                status_code=400,
                detail="A category cannot be its own parent."
            )

        parent = db.categories.find_one(
            {"_id": new_parent_id, "status": "active"}
        )

        if not parent:
            raise HTTPException(
                status_code=404,
                detail="Parent category not found or inactive."
            )

    else:
        new_parent_id = None

    duplicate_query = {
        "_id": {"$ne": category_object_id},
        "name": name,
        "parent_id": new_parent_id
    }

    if db.categories.find_one(duplicate_query):
        raise HTTPException(
            status_code=409,
            detail="Category already exists under this parent."
        )

    category_data["name"] = name
    category_data["parent_id"] = new_parent_id

    db.categories.update_one(
        {"_id": category_object_id},
        {"$set": category_data}
    )

    return {
        "message": "Category updated successfully",
        "category_id": category_id
    }


@router.delete("/{category_id}")
def delete_category(
    category_id: str,
    current_user: dict = Depends(require_roles("admin"))
):
    if not ObjectId.is_valid(category_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid category ID."
        )

    category_object_id = ObjectId(category_id)

    existing = db.categories.find_one(
        {"_id": category_object_id}
    )

    if not existing:
        raise HTTPException(
            status_code=404,
            detail="Category not found."
        )

    # Prevent deletion if subcategories exist.
    child_exists = db.categories.find_one(
        {"parent_id": category_object_id}
    )

    if child_exists:
        raise HTTPException(
            status_code=409,
            detail="Delete or reassign subcategories first."
        )

    # Prevent deletion if products are linked to this category.
    products_exist = db.products.find_one(
        {"category_id": category_object_id}
    )

    if products_exist:
        raise HTTPException(
            status_code=409,
            detail="Reassign products before deleting this category."
        )

    db.categories.delete_one(
        {"_id": category_object_id}
    )

    return {
        "message": "Category deleted successfully",
        "category_id": category_id
    }