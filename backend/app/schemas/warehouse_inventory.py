
from pydantic import BaseModel, Field


class WarehouseStockAllocation(BaseModel):
    product_id: str
    warehouse_id: str
    quantity: int = Field(..., gt=0)
class WarehouseStockTransfer(BaseModel):
    product_id: str
    source_warehouse_id: str
    destination_warehouse_id: str
    quantity: int = Field(..., gt=0)