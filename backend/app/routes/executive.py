
from fastapi import APIRouter
from app.services.executive_service import executive_metrics

router = APIRouter(tags=["Executive Analytics"])


@router.get("/executive")
def executive_dashboard():

    return executive_metrics()
