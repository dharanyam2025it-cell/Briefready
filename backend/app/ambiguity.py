from __future__ import annotations

import re
from typing import Dict, List, Tuple

from .schemas import AmbiguityItem, MissingDetailCheck, MissingItem


# Core required vague terms explicitly specified in the product spec.
CORE_VAGUE_TERMS: Dict[str, Tuple[str, str]] = {
    "modern": (
        "\"Modern\" is subjective and can mean minimalist, bold/editorial, dark mode, motion-heavy, or inspired by a specific brand.",
        "Ask for 2–3 reference websites or visual styles the client considers modern, plus any styles to avoid.",
    ),
    "simple": (
        "\"Simple\" does not specify whether it refers to fewer pages, minimal visual styling, reduced features, or an easier user flow.",
        "Ask which specific pages or features should be excluded to keep the scope simple.",
    ),
    "professional": (
        "\"Professional\" varies widely by industry and audience (corporate vs. creative vs. startup vs. luxury).",
        "Ask about the target industry, brand tone, existing brand guidelines, and examples of peers they admire.",
    ),
    "user-friendly": (
        "\"User-friendly\" is unmeasurable without knowing the target audience, accessibility requirements, or key user journeys.",
        "Ask who the primary users are, which top 2–3 tasks must be effortless, and whether accessibility standards (e.g., WCAG AA) apply.",
    ),
    "asap": (
        "\"ASAP\" is not a concrete deadline or launch date and creates immediate schedule mismatch risk.",
        "Ask for the exact target launch date, any external event driving urgency, and whether a phased MVP launch is acceptable.",
    ),
    "fast": (
        "\"Fast\" could mean rapid project delivery, low page load times, high throughput, or quick API responses.",
        "Clarify whether \"fast\" refers to timeline or performance, and define measurable targets (e.g., launch date or Core Web Vitals).",
    ),
    "attractive": (
        "\"Attractive\" is purely subjective and cannot be accepted or verified during design review.",
        "Ask for visual direction, brand colors, typography preferences, imagery assets, and approved reference examples.",
    ),
}

# Helpful secondary vague terms commonly seen in client briefs.
SECONDARY_VAGUE_TERMS: Dict[str, Tuple[str, str]] = {
    "clean": (
        "\"Clean\" is subjective and does not specify whitespace, color palette, typography, or layout density.",
        "Ask for reference designs or brand guidelines that exemplify the desired clean look.",
    ),
    "nice": (
        "\"Nice\" provides no actionable design or functional direction.",
        "Ask for concrete adjectives, brand references, or specific features that define success.",
    ),
    "easy": (
        "\"Easy\" depends on who is using the product and their technical familiarity.",
        "Ask which specific user persona and workflow should be simplified and how ease of use will be verified.",
    ),
    "soon": (
        "\"Soon\" is not an enforceable delivery date or milestone.",
        "Ask for a specific calendar date or deadline window for launch and interim reviews.",
    ),
    "cheap": (
        "\"Cheap\" gives no numeric budget range or feature trade-off priority.",
        "Ask for the approved budget range and which features are must-have vs. nice-to-have.",
    ),
    "affordable": (
        "\"Affordable\" means different amounts to different organizations.",
        "Ask for an explicit budget range or cap for design, development, and ongoing hosting.",
    ),
    "scalable": (
        "\"Scalable\" lacks concrete expected traffic, users, data volume, or growth horizon.",
        "Ask for expected concurrent users, catalog/data size, and 12-month growth projections.",
    ),
    "intuitive": (
        "\"Intuitive\" cannot be objectively tested without defined user personas and usability criteria.",
        "Ask which core flows should require zero training and how usability sign-off will happen.",
    ),
    "seamless": (
        "\"Seamless\" hides integration complexity across third-party systems or user transitions.",
        "Ask which exact systems/services must connect and what failure/fallback behavior is expected.",
    ),
    "quickly": (
        "\"Quickly\" is not a measurable timeline or performance metric.",
        "Ask for exact target dates or measurable latency/speed requirements.",
    ),
    "responsive": (
        "\"Responsive\" should specify which devices, breakpoints, or browsers must be supported.",
        "Confirm priority devices (mobile, tablet, desktop) and supported browsers/OS versions.",
    ),
}

ALL_VAGUE_TERMS = {**CORE_VAGUE_TERMS, **SECONDARY_VAGUE_TERMS}

# All 10 required Missing Details Detector categories.
MISSING_DETAIL_CATEGORIES: List[str] = [
    "Pages",
    "Features",
    "Target audience",
    "Budget",
    "Deadline",
    "Content responsibility",
    "Design preferences",
    "Technical requirements",
    "Deliverables",
    "Definition of done",
]

DEFAULT_MISSING_EXPLANATIONS: Dict[str, str] = {
    "Pages": "No specific pages, screens, or sitemap were specified in the request.",
    "Features": "Concrete functional features and user flows are not enumerated.",
    "Target audience": "The intended users, customer segments, or buyer persona were not identified.",
    "Budget": "No budget range, fixed cap, or pricing model was provided.",
    "Deadline": "No concrete delivery date, launch deadline, or milestone schedule was stated.",
    "Content responsibility": "It is not specified who will provide copy, images, product data, or legal content.",
    "Design preferences": "No brand guidelines, color palette, typography, or visual references were supplied.",
    "Technical requirements": "Tech stack, hosting, CMS, integrations, security, and browser requirements were not stated.",
    "Deliverables": "Expected handoff artifacts (designs, source code, staging site, docs, training) are not listed.",
    "Definition of done": "No acceptance criteria, approval process, or testing sign-off conditions were defined.",
}


def split_sentences(text: str) -> List[str]:
    """Split text into original sentences while preserving exact substrings."""
    if not text.strip():
        return []
    # Split on sentence-ending punctuation or newlines without destroying original phrasing.
    raw_parts = re.split(r"(?<=[.!?])\s+|\r?\n+", text.strip())
    return [part.strip() for part in raw_parts if part.strip()]


def _find_sentence_for_match(text: str, start: int, end: int) -> str:
    sentences = split_sentences(text)
    matched_token = text[start:end]
    # Find the sentence spanning the exact offset if possible.
    cursor = 0
    for sentence in sentences:
        idx = text.find(sentence, cursor)
        if idx == -1:
            idx = text.find(sentence)
        if idx != -1:
            s_end = idx + len(sentence)
            if idx <= start < s_end:
                return sentence
            cursor = idx + len(sentence)
    for sentence in sentences:
        if matched_token.lower() in sentence.lower():
            return sentence
    return text.strip()


def scan_ambiguities(text: str) -> List[AmbiguityItem]:
    """Deterministically detect vague terms in the original client request."""
    found: List[AmbiguityItem] = []
    seen_keys = set()

    for term, (why_unclear, suggestion) in ALL_VAGUE_TERMS.items():
        # Match whole words, allowing hyphen/space variance for "user-friendly"
        escaped = re.escape(term).replace(r"\-", r"[-\s]")
        pattern = re.compile(rf"(?<!\w){escaped}(?!\w)", re.IGNORECASE)
        for match in pattern.finditer(text):
            exact_term = match.group(0)
            sentence = _find_sentence_for_match(text, match.start(), match.end())
            key = (term.lower(), sentence.lower())
            if key in seen_keys:
                continue
            seen_keys.add(key)
            found.append(
                AmbiguityItem(
                    term=exact_term,
                    sentence=sentence,
                    why_unclear=why_unclear,
                    suggested_clarification=suggestion,
                    source="radar",
                )
            )

    # Sort so core required terms appear first in text order.
    core_keys = set(CORE_VAGUE_TERMS.keys())
    found.sort(
        key=lambda item: (
            0 if item.term.lower().replace(" ", "-") in core_keys else 1,
            text.lower().find(item.sentence.lower()),
        )
    )
    return found


def normalize_for_match(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip().lower()).strip("\"'`“”‘’")


def evidence_exists_in_text(evidence: str, original_request: str) -> bool:
    """Verify an evidence snippet actually exists in the original request text."""
    if not evidence or not evidence.strip():
        return False
    norm_ev = normalize_for_match(evidence)
    norm_orig = normalize_for_match(original_request)
    if not norm_ev:
        return False
    if norm_ev in norm_orig:
        return True
    # Allow trailing punctuation mismatch when AI quotes a clause.
    stripped_ev = norm_ev.rstrip(".,;:!?")
    if len(stripped_ev) >= 4 and stripped_ev in norm_orig:
        return True
    return False


def merge_ambiguities(
    radar_items: List[AmbiguityItem],
    ai_items: List[AmbiguityItem],
    original_request: str,
) -> List[AmbiguityItem]:
    """Merge deterministic radar detections with context-aware AI ambiguities."""
    merged: List[AmbiguityItem] = []
    index_by_key: Dict[Tuple[str, str], int] = {}

    for item in radar_items:
        key = (normalize_for_match(item.term), normalize_for_match(item.sentence))
        index_by_key[key] = len(merged)
        merged.append(item)

    for ai_item in ai_items:
        if not ai_item.term.strip():
            continue
        # Ensure the referenced term/sentence actually exists in the original request.
        sentence = ai_item.sentence.strip()
        if not evidence_exists_in_text(sentence, original_request):
            # Try locating the sentence containing the term directly.
            match = re.search(re.escape(ai_item.term.strip()), original_request, re.IGNORECASE)
            if not match:
                continue
            sentence = _find_sentence_for_match(original_request, match.start(), match.end())

        key = (normalize_for_match(ai_item.term), normalize_for_match(sentence))
        if key in index_by_key:
            idx = index_by_key[key]
            existing = merged[idx]
            merged[idx] = AmbiguityItem(
                term=existing.term,
                sentence=existing.sentence,
                why_unclear=ai_item.why_unclear.strip() or existing.why_unclear,
                suggested_clarification=ai_item.suggested_clarification.strip()
                or existing.suggested_clarification,
                source="both",
            )
        else:
            # Also check if same term appears with normalized hyphen/space in existing item.
            term_norm = normalize_for_match(ai_item.term).replace(" ", "-")
            matched_idx = None
            for existing_idx, existing in enumerate(merged):
                if normalize_for_match(existing.term).replace(" ", "-") == term_norm and (
                    normalize_for_match(sentence) in normalize_for_match(existing.sentence)
                    or normalize_for_match(existing.sentence) in normalize_for_match(sentence)
                ):
                    matched_idx = existing_idx
                    break
            if matched_idx is not None:
                existing = merged[matched_idx]
                merged[matched_idx] = AmbiguityItem(
                    term=existing.term,
                    sentence=existing.sentence,
                    why_unclear=ai_item.why_unclear.strip() or existing.why_unclear,
                    suggested_clarification=ai_item.suggested_clarification.strip()
                    or existing.suggested_clarification,
                    source="both",
                )
            else:
                index_by_key[key] = len(merged)
                merged.append(
                    AmbiguityItem(
                        term=ai_item.term.strip(),
                        sentence=sentence,
                        why_unclear=ai_item.why_unclear.strip()
                        or "This phrase lacks measurable or unambiguous scope.",
                        suggested_clarification=ai_item.suggested_clarification.strip()
                        or "Ask the client to clarify this requirement with concrete criteria.",
                        source="ai",
                    )
                )

    return merged


def normalize_missing_details(
    ai_details: List[MissingDetailCheck],
    original_request: str,
) -> List[MissingDetailCheck]:
    """Ensure all 10 required project decisions are evaluated strictly without guessing."""
    lookup: Dict[str, MissingDetailCheck] = {}
    for detail in ai_details:
        key = normalize_for_match(detail.category)
        lookup[key] = detail

    results: List[MissingDetailCheck] = []
    for category in MISSING_DETAIL_CATEGORIES:
        match = lookup.get(normalize_for_match(category))
        if match is None:
            # Fuzzy fallback matching
            for key, candidate in lookup.items():
                if normalize_for_match(category) in key or key in normalize_for_match(category):
                    match = candidate
                    break

        if match is None:
            results.append(
                MissingDetailCheck(
                    category=category,
                    status="Missing",
                    evidence="",
                    explanation=DEFAULT_MISSING_EXPLANATIONS[category],
                )
            )
            continue

        status = match.status
        evidence = match.evidence.strip()
        explanation = match.explanation.strip() or DEFAULT_MISSING_EXPLANATIONS[category]

        # Enforce No-Guess Mode: cannot be "Confirmed" without real evidence in the original text.
        if status == "Confirmed" and not evidence_exists_in_text(evidence, original_request):
            status = "To be confirmed"
            evidence = ""
            explanation = (
                f"{DEFAULT_MISSING_EXPLANATIONS[category]} "
                "(Downgraded to 'To be confirmed' by No-Guess Mode because no exact quote verified it.)"
            )
        elif status == "To be confirmed" and evidence and not evidence_exists_in_text(evidence, original_request):
            evidence = ""

        results.append(
            MissingDetailCheck(
                category=category,
                status=status,
                evidence=evidence,
                explanation=explanation,
            )
        )

    return results


def derive_missing_items_from_details(
    ai_missing: List[MissingItem],
    missing_details: List[MissingDetailCheck],
) -> List[MissingItem]:
    """Keep Missing list aligned with the 10-category detector and any extra AI missing items."""
    items: List[MissingItem] = []
    seen = set()

    for item in ai_missing:
        key = normalize_for_match(item.category)
        if not key or key in seen:
            continue
        seen.add(key)
        items.append(item)

    for detail in missing_details:
        if detail.status == "Confirmed":
            continue
        key = normalize_for_match(detail.category)
        if key in seen:
            continue
        seen.add(key)
        items.append(
            MissingItem(
                category=detail.category,
                status=detail.status,
                explanation=detail.explanation,
                impact=f"Unconfirmed {detail.category.lower()} increases the risk of scope creep, delays, or rework.",
            )
        )

    return items
