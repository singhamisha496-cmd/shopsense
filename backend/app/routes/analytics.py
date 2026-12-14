from datetime import datetime, timezone, timedelta
import re
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from app.database.connection import db
from app.dependencies.auth import require_roles

router = APIRouter(
    prefix="/analytics",
    tags=["Sales Analytics"]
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


def get_completed_transactions(current_user):
    transaction_filter = {
        "payment_status": {"$regex": "^completed$", "$options": "i"}
    }

    if current_user["role"] == "admin":
        return list(db.transactions.find(transaction_filter))

    vendor = get_vendor_for_user(current_user)
    vendor_ids = [str(vendor["_id"]), vendor["_id"]]
    products = list(
        db.products.find(
            {"vendor_id": {"$in": vendor_ids}},
            {"_id": 1}
        )
    )

    product_ids = []
    for product in products:
        product_ids.extend([product["_id"], str(product["_id"])])

    # Scope vendor analytics strictly through products owned by this vendor.
    # Product IDs are matched in both legacy string and ObjectId formats.
    transaction_filter["product_id"] = {"$in": product_ids}

    return list(db.transactions.find(transaction_filter))


@router.get("/sales-summary")
def sales_summary(
    current_user: dict = Depends(require_roles("admin"))
):
    transactions = get_completed_transactions(current_user)

    total_revenue = sum(
        float(transaction.get("total_amount", 0) or 0)
        for transaction in transactions
    )

    total_transactions = len(transactions)

    total_units_sold = sum(
        int(transaction.get("quantity", 0) or 0)
        for transaction in transactions
    )

    return {
        "total_revenue": round(total_revenue, 2),
        "currency": "INR",
        "total_transactions": total_transactions,
        "total_units_sold": total_units_sold
    }


@router.get("/top-products")
def top_products(
    current_user: dict = Depends(require_roles("admin"))
):
    results = list(
        db.transactions.aggregate([
            {"$match": {"payment_status": {"$regex": "^completed$", "$options": "i"}}},
            {
                "$group": {
                    "_id": "$product_id",
                    "units_sold": {"$sum": "$quantity"},
                    "total_revenue": {"$sum": "$total_amount"}
                }
            },
            {"$sort": {"units_sold": -1}},
            {"$limit": 5}
        ])
    )

    for item in results:
        raw_product_id = item["_id"]
        product_query = {"_id": raw_product_id}
        if isinstance(raw_product_id, str) and ObjectId.is_valid(raw_product_id):
            product_query = {"_id": ObjectId(raw_product_id)}
        elif isinstance(raw_product_id, ObjectId):
            product_query = {"_id": raw_product_id}

        product = db.products.find_one(product_query)

        item["product_id"] = str(item.pop("_id"))
        item["product_name"] = (
            product.get("name", "Unknown Product") if product else "Unknown Product"
        )
        item["total_revenue"] = round(float(item.get("total_revenue", 0) or 0), 2)

    return results


@router.get("/inventory-turnover")
def inventory_turnover(
    current_user: dict = Depends(require_roles("admin"))
):
    end_date = datetime.now(timezone.utc)
    start_date = end_date - timedelta(days=30)

    products = list(db.products.find())
    results = []

    for product in products:
        product_id = product["_id"]

        sales = list(db.transactions.find({
            "product_id": {"$in": [str(product_id), product_id]},
            "payment_status": {"$regex": "^completed$", "$options": "i"},
            "created_at": {
                "$gte": start_date,
                "$lte": end_date
            }
        }))

        units_sold = sum(
            int(sale.get("quantity", 0) or 0)
            for sale in sales
        )

        restock_movements = list(db.inventory_movements.find({
            "product_id": {"$in": [product_id, str(product_id)]},
            "action": "restock",
            "created_at": {
                "$gte": start_date,
                "$lte": end_date
            }
        }))

        restocked_units = sum(
            int(movement.get("quantity", 0) or 0)
            for movement in restock_movements
        )

        current_stock = product.get("stock_quantity", 0)
        opening_stock = current_stock - restocked_units + units_sold
        average_inventory = (opening_stock + current_stock) / 2

        if average_inventory > 0:
            turnover_ratio = units_sold / average_inventory
        else:
            turnover_ratio = 0

        if turnover_ratio >= 2:
            movement_status = "Fast Moving"
        elif turnover_ratio >= 1:
            movement_status = "Moderate Moving"
        else:
            movement_status = "Slow Moving"

        results.append({
            "product_id": str(product_id),
            "product_name": product.get("name", "Unknown Product"),
            "units_sold": units_sold,
            "restocked_units": restocked_units,
            "current_stock": current_stock,
            "opening_stock": opening_stock,
            "average_inventory": round(average_inventory, 2),
            "inventory_turnover_ratio": round(turnover_ratio, 2),
            "movement_status": movement_status
        })

    return {
        "period": "Last 30 Days",
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "total_products": len(results),
        "inventory_turnover": results
    }


@router.get("/customer-analytics")
def customer_analytics(
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    transactions = get_completed_transactions(current_user)
    customer_data = {}

    for transaction in transactions:
        raw_customer_id = transaction.get("customer_id")
        if not raw_customer_id:
            continue

        customer_id = str(raw_customer_id)
        if customer_id not in customer_data:
            customer_data[customer_id] = {
                "customer_id": customer_id,
                "total_orders": 0,
                "total_units_purchased": 0,
                "total_spent": 0.0
            }

        quantity = int(transaction.get("quantity", 0) or 0)
        unit_price = float(transaction.get("unit_price", 0) or 0)
        transaction_total = transaction.get("total_amount")

        if transaction_total is None or transaction_total == "":
            transaction_total = quantity * unit_price

        customer_data[customer_id]["total_orders"] += 1
        customer_data[customer_id]["total_units_purchased"] += quantity
        customer_data[customer_id]["total_spent"] += float(transaction_total or 0)

    customers = []
    for customer_id, metrics in customer_data.items():
        user_queries = [
            {"_id": customer_id},
            {"id": customer_id},
            {"user_id": customer_id},
            {"customer_id": customer_id},
        ]

        if ObjectId.is_valid(customer_id):
            object_id = ObjectId(customer_id)
            user_queries.extend([
                {"_id": object_id},
                {"id": object_id},
                {"user_id": object_id},
                {"customer_id": object_id},
            ])

        if "@" in customer_id:
            user_queries.append({
                "email": {"$regex": f"^{re.escape(customer_id)}$", "$options": "i"}
            })

        user = db.users.find_one({"$or": user_queries})
        total_orders = metrics["total_orders"]
        total_spent = round(metrics["total_spent"], 2)
        registered_name = (
            user.get("name") or user.get("full_name") or user.get("username")
        ) if user else None

        customers.append({
            **metrics,
            "customer_name": registered_name or f"Guest Customer ({customer_id})",
            "email": user.get("email") if user else None,
            "total_order_value": total_spent,
            "total_spent": total_spent,
            "average_order_value": round(total_spent / total_orders, 2) if total_orders else 0
        })

    customers.sort(key=lambda customer: customer["total_order_value"], reverse=True)
    total_revenue = round(
        sum(customer["total_order_value"] for customer in customers), 2
    )
    total_customers = len(customers)
    repeat_customers = sum(
        1 for customer in customers if customer["total_orders"] > 1
    )

    return {
        "total_customers": total_customers,
        "repeat_customers": repeat_customers,
        "new_or_one_time_customers": total_customers - repeat_customers,
        "total_orders": sum(customer["total_orders"] for customer in customers),
        "total_revenue": total_revenue,
        "total_order_value": total_revenue,
        "currency": "INR",
        "customers": customers
    }


@router.get("/customer-segmentation")
def customer_segmentation(
    current_user: dict = Depends(require_roles("admin", "vendor"))
):
    from sklearn.cluster import KMeans
    from sklearn.preprocessing import StandardScaler

    transactions = get_completed_transactions(current_user)
    customer_data = {}

    for transaction in transactions:
        raw_customer_id = transaction.get("customer_id")
        if not raw_customer_id:
            continue

        customer_id = str(raw_customer_id)
        if customer_id not in customer_data:
            customer_data[customer_id] = {
                "customer_id": customer_id,
                "total_orders": 0,
                "total_units_purchased": 0,
                "total_spent": 0.0
            }

        quantity = int(transaction.get("quantity", 0) or 0)
        unit_price = float(transaction.get("unit_price", 0) or 0)
        transaction_total = transaction.get("total_amount")
        if transaction_total is None or transaction_total == "":
            transaction_total = quantity * unit_price

        customer_data[customer_id]["total_orders"] += 1
        customer_data[customer_id]["total_units_purchased"] += quantity
        customer_data[customer_id]["total_spent"] += float(transaction_total or 0)

    customers = list(customer_data.values())

    if len(customers) < 2:
        return {
            "message": "At least 2 customers are required for segmentation.",
            "total_customers": len(customers),
            "segments": []
        }

    features = [
        [
            customer["total_spent"],
            customer["total_orders"],
            customer["total_units_purchased"]
        ]
        for customer in customers
    ]

    scaler = StandardScaler()
    scaled_features = scaler.fit_transform(features)
    number_of_clusters = min(3, len(customers))

    model = KMeans(
        n_clusters=number_of_clusters,
        random_state=42,
        n_init=10
    )
    cluster_labels = model.fit_predict(scaled_features)

    for index, customer in enumerate(customers):
        customer["cluster"] = int(cluster_labels[index])

    cluster_summary = {}
    for customer in customers:
        cluster_id = customer["cluster"]
        if cluster_id not in cluster_summary:
            cluster_summary[cluster_id] = {
                "cluster": cluster_id,
                "customers": 0,
                "total_spent": 0,
                "total_orders": 0,
                "total_units_purchased": 0
            }

        cluster_summary[cluster_id]["customers"] += 1
        cluster_summary[cluster_id]["total_spent"] += customer["total_spent"]
        cluster_summary[cluster_id]["total_orders"] += customer["total_orders"]
        cluster_summary[cluster_id]["total_units_purchased"] += customer["total_units_purchased"]

    segments = list(cluster_summary.values())
    for segment in segments:
        segment["total_spent"] = round(segment["total_spent"], 2)

    return {
        "algorithm": "K-Means",
        "features_used": [
            "total_spent",
            "total_orders",
            "total_units_purchased"
        ],
        "total_customers": len(customers),
        "number_of_clusters": number_of_clusters,
        "segments": segments,
        "customers": customers
    }
