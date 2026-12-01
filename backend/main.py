import os
import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from config import settings
from database import engine, Base, SessionLocal
from logging_config import logger
from ai.llm_provider import get_ai_engine_status
from routers import (
    auth_router,
    employees_router,
    leaves_router,
    meetings_router,
    tickets_router,
    payroll_attendance_router,
    chatbot_router,
    microsoft_auth_router,
    recruitment_router,
    performance_router,
    documents_router,
    notifications_router,
    analytics_router,
)

# Initialize Database tables (additive & non-destructive)
Base.metadata.create_all(bind=engine)


def ensure_schema_updated():
    """Ensure newly added columns exist in pre-existing tables without dropping data."""
    try:
        from sqlalchemy import text

        with engine.connect() as conn:
            for ddl in [
                "ALTER TABLE tickets ADD COLUMN attachment_url LONGTEXT;",
                "ALTER TABLE tickets ADD COLUMN attachment_name VARCHAR(255);",
            ]:
                try:
                    conn.execute(text(ddl))
                except Exception:
                    pass
            conn.commit()
    except Exception as exc:
        logger.debug("Schema migration check note: %s", exc)


ensure_schema_updated()


def auto_seed_if_needed():
    try:
        db = SessionLocal()
        import models

        user_count = db.query(models.User).count()
        doc_count = db.query(models.HRDocument).count()
        db.close()
        if user_count == 0 or doc_count == 0:
            logger.info("[Startup] Seeding missing baseline enterprise data...")
            from seed import seed_database

            seed_database(drop_existing=False)
    except Exception as exc:
        logger.warning("[Startup Warning] Auto-seed check failed: %s", exc)


auto_seed_if_needed()

app = FastAPI(
    title="AI HRMS Portal API",
    description="AI HRMS Portal powered by FastAPI, LangChain, LangGraph, RAG (ChromaDB), and MySQL",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"https://.*\.onrender\.com",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    if not request.url.path.endswith("/health"):
        logger.info("%s %s -> %s (%.1f ms)", request.method, request.url.path, response.status_code, elapsed_ms)
    return response


# Existing Core Routers (Preserved)
app.include_router(auth_router.router)
app.include_router(employees_router.router)
app.include_router(leaves_router.router)
app.include_router(meetings_router.router)
app.include_router(tickets_router.router)
app.include_router(payroll_attendance_router.router)
app.include_router(chatbot_router.router)
app.include_router(microsoft_auth_router.router)

# Enterprise Transformation Routers
app.include_router(recruitment_router.router)
app.include_router(performance_router.router)
app.include_router(documents_router.router)
app.include_router(notifications_router.router)
app.include_router(analytics_router.router)


@app.get("/")
def root():
    status_info = get_ai_engine_status()
    return {
        "status": "online",
        "app": "AI HRMS Portal",
        "version": "2.0.0",
        "ai_engine": status_info["provider"],
        "model": status_info["model"],
    }


@app.get("/health")
@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "innowell-hrms-backend", "version": "2.0.0"}


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
