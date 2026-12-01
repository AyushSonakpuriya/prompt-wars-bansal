from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import settings
from app.database.connection import check_db_health
from app.services.intelligence import has_real_gemini_key

app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    if request.url.path.startswith("/auth"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


app.include_router(api_router)


@app.get("/health", tags=["system"])
def health_check():
    try:
        db_status = check_db_health()
        return {
            "status": "ok",
            "environment": settings.ENVIRONMENT,
            "database": "connected" if db_status["connected"] else "disconnected",
            "extensions": db_status["extensions"],
            "gemini": "active" if has_real_gemini_key() else "fallback",
        }
    except Exception as exc:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "degraded",
                "environment": settings.ENVIRONMENT,
                "database": "error",
                "detail": str(exc),
            },
        )
