
from fastapi import APIRouter
from app.services.advanced_bi_service import (
    vendor_performance,
    product_performance,
    sales_distribution
)

router = APIRouter(tags=["Advanced Business Intelligence"])


@router.get("/advanced-bi/vendors")
def get_vendor_performance():
    return {
        "top_10_vendors": vendor_performance()
    }


@router.get("/advanced-bi/products")
def get_product_performance():
    return {
        "top_10_products": product_performance()
    }


@router.get("/advanced-bi/sales-distribution")
def get_sales_distribution():
    return {
        "sales_distribution": sales_distribution()
    }
