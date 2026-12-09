from fastapi import APIRouter
from app.database.connection import check_database_connection

router = APIRouter(tags=["System Status"])


@router.get("/system-status")
def system_status():

    try:
        database_connected = check_database_connection()
    except Exception:
        database_connected = False

    return {
        "project": "ShopSense",
        "FastAPI": "OK",
        "MongoDB": "Connected" if database_connected else "Disconnected",
        "Forecasting": "Configured",
        "Recommendation Engine": "Configured",
        "Dashboard": "Frontend configured separately",
        "Documentation": "/docs available"
    }