from __future__ import annotations

import json
import re
import uuid
from typing import Any, Dict, List

import httpx

from .ambiguity import (
    MISSING_DETAIL_CATEGORIES,
    derive_missing_items_from_details,
    evidence_exists_in_text,
    merge_ambiguities,
    normalize_missing_details,
    scan_ambiguities,
)
from .config import LLMConfig, get_llm_config
from .database import utc_now_iso
from .schemas import (
    AmbiguityItem,
    AnalysisRecord,
    ChecklistItem,
    ClientQuestion,
    ConfirmedItem,
    MissingDetailCheck,
    MissingItem,
    ProjectBrief,
    UnclearItem,
)


class LLMNotConfiguredError(RuntimeError):
    """Raised when no LLM provider API key is configured in backend environment."""


class LLMAPIError(RuntimeError):
    """Raised when the upstream LLM API fails, times out, or rejects the request."""


class LLMResponseParseError(RuntimeError):
    """Raised when the LLM output cannot be parsed into BriefReady's JSON schema."""


NO_GUESS_SYSTEM_PROMPT = """You are BriefReady, a strict scope-clarity and requirements analyst operating in **No-Guess Mode**.

Your ONLY job is to analyze a raw client project request and output a single valid JSON object (no markdown fences, no commentary outside JSON).

STRICT NO-GUESS RULES (VIOLATION IS UNACCEPTABLE):
1. CONFIRMED: Include ONLY facts explicitly stated in the original client request. Never invent deadlines, budgets, pages, features, tech stacks, integrations, target audiences, or responsibilities.
2. EVIDENCE: Every single item in `confirmed` and `unclear` MUST include an `evidence` string that is an EXACT verbatim phrase or sentence copied character-for-character from the client request.
3. UNCLEAR: Include items that ARE mentioned in the request but are vague, subjective, ambiguous, or incomplete (e.g., "modern", "simple", "professional", "user-friendly", "ASAP", "fast", "attractive", or underspecified broad categories like "e-commerce website" without specifying payment/catalog/checkout).
4. MISSING: Include important project decisions that are NOT mentioned at all in the request. Distinguish clearly between UNCLEAR (mentioned vaguely) and MISSING (not provided at all).
5. AMBIGUITY RADAR: Detect vague/subjective terms (especially: modern, simple, professional, user-friendly, ASAP, fast, attractive, and any other ambiguous phrasing). Quote the exact original sentence. Explain clearly why it is unclear and suggest a concrete clarification.
6. MISSING DETAILS DETECTOR: Evaluate ALL 10 exact categories:
   - "Pages"
   - "Features"
   - "Target audience"
   - "Budget"
   - "Deadline"
   - "Content responsibility"
   - "Design preferences"
   - "Technical requirements"
   - "Deliverables"
   - "Definition of done"
   Mark each status strictly as one of: "Confirmed" (ONLY if explicitly stated with exact verbatim evidence quote), "To be confirmed" (hinted/vague/partial), or "Missing" (not provided at all).
7. PROJECT BRIEF: Use ONLY confirmed facts. For ANY unknown field or section without explicit confirmed facts, write "To be confirmed". Do NOT write placeholder guesses like "TBD: 4-6 weeks", "Stripe", "Home, About, Contact", or "Mobile responsive" unless explicitly requested by the client.
8. CHECKLIST: Create deliverable/action tasks strictly from CONFIRMED requirements (source: "confirmed"). If few/no deliverables were explicitly confirmed, you may include clearly labeled scoping/discovery confirmation items (source: "scoping", e.g., "Confirm target launch date with client") so the user never mistakes scoping tasks for committed build scope.
9. CLIENT QUESTIONS: Generate crisp, actionable, non-repetitive questions directly tied to the UNCLEAR and MISSING items. Prioritize strictly as "High Priority", "Medium Priority", or "Low Priority".

Return ONLY a JSON object matching this exact schema:
{
  "title": "Short factual title derived from the request (e.g., 'E-Commerce Website Build')",
  "confirmed": [
    {
      "requirement": "Factual explicitly stated requirement",
      "category": "Project Type | Pages | Features | Target audience | Budget | Deadline | Content responsibility | Design preferences | Technical requirements | Deliverables | Definition of done | General",
      "evidence": "EXACT verbatim substring from the original request"
    }
  ],
  "unclear": [
    {
      "requirement": "Requirement that is mentioned but vague or incomplete",
      "category": "Category name",
      "evidence": "EXACT verbatim substring from the original request",
      "reason": "Why this is vague or cannot be estimated/accepted as written",
      "suggested_clarification": "Concrete detail to ask or define"
    }
  ],
  "missing": [
    {
      "category": "Category name (e.g., Budget, Deadline, Pages, etc.)",
      "status": "Missing | To be confirmed",
      "explanation": "What important information is absent",
      "impact": "Scope, cost, timeline, or quality risk"
    }
  ],
  "ambiguity_radar": [
    {
      "term": "Exact vague word or phrase from request",
      "sentence": "EXACT original sentence containing the term",
      "why_unclear": "Specific reason this term creates ambiguity",
      "suggested_clarification": "Concrete clarification to request"
    }
  ],
  "missing_details": [
    {
      "category": "Exact name from the 10 required categories",
      "status": "Confirmed | To be confirmed | Missing",
      "evidence": "EXACT verbatim quote if Confirmed (or partial quote if To be confirmed), else empty string",
      "explanation": "Short factual rationale"
    }
  ],
  "brief": {
    "project_title": "Short factual title",
    "project_overview": "Factual summary using ONLY confirmed details, noting unconfirmed aspects",
    "objectives": "Confirmed objectives only, or 'To be confirmed'",
    "confirmed_requirements": "Bulleted/newline-separated confirmed facts only, or 'To be confirmed'",
    "features": "Explicitly requested features only, or 'To be confirmed'",
    "deliverables": "Explicitly requested deliverables only, or 'To be confirmed'",
    "timeline": "Explicitly stated deadline/timeline only, or 'To be confirmed'",
    "responsibilities": "Explicitly stated responsibilities only, or 'To be confirmed'",
    "constraints": "Explicitly stated budget/tech/legal constraints only, or 'To be confirmed'",
    "pending_decisions": "Concise bullet list of unclear and missing decisions awaiting client confirmation"
  },
  "checklist": [
    {
      "title": "Actionable item derived from confirmed requirement or scoping confirmation",
      "source": "confirmed | scoping"
    }
  ],
  "client_questions": [
    {
      "question": "Clear, polite, direct question to send to the client",
      "priority": "High Priority | Medium Priority | Low Priority",
      "related_item": "Specific unclear term or missing category",
      "category": "Category name"
    }
  ]
}"""


def _extract_json_object(raw_text: str) -> Dict[str, Any]:
    text = raw_text.strip()
    if not text:
        raise LLMResponseParseError("The AI model returned an empty response.")

    # Strip accidental markdown code fences
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text, re.IGNORECASE)
    if fence_match:
        text = fence_match.group(1).strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        # Fallback: locate outermost {...} block
        start = text.find("{")
        end = text.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise LLMResponseParseError(
                "The AI model did not return valid JSON. Please try analyzing again."
            )
        try:
            parsed = json.loads(text[start : end + 1])
        except json.JSONDecodeError as exc:
            raise LLMResponseParseError(
                f"Failed to parse structured JSON from AI response: {exc.msg}."
            ) from exc

    if not isinstance(parsed, dict):
        raise LLMResponseParseError("The AI response must be a JSON object.")
    return parsed


async def _call_gemini(client: httpx.AsyncClient, config: LLMConfig, user_prompt: str) -> str:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{config.model}:generateContent"
    payload = {
        "system_instruction": {"parts": [{"text": NO_GUESS_SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        },
    }
    response = await client.post(
        url,
        params={"key": config.api_key},
        json=payload,
        headers={"Content-Type": "application/json"},
    )
    if response.status_code >= 400:
        detail = _extract_http_error_detail(response)
        raise LLMAPIError(f"Gemini API error ({response.status_code}): {detail}")

    data = response.json()
    try:
        parts = data["candidates"][0]["content"]["parts"]
        text = "".join(part.get("text", "") for part in parts if isinstance(part, dict))
        if not text.strip():
            raise KeyError("empty text")
        return text
    except (KeyError, IndexError, TypeError) as exc:
        raise LLMResponseParseError(
            "Gemini returned an unexpected response structure (possibly filtered or empty)."
        ) from exc


async def _call_openai_compatible(
    client: httpx.AsyncClient, config: LLMConfig, user_prompt: str
) -> str:
    base_urls = {
        "openai": "https://api.openai.com/v1",
        "groq": "https://api.groq.com/openai/v1",
        "openrouter": "https://openrouter.ai/api/v1",
    }
    base = (config.base_url or base_urls.get(config.provider or "openai", "https://api.openai.com/v1")).rstrip("/")
    url = f"{base}/chat/completions"
    headers = {
        "Authorization": f"Bearer {config.api_key}",
        "Content-Type": "application/json",
    }
    if config.provider == "openrouter":
        headers["HTTP-Referer"] = "https://briefready.local"
        headers["X-Title"] = "BriefReady"

    payload: Dict[str, Any] = {
        "model": config.model,
        "temperature": 0.1,
        "messages": [
            {"role": "system", "content": NO_GUESS_SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        "response_format": {"type": "json_object"},
    }
    response = await client.post(url, json=payload, headers=headers)
    # Some custom OpenAI-compatible models reject response_format; retry once without it.
    if response.status_code == 400 and "response_format" in response.text.lower():
        payload.pop("response_format", None)
        response = await client.post(url, json=payload, headers=headers)

    if response.status_code >= 400:
        detail = _extract_http_error_detail(response)
        raise LLMAPIError(f"{config.provider_label} API error ({response.status_code}): {detail}")

    data = response.json()
    try:
        content = data["choices"][0]["message"]["content"]
        if not content or not str(content).strip():
            raise KeyError("empty content")
        return str(content)
    except (KeyError, IndexError, TypeError) as exc:
        raise LLMResponseParseError(
            f"{config.provider_label} returned an unexpected response structure."
        ) from exc


async def _call_anthropic(client: httpx.AsyncClient, config: LLMConfig, user_prompt: str) -> str:
    url = "https://api.anthropic.com/v1/messages"
    headers = {
        "x-api-key": config.api_key or "",
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
    }
    payload = {
        "model": config.model,
        "max_tokens": 4096,
        "temperature": 0.1,
        "system": NO_GUESS_SYSTEM_PROMPT,
        "messages": [{"role": "user", "content": user_prompt}],
    }
    response = await client.post(url, json=payload, headers=headers)
    if response.status_code >= 400:
        detail = _extract_http_error_detail(response)
        raise LLMAPIError(f"Anthropic API error ({response.status_code}): {detail}")

    data = response.json()
    try:
        blocks = data["content"]
        text = "".join(
            block.get("text", "") for block in blocks if isinstance(block, dict) and block.get("type") == "text"
        )
        if not text.strip():
            raise KeyError("empty text")
        return text
    except (KeyError, IndexError, TypeError) as exc:
        raise LLMResponseParseError("Anthropic returned an unexpected response structure.") from exc


def _extract_http_error_detail(response: httpx.Response) -> str:
    try:
        data = response.json()
        if isinstance(data, dict):
            err = data.get("error")
            if isinstance(err, dict) and err.get("message"):
                return str(err["message"])
            if isinstance(err, str):
                return err
            if data.get("message"):
                return str(data["message"])
    except Exception:
        pass
    text = response.text.strip()
    return text[:280] if text else "Request rejected by upstream provider."


def _safe_str(value: Any, fallback: str = "") -> str:
    if value is None:
        return fallback
    if isinstance(value, list):
        items = [str(v).strip() for v in value if str(v).strip()]
        return "\n".join(f"• {item}" if not item.startswith(("•", "-")) else item for item in items) or fallback
    text = str(value).strip()
    return text if text else fallback


def _build_verified_record(
    raw: Dict[str, Any],
    original_request: str,
    provider_label: str,
    model_used: str,
) -> AnalysisRecord:
    """Apply strict deterministic No-Guess verification to LLM JSON output."""
    verification_notes: List[str] = []

    # 1. Confirmed items — strictly require exact evidence in original_request.
    confirmed: List[ConfirmedItem] = []
    unclear: List[UnclearItem] = []

    raw_confirmed = raw.get("confirmed") if isinstance(raw.get("confirmed"), list) else []
    for entry in raw_confirmed:
        if not isinstance(entry, dict):
            continue
        req = _safe_str(entry.get("requirement"))
        cat = _safe_str(entry.get("category"), "General")
        ev = _safe_str(entry.get("evidence"))
        if not req:
            continue
        if evidence_exists_in_text(ev, original_request):
            confirmed.append(ConfirmedItem(requirement=req, category=cat, evidence=ev))
        else:
            # Downgrade unsupported "confirmed" claim so No-Guess Mode never fabricates facts.
            verification_notes.append(
                f"Removed unverified confirmed claim '{req}' because its evidence quote did not appear verbatim in the request."
            )

    # 2. Unclear items — verify evidence when provided; keep note if adjusted.
    raw_unclear = raw.get("unclear") if isinstance(raw.get("unclear"), list) else []
    for entry in raw_unclear:
        if not isinstance(entry, dict):
            continue
        req = _safe_str(entry.get("requirement"))
        cat = _safe_str(entry.get("category"), "General")
        ev = _safe_str(entry.get("evidence"))
        reason = _safe_str(entry.get("reason"), "This requirement is vague or incomplete.")
        suggestion = _safe_str(
            entry.get("suggested_clarification"),
            "Ask the client to provide concrete, measurable details.",
        )
        if not req:
            continue
        if ev and not evidence_exists_in_text(ev, original_request):
            verification_notes.append(
                f"Adjusted unclear item '{req}' because its quoted evidence was not an exact match."
            )
            ev = ""
        unclear.append(
            UnclearItem(
                requirement=req,
                category=cat,
                evidence=ev or "(Exact quote needs manual review)",
                reason=reason,
                suggested_clarification=suggestion,
            )
        )

    # 3. Missing details detector (all 10 required categories enforced).
    raw_details = raw.get("missing_details") if isinstance(raw.get("missing_details"), list) else []
    parsed_ai_details: List[MissingDetailCheck] = []
    for entry in raw_details:
        if not isinstance(entry, dict):
            continue
        cat = _safe_str(entry.get("category"))
        status_raw = _safe_str(entry.get("status"), "Missing").lower()
        if "confirm" in status_raw and "to be" not in status_raw:
            status = "Confirmed"
        elif "to be" in status_raw or "tbc" in status_raw or "unclear" in status_raw:
            status = "To be confirmed"
        else:
            status = "Missing"
        if cat:
            parsed_ai_details.append(
                MissingDetailCheck(
                    category=cat,
                    status=status,  # type: ignore[arg-type]
                    evidence=_safe_str(entry.get("evidence")),
                    explanation=_safe_str(entry.get("explanation")),
                )
            )
    missing_details = normalize_missing_details(parsed_ai_details, original_request)

    # 4. Missing items list (aligned with detector + any extra AI missing items).
    raw_missing = raw.get("missing") if isinstance(raw.get("missing"), list) else []
    parsed_ai_missing: List[MissingItem] = []
    for entry in raw_missing:
        if not isinstance(entry, dict):
            continue
        cat = _safe_str(entry.get("category"))
        status_raw = _safe_str(entry.get("status"), "Missing").lower()
        status = "To be confirmed" if ("to be" in status_raw or "tbc" in status_raw) else "Missing"
        explanation = _safe_str(entry.get("explanation"))
        impact = _safe_str(
            entry.get("impact"), "May cause scope creep, timeline delays, or rework."
        )
        if cat and explanation:
            parsed_ai_missing.append(
                MissingItem(
                    category=cat,
                    status=status,  # type: ignore[arg-type]
                    explanation=explanation,
                    impact=impact,
                )
            )
    missing = derive_missing_items_from_details(parsed_ai_missing, missing_details)

    # 5. Ambiguity Radar (deterministic scan merged with AI explanations).
    radar_items = scan_ambiguities(original_request)
    raw_amb = raw.get("ambiguity_radar") if isinstance(raw.get("ambiguity_radar"), list) else []
    ai_amb_items: List[AmbiguityItem] = []
    for entry in raw_amb:
        if not isinstance(entry, dict):
            continue
        term = _safe_str(entry.get("term"))
        sentence = _safe_str(entry.get("sentence"))
        if not term:
            continue
        ai_amb_items.append(
            AmbiguityItem(
                term=term,
                sentence=sentence,
                why_unclear=_safe_str(entry.get("why_unclear")),
                suggested_clarification=_safe_str(entry.get("suggested_clarification")),
                source="ai",
            )
        )
    ambiguity_radar = merge_ambiguities(radar_items, ai_amb_items, original_request)

    # 6. Structured Project Brief (strict "To be confirmed" fallback for unknown fields).
    raw_brief = raw.get("brief") if isinstance(raw.get("brief"), dict) else {}
    title = _safe_str(raw.get("title") or raw_brief.get("project_title"), "Untitled Project Request")
    brief = ProjectBrief(
        project_title=_safe_str(raw_brief.get("project_title"), title),
        project_overview=_safe_str(raw_brief.get("project_overview"), "To be confirmed"),
        objectives=_safe_str(raw_brief.get("objectives"), "To be confirmed"),
        confirmed_requirements=_safe_str(
            raw_brief.get("confirmed_requirements"),
            "\n".join(f"• {c.requirement}" for c in confirmed) if confirmed else "To be confirmed",
        ),
        features=_safe_str(raw_brief.get("features"), "To be confirmed"),
        deliverables=_safe_str(raw_brief.get("deliverables"), "To be confirmed"),
        timeline=_safe_str(raw_brief.get("timeline"), "To be confirmed"),
        responsibilities=_safe_str(raw_brief.get("responsibilities"), "To be confirmed"),
        constraints=_safe_str(raw_brief.get("constraints"), "To be confirmed"),
        pending_decisions=_safe_str(
            raw_brief.get("pending_decisions"),
            "\n".join(f"• {m.category}: {m.status}" for m in missing) if missing else "To be confirmed",
        ),
    )

    # 7. Interactive Checklist (confirmed requirements + optional scoping items clearly tagged).
    now = utc_now_iso()
    checklist: List[ChecklistItem] = []
    raw_checklist = raw.get("checklist") if isinstance(raw.get("checklist"), list) else []
    seen_tasks = set()
    for entry in raw_checklist:
        if isinstance(entry, str):
            task_title = entry.strip()
            source = "confirmed" if confirmed else "scoping"
        elif isinstance(entry, dict):
            task_title = _safe_str(entry.get("title"))
            src_raw = _safe_str(entry.get("source"), "confirmed").lower()
            source = "scoping" if src_raw == "scoping" else "confirmed"
        else:
            continue
        if not task_title or task_title.lower() in seen_tasks:
            continue
        seen_tasks.add(task_title.lower())
        checklist.append(
            ChecklistItem(
                id=str(uuid.uuid4()),
                title=task_title,
                completed=False,
                source=source,  # type: ignore[arg-type]
                created_at=now,
            )
        )

    # If the LLM omitted checklist items, seed honestly from confirmed requirements only.
    if not checklist and confirmed:
        for item in confirmed:
            checklist.append(
                ChecklistItem(
                    id=str(uuid.uuid4()),
                    title=item.requirement,
                    completed=False,
                    source="confirmed",
                    created_at=now,
                )
            )

    # 8. Prioritized Client Questions.
    client_questions: List[ClientQuestion] = []
    raw_questions = raw.get("client_questions") if isinstance(raw.get("client_questions"), list) else []
    seen_q = set()
    for entry in raw_questions:
        if not isinstance(entry, dict):
            continue
        q_text = _safe_str(entry.get("question"))
        if not q_text or q_text.lower() in seen_q:
            continue
        seen_q.add(q_text.lower())
        prio_raw = _safe_str(entry.get("priority"), "Medium Priority").lower()
        if "high" in prio_raw:
            priority = "High Priority"
        elif "low" in prio_raw:
            priority = "Low Priority"
        else:
            priority = "Medium Priority"
        client_questions.append(
            ClientQuestion(
                id=str(uuid.uuid4()),
                question=q_text,
                priority=priority,  # type: ignore[arg-type]
                related_item=_safe_str(entry.get("related_item"), "General"),
                category=_safe_str(entry.get("category"), "General"),
            )
        )

    priority_order = {"High Priority": 0, "Medium Priority": 1, "Low Priority": 2}
    client_questions.sort(key=lambda q: priority_order.get(q.priority, 1))

    return AnalysisRecord(
        id=str(uuid.uuid4()),
        title=title,
        original_request=original_request,
        created_at=now,
        updated_at=now,
        provider_used=provider_label,
        model_used=model_used,
        no_guess_mode=True,
        confirmed=confirmed,
        unclear=unclear,
        missing=missing,
        ambiguity_radar=ambiguity_radar,
        missing_details=missing_details,
        brief=brief,
        checklist=checklist,
        client_questions=client_questions,
        verification_notes=verification_notes,
    )


async def analyze_client_request(request_text: str) -> AnalysisRecord:
    """Analyze a raw client project request using a configured real LLM API."""
    config = get_llm_config()
    if not config.configured or not config.provider or not config.api_key or not config.model:
        raise LLMNotConfiguredError(
            "No LLM API key is configured on the backend. Add GEMINI_API_KEY, OPENAI_API_KEY, "
            "ANTHROPIC_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY to backend/.env and try again."
        )

    user_prompt = (
        "Analyze the following client project request strictly in No-Guess Mode.\n"
        "Preserve every exact quote character-for-character when citing evidence.\n"
        "Never invent facts, timelines, budgets, pages, features, or responsibilities.\n"
        f"Ensure missing_details contains all 10 categories: {', '.join(MISSING_DETAIL_CATEGORIES)}.\n\n"
        "=== CLIENT REQUEST START ===\n"
        f"{request_text}\n"
        "=== CLIENT REQUEST END ==="
    )

    timeout = httpx.Timeout(config.timeout_seconds, connect=15.0)
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            if config.provider == "gemini":
                raw_text = await _call_gemini(client, config, user_prompt)
            elif config.provider == "anthropic":
                raw_text = await _call_anthropic(client, config, user_prompt)
            else:
                raw_text = await _call_openai_compatible(client, config, user_prompt)
    except httpx.TimeoutException as exc:
        raise LLMAPIError(
            f"The request to {config.provider_label} timed out after {int(config.timeout_seconds)}s. Please try again."
        ) from exc
    except httpx.RequestError as exc:
        raise LLMAPIError(
            f"Network error while contacting {config.provider_label}: {exc}."
        ) from exc

    parsed = _extract_json_object(raw_text)
    return _build_verified_record(
        raw=parsed,
        original_request=request_text,
        provider_label=config.provider_label or config.provider,
        model_used=config.model,
    )
