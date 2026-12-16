from dotenv import load_dotenv
load_dotenv()

from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI

from app.database.connection import check_database_connection

from app.routes.vendors import router as vendors_router
from app.routes.products import router as products_router
from app.routes.inventory import router as inventory_router
from app.routes.transactions import router as transactions_router
from app.routes.analytics import router as analytics_router
from app.routes.auth import router as auth_router
from app.routes.orders import router as orders_router
from app.routes.warehouses import router as warehouses_router
from app.routes.customers import router as customers_router
from app.routes.forecasting import router as forecasting_router
from app.routes.categories import router as categories_router
from app.routes.recommendations import router as recommendations_router
from app.routes.ctr import router as ctr_router
from app.config import config
import os
import time
from app.routes.admin import router as admin_router
from app.routes.executive import router as executive_router
from app.routes.advanced_bi import router as advanced_bi_router

app = FastAPI(
    title=f"{config.PROJECT_NAME} API",
    description="Multi-Vendor E-Commerce Analytics Platform",
    version=config.VERSION
)

@app.middleware("http")
async def measure_request_time(request, call_next):
    start_time = time.perf_counter()

    response = await call_next(request)

    process_time = time.perf_counter() - start_time

    response.headers["X-Process-Time"] = str(round(process_time, 4))

    return response

allowed_origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event():
    check_database_connection()


@app.get("/")
def home():
    return {
        "message": "Welcome to ShopSense API",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.get("/health/database")
def database_health_check():
    is_connected = check_database_connection()

    return {
        "database": "MongoDB",
        "connected": is_connected
    }


app.include_router(vendors_router)
app.include_router(products_router)
app.include_router(inventory_router)
app.include_router(transactions_router)
app.include_router(analytics_router)
app.include_router(auth_router)
app.include_router(orders_router)
app.include_router(warehouses_router)
app.include_router(customers_router)
app.include_router(forecasting_router)
app.include_router(categories_router)
app.include_router(recommendations_router)
app.include_router(ctr_router)
app.include_router(admin_router)
app.include_router(executive_router)
app.include_router(advanced_bi_router)