
from analytics.data_loader import (
    load_transactions,
    revenue_kpi,
    avg_sales,
    top_vendor
)


def executive_metrics():

    df = load_transactions()

    revenue = revenue_kpi(df)
    average = avg_sales(df)
    vendor = top_vendor(df)

    return {
        "total_transactions": int(len(df)),
        "revenue": float(revenue),
        "average_sales": float(average),
        "top_vendor": int(vendor)
    }
