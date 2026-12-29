from __future__ import annotations

import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import PROVIDER_ENV_KEYS, get_allowed_origins, get_llm_config
from .database import (
    create_analysis,
    delete_analysis,
    get_analysis,
    get_dashboard_stats,
    init_db,
    list_analyses,
    update_analysis,
)
from .llm_service import (
    LLMAPIError,
    LLMNotConfiguredError,
    LLMResponseParseError,
    analyze_client_request,
)
from .pdf_service import generate_brief_pdf
from .schemas import (
    AnalysisRecord,
    AnalysisSummary,
    AnalysisUpdateRequest,
    AnalyzeRequest,
    ConfigStatus,
    DashboardStats,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="BriefReady API",
    description="No Guess. No Confusion. No Scope Creep. Backend API for AI-powered project brief analysis.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _slugify_filename(value: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "-", (value or "briefready-project").strip()).strip("-").lower()
    return cleaned[:60] or "briefready-project"


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "BriefReady API", "version": "1.0.0"}


@app.get("/api/config/status", response_model=ConfigStatus)
def config_status():
    cfg = get_llm_config()
    if cfg.configured:
        return ConfigStatus(
            configured=True,
            provider=cfg.provider,
            provider_label=cfg.provider_label,
            model=cfg.model,
            available_providers=cfg.available_providers,
            required_env_vars=list(PROVIDER_ENV_KEYS.values()),
            message=f"Connected to {cfg.provider_label} ({cfg.model}) in No-Guess Mode.",
        )
    return ConfigStatus(
        configured=False,
        provider=None,
        provider_label=None,
        model=None,
        available_providers=[],
        required_env_vars=list(PROVIDER_ENV_KEYS.values()),
        message=(
            "AI provider API key is not configured. Create backend/.env from backend/.env.example "
            "and set one of: GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY."
        ),
    )


@app.get("/api/dashboard/stats", response_model=DashboardStats)
def dashboard_stats():
    return get_dashboard_stats()


@app.post("/api/analyze", response_model=AnalysisRecord, status_code=201)
async def analyze_request(payload: AnalyzeRequest):
    try:
        record = await analyze_client_request(payload.request_text)
    except LLMNotConfiguredError as exc:
        return JSONResponse(
            status_code=503,
            content={
                "error_code": "LLM_NOT_CONFIGURED",
                "detail": str(exc),
                "required_env_vars": list(PROVIDER_ENV_KEYS.values()),
            },
        )
    except LLMResponseParseError as exc:
        return JSONResponse(
            status_code=502,
            content={"error_code": "LLM_PARSE_ERROR", "detail": str(exc)},
        )
    except LLMAPIError as exc:
        return JSONResponse(
            status_code=502,
            content={"error_code": "LLM_API_ERROR", "detail": str(exc)},
        )

    saved = create_analysis(record)
    return saved


@app.get("/api/analyses", response_model=List[AnalysisSummary])
def get_analyses(
    search: Optional[str] = Query(default=None, max_length=200),
    limit: Optional[int] = Query(default=None, ge=1, le=200),
):
    return list_analyses(search=search, limit=limit)


@app.get("/api/analyses/{analysis_id}", response_model=AnalysisRecord)
def get_single_analysis(analysis_id: str):
    record = get_analysis(analysis_id)
    if not record:
        raise HTTPException(status_code=404, detail="Analysis not found.")
    return record


@app.put("/api/analyses/{analysis_id}", response_model=AnalysisRecord)
def edit_analysis(analysis_id: str, payload: AnalysisUpdateRequest):
    updated = update_analysis(analysis_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Analysis not found.")
    return updated


@app.delete("/api/analyses/{analysis_id}", status_code=204)
def remove_analysis(analysis_id: str):
    deleted = delete_analysis(analysis_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Analysis not found.")
    return Response(status_code=204)


@app.get("/api/analyses/{analysis_id}/pdf")
def export_analysis_pdf(analysis_id: str):
    record = get_analysis(analysis_id)
    if not record:
        raise HTTPException(status_code=404, detail="Analysis not found.")
    pdf_bytes = generate_brief_pdf(record)
    filename = f"briefready-{_slugify_filename(record.brief.project_title or record.title)}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ---------------------------------------------------------------------------
# Single-service deployment: serve built React frontend (frontend/dist)
# ---------------------------------------------------------------------------
FRONTEND_DIST_DIR = (Path(__file__).resolve().parent.parent.parent / "frontend" / "dist").resolve()
FRONTEND_ASSETS_DIR = FRONTEND_DIST_DIR / "assets"

if FRONTEND_ASSETS_DIR.is_dir():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_ASSETS_DIR)), name="assets")


@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str):
    # Never swallow unknown API routes with index.html
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not Found")

    index_file = FRONTEND_DIST_DIR / "index.html"
    if not index_file.is_file():
        if full_path == "":
            return {
                "service": "BriefReady API",
                "status": "ok",
                "docs": "/docs",
                "health": "/api/health",
                "frontend_built": False,
            }
        raise HTTPException(status_code=404, detail="Not Found")

    if full_path:
        candidate = (FRONTEND_DIST_DIR / full_path).resolve()
        try:
            candidate.relative_to(FRONTEND_DIST_DIR)
        except ValueError:
            raise HTTPException(status_code=404, detail="Not Found")
        if candidate.is_file():
            return FileResponse(candidate)

    return FileResponse(index_file)
