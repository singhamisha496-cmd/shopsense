
from pydantic import BaseModel, Field
from typing import Optional


class WarehouseCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    location: str = Field(..., min_length=2, max_length=200)
    address: Optional[str] = None
    vendor_id: str


class WarehouseResponse(BaseModel):
    id: str
    name: str
    location: str
    address: Optional[str] = None
    vendor_id: str
    status: str = "active"
