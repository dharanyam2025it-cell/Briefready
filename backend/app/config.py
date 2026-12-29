from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BACKEND_DIR / ".env"

# Load backend/.env if present without overriding real OS env vars.
if ENV_FILE.exists():
    load_dotenv(ENV_FILE, override=False)


DEFAULT_MODELS = {
    "gemini": "gemini-2.5-flash",
    "openai": "gpt-4o-mini",
    "anthropic": "claude-3-5-sonnet-latest",
    "groq": "llama-3.3-70b-versatile",
    "openrouter": "openai/gpt-4o-mini",
}

PROVIDER_ENV_KEYS = {
    "gemini": "GEMINI_API_KEY",
    "openai": "OPENAI_API_KEY",
    "anthropic": "ANTHROPIC_API_KEY",
    "groq": "GROQ_API_KEY",
    "openrouter": "OPENROUTER_API_KEY",
}

PROVIDER_LABELS = {
    "gemini": "Google Gemini",
    "openai": "OpenAI",
    "anthropic": "Anthropic Claude",
    "groq": "Groq",
    "openrouter": "OpenRouter",
}


@dataclass(frozen=True)
class LLMConfig:
    provider: Optional[str]
    provider_label: Optional[str]
    model: Optional[str]
    api_key: Optional[str]
    base_url: Optional[str]
    timeout_seconds: float
    configured: bool
    available_providers: List[str]


def get_database_path() -> Path:
    raw = os.getenv("DATABASE_PATH", "briefready.db").strip() or "briefready.db"
    path = Path(raw)
    if not path.is_absolute():
        path = BACKEND_DIR / path
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def get_allowed_origins() -> List[str]:
    raw = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    )
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or ["http://localhost:5173"]


def _get_env_key(provider: str) -> str:
    env_var = PROVIDER_ENV_KEYS.get(provider, "")
    if not env_var:
        return ""
    value = os.getenv(env_var, "").strip()
    # Ignore placeholder values copied verbatim from docs
    if value.lower().startswith("your_") or value.lower() in {"changeme", "replace_me", "none"}:
        return ""
    return value


def get_llm_config() -> LLMConfig:
    # Re-read .env dynamically if the file was added/edited after startup (still never overrides OS env).
    if ENV_FILE.exists():
        load_dotenv(ENV_FILE, override=False)

    requested = (os.getenv("LLM_PROVIDER", "auto") or "auto").strip().lower()
    custom_model = (os.getenv("LLM_MODEL", "") or "").strip()
    custom_base_url = (os.getenv("OPENAI_BASE_URL", "") or "").strip() or None
    try:
        timeout_seconds = float(os.getenv("LLM_TIMEOUT_SECONDS", "60"))
    except ValueError:
        timeout_seconds = 60.0

    available = [p for p in PROVIDER_ENV_KEYS if _get_env_key(p)]

    chosen: Optional[str] = None
    if requested == "auto":
        if available:
            chosen = available[0]
    elif requested in PROVIDER_ENV_KEYS:
        if _get_env_key(requested):
            chosen = requested

    if not chosen:
        return LLMConfig(
            provider=None,
            provider_label=None,
            model=None,
            api_key=None,
            base_url=custom_base_url,
            timeout_seconds=timeout_seconds,
            configured=False,
            available_providers=available,
        )

    return LLMConfig(
        provider=chosen,
        provider_label=PROVIDER_LABELS.get(chosen, chosen.title()),
        model=custom_model or DEFAULT_MODELS.get(chosen),
        api_key=_get_env_key(chosen),
        base_url=custom_base_url,
        timeout_seconds=timeout_seconds,
        configured=True,
        available_providers=available,
    )
