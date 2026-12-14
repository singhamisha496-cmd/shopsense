
from fastapi import APIRouter, HTTPException, Depends
from app.database.connection import db
from app.schemas.warehouse import WarehouseCreate
from bson import ObjectId
from app.dependencies.auth import require_roles
from app.schemas.warehouse_inventory import (
    WarehouseStockAllocation,
    WarehouseStockTransfer
)

router = APIRouter(
    prefix="/warehouses",
    tags=["Warehouse Management"]
)


@router.post("/")
def create_warehouse(warehouse: WarehouseCreate, current_user: dict = Depends(require_roles("admin"))):
    warehouse_data = warehouse.model_dump()

    if not ObjectId.is_valid(warehouse_data["vendor_id"]):
        raise HTTPException(
            status_code=400,
            detail="Invalid vendor ID format."
        )

    vendor_id = ObjectId(warehouse_data["vendor_id"])

    vendor = db.vendors.find_one({"_id": vendor_id})

    if not vendor:
        raise HTTPException(
            status_code=404,
            detail="Vendor not found."
        )

    warehouse_data["vendor_id"] = vendor_id
    warehouse_data["status"] = "active"

    result = db.warehouses.insert_one(warehouse_data)

    return {
        "message": "Warehouse created successfully",
        "warehouse_id": str(result.inserted_id),
        "status": "active"
    }


@router.get("/")
def get_warehouses(current_user: dict = Depends(require_roles("admin"))):
    warehouses = list(db.warehouses.find())

    for warehouse in warehouses:
        warehouse["_id"] = str(warehouse["_id"])
        warehouse["vendor_id"] = str(warehouse["vendor_id"])

    return {
        "total_warehouses": len(warehouses),
        "warehouses": warehouses
    }

@router.post("/allocate-stock")
def allocate_stock(allocation: WarehouseStockAllocation, current_user: dict = Depends(require_roles("admin"))):

    if not ObjectId.is_valid(allocation.product_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid product ID format."
        )

    if not ObjectId.is_valid(allocation.warehouse_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid warehouse ID format."
        )

    product_id = ObjectId(allocation.product_id)
    warehouse_id = ObjectId(allocation.warehouse_id)

    product = db.products.find_one({"_id": product_id})
    warehouse = db.warehouses.find_one({"_id": warehouse_id})

    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    if not warehouse:
        raise HTTPException(status_code=404, detail="Warehouse not found.")

    if warehouse.get("status") != "active":
        raise HTTPException(status_code=400, detail="Warehouse is inactive.")

    if str(product.get("vendor_id")) != str(warehouse.get("vendor_id")):
        raise HTTPException(
            status_code=400,
            detail="The product and warehouse must belong to the same vendor."
        )

    if allocation.quantity > product.get("stock_quantity", 0):
        raise HTTPException(
            status_code=400,
            detail="Insufficient available product stock."
        )

    # Deduct stock from the main product inventory.
    result = db.products.update_one(
        {
            "_id": product_id,
            "stock_quantity": {"$gte": allocation.quantity}
        },
        {"$inc": {"stock_quantity": -allocation.quantity}}
    )

    if result.modified_count == 0:
        raise HTTPException(
            status_code=400,
            detail="Stock allocation failed. Please check available stock."
        )

    # Add allocated stock to the warehouse inventory. If this write fails,
    # compensate by returning the quantity to the main product stock.
    try:
        db.warehouse_inventory.update_one(
            {
                "product_id": product_id,
                "warehouse_id": warehouse_id
            },
            {
                "$inc": {"quantity": allocation.quantity},
                "$set": {
                    "product_name": product.get("name", "Unknown Product"),
                    "warehouse_name": warehouse.get("name")
                },
                "$setOnInsert": {
                    "product_id": product_id,
                    "warehouse_id": warehouse_id
                }
            },
            upsert=True
        )
    except Exception:
        rollback = db.products.update_one(
            {"_id": product_id},
            {"$inc": {"stock_quantity": allocation.quantity}}
        )
        if rollback.modified_count != 1:
            raise HTTPException(
                status_code=500,
                detail="Warehouse allocation failed and product stock rollback needs manual reconciliation."
            )
        raise HTTPException(
            status_code=500,
            detail="Warehouse allocation failed. Product stock was restored."
        )

    return {
        "message": "Stock allocated to warehouse successfully",
        "product_id": allocation.product_id,
        "warehouse_id": allocation.warehouse_id,
        "allocated_quantity": allocation.quantity,
        "remaining_product_stock": (
            product.get("stock_quantity", 0) - allocation.quantity
        )
    }

@router.get("/{warehouse_id}/inventory")
def get_warehouse_inventory(warehouse_id: str, current_user: dict = Depends(require_roles("admin"))):

    if not ObjectId.is_valid(warehouse_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid warehouse ID format."
        )

    warehouse = db.warehouses.find_one({
        "_id": ObjectId(warehouse_id)
    })

    if not warehouse:
        raise HTTPException(
            status_code=404,
            detail="Warehouse not found."
        )

    inventory = list(
        db.warehouse_inventory.find({
            "warehouse_id": ObjectId(warehouse_id)
        })
    )

    for item in inventory:
        item["_id"] = str(item["_id"])
        item["product_id"] = str(item["product_id"])
        item["warehouse_id"] = str(item["warehouse_id"])

    return {
        "warehouse_id": warehouse_id,
        "warehouse_name": warehouse["name"],
        "total_products": len(inventory),
        "inventory": inventory
    }
@router.post("/transfer-stock")
def transfer_stock(transfer: WarehouseStockTransfer, current_user: dict = Depends(require_roles("admin"))):

    # Validate IDs
    if not ObjectId.is_valid(transfer.product_id):
        raise HTTPException(status_code=400, detail="Invalid product ID.")

    if not ObjectId.is_valid(transfer.source_warehouse_id):
        raise HTTPException(status_code=400, detail="Invalid source warehouse ID.")

    if not ObjectId.is_valid(transfer.destination_warehouse_id):
        raise HTTPException(status_code=400, detail="Invalid destination warehouse ID.")

    product_id = ObjectId(transfer.product_id)
    source_id = ObjectId(transfer.source_warehouse_id)
    destination_id = ObjectId(transfer.destination_warehouse_id)

    # Source and destination must be different
    if source_id == destination_id:
        raise HTTPException(
            status_code=400,
            detail="Source and destination warehouses must be different."
        )

    # Check product and warehouses
    product = db.products.find_one({"_id": product_id})
    source = db.warehouses.find_one({"_id": source_id})
    destination = db.warehouses.find_one({"_id": destination_id})

    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    if not source:
        raise HTTPException(status_code=404, detail="Source warehouse not found.")

    if not destination:
        raise HTTPException(status_code=404, detail="Destination warehouse not found.")

    if source.get("status") != "active" or destination.get("status") != "active":
        raise HTTPException(status_code=400, detail="Both warehouses must be active.")

    product_vendor_id = str(product.get("vendor_id"))
    if (
        product_vendor_id != str(source.get("vendor_id"))
        or product_vendor_id != str(destination.get("vendor_id"))
    ):
        raise HTTPException(
            status_code=400,
            detail="The product, source warehouse, and destination warehouse must belong to the same vendor."
        )

    # Check source warehouse stock
    source_stock = db.warehouse_inventory.find_one({
        "product_id": product_id,
        "warehouse_id": source_id
    })

    if not source_stock or source_stock.get("quantity", 0) < transfer.quantity:
        raise HTTPException(
            status_code=400,
            detail="Insufficient stock in source warehouse."
        )

    # Deduct from source using a conditional update
    result = db.warehouse_inventory.update_one(
        {
            "product_id": product_id,
            "warehouse_id": source_id,
            "quantity": {"$gte": transfer.quantity}
        },
        {"$inc": {"quantity": -transfer.quantity}}
    )

    if result.modified_count == 0:
        raise HTTPException(
            status_code=400,
            detail="Stock transfer failed. Please check source stock."
        )

    destination_updated = False
    try:
        # Add stock to destination.
        destination_result = db.warehouse_inventory.update_one(
            {
                "product_id": product_id,
                "warehouse_id": destination_id
            },
            {
                "$inc": {"quantity": transfer.quantity},
                "$set": {
                    "product_name": product.get("name", "Unknown Product"),
                    "warehouse_name": destination.get("name")
                },
                "$setOnInsert": {
                    "product_id": product_id,
                    "warehouse_id": destination_id
                }
            },
            upsert=True
        )
        destination_updated = (
            destination_result.modified_count == 1
            or destination_result.upserted_id is not None
        )
        if not destination_updated:
            raise RuntimeError("Destination inventory was not updated.")

        # Record transfer history only after both inventory writes succeed.
        from datetime import datetime, timezone
        db.warehouse_transfers.insert_one({
            "product_id": product_id,
            "product_name": product.get("name", "Unknown Product"),
            "source_warehouse_id": source_id,
            "source_warehouse_name": source.get("name"),
            "destination_warehouse_id": destination_id,
            "destination_warehouse_name": destination.get("name"),
            "quantity": transfer.quantity,
            "status": "completed",
            "created_at": datetime.now(timezone.utc)
        })

    except Exception:
        # Undo the destination increment first, then restore the source.
        rollback_ok = True
        if destination_updated:
            destination_rollback = db.warehouse_inventory.update_one(
                {
                    "product_id": product_id,
                    "warehouse_id": destination_id,
                    "quantity": {"$gte": transfer.quantity}
                },
                {"$inc": {"quantity": -transfer.quantity}}
            )
            rollback_ok = destination_rollback.modified_count == 1

        source_rollback = db.warehouse_inventory.update_one(
            {
                "product_id": product_id,
                "warehouse_id": source_id
            },
            {"$inc": {"quantity": transfer.quantity}}
        )
        rollback_ok = rollback_ok and source_rollback.modified_count == 1

        if not rollback_ok:
            raise HTTPException(
                status_code=500,
                detail="Transfer failed and rollback was incomplete; warehouse inventory needs manual reconciliation."
            )
        raise HTTPException(
            status_code=500,
            detail="Transfer failed. Both warehouse inventory changes were rolled back."
        )
    return {
        "message": "Stock transferred successfully",
        "product_id": transfer.product_id,
        "source_warehouse_id": transfer.source_warehouse_id,
        "destination_warehouse_id": transfer.destination_warehouse_id,
        "transferred_quantity": transfer.quantity,
        "status": "completed"
    }


@router.get("/transfers")
def get_transfer_history(current_user: dict = Depends(require_roles("admin"))):

    transfers = list(
        db.warehouse_transfers.find()
        .sort("created_at", -1)
        .limit(100)
    )

    for transfer in transfers:
        transfer["_id"] = str(transfer["_id"])
        transfer["product_id"] = str(transfer["product_id"])
        transfer["source_warehouse_id"] = str(
            transfer["source_warehouse_id"]
        )
        transfer["destination_warehouse_id"] = str(
            transfer["destination_warehouse_id"]
        )

        if transfer.get("created_at"):
            transfer["created_at"] = transfer["created_at"].isoformat()

    return {
        "total_transfers": len(transfers),
        "transfers": transfers
    }