
import pandas as pd
from analytics.data_loader import load_transactions


def vendor_performance():
    df = load_transactions()

    vendor_sales = (
        df.groupby("vendor")["sales"]
        .sum()
        .sort_values(ascending=False)
        .head(10)
    )

    results = []

    for vendor_id, total_sales in vendor_sales.items():
        results.append({
            "vendor_id": int(vendor_id),
            "total_sales": float(total_sales)
        })

    return results


def product_performance():
    df = load_transactions()

    product_sales = (
        df.groupby("product_id")["sales"]
        .sum()
        .sort_values(ascending=False)
        .head(10)
    )

    results = []

    for product_id, total_sales in product_sales.items():
        results.append({
            "product_id": int(product_id),
            "total_sales": float(total_sales)
        })

    return results


def sales_distribution():
    df = load_transactions()

    bins = [0, 500, 1000, 2000, 3000, 5000]
    labels = [
        "0-500",
        "501-1000",
        "1001-2000",
        "2001-3000",
        "3001-5000"
    ]

    df["sales_range"] = pd.cut(
        df["sales"],
        bins=bins,
        labels=labels,
        include_lowest=True
    )

    distribution = df["sales_range"].value_counts().sort_index()

    results = []

    for category, count in distribution.items():
        results.append({
            "sales_range": str(category),
            "transaction_count": int(count)
        })

    return results
