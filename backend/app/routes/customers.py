
from fastapi import APIRouter, Depends
from app.database.connection import db
from app.dependencies.auth import require_roles

from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import silhouette_score

import numpy as np

router = APIRouter(
    prefix="/customers",
    tags=["Customer Analytics"]
)


# ==========================================
# 1. CUSTOMER ANALYTICS
# ==========================================

@router.get("/analytics")
def customer_analytics(current_user: dict = Depends(require_roles("admin"))):

    customers = list(
        db.users.find({"role": "customer"})
    )

    results = []

    for customer in customers:

        customer_id = str(customer["_id"])

        orders = list(
            db.orders.find({
                "user_id": customer_id,
                "status": "placed"
            })
        )

        total_orders = len(orders)

        total_order_value = sum(
            order.get("total_amount", 0)
            for order in orders
        )

        total_units_purchased = sum(
            item.get("quantity", 0)
            for order in orders
            for item in order.get("items", [])
        )

        average_order_value = (
            total_order_value / total_orders
            if total_orders > 0 else 0
        )

        results.append({
            "customer_id": customer_id,
            "customer_name": customer.get("name", "Unknown"),
            "email": customer.get("email"),
            "total_order_value": round(total_order_value, 2),
            "total_orders": total_orders,
            "purchase_frequency": total_orders,
            "total_units_purchased": total_units_purchased,
            "average_order_value": round(
                average_order_value, 2
            )
        })

    return {
        "total_customers": len(results),
        "total_order_value": round(
            sum(c["total_order_value"] for c in results), 2
        ),
        "customers": results
    }


# ==========================================
# 2. CUSTOMER SEGMENTATION USING K-MEANS
# ==========================================

@router.get("/segmentation")
def customer_segmentation(current_user: dict = Depends(require_roles("admin"))):

    customers = list(
        db.users.find({"role": "customer"})
    )

    if len(customers) < 3:
        return {
            "message": "At least 3 customers are required.",
            "total_customers": len(customers),
            "segments": []
        }

    customer_data = []

    # Calculate customer purchasing behaviour
    for customer in customers:

        customer_id = str(customer["_id"])

        orders = list(
            db.orders.find({
                "user_id": customer_id,
                "status": "placed"
            })
        )

        total_orders = len(orders)

        total_order_value = sum(
            order.get("total_amount", 0)
            for order in orders
        )

        total_units = sum(
            item.get("quantity", 0)
            for order in orders
            for item in order.get("items", [])
        )

        average_order_value = (
            total_order_value / total_orders
            if total_orders > 0 else 0
        )

        customer_data.append({
            "customer_id": customer_id,
            "customer_name": customer.get("name", "Unknown"),
            "total_order_value": round(total_order_value, 2),
            "total_orders": total_orders,
            "total_units_purchased": total_units,
            "average_order_value": round(
                average_order_value, 2
            )
        })

    # Prepare machine learning features
    features = np.array([
        [
            c["total_order_value"],
            c["total_orders"],
            c["total_units_purchased"],
            c["average_order_value"]
        ]
        for c in customer_data
    ], dtype=float)

    # Check unique customer purchasing patterns
    unique_customers = len(
        np.unique(features, axis=0)
    )

    if unique_customers < 2:
        return {
            "message": "Not enough variation in customer purchasing data.",
            "total_customers": len(customers),
            "segments": []
        }

    # Scale features
    scaler = StandardScaler()
    scaled_features = scaler.fit_transform(features)

    # Select number of clusters
    n_clusters = min(
        3,
        unique_customers,
        len(customers) - 1
    )

    # Apply K-Means
    model = KMeans(
        n_clusters=n_clusters,
        random_state=42,
        n_init=10
    )

    labels = model.fit_predict(scaled_features)

    # Calculate Silhouette Score
    number_of_labels = len(set(labels))

    if 2 <= number_of_labels < len(customers):
        score = float(
            silhouette_score(scaled_features, labels)
        )
    else:
        score = None

    # Attach cluster IDs
    for index, customer in enumerate(customer_data):
        customer["cluster"] = int(labels[index])

    # ==========================================
    # 3. ASSIGN CUSTOMER SEGMENT NAMES
    # ==========================================

    average_spending = np.mean([
        c["total_order_value"]
        for c in customer_data
    ])

    for customer in customer_data:

        if customer["total_orders"] == 0:
            customer["segment_name"] = "New / Inactive"

        elif customer["total_order_value"] >= average_spending:
            customer["segment_name"] = "High-Value"

        elif customer["total_orders"] >= 2:
            customer["segment_name"] = "Repeat Customer"

        else:
            customer["segment_name"] = "Regular Customer"

    # ==========================================
    # 4. PREPARE CLUSTER-WISE RESULTS
    # ==========================================

    segments = []

    for cluster_id in sorted(set(labels)):

        members = [
            customer
            for customer in customer_data
            if customer["cluster"] == int(cluster_id)
        ]

        segments.append({
            "cluster_id": int(cluster_id),
            "customer_count": len(members),
            "customers": members
        })

    return {
        "total_customers": len(customer_data),
        "number_of_clusters": n_clusters,
        "silhouette_score": (
            round(score, 4)
            if score is not None else None
        ),
        "data_warning": (
            "Small dataset: results are experimental. "
            "More customer records are needed for reliable segmentation."
            if len(customers) < 10 else None
        ),
        "segments": segments
    }
