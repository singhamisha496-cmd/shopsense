from fastapi import APIRouter, Depends

from app.dependencies.auth import require_roles
from app.services.advanced_bi_service import (
    vendor_performance,
    product_performance,
    sales_distribution
)

router = APIRouter(tags=["Advanced Business Intelligence"])


@router.get("/advanced-bi/vendors")
def get_vendor_performance(
    current_user: dict = Depends(require_roles("admin"))
):
    return {"top_10_vendors": vendor_performance()}


@router.get("/advanced-bi/products")
def get_product_performance(
    current_user: dict = Depends(require_roles("admin"))
):
    return {"top_10_products": product_performance()}


@router.get("/advanced-bi/sales-distribution")
def get_sales_distribution(
    current_user: dict = Depends(require_roles("admin"))
):
    return {"sales_distribution": sales_distribution()}
