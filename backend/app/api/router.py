from fastapi import APIRouter

from app.api.routes import (
    admin,
    ai,
    analytics,
    auth,
    clusters,
    complaints,
    hypotheses,
    interventions,
    recommendations,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(complaints.router)
api_router.include_router(clusters.router)
api_router.include_router(ai.router)
api_router.include_router(hypotheses.router)
api_router.include_router(recommendations.router)
api_router.include_router(interventions.router)
api_router.include_router(analytics.router)
api_router.include_router(admin.router)

