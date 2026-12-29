from __future__ import annotations

import io
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from .schemas import AnalysisRecord


NAVY = colors.HexColor("#0F172A")
NAVY_SOFT = colors.HexColor("#1E293B")
PURPLE = colors.HexColor("#6D28D9")
PURPLE_LIGHT = colors.HexColor("#F5F3FF")
SLATE = colors.HexColor("#475569")
BORDER = colors.HexColor("#E2E8F0")
BG_LIGHT = colors.HexColor("#F8FAFC")
GREEN = colors.HexColor("#047857")
GREEN_BG = colors.HexColor("#ECFDF5")
AMBER = colors.HexColor("#B45309")
AMBER_BG = colors.HexColor("#FFFBEB")
ROSE = colors.HexColor("#BE123C")
ROSE_BG = colors.HexColor("#FFF1F2")


def _safe_p(text: str) -> str:
    cleaned = (text or "To be confirmed").strip()
    return escape(cleaned).replace("\n", "<br/>")


def generate_brief_pdf(record: AnalysisRecord) -> bytes:
    """Generate a polished executive PDF for a saved BriefReady analysis."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=LETTER,
        leftMargin=0.6 * inch,
        rightMargin=0.6 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
        title=f"BriefReady - {record.title}",
        author="BriefReady",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "BRTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        textColor=colors.white,
        leading=24,
        spaceAfter=4,
    )
    tagline_style = ParagraphStyle(
        "BRTagline",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        textColor=colors.HexColor("#DDD6FE"),
        leading=12,
    )
    h2_style = ParagraphStyle(
        "BRH2",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12,
        textColor=NAVY,
        spaceBefore=14,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "BRBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.2,
        textColor=NAVY_SOFT,
        leading=13,
    )
    small_style = ParagraphStyle(
        "BRSmall",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.2,
        textColor=SLATE,
        leading=11,
    )
    label_style = ParagraphStyle(
        "BRLabel",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        textColor=PURPLE,
        leading=11,
    )
    quote_style = ParagraphStyle(
        "BRQuote",
        parent=styles["Normal"],
        fontName="Helvetica-Oblique",
        fontSize=8.5,
        textColor=SLATE,
        leading=12,
    )

    story = []

    # Branded Header Banner
    banner_content = [
        [
            Paragraph(
                f"<b>BRIEFREADY</b> &nbsp;&bull;&nbsp; PROJECT BRIEF REPORT",
                ParagraphStyle(
                    "BRBrand",
                    parent=styles["Normal"],
                    fontName="Helvetica-Bold",
                    fontSize=8.5,
                    textColor=colors.HexColor("#C4B5FD"),
                    spaceAfter=4,
                ),
            )
        ],
        [Paragraph(_safe_p(record.brief.project_title or record.title), title_style)],
        [Paragraph("No Guess. No Confusion. No Scope Creep.", tagline_style)],
    ]
    banner = Table(banner_content, colWidths=[7.3 * inch])
    banner.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("LEFTPADDING", (0, 0), (-1, -1), 16),
                ("RIGHTPADDING", (0, 0), (-1, -1), 16),
                ("TOPPADDING", (0, 0), (0, 0), 14),
                ("BOTTOMPADDING", (-1, -1), (-1, -1), 14),
                ("LINEBELOW", (0, -1), (-1, -1), 3, PURPLE),
            ]
        )
    )
    story.append(banner)
    story.append(Spacer(1, 10))

    # Summary KPI strip
    completed_count = sum(1 for item in record.checklist if item.completed)
    total_tasks = len(record.checklist)
    pct = int(round((completed_count / total_tasks) * 100)) if total_tasks else 0

    kpi_table = Table(
        [
            [
                Paragraph(f"<b>{len(record.confirmed)}</b><br/>Confirmed", ParagraphStyle("K1", parent=small_style, alignment=1, textColor=GREEN)),
                Paragraph(f"<b>{len(record.unclear)}</b><br/>Unclear", ParagraphStyle("K2", parent=small_style, alignment=1, textColor=AMBER)),
                Paragraph(f"<b>{len(record.missing)}</b><br/>Missing / TBC", ParagraphStyle("K3", parent=small_style, alignment=1, textColor=ROSE)),
                Paragraph(f"<b>{len(record.ambiguity_radar)}</b><br/>Ambiguities", ParagraphStyle("K4", parent=small_style, alignment=1, textColor=PURPLE)),
                Paragraph(f"<b>{pct}%</b><br/>Checklist ({completed_count}/{total_tasks})", ParagraphStyle("K5", parent=small_style, alignment=1, textColor=NAVY)),
            ]
        ],
        colWidths=[1.46 * inch] * 5,
    )
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, 0), GREEN_BG),
                ("BACKGROUND", (1, 0), (1, 0), AMBER_BG),
                ("BACKGROUND", (2, 0), (2, 0), ROSE_BG),
                ("BACKGROUND", (3, 0), (3, 0), PURPLE_LIGHT),
                ("BACKGROUND", (4, 0), (4, 0), BG_LIGHT),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(kpi_table)
    story.append(Spacer(1, 6))
    story.append(
        Paragraph(
            f"Generated via {escape(record.provider_used)} ({escape(record.model_used)}) &bull; "
            f"No-Guess Mode: ON &bull; Last updated: {escape(record.updated_at[:19].replace('T', ' '))} UTC",
            small_style,
        )
    )

    # Original Request
    story.append(Paragraph("Original Client Request", h2_style))
    orig_box = Table([[Paragraph(_safe_p(record.original_request), quote_style)]], colWidths=[7.3 * inch])
    orig_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), BG_LIGHT),
                ("LINEBEFORE", (0, 0), (0, -1), 3, PURPLE),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(orig_box)

    # Structured Project Brief
    story.append(Paragraph("Smart Project Brief", h2_style))
    brief_sections = [
        ("Project Title", record.brief.project_title),
        ("Project Overview", record.brief.project_overview),
        ("Objectives", record.brief.objectives),
        ("Confirmed Requirements", record.brief.confirmed_requirements),
        ("Features", record.brief.features),
        ("Deliverables", record.brief.deliverables),
        ("Timeline", record.brief.timeline),
        ("Responsibilities", record.brief.responsibilities),
        ("Constraints", record.brief.constraints),
        ("Pending Decisions", record.brief.pending_decisions),
    ]
    brief_rows = [
        [Paragraph(_safe_p(label), label_style), Paragraph(_safe_p(value), body_style)]
        for label, value in brief_sections
    ]
    brief_table = Table(brief_rows, colWidths=[1.8 * inch, 5.5 * inch], repeatRows=0)
    brief_table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.white, BG_LIGHT]),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(brief_table)

    # Confirmed Requirements with Evidence
    if record.confirmed:
        story.append(Paragraph("Confirmed Requirements (Evidence-Backed)", h2_style))
        rows = [
            [
                Paragraph("<b>Requirement</b>", small_style),
                Paragraph("<b>Category</b>", small_style),
                Paragraph("<b>Original Evidence</b>", small_style),
            ]
        ]
        for item in record.confirmed:
            rows.append(
                [
                    Paragraph(_safe_p(item.requirement), body_style),
                    Paragraph(_safe_p(item.category), small_style),
                    Paragraph(f"&ldquo;{_safe_p(item.evidence)}&rdquo;", quote_style),
                ]
            )
        t = Table(rows, colWidths=[2.7 * inch, 1.3 * inch, 3.3 * inch], repeatRows=1)
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), GREEN_BG),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(t)

    # Unclear Requirements
    if record.unclear:
        story.append(Paragraph("Unclear Requirements", h2_style))
        rows = [
            [
                Paragraph("<b>Item &amp; Evidence</b>", small_style),
                Paragraph("<b>Why Unclear</b>", small_style),
                Paragraph("<b>Suggested Clarification</b>", small_style),
            ]
        ]
        for item in record.unclear:
            rows.append(
                [
                    Paragraph(f"<b>{_safe_p(item.requirement)}</b><br/><i>&ldquo;{_safe_p(item.evidence)}&rdquo;</i>", body_style),
                    Paragraph(_safe_p(item.reason), small_style),
                    Paragraph(_safe_p(item.suggested_clarification), small_style),
                ]
            )
        t = Table(rows, colWidths=[2.6 * inch, 2.35 * inch, 2.35 * inch], repeatRows=1)
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), AMBER_BG),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(t)

    # Ambiguity Radar
    if record.ambiguity_radar:
        story.append(Paragraph("Ambiguity Radar", h2_style))
        rows = [
            [
                Paragraph("<b>Term</b>", small_style),
                Paragraph("<b>Original Sentence</b>", small_style),
                Paragraph("<b>Why Unclear &amp; Suggested Clarification</b>", small_style),
            ]
        ]
        for item in record.ambiguity_radar:
            rows.append(
                [
                    Paragraph(f"<b>{_safe_p(item.term)}</b>", label_style),
                    Paragraph(_safe_p(item.sentence), quote_style),
                    Paragraph(
                        f"{_safe_p(item.why_unclear)}<br/><b>Ask:</b> {_safe_p(item.suggested_clarification)}",
                        small_style,
                    ),
                ]
            )
        t = Table(rows, colWidths=[1.2 * inch, 2.6 * inch, 3.5 * inch], repeatRows=1)
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), PURPLE_LIGHT),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(t)

    # Missing Details Detector
    if record.missing_details:
        story.append(Paragraph("Missing Details Detector", h2_style))
        rows = [
            [
                Paragraph("<b>Decision Area</b>", small_style),
                Paragraph("<b>Status</b>", small_style),
                Paragraph("<b>Details</b>", small_style),
            ]
        ]
        for item in record.missing_details:
            status_color = GREEN if item.status == "Confirmed" else (AMBER if item.status == "To be confirmed" else ROSE)
            rows.append(
                [
                    Paragraph(f"<b>{_safe_p(item.category)}</b>", small_style),
                    Paragraph(
                        f"<b>{_safe_p(item.status)}</b>",
                        ParagraphStyle("St", parent=small_style, textColor=status_color),
                    ),
                    Paragraph(_safe_p(item.explanation), small_style),
                ]
            )
        t = Table(rows, colWidths=[1.8 * inch, 1.3 * inch, 4.2 * inch], repeatRows=1)
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), BG_LIGHT),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("PADDING", (0, 0), (-1, -1), 5.5),
                ]
            )
        )
        story.append(t)

    # Deliverables Checklist
    if record.checklist:
        story.append(Paragraph(f"Deliverables Checklist ({pct}% Complete)", h2_style))
        rows = []
        for task in record.checklist:
            mark = "[X]" if task.completed else "[  ]"
            tag = task.source.capitalize()
            rows.append(
                [
                    Paragraph(f"<b>{mark}</b>", small_style),
                    Paragraph(_safe_p(task.title), body_style),
                    Paragraph(escape(tag), small_style),
                ]
            )
        t = Table(rows, colWidths=[0.5 * inch, 5.8 * inch, 1.0 * inch])
        t.setStyle(
            TableStyle(
                [
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.white, BG_LIGHT]),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("PADDING", (0, 0), (-1, -1), 5.5),
                ]
            )
        )
        story.append(t)

    # Smart Client Questions
    if record.client_questions:
        story.append(Paragraph("Smart Client Questions", h2_style))
        rows = [
            [
                Paragraph("<b>Priority</b>", small_style),
                Paragraph("<b>Question</b>", small_style),
                Paragraph("<b>Related Item</b>", small_style),
            ]
        ]
        for q in record.client_questions:
            p_color = ROSE if q.priority == "High Priority" else (AMBER if q.priority == "Medium Priority" else SLATE)
            rows.append(
                [
                    Paragraph(f"<b>{escape(q.priority)}</b>", ParagraphStyle("Pr", parent=small_style, textColor=p_color)),
                    Paragraph(_safe_p(q.question), body_style),
                    Paragraph(_safe_p(q.related_item), small_style),
                ]
            )
        t = Table(rows, colWidths=[1.25 * inch, 4.45 * inch, 1.6 * inch], repeatRows=1)
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), BG_LIGHT),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(t)

    story.append(Spacer(1, 14))
    story.append(HRFlowable(width="100%", thickness=0.6, color=BORDER))
    story.append(Spacer(1, 6))
    story.append(
        Paragraph(
            "Generated by BriefReady &mdash; No Guess. No Confusion. No Scope Creep. "
            "Fields marked &ldquo;To be confirmed&rdquo; require explicit client approval before scoping or delivery.",
            small_style,
        )
    )

    doc.build(story)
    return buffer.getvalue()
